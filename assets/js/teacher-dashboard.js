const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");

const dashboardSection = document.getElementById("dashboardSection");
const teacherDashboardContent = document.querySelector(".teacher-dashboard-content");

const logoutBtn = document.getElementById("logoutBtn");

const teacherNameEl = document.getElementById("teacherName");
const coursesCountEl = document.getElementById("coursesCount");
const studentsCountEl = document.getElementById("studentsCount");

const teacherCoursesContainer = document.getElementById("teacherCoursesContainer");

const addCourseForm = document.getElementById("addCourseForm");
const courseTitleInput = document.getElementById("courseTitle");
const courseDescriptionInput = document.getElementById("courseDescription");
const courseSubjectInput = document.getElementById("courseSubject");
const courseThumbnailInput = document.getElementById("courseThumbnail");
const coursePriceInput = document.getElementById("coursePrice");
const stageSelect = document.getElementById("stageSelect");
const trackGroup = document.getElementById("trackGroup");
const trackSelect = document.getElementById("trackSelect");
const courseFormMessage = document.getElementById("courseFormMessage");
const addCourseBtn = document.getElementById("addCourseBtn");

const addLessonForm = document.getElementById("addLessonForm");
const lessonCourseSelect = document.getElementById("lessonCourseSelect");
const lessonTitleInput = document.getElementById("lessonTitle");
const lessonDescriptionInput = document.getElementById("lessonDescription");
const lessonYoutubeInput = document.getElementById("lessonYoutube");
const lessonPdfInput = document.getElementById("lessonPdf");
const lessonOrderInput = document.getElementById("lessonOrder");
const lessonFormMessage = document.getElementById("lessonFormMessage");
const addLessonBtn = document.getElementById("addLessonBtn");

let currentUser = null;
let currentProfile = null;
let currentTeacher = null;
let stagesList = [];
let coursesList = [];

document.addEventListener("DOMContentLoaded", async () => {
  await initTeacherDashboard();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

stageSelect.addEventListener("change", async () => {
  const stageId = stageSelect.value;
  const selectedStage = stagesList.find((stage) => stage.id === stageId);

  trackGroup.classList.add("hidden");
  trackSelect.innerHTML = `<option value="">اختر المسار</option>`;
  trackSelect.removeAttribute("required");

  if (!selectedStage) return;

  if (selectedStage.slug === "second-baccalaureate") {
    trackGroup.classList.remove("hidden");
    trackSelect.setAttribute("required", "required");
    await loadTracks(selectedStage.id);
  }
});

addCourseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await addCourse();
});

addLessonForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await addLesson();
});

async function initTeacherDashboard() {
  showLoading();

  const { data: userData, error: userError } = await supabaseClient.auth.getUser();

  if (userError) {
    console.log("Get user error:", userError);
    showError("حدث خطأ أثناء التحقق من تسجيل الدخول.");
    return;
  }

  if (!userData || !userData.user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = userData.user;

  await loadProfile(currentUser.id);
  await loadTeacher(currentUser.id);
  await loadStages();
  await loadTeacherCourses();

  hideLoading();
}

async function loadProfile(userId) {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", userId)
    .single();

  if (error) {
    console.log("Profile error:", error);
    showError("لم نتمكن من قراءة بيانات الحساب من جدول profiles.");
    return;
  }

  if (!data) {
    showError("هذا الحساب غير موجود داخل جدول profiles.");
    return;
  }

  if (data.role !== "teacher") {
    if (data.role === "student") {
      window.location.href = "student-profile.html";
      return;
    }

    if (data.role === "admin") {
      window.location.href = "admin-dashboard.html";
      return;
    }

    showError("هذا الحساب لا يملك صلاحية دخول لوحة تحكم المدرس.");
    return;
  }

  currentProfile = data;
}

async function loadTeacher(userId) {
  const { data, error } = await supabaseClient
    .from("teachers")
    .select("id, name, image_url, whatsapp_number, user_id")
    .eq("user_id", userId)
    .single();

  if (error) {
    console.log("Teacher load error:", error);
    showError("لم يتم ربط هذا الحساب ببيانات مدرس داخل جدول teachers. تأكد من وضع user_id للمدرس.");
    return;
  }

  if (!data) {
    showError("لا توجد بيانات مدرس مرتبطة بهذا الحساب.");
    return;
  }

  currentTeacher = data;
  teacherNameEl.textContent = data.name || currentProfile.full_name || "مدرس";
  document.title = `${data.name || "المدرس"} - لوحة التحكم`;
}

async function loadStages() {
  stageSelect.innerHTML = `<option value="">جاري تحميل المراحل...</option>`;

  const { data, error } = await supabaseClient
    .from("stages")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Stages error:", error);
    stageSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل المراحل</option>`;
    return;
  }

  stagesList = data || [];

  stageSelect.innerHTML = `<option value="">اختر المرحلة</option>`;

  stagesList.forEach((stage) => {
    if (stage.is_coming_soon) return;

    const option = document.createElement("option");
    option.value = stage.id;
    option.textContent = stage.name;
    stageSelect.appendChild(option);
  });
}

async function loadTracks(stageId) {
  trackSelect.innerHTML = `<option value="">جاري تحميل المسارات...</option>`;

  const { data, error } = await supabaseClient
    .from("tracks")
    .select("*")
    .eq("stage_id", stageId)
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Tracks error:", error);
    trackSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل المسارات</option>`;
    return;
  }

  trackSelect.innerHTML = `<option value="">اختر المسار</option>`;

  (data || []).forEach((track) => {
    const option = document.createElement("option");
    option.value = track.id;
    option.textContent = track.name;
    trackSelect.appendChild(option);
  });
}

async function loadTeacherCourses() {
  teacherCoursesContainer.innerHTML = `<p class="loading-text">جاري تحميل الكورسات...</p>`;

  const { data, error } = await supabaseClient
    .from("courses")
    .select(`
      id,
      title,
      description,
      subject_name,
      thumbnail_url,
      price,
      stage_id,
      track_id,
      created_at,
      stages (
        name
      ),
      tracks (
        name
      ),
      course_enrollments (
        id
      )
    `)
    .eq("teacher_id", currentTeacher.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Courses error:", error);
    teacherCoursesContainer.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الكورسات.</p>`;
    return;
  }

  coursesList = data || [];

  renderTeacherCourses(coursesList);
  updateLessonCourseSelect(coursesList);
}

function renderTeacherCourses(courses) {
  coursesCountEl.textContent = courses.length;

  let totalStudents = 0;

  courses.forEach((course) => {
    totalStudents += course.course_enrollments ? course.course_enrollments.length : 0;
  });

  studentsCountEl.textContent = totalStudents;

  if (!courses || courses.length === 0) {
    teacherCoursesContainer.innerHTML = `
      <div class="empty-dashboard-box">
        <i class="fa-solid fa-folder-open"></i>
        <h3>لا توجد كورسات حتى الآن</h3>
        <p>ابدأ بإضافة أول كورس من النموذج الموجود في الصفحة.</p>
      </div>
    `;
    return;
  }

  teacherCoursesContainer.innerHTML = "";

  courses.forEach((course) => {
    const studentsCount = course.course_enrollments ? course.course_enrollments.length : 0;
    const stageName = course.stages?.name || "مرحلة غير محددة";
    const trackName = course.tracks?.name || "";

    const card = document.createElement("div");
    card.className = "teacher-dashboard-course";

    card.innerHTML = `
      <img
        src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
        alt="${escapeHtml(course.title || "كورس")}"
      />

      <div class="teacher-dashboard-course-content">
        <div class="course-small-tags">
          <span>${escapeHtml(course.subject_name || "مادة")}</span>
          <span>${escapeHtml(stageName)}</span>
          ${trackName ? `<span>${escapeHtml(trackName)}</span>` : ""}
        </div>

        <h3>${escapeHtml(course.title || "كورس بدون عنوان")}</h3>

        <p>${escapeHtml(course.description || "لا يوجد وصف متاح.")}</p>

        <div class="teacher-course-meta">
          <strong>${Number(course.price || 0).toFixed(0)} جنيه</strong>
          <span>
            <i class="fa-solid fa-users"></i>
            ${studentsCount} طالب
          </span>
        </div>

        <div class="teacher-course-actions">
        <a href="course-details.html?id=${course.id}" class="secondary-btn small-dashboard-btn">
    عرض الكورس
  </a>

  <a href="teacher-course-manage.html?id=${course.id}" class="primary-btn small-dashboard-btn">
    إدارة الكورس
  </a>
</div>
      </div>
    `;

    teacherCoursesContainer.appendChild(card);
  });
}

function updateLessonCourseSelect(courses) {
  lessonCourseSelect.innerHTML = `<option value="">اختر الكورس</option>`;

  courses.forEach((course) => {
    const option = document.createElement("option");
    option.value = course.id;
    option.textContent = course.title || "كورس بدون عنوان";
    lessonCourseSelect.appendChild(option);
  });
}

window.selectCourseForLesson = function (courseId) {
  lessonCourseSelect.value = courseId;

  document.getElementById("addLesson").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function addCourse() {
  const title = courseTitleInput.value.trim();
  const description = courseDescriptionInput.value.trim();
  const subject = courseSubjectInput.value.trim();
  const thumbnail = courseThumbnailInput.value.trim();
  const price = Number(coursePriceInput.value || 0);
  const stageId = stageSelect.value;
  const trackId = trackSelect.value || null;

  hideFormMessage(courseFormMessage);

  if (!title || !subject || !stageId) {
    showFormMessage(courseFormMessage, "من فضلك اكتب عنوان الكورس والمادة واختر المرحلة.", "error");
    return;
  }

  const selectedStage = stagesList.find((stage) => stage.id === stageId);

  if (selectedStage && selectedStage.slug === "second-baccalaureate" && !trackId) {
    showFormMessage(courseFormMessage, "من فضلك اختر المسار الخاص بتانية بكالوريا.", "error");
    return;
  }

  setButtonLoading(addCourseBtn, true, "جاري إضافة الكورس...");

  const { error } = await supabaseClient
    .from("courses")
    .insert({
      teacher_id: currentTeacher.id,
      title: title,
      description: description,
      subject_name: subject,
      thumbnail_url: thumbnail || null,
      price: price,
      stage_id: stageId,
      track_id: trackId
    });

  if (error) {
    console.log("Add course error:", error);
    showFormMessage(courseFormMessage, "حدث خطأ أثناء إضافة الكورس. راجع RLS أو أعمدة جدول courses.", "error");
    setButtonLoading(addCourseBtn, false, "إضافة الكورس");
    return;
  }

  showFormMessage(courseFormMessage, "تم إضافة الكورس بنجاح.", "success");
  addCourseForm.reset();
  trackGroup.classList.add("hidden");

  await loadTeacherCourses();

  setButtonLoading(addCourseBtn, false, "إضافة الكورس");
}

async function addLesson() {
  const courseId = lessonCourseSelect.value;
  const title = lessonTitleInput.value.trim();
  const description = lessonDescriptionInput.value.trim();
  const youtubeUrl = lessonYoutubeInput.value.trim();
  const pdfUrl = lessonPdfInput.value.trim();
  const sortOrder = Number(lessonOrderInput.value || 1);

  hideFormMessage(lessonFormMessage);

  if (!courseId || !title) {
    showFormMessage(lessonFormMessage, "من فضلك اختر الكورس واكتب عنوان الدرس.", "error");
    return;
  }

  setButtonLoading(addLessonBtn, true, "جاري إضافة الدرس...");

  const { error } = await supabaseClient
    .from("course_lessons")
    .insert({
      course_id: courseId,
      title: title,
      description: description,
      youtube_url: youtubeUrl || null,
      pdf_url: pdfUrl || null,
      sort_order: sortOrder
    });

  if (error) {
    console.log("Add lesson error:", error);
    showFormMessage(lessonFormMessage, "حدث خطأ أثناء إضافة الدرس. راجع جدول course_lessons أو RLS.", "error");
    setButtonLoading(addLessonBtn, false, "إضافة الدرس");
    return;
  }

  showFormMessage(lessonFormMessage, "تم إضافة الدرس بنجاح.", "success");
  addLessonForm.reset();
  lessonOrderInput.value = 1;

  setButtonLoading(addLessonBtn, false, "إضافة الدرس");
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
  teacherDashboardContent.classList.add("hidden");
}

function hideLoading() {
  pageLoading.classList.add("hidden");
  pageError.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  teacherDashboardContent.classList.remove("hidden");
}

function showError(message) {
  pageLoading.classList.add("hidden");
  dashboardSection.classList.add("hidden");
  teacherDashboardContent.classList.add("hidden");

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