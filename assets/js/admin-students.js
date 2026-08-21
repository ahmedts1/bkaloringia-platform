const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const studentsCount = document.getElementById("studentsCount");
const studentsList = document.getElementById("studentsList");
const studentSearchInput = document.getElementById("studentSearchInput");
const filterStageSelect = document.getElementById("filterStageSelect");

const noStudentSelectedBox = document.getElementById("noStudentSelectedBox");
const studentAdminContent = document.getElementById("studentAdminContent");
const selectedStudentTitle = document.getElementById("selectedStudentTitle");

const studentForm = document.getElementById("studentForm");
const studentIdInput = document.getElementById("studentIdInput");
const studentNameInput = document.getElementById("studentNameInput");
const studentPhoneInput = document.getElementById("studentPhoneInput");
const studentGovernorateInput = document.getElementById("studentGovernorateInput");
const parentNameInput = document.getElementById("parentNameInput");
const parentPhoneInput = document.getElementById("parentPhoneInput");
const stageSelect = document.getElementById("stageSelect");
const trackGroup = document.getElementById("trackGroup");
const trackSelect = document.getElementById("trackSelect");
const studentFormMessage = document.getElementById("studentFormMessage");
const saveStudentBtn = document.getElementById("saveStudentBtn");

const enrollmentForm = document.getElementById("enrollmentForm");
const courseSelect = document.getElementById("courseSelect");
const paymentAmountInput = document.getElementById("paymentAmountInput");
const paymentMethodInput = document.getElementById("paymentMethodInput");
const paymentNotesInput = document.getElementById("paymentNotesInput");
const enrollmentFormMessage = document.getElementById("enrollmentFormMessage");
const activateCourseBtn = document.getElementById("activateCourseBtn");
const studentEnrollmentsList = document.getElementById("studentEnrollmentsList");

let currentUser = null;
let currentProfile = null;

let studentsData = [];
let stagesData = [];
let tracksData = [];
let coursesData = [];
let selectedStudent = null;
let selectedStudentEnrollments = [];

const STUDENTS_PAGE_SIZE = 50;
let studentsPage = 0;
let studentsTotal = 0;
let studentSearchTimer = null;

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

studentSearchInput.addEventListener("input", () => {
  clearTimeout(studentSearchTimer);
  studentSearchTimer = setTimeout(() => loadStudents(0), 300);
});

filterStageSelect.addEventListener("change", () => {
  loadStudents(0);
});

stageSelect.addEventListener("change", () => {
  handleStageChange(stageSelect.value, null);
});

studentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveStudentData();
});

enrollmentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await activateCourseForStudent();
});

async function initPage() {
  showLoading();

  const { user, profile, error } = await AppAuth.getContext();

  if (error) {
    console.log("Admin auth context error:", error);
  }

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = user;
  currentProfile = profile || null;

  const hasAccess = await loadAdminProfile(currentUser.id);
  if (!hasAccess) return;

  await Promise.all([
    loadStages(),
    loadTracks(),
    loadCourses()
  ]);

  await loadStudents();

  hideLoading();
}

async function loadAdminProfile(userId) {
  const data = currentProfile;

  if (!data || data.id !== userId) {
    showError("لم نتمكن من قراءة بيانات الحساب.");
    return false;
  }

  if (data.role !== "admin") {
    if (data.role === "teacher") {
      window.location.href = "teacher-dashboard.html";
      return false;
    }

    if (data.role === "student") {
      window.location.href = "student-profile.html";
      return false;
    }

    showError("هذا الحساب لا يملك صلاحية دخول إدارة الطلاب.");
    return false;
  }

  return true;
}

async function loadStages() {
  const { data, error } = await supabaseClient
    .from("stages")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Stages error:", error);
    stagesData = [];
    return;
  }

  stagesData = data || [];
  fillStageSelects();
}

async function loadTracks() {
  const { data, error } = await supabaseClient
    .from("tracks")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Tracks error:", error);
    tracksData = [];
    return;
  }

  tracksData = data || [];
}

async function loadCourses() {
  const { data, error } = await supabaseClient
    .from("courses")
    .select(`
      id,
      title,
      subject_name,
      price,
      is_published,
      teachers (
        name
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Courses error:", error);
    coursesData = [];
    return;
  }

  coursesData = data || [];
  fillCoursesSelect();
}

async function loadStudents(page = studentsPage) {
  studentsPage = Math.max(0, Number(page || 0));
  studentsList.innerHTML = `<p class="loading-text">جاري تحميل الطلاب...</p>`;

  const searchValue = sanitizeSearchTerm(studentSearchInput.value.trim());
  const stageFilter = filterStageSelect.value;
  const from = studentsPage * STUDENTS_PAGE_SIZE;
  const to = from + STUDENTS_PAGE_SIZE - 1;

  let query = supabaseClient
    .from("profiles")
    .select(`
      id,
      full_name,
      email,
      phone,
      governorate,
      parent_name,
      parent_phone,
      role,
      stage_id,
      track_id,
      stages (name),
      tracks (name)
    `, { count: "exact" })
    .eq("role", "student")
    .order("full_name", { ascending: true })
    .range(from, to);

  if (stageFilter) {
    query = query.eq("stage_id", stageFilter);
  }

  if (searchValue) {
    query = query.or(`full_name.ilike.%${searchValue}%,phone.ilike.%${searchValue}%,parent_phone.ilike.%${searchValue}%,email.ilike.%${searchValue}%`);
  }

  const { data, error, count } = await query;

  if (error) {
    console.log("Students error full:", error);
    studentsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الطلاب.</p>`;
    return;
  }

  studentsData = data || [];
  studentsTotal = Number(count || 0);

  const maxPage = Math.max(0, Math.ceil(studentsTotal / STUDENTS_PAGE_SIZE) - 1);
  if (studentsPage > maxPage && studentsTotal > 0) {
    await loadStudents(maxPage);
    return;
  }

  if (studentsCount) {
    studentsCount.textContent = studentsTotal;
  }

  renderStudents();
  AppUi.renderPager(studentsList, {
    page: studentsPage,
    pageSize: STUDENTS_PAGE_SIZE,
    total: studentsTotal,
    onPageChange: (nextPage) => {
      loadStudents(nextPage).then(() => {
        studentsList.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  });
}

function sanitizeSearchTerm(value) {
  return String(value || "")
    .replace(/[,%()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function fillStageSelects() {
  stageSelect.innerHTML = `<option value="">اختر المرحلة</option>`;
  filterStageSelect.innerHTML = `<option value="">كل المراحل</option>`;

  stagesData.forEach((stage) => {
    const option = document.createElement("option");
    option.value = stage.id;
    option.textContent = stage.name || "مرحلة بدون اسم";
    stageSelect.appendChild(option);

    const filterOption = document.createElement("option");
    filterOption.value = stage.id;
    filterOption.textContent = stage.name || "مرحلة بدون اسم";
    filterStageSelect.appendChild(filterOption);
  });
}

function fillCoursesSelect() {
  courseSelect.innerHTML = `<option value="">اختر كورس</option>`;

  coursesData.forEach((course) => {
    const option = document.createElement("option");
    option.value = course.id;

    const teacherName = course.teachers?.name || "مدرس غير محدد";
    const price = Number(course.price || 0).toFixed(0);

    option.textContent = `${course.title || "كورس"} - ${teacherName} - ${price} جنيه`;
    option.dataset.price = course.price || 0;

    courseSelect.appendChild(option);
  });
}

courseSelect.addEventListener("change", () => {
  const selectedOption = courseSelect.options[courseSelect.selectedIndex];

  if (selectedOption && selectedOption.dataset.price) {
    paymentAmountInput.value = selectedOption.dataset.price;
  }
});

function handleStageChange(stageId, selectedTrackId) {
  const relatedTracks = tracksData.filter((track) => track.stage_id === stageId);

  trackSelect.innerHTML = `<option value="">اختر المسار</option>`;
  trackGroup.classList.add("hidden");
  trackSelect.removeAttribute("required");

  if (!stageId || relatedTracks.length === 0) {
    return;
  }

  trackGroup.classList.remove("hidden");
  trackSelect.setAttribute("required", "required");

  relatedTracks.forEach((track) => {
    const option = document.createElement("option");
    option.value = track.id;
    option.textContent = track.name || "مسار بدون اسم";
    trackSelect.appendChild(option);
  });

  if (selectedTrackId) {
    trackSelect.value = selectedTrackId;
  }
}

function renderStudents() {
  if (studentsData.length === 0) {
    studentsList.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-user-graduate"></i>
        <h3>لا يوجد طلاب</h3>
        <p>لا توجد نتائج مطابقة للبحث الحالي.</p>
      </div>
    `;
    return;
  }

  studentsList.innerHTML = "";

  studentsData.forEach((student) => {
    const item = document.createElement("div");
    item.className = "student-item";

    item.innerHTML = `
      <div>
        <h3>${escapeHtml(student.full_name || "طالب بدون اسم")}</h3>
        <p>${escapeHtml(student.phone || "لا يوجد رقم")} - ${escapeHtml(student.governorate || "محافظة غير محددة")}</p>

        <div class="student-tags">
          <span>${escapeHtml(student.stages?.name || "مرحلة غير محددة")}</span>
          ${student.tracks?.name ? `<span>${escapeHtml(student.tracks.name)}</span>` : ""}
          <span>${escapeHtml(student.email || "لا يوجد إيميل")}</span>
        </div>
      </div>

      <button class="primary-btn mini-btn" type="button" onclick="selectStudent('${student.id}')">
        إدارة الطالب
      </button>
    `;

    studentsList.appendChild(item);
  });
}

window.selectStudent = async function (studentId) {
  selectedStudent = studentsData.find((student) => student.id === studentId);

  if (!selectedStudent) return;

  noStudentSelectedBox.classList.add("hidden");
  studentAdminContent.classList.remove("hidden");

  selectedStudentTitle.textContent = selectedStudent.full_name || "طالب بدون اسم";

  studentIdInput.value = selectedStudent.id;
  studentNameInput.value = selectedStudent.full_name || "";
  studentPhoneInput.value = selectedStudent.phone || "";
  studentGovernorateInput.value = selectedStudent.governorate || "";
  parentNameInput.value = selectedStudent.parent_name || "";
  parentPhoneInput.value = selectedStudent.parent_phone || "";
  stageSelect.value = selectedStudent.stage_id || "";

  handleStageChange(selectedStudent.stage_id, selectedStudent.track_id);

  hideFormMessage(studentFormMessage);
  hideFormMessage(enrollmentFormMessage);

  await loadStudentEnrollments(selectedStudent.id);

  document.getElementById("studentDetailsPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveStudentData() {
  if (!selectedStudent) return;

  const studentId = studentIdInput.value;
  const fullName = studentNameInput.value.trim();
  const phone = studentPhoneInput.value.trim();
  const governorate = studentGovernorateInput.value.trim();
  const parentName = parentNameInput.value.trim();
  const parentPhone = parentPhoneInput.value.trim();
  const stageId = stageSelect.value || null;
  const trackId = trackSelect.value || null;

  hideFormMessage(studentFormMessage);

  if (!fullName) {
    showFormMessage(studentFormMessage, "من فضلك اكتب اسم الطالب.", "error");
    return;
  }

  const relatedTracks = tracksData.filter((track) => track.stage_id === stageId);

  if (relatedTracks.length > 0 && !trackId) {
    showFormMessage(studentFormMessage, "هذه المرحلة لها مسارات. من فضلك اختر المسار.", "error");
    return;
  }

  setButtonLoading(saveStudentBtn, true, "جاري حفظ البيانات...");

  const { error } = await supabaseClient
    .from("profiles")
    .update({
      full_name: fullName,
      phone: phone || null,
      governorate: governorate || null,
      parent_name: parentName || null,
      parent_phone: parentPhone || null,
      stage_id: stageId,
      track_id: trackId
    })
    .eq("id", studentId)
    .eq("role", "student");

  if (error) {
    console.log("Save student error:", error);
    showFormMessage(studentFormMessage, "حدث خطأ أثناء حفظ بيانات الطالب.", "error");
    setButtonLoading(saveStudentBtn, false, "حفظ بيانات الطالب");
    return;
  }

  showFormMessage(studentFormMessage, "تم حفظ بيانات الطالب بنجاح.", "success");

  const updatedSelectedStudent = {
    ...selectedStudent,
    full_name: fullName,
    phone: phone || null,
    governorate: governorate || null,
    parent_name: parentName || null,
    parent_phone: parentPhone || null,
    stage_id: stageId,
    track_id: trackId
  };

  await loadStudents(studentsPage);
  selectedStudent = studentsData.find((student) => student.id === studentId) || updatedSelectedStudent;

  setButtonLoading(saveStudentBtn, false, "حفظ بيانات الطالب");
}

async function activateCourseForStudent() {
  if (!selectedStudent) return;

  const courseId = courseSelect.value;
  const amount = Number(paymentAmountInput.value || 0);
  const paymentMethod = paymentMethodInput.value;
  const notes = paymentNotesInput.value.trim();

  hideFormMessage(enrollmentFormMessage);

  if (!courseId) {
    showFormMessage(enrollmentFormMessage, "من فضلك اختر الكورس.", "error");
    return;
  }

  setButtonLoading(activateCourseBtn, true, "جاري تفعيل الكورس...");

  const { error: enrollmentError } = await supabaseClient
    .from("course_enrollments")
    .upsert(
      {
        student_id: selectedStudent.id,
        course_id: courseId,
        status: "active",
        progress_percent: 0
      },
      {
        onConflict: "student_id,course_id"
      }
    );

  if (enrollmentError) {
    console.log("Enrollment error:", enrollmentError);
    showFormMessage(enrollmentFormMessage, "حدث خطأ أثناء تفعيل الكورس.", "error");
    setButtonLoading(activateCourseBtn, false, "تفعيل الكورس");
    return;
  }

  const { error: paymentError } = await supabaseClient
    .from("student_payments")
    .insert({
      student_id: selectedStudent.id,
      course_id: courseId,
      amount,
      status: "paid",
      payment_method: paymentMethod,
      notes: notes || null
    });

  if (paymentError) {
    console.log("Payment insert error:", paymentError);
    showFormMessage(enrollmentFormMessage, "تم تفعيل الكورس، لكن حدث خطأ أثناء تسجيل الدفع.", "error");
    setButtonLoading(activateCourseBtn, false, "تفعيل الكورس");
    await loadStudentEnrollments(selectedStudent.id);
    return;
  }

  showFormMessage(enrollmentFormMessage, "تم تفعيل الكورس وتسجيل الدفع بنجاح.", "success");

  enrollmentForm.reset();
  paymentAmountInput.value = 0;

  await loadStudentEnrollments(selectedStudent.id);

  setButtonLoading(activateCourseBtn, false, "تفعيل الكورس");
}

async function loadStudentEnrollments(studentId) {
  studentEnrollmentsList.innerHTML = `<p class="loading-text">جاري تحميل كورسات الطالب...</p>`;

  const { data, error } = await supabaseClient
    .from("course_enrollments")
    .select(`
      id,
      status,
      progress_percent,
      last_opened_at,
      created_at,
      courses (
        id,
        title,
        subject_name,
        thumbnail_url,
        price,
        teachers (
          name
        )
      )
    `)
    .eq("student_id", studentId)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Student enrollments error:", error);
    studentEnrollmentsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الكورسات.</p>`;
    return;
  }

  selectedStudentEnrollments = data || [];
  renderStudentEnrollments();
}

function renderStudentEnrollments() {
  if (selectedStudentEnrollments.length === 0) {
    studentEnrollmentsList.innerHTML = `
      <div class="empty-box small-empty">
        <i class="fa-solid fa-book"></i>
        <h3>لا توجد كورسات مفعلة</h3>
        <p>يمكنك تفعيل كورس للطالب من النموذج بالأعلى.</p>
      </div>
    `;
    return;
  }

  studentEnrollmentsList.innerHTML = "";

  selectedStudentEnrollments.forEach((enrollment) => {
    const course = enrollment.courses;

    if (!course) return;

    const item = document.createElement("div");
    item.className = "enrollment-item";

    item.innerHTML = `
      <img
        src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
        alt="${escapeHtml(course.title || "كورس")}"
        loading="lazy"
        decoding="async"
      >

      <div>
        <h3>${escapeHtml(course.title || "كورس بدون عنوان")}</h3>
        <p>
          ${escapeHtml(course.subject_name || "مادة")} -
          ${escapeHtml(course.teachers?.name || "مدرس غير محدد")}
        </p>

        <div class="student-tags">
          <span>الحالة: ${escapeHtml(enrollment.status || "active")}</span>
          <span>التقدم: ${enrollment.progress_percent || 0}%</span>
        </div>

        <div class="item-actions">
          <a href="course-details.html?id=${course.id}" class="secondary-btn mini-btn">
            عرض الكورس
          </a>

          ${
            enrollment.status === "active"
              ? `<button class="danger-btn mini-btn" type="button" onclick="cancelEnrollment('${enrollment.id}')">إلغاء التفعيل</button>`
              : `<button class="primary-btn mini-btn" type="button" onclick="reactivateEnrollment('${enrollment.id}')">إعادة التفعيل</button>`
          }
        </div>
      </div>
    `;

    studentEnrollmentsList.appendChild(item);
  });
}

window.cancelEnrollment = async function (enrollmentId) {
  const confirmCancel = confirm("هل تريد إلغاء تفعيل هذا الكورس للطالب؟");

  if (!confirmCancel) return;

  const { error } = await supabaseClient
    .from("course_enrollments")
    .update({ status: "cancelled" })
    .eq("id", enrollmentId);

  if (error) {
    console.log("Cancel enrollment error:", error);
    alert("حدث خطأ أثناء إلغاء التفعيل.");
    return;
  }

  await loadStudentEnrollments(selectedStudent.id);
};

window.reactivateEnrollment = async function (enrollmentId) {
  const { error } = await supabaseClient
    .from("course_enrollments")
    .update({ status: "active" })
    .eq("id", enrollmentId);

  if (error) {
    console.log("Reactivate enrollment error:", error);
    alert("حدث خطأ أثناء إعادة التفعيل.");
    return;
  }

  await loadStudentEnrollments(selectedStudent.id);
};

function setButtonLoading(button, isLoading, text) {
  button.disabled = isLoading;

  if (isLoading) {
    button.innerHTML = `
      <span>${text}</span>
      <i class="fa-solid fa-spinner fa-spin"></i>
    `;
  } else if (button === saveStudentBtn) {
    button.innerHTML = `
      <span>${text}</span>
      <i class="fa-solid fa-floppy-disk"></i>
    `;
  } else {
    button.innerHTML = `
      <span>${text}</span>
      <i class="fa-solid fa-circle-check"></i>
    `;
  }
}

function showLoading() {
  pageLoading.classList.remove("hidden");
  pageError.classList.add("hidden");
  pageContent.classList.add("hidden");
}

function hideLoading() {
  pageLoading.classList.add("hidden");
  pageError.classList.add("hidden");
  pageContent.classList.remove("hidden");
}

function showError(message) {
  pageLoading.classList.add("hidden");
  pageContent.classList.add("hidden");

  errorMessage.textContent = message;
  pageError.classList.remove("hidden");
}

function showFormMessage(element, message, type) {
  element.textContent = message;
  element.className = `form-message ${type}`;
  element.classList.remove("hidden");
}

function hideFormMessage(element) {
  element.textContent = "";
  element.className = "form-message hidden";
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}