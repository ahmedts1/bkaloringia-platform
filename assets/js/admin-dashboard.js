const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const dashboardSection = document.getElementById("dashboardSection");
const adminContent = document.getElementById("adminContent");

const logoutBtn = document.getElementById("logoutBtn");

const adminName = document.getElementById("adminName");
const studentsCount = document.getElementById("studentsCount");
const teachersCount = document.getElementById("teachersCount");
const coursesCount = document.getElementById("coursesCount");
const enrollmentsCount = document.getElementById("enrollmentsCount");

const addTeacherForm = document.getElementById("addTeacherForm");
const teacherNameInput = document.getElementById("teacherNameInput");
const teacherImageInput = document.getElementById("teacherImageInput");
const teacherWhatsappInput = document.getElementById("teacherWhatsappInput");
const teacherFormMessage = document.getElementById("teacherFormMessage");
const addTeacherBtn = document.getElementById("addTeacherBtn");

const teachersList = document.getElementById("teachersList");
const coursesList = document.getElementById("coursesList");
const studentsList = document.getElementById("studentsList");

const activateCourseForm = document.getElementById("activateCourseForm");
const studentSelect = document.getElementById("studentSelect");
const studentActivationSearch = document.getElementById("studentActivationSearch");
const courseSelect = document.getElementById("courseSelect");
const courseActivationSearch = document.getElementById("courseActivationSearch");
const paymentAmount = document.getElementById("paymentAmount");
const paymentNotes = document.getElementById("paymentNotes");
const activateFormMessage = document.getElementById("activateFormMessage");
const activateCourseBtn = document.getElementById("activateCourseBtn");

const settingsForm = document.getElementById("settingsForm");
const platformNameInput = document.getElementById("platformNameInput");
const platformDescriptionInput = document.getElementById("platformDescriptionInput");
const defaultWhatsappInput = document.getElementById("defaultWhatsappInput");
const facebookInput = document.getElementById("facebookInput");
const instagramInput = document.getElementById("instagramInput");
const tiktokInput = document.getElementById("tiktokInput");
const youtubeInput = document.getElementById("youtubeInput");
const settingsFormMessage = document.getElementById("settingsFormMessage");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");

let currentUser = null;
let currentProfile = null;

let studentsData = [];
let teachersData = [];
let coursesData = [];
let settingsRowId = null;
let studentSearchTimer = null;
let courseSearchTimer = null;

document.addEventListener("DOMContentLoaded", async () => {
  await initAdminDashboard();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

addTeacherForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await addTeacher();
});

activateCourseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await activateCourseForStudent();
});

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await savePlatformSettings();
});

if (studentActivationSearch) {
  studentActivationSearch.addEventListener("input", () => {
    clearTimeout(studentSearchTimer);
    studentSearchTimer = setTimeout(() => {
      void searchStudentsForActivation(studentActivationSearch.value);
    }, 300);
  });
}

if (courseActivationSearch) {
  courseActivationSearch.addEventListener("input", () => {
    clearTimeout(courseSearchTimer);
    courseSearchTimer = setTimeout(() => {
      void searchCoursesForActivation(courseActivationSearch.value);
    }, 300);
  });
}

async function initAdminDashboard() {
  showLoading();

  const context = await window.AppAuth.getContext();
  if (!context?.user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = context.user;
  currentProfile = context.profile;
  if (!loadAdminProfile()) return;

  await loadAllData();
  hideLoading();
}

function loadAdminProfile() {
  const data = currentProfile;
  if (!data) {
    showError("لم نتمكن من قراءة بيانات الأدمن من جدول profiles.");
    return false;
  }

  if (data.role !== "admin") {
    if (data.role === "student") {
      window.location.href = "student-profile.html";
      return false;
    }
    if (data.role === "teacher") {
      window.location.href = "teacher-dashboard.html";
      return false;
    }
    showError("هذا الحساب لا يملك صلاحية دخول لوحة تحكم الأدمن.");
    return false;
  }

  adminName.textContent = data.full_name || "أدمن";
  return true;
}

async function loadAllData() {
  await Promise.all([
    loadStudents(),
    loadTeachers(),
    loadCourses(),
    loadEnrollmentsCount(),
    loadPlatformSettings()
  ]);
}

async function loadStudents() {
  studentsList.innerHTML = `<p class="loading-text">جاري تحميل الطلاب...</p>`;
  studentSelect.innerHTML = `<option value="">جاري تحميل الطلاب...</option>`;

  const [listResult, countResult] = await Promise.all([
    supabaseClient
      .from("profiles")
      .select(`
        id,
        full_name,
        email,
        phone,
        governorate,
        role,
        stage_id,
        track_id,
        created_at,
        stages (name),
        tracks (name)
      `)
      .eq("role", "student")
      .order("created_at", { ascending: false })
      .limit(12),
    supabaseClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "student")
  ]);

  if (listResult.error || countResult.error) {
    console.log("Students error:", listResult.error || countResult.error);
    studentsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الطلاب.</p>`;
    studentSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل الطلاب</option>`;
    return;
  }

  studentsData = listResult.data || [];
  studentsCount.textContent = Number(countResult.count || 0);
  renderStudents();
  await searchStudentsForActivation("");
}

function renderStudents() {
  if (studentsData.length === 0) {
    studentsList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-user-graduate"></i>
        <h3>لا يوجد طلاب حتى الآن</h3>
        <p>عند تسجيل الطلاب في المنصة سيظهرون هنا.</p>
      </div>
    `;
    return;
  }

  studentsList.innerHTML = "";

  studentsData.forEach((student) => {
    const item = document.createElement("div");
    item.className = "admin-list-item";
    item.innerHTML = `
      <div class="admin-item-main">
        <div class="admin-avatar"><i class="fa-solid fa-user-graduate"></i></div>
        <div>
          <h3>${escapeHtml(student.full_name || "طالب بدون اسم")}</h3>
          <p>${escapeHtml(student.email || "-")}</p>
        </div>
      </div>
      <div class="admin-item-meta">
        <span>${escapeHtml(student.phone || "-")}</span>
        <span>${escapeHtml(student.stages?.name || "مرحلة غير محددة")}</span>
        <span>${escapeHtml(student.tracks?.name || "لا يوجد مسار")}</span>
      </div>
    `;
    studentsList.appendChild(item);
  });
}

async function searchStudentsForActivation(rawTerm) {
  const term = sanitizeSearchTerm(rawTerm);
  studentSelect.innerHTML = `<option value="">جاري البحث...</option>`;

  let query = supabaseClient
    .from("profiles")
    .select("id, full_name, email, phone")
    .eq("role", "student")
    .order("created_at", { ascending: false })
    .limit(50);

  if (term) {
    query = query.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`);
  }

  const { data, error } = await query;
  if (error) {
    console.log("Student activation search error:", error);
    studentSelect.innerHTML = `<option value="">تعذر البحث عن الطلاب</option>`;
    return;
  }

  studentSelect.innerHTML = `<option value="">اختر الطالب</option>`;
  (data || []).forEach((student) => {
    const option = document.createElement("option");
    option.value = student.id;
    option.textContent = `${student.full_name || "طالب"} - ${student.phone || student.email || ""}`;
    studentSelect.appendChild(option);
  });
}

async function loadTeachers() {
  teachersList.innerHTML = `<p class="loading-text">جاري تحميل المدرسين...</p>`;

  const [listResult, countResult] = await Promise.all([
    supabaseClient
      .from("teachers")
      .select(`
        id,
        name,
        image_url,
        whatsapp_number,
        user_id,
        teacher_subjects (subject_name)
      `)
      .order("created_at", { ascending: false })
      .limit(20),
    supabaseClient
      .from("teachers")
      .select("id", { count: "exact", head: true })
  ]);

  if (listResult.error || countResult.error) {
    console.log("Teachers error:", listResult.error || countResult.error);
    teachersList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المدرسين.</p>`;
    return;
  }

  teachersData = listResult.data || [];
  teachersCount.textContent = Number(countResult.count || 0);
  renderTeachers();
}

function renderTeachers() {
  if (teachersData.length === 0) {
    teachersList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-chalkboard-user"></i>
        <h3>لا يوجد مدرسين حتى الآن</h3>
        <p>ابدأ بإضافة مدرس من النموذج الموجود بالأعلى.</p>
      </div>
    `;
    return;
  }

  teachersList.innerHTML = "";

  teachersData.forEach((teacher) => {
    const subjects = teacher.teacher_subjects || [];
    const subjectText = subjects.length
      ? subjects.map((item) => item.subject_name).join(" - ")
      : "لم يتم تحديد مواد";

    const item = document.createElement("div");
    item.className = "admin-list-item";

    item.innerHTML = `
      <div class="admin-item-main">
        <img
          class="admin-teacher-img"
          src="${teacher.image_url || "https://placehold.co/300x300/e2f3ff/1769aa?text=Teacher"}"
          alt="${escapeHtml(teacher.name || "مدرس")}"
          loading="lazy"
          decoding="async"
        />

        <div>
          <h3>${escapeHtml(teacher.name || "مدرس بدون اسم")}</h3>
          <p>${escapeHtml(subjectText)}</p>
        </div>
      </div>

      <div class="admin-item-meta">
        <span>${escapeHtml(teacher.whatsapp_number || "لا يوجد واتساب")}</span>
        <span>${teacher.user_id ? "مرتبط بحساب" : "غير مرتبط بحساب"}</span>
      </div>
    `;

    teachersList.appendChild(item);
  });
}

async function addTeacher() {
  const name = teacherNameInput.value.trim();
  const imageUrl = teacherImageInput.value.trim();
  const whatsappNumber = teacherWhatsappInput.value.trim();

  hideFormMessage(teacherFormMessage);

  if (!name) {
    showFormMessage(teacherFormMessage, "من فضلك اكتب اسم المدرس.", "error");
    return;
  }

  setButtonLoading(addTeacherBtn, true, "جاري إضافة المدرس...");

  const { error } = await supabaseClient
    .from("teachers")
    .insert({
      name: name,
      image_url: imageUrl || null,
      whatsapp_number: whatsappNumber || null
    });

  if (error) {
    console.log("Add teacher error:", error);
    showFormMessage(teacherFormMessage, "حدث خطأ أثناء إضافة المدرس. راجع RLS أو أعمدة جدول teachers.", "error");
    setButtonLoading(addTeacherBtn, false, "إضافة مدرس");
    return;
  }

  showFormMessage(teacherFormMessage, "تم إضافة المدرس بنجاح.", "success");
  addTeacherForm.reset();

  await loadTeachers();

  setButtonLoading(addTeacherBtn, false, "إضافة مدرس");
}

async function loadCourses() {
  coursesList.innerHTML = `<p class="loading-text">جاري تحميل الكورسات...</p>`;
  courseSelect.innerHTML = `<option value="">جاري تحميل الكورسات...</option>`;

  const [listResult, countResult] = await Promise.all([
    supabaseClient
      .from("courses")
      .select(`
        id,
        title,
        description,
        subject_name,
        price,
        thumbnail_url,
        is_featured,
        featured_order,
        teachers (name),
        stages (name),
        tracks (name)
      `)
      .order("created_at", { ascending: false })
      .limit(12),
    supabaseClient
      .from("courses")
      .select("id", { count: "exact", head: true })
  ]);

  if (listResult.error || countResult.error) {
    console.log("Courses error:", listResult.error || countResult.error);
    coursesList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الكورسات.</p>`;
    courseSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل الكورسات</option>`;
    return;
  }

  coursesData = listResult.data || [];
  coursesCount.textContent = Number(countResult.count || 0);
  renderCourses();
  await searchCoursesForActivation("");
}

function renderCourses() {
  if (coursesData.length === 0) {
    coursesList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-book-open"></i>
        <h3>لا توجد كورسات حتى الآن</h3>
        <p>الكورسات التي يضيفها المدرسون ستظهر هنا.</p>
      </div>
    `;
    return;
  }

  coursesList.innerHTML = "";
  coursesData.forEach((course) => {
    const item = document.createElement("div");
    item.className = "admin-course-item";
    item.innerHTML = `
      <img
        src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
        alt="${escapeHtml(course.title || "كورس")}"
        loading="lazy"
        decoding="async"
      />
      <div class="admin-course-content">
        <div class="admin-course-tags">
          <span>${escapeHtml(course.subject_name || "مادة")}</span>
          <span>${escapeHtml(course.stages?.name || "مرحلة غير محددة")}</span>
          ${course.tracks?.name ? `<span>${escapeHtml(course.tracks.name)}</span>` : ""}
        </div>
        <h3>${escapeHtml(course.title || "كورس بدون عنوان")}</h3>
        <p>المدرس: ${escapeHtml(course.teachers?.name || "غير محدد")}</p>
        <div class="admin-course-bottom">
          <strong>${Number(course.price || 0).toFixed(0)} جنيه</strong>
          <div class="admin-course-actions">
            <a href="course-details.html?id=${course.id}" class="secondary-btn mini-btn">عرض</a>
            <button type="button" class="primary-btn mini-btn" onclick="toggleFeaturedCourse('${course.id}', ${course.is_featured ? "false" : "true"})">
              ${course.is_featured ? "إلغاء التمييز" : "تمييز"}
            </button>
          </div>
        </div>
      </div>
    `;
    coursesList.appendChild(item);
  });
}

async function searchCoursesForActivation(rawTerm) {
  const term = sanitizeSearchTerm(rawTerm);
  courseSelect.innerHTML = `<option value="">جاري البحث...</option>`;

  let query = supabaseClient
    .from("courses")
    .select("id, title, subject_name, price, teachers(name)")
    .order("created_at", { ascending: false })
    .limit(50);

  if (term) {
    query = query.or(`title.ilike.%${term}%,subject_name.ilike.%${term}%`);
  }

  const { data, error } = await query;
  if (error) {
    console.log("Course activation search error:", error);
    courseSelect.innerHTML = `<option value="">تعذر البحث عن الكورسات</option>`;
    return;
  }

  courseSelect.innerHTML = `<option value="">اختر الكورس</option>`;
  (data || []).forEach((course) => {
    const option = document.createElement("option");
    option.value = course.id;
    option.textContent = `${course.title || "كورس"} - ${course.teachers?.name || course.subject_name || ""}`;
    option.dataset.price = course.price || 0;
    courseSelect.appendChild(option);
  });
}

courseSelect.addEventListener("change", () => {
  const selectedOption = courseSelect.options[courseSelect.selectedIndex];

  if (selectedOption && selectedOption.dataset.price) {
    paymentAmount.value = selectedOption.dataset.price;
  }
});

window.toggleFeaturedCourse = async function (courseId, newValue) {
  const featuredOrder = newValue ? 1 : null;

  const { error } = await supabaseClient
    .from("courses")
    .update({
      is_featured: newValue,
      featured_order: featuredOrder
    })
    .eq("id", courseId);

  if (error) {
    alert("حدث خطأ أثناء تحديث حالة الكورس المميز.");
    console.log("Featured update error:", error);
    return;
  }

  await loadCourses();
};

async function loadEnrollmentsCount() {
  const { count, error } = await supabaseClient
    .from("course_enrollments")
    .select("*", { count: "exact", head: true });

  if (error) {
    console.log("Enrollments count error:", error);
    enrollmentsCount.textContent = "0";
    return;
  }

  enrollmentsCount.textContent = count || 0;
}

async function activateCourseForStudent() {
  const studentId = studentSelect.value;
  const courseId = courseSelect.value;
  const amount = Number(paymentAmount.value || 0);
  const notes = paymentNotes.value.trim();

  hideFormMessage(activateFormMessage);

  if (!studentId || !courseId) {
    showFormMessage(activateFormMessage, "من فضلك اختر الطالب والكورس.", "error");
    return;
  }

  setButtonLoading(activateCourseBtn, true, "جاري تفعيل الكورس...");

  const { error: enrollmentError } = await supabaseClient
    .from("course_enrollments")
    .upsert({
      student_id: studentId,
      course_id: courseId,
      status: "active",
      progress_percent: 0
    }, {
      onConflict: "student_id,course_id"
    });

  if (enrollmentError) {
    console.log("Enrollment error:", enrollmentError);
    showFormMessage(activateFormMessage, "حدث خطأ أثناء تفعيل الكورس. راجع RLS أو جدول course_enrollments.", "error");
    setButtonLoading(activateCourseBtn, false, "تفعيل الكورس");
    return;
  }

  const { error: paymentError } = await supabaseClient
    .from("student_payments")
    .insert({
      student_id: studentId,
      course_id: courseId,
      amount: amount,
      status: "paid",
      payment_method: "whatsapp",
      notes: notes || null
    });

  if (paymentError) {
    console.log("Payment error:", paymentError);
    showFormMessage(
      activateFormMessage,
      "تم تفعيل الكورس، لكن حدث خطأ أثناء تسجيل الدفع.",
      "error"
    );
    setButtonLoading(activateCourseBtn, false, "تفعيل الكورس");
    return;
  }

  showFormMessage(activateFormMessage, "تم تفعيل الكورس وتسجيل الدفع بنجاح.", "success");
  activateCourseForm.reset();
  await Promise.all([
    searchStudentsForActivation(""),
    searchCoursesForActivation(""),
    loadEnrollmentsCount()
  ]);

  setButtonLoading(activateCourseBtn, false, "تفعيل الكورس");
}

async function loadPlatformSettings() {
  const { data, error } = await supabaseClient
    .from("platform_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) {
    console.log("Settings load error:", error);
    return;
  }

  if (!data) return;

  settingsRowId = data.id;

  platformNameInput.value = data.platform_name || "";
  platformDescriptionInput.value = data.short_description || "";
  defaultWhatsappInput.value = data.default_whatsapp || "";
  facebookInput.value = data.facebook_url || "";
  instagramInput.value = data.instagram_url || "";
  tiktokInput.value = data.tiktok_url || "";
  youtubeInput.value = data.youtube_url || "";
}

async function savePlatformSettings() {
  hideFormMessage(settingsFormMessage);
  setButtonLoading(saveSettingsBtn, true, "جاري الحفظ...");

  const payload = {
    platform_name: platformNameInput.value.trim() || "منصة البكالورينجية",
    short_description: platformDescriptionInput.value.trim() || null,
    default_whatsapp: defaultWhatsappInput.value.trim() || null,
    facebook_url: facebookInput.value.trim() || null,
    instagram_url: instagramInput.value.trim() || null,
    tiktok_url: tiktokInput.value.trim() || null,
    youtube_url: youtubeInput.value.trim() || null
  };

  let result;

  if (settingsRowId) {
    result = await supabaseClient
      .from("platform_settings")
      .update(payload)
      .eq("id", settingsRowId);
  } else {
    result = await supabaseClient
      .from("platform_settings")
      .insert(payload)
      .select("id")
      .single();
  }

  if (result.error) {
    console.log("Settings save error:", result.error);
    showFormMessage(settingsFormMessage, "حدث خطأ أثناء حفظ الإعدادات.", "error");
    setButtonLoading(saveSettingsBtn, false, "حفظ الإعدادات");
    return;
  }

  if (result.data && result.data.id) {
    settingsRowId = result.data.id;
  }

  showFormMessage(settingsFormMessage, "تم حفظ إعدادات المنصة بنجاح.", "success");
  setButtonLoading(saveSettingsBtn, false, "حفظ الإعدادات");
}

function sanitizeSearchTerm(value) {
  return String(value || "")
    .replace(/[,%()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function setButtonLoading(button, isLoading, text) {
  button.disabled = isLoading;

  if (isLoading) {
    button.innerHTML = `
      <span>${text}</span>
      <i class="fa-solid fa-spinner fa-spin"></i>
    `;
  } else {
    button.innerHTML = `
      <span>${text}</span>
      <i class="fa-solid fa-arrow-left"></i>
    `;
  }
}

function showLoading() {
  pageLoading.classList.remove("hidden");
  pageError.classList.add("hidden");
  dashboardSection.classList.add("hidden");
  adminContent.classList.add("hidden");
}

function hideLoading() {
  pageLoading.classList.add("hidden");
  pageError.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  adminContent.classList.remove("hidden");
}

function showError(message) {
  pageLoading.classList.add("hidden");
  dashboardSection.classList.add("hidden");
  adminContent.classList.add("hidden");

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