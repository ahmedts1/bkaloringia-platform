const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");

const courseDetailsSection = document.getElementById("courseDetailsSection");
const courseLessonsSection = document.getElementById("courseLessons");

const courseThumbnail = document.getElementById("courseThumbnail");
const coursePrice = document.getElementById("coursePrice");
const courseTitle = document.getElementById("courseTitle");
const courseDescription = document.getElementById("courseDescription");
const courseTags = document.getElementById("courseTags");

const teacherMiniCard = document.getElementById("teacherMiniCard");
const teacherImage = document.getElementById("teacherImage");
const teacherName = document.getElementById("teacherName");

const activateCourseBtn = document.getElementById("activateCourseBtn");
const lessonsContainer = document.getElementById("lessonsContainer");
const courseProgressBox = document.getElementById("courseProgressBox");
const courseProgressText = document.getElementById("courseProgressText");
const courseProgressFill = document.getElementById("courseProgressFill");

let platformWhatsapp = "201000000000";
let currentCourse = null;
let currentUser = null;
let currentProfile = null;

let isStudentEnrolled = false;
let isCourseOwnerTeacher = false;
let isAdmin = false;
let canAccessCourse = false;

let lessonsData = [];
let lessonProgressData = [];
let completedLessonIds = new Set();
let currentEnrollment = null;

document.addEventListener("DOMContentLoaded", async () => {
  const courseId = getCourseIdFromUrl();

  if (!courseId) {
    showError("رابط الكورس غير صحيح. برجاء الرجوع للرئيسية واختيار كورس مرة أخرى.");
    return;
  }

  showLoading();

  await Promise.all([
    loadCurrentUser(),
    loadPlatformSettings()
  ]);

  const courseLoaded = await loadCourseDetails(courseId);

  if (!courseLoaded) {
    return;
  }

  await checkCourseAccess(courseId);
  updateActivationButton();

  // Progress must be loaded before lesson cards are rendered so completed-state UI is accurate.
  await loadStudentLessonProgress(courseId);
  await loadCourseLessons(courseId);

  hideLoading();
  void updateLastOpenedCourse();
});

function getCourseIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

async function loadCurrentUser() {
  const { user, profile, error } = await AppAuth.getContext();

  if (error) {
    console.log("Auth context error:", error);
  }

  currentUser = user || null;
  currentProfile = profile || null;
}

async function loadPlatformSettings() {
  const data = await AppCache.remember("platform-settings", 10 * 60 * 1000, async () => {
    const { data, error } = await supabaseClient
      .from("platform_settings")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (error) {
      console.log("Platform settings error:", error);
      return null;
    }

    return data || {};
  });

  if (data?.default_whatsapp) {
    platformWhatsapp = data.default_whatsapp;
  }

  if (data?.platform_whatsapp) {
    platformWhatsapp = data.platform_whatsapp;
  }
}

async function loadCourseDetails(courseId) {
  const { data, error } = await supabaseClient
    .from("courses")
    .select(`
      id,
      title,
      description,
      subject_name,
      thumbnail_url,
      price,
      teacher_id,
      stage_id,
      track_id,
      is_published,
      teachers (
        id,
        name,
        image_url,
        whatsapp_number,
        user_id
      ),
      stages (
        name
      ),
      tracks (
        name
      )
    `)
    .eq("id", courseId)
    .single();

  if (error || !data) {
    console.log("Course details error:", error);
    showError("لم نتمكن من العثور على بيانات هذا الكورس.");
    return false;
  }

  const canViewHiddenCourse =
    currentProfile?.role === "admin" ||
    (
      currentProfile?.role === "teacher" &&
      data.teachers &&
      data.teachers.user_id === currentUser?.id
    );

  if (data.is_published === false && !canViewHiddenCourse) {
    showError("هذا الكورس غير متاح حاليًا.");
    return false;
  }

  currentCourse = data;
  renderCourse(data);

  return true;
}

function renderCourse(course) {
  document.title = `${course.title || "تفاصيل الكورس"} - منصة البكالورينجية`;

  courseThumbnail.src =
    course.thumbnail_url ||
    "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course";

  courseThumbnail.alt = course.title || "صورة الكورس";
  courseThumbnail.loading = "eager";
  courseThumbnail.decoding = "async";

  courseTitle.textContent = course.title || "كورس بدون عنوان";

  courseDescription.textContent =
    course.description || "لا يوجد وصف متاح حاليًا لهذا الكورس.";

  coursePrice.textContent = `${Number(course.price || 0).toFixed(0)} جنيه`;

  const stageName = course.stages?.name || "مرحلة غير محددة";
  const trackName = course.tracks?.name || "";
  const subjectName = course.subject_name || "مادة غير محددة";

  courseTags.innerHTML = `
    <span><i class="fa-solid fa-book"></i> ${escapeHtml(subjectName)}</span>
    <span><i class="fa-solid fa-layer-group"></i> ${escapeHtml(stageName)}</span>
    ${trackName ? `<span><i class="fa-solid fa-route"></i> ${escapeHtml(trackName)}</span>` : ""}
  `;

  const teacher = course.teachers;

  if (teacher) {
    teacherMiniCard.style.display = "flex";

    teacherImage.src =
      teacher.image_url ||
      "https://placehold.co/300x300/e2f3ff/1769aa?text=Teacher";

    teacherImage.alt = teacher.name || "صورة المدرس";
    teacherImage.loading = "lazy";
    teacherImage.decoding = "async";
    teacherName.textContent = teacher.name || "مدرس غير محدد";

    teacherMiniCard.onclick = () => {
      window.location.href = `teacher-profile.html?id=${teacher.id}`;
    };
  } else {
    teacherMiniCard.style.display = "none";
  }

  updateActivationButton();
}

async function checkCourseAccess(courseId) {
  isStudentEnrolled = false;
  isCourseOwnerTeacher = false;
  isAdmin = false;
  canAccessCourse = false;
  currentEnrollment = null;

  if (!currentUser || !currentProfile || !currentCourse) {
    return;
  }

  if (currentProfile.role === "admin") {
    isAdmin = true;
    canAccessCourse = true;
    return;
  }

  if (
    currentProfile.role === "teacher" &&
    currentCourse.teachers &&
    currentCourse.teachers.user_id === currentUser.id
  ) {
    isCourseOwnerTeacher = true;
    canAccessCourse = true;
    return;
  }

  if (currentProfile.role === "student") {
    const { data, error } = await supabaseClient
      .from("course_enrollments")
      .select("id, status, progress_percent, last_opened_at, last_lesson_id")
      .eq("student_id", currentUser.id)
      .eq("course_id", courseId)
      .eq("status", "active")
      .maybeSingle();

    if (error) {
      console.log("Enrollment check error:", error);
      isStudentEnrolled = false;
      canAccessCourse = false;
      return;
    }

    if (data) {
      currentEnrollment = data;
    }

    isStudentEnrolled = Boolean(data);
    canAccessCourse = Boolean(data);
  }
}

async function loadCourseLessons(courseId) {
  lessonsContainer.innerHTML = `<p class="loading-text">جاري تحميل محتويات الكورس...</p>`;

  // Secure metadata path: paid lesson titles remain visible on the course page,
  // while protected video/PDF URLs are only returned for users who can access them.
  const { data: secureData, error: secureError } = await supabaseClient.rpc("get_course_lessons_metadata", {
    p_course_id: courseId
  });

  if (!secureError) {
    lessonsData = (secureData || []).map((lesson) => ({
      id: lesson.id,
      course_id: lesson.course_id,
      title: lesson.title,
      description: lesson.description,
      youtube_url: lesson.youtube_url || null,
      pdf_url: lesson.pdf_url || null,
      sort_order: lesson.sort_order,
      is_free: Boolean(lesson.is_free)
    }));
    renderLessons();
    return;
  }

  const isMissingRpc = String(secureError?.code || "") === "PGRST202" || /get_course_lessons_metadata/i.test(String(secureError?.message || ""));
  if (!isMissingRpc) {
    console.log("Secure course lessons RPC error:", secureError);
  }

  // Backward-compatible fallback before the SQL migration is applied.
  const { data, error } = await supabaseClient
    .from("course_lessons")
    .select("id, course_id, title, description, youtube_url, pdf_url, sort_order, is_free")
    .eq("course_id", courseId)
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Course lessons error:", error);
    lessonsContainer.innerHTML = `
      <div class="empty-lessons-card">
        <i class="fa-solid fa-circle-info"></i>
        <h3>لم يتم تجهيز جدول الدروس بعد</h3>
        <p>تأكد من وجود جدول course_lessons وسياسات القراءة.</p>
      </div>
    `;
    return;
  }

  lessonsData = data || [];
  renderLessons();
}

function renderLessons() {
  if (!lessonsData || lessonsData.length === 0) {
    lessonsContainer.innerHTML = `
      <div class="empty-lessons-card">
        <i class="fa-solid fa-folder-open"></i>
        <h3>لا توجد دروس حاليًا</h3>
        <p>سيتم إضافة محتويات هذا الكورس قريبًا.</p>
      </div>
    `;

    hideProgressBox();
    return;
  }

  lessonsContainer.innerHTML = "";

  renderAccessNotice(lessonsData.length);

  lessonsData.forEach((lesson, index) => {
    renderLessonCard(lesson, index);
  });

  if (currentUser && currentProfile?.role === "student" && canAccessCourse) {
    const totalLessons = lessonsData.length;
    const progressPercent = totalLessons > 0
      ? Math.round((completedLessonIds.size / totalLessons) * 100)
      : 0;

    updateProgressBox(progressPercent);
  }
}

function renderAccessNotice(totalLessons) {
  const notice = document.createElement("div");
  notice.className = "course-access-notice";

  if (isAdmin) {
    notice.innerHTML = `
      <i class="fa-solid fa-user-shield"></i>
      <div>
        <h3>أنت تشاهد كأدمن</h3>
        <p>محتويات الكورس: ${totalLessons} درس. يمكنك فتح كل الفيديوهات والملفات.</p>
      </div>
    `;
  } else if (isCourseOwnerTeacher) {
    notice.innerHTML = `
      <i class="fa-solid fa-chalkboard-user"></i>
      <div>
        <h3>أنت صاحب الكورس</h3>
        <p>محتويات الكورس: ${totalLessons} درس. يمكنك فتح كل الفيديوهات والملفات.</p>
      </div>
    `;
  } else if (isStudentEnrolled) {
    notice.innerHTML = `
      <i class="fa-solid fa-circle-check"></i>
      <div>
        <h3>الكورس مفعل لديك</h3>
        <p>محتويات الكورس: ${totalLessons} درس. يمكنك مشاهدة الفيديوهات وفتح الملفات.</p>
      </div>
    `;
  } else if (currentUser && currentProfile?.role === "student") {
    notice.innerHTML = `
      <i class="fa-solid fa-lock"></i>
      <div>
        <h3>محتويات الكورس ظاهرة لك</h3>
        <p>يمكنك تصفح عناوين الدروس ووصفها، لكن الفيديوهات والملفات تحتاج تفعيل الكورس.</p>
      </div>
    `;
  } else {
    notice.innerHTML = `
      <i class="fa-solid fa-user-lock"></i>
      <div>
        <h3>شاهد محتويات الكورس قبل التسجيل</h3>
        <p>يمكنك تصفح عناوين الدروس ووصفها. لمشاهدة الفيديوهات والملفات، سجل حساب وفعل الكورس.</p>
        <a href="register.html" class="secondary-btn notice-login-btn">إنشاء حساب</a>
      </div>
    `;
  }

  lessonsContainer.appendChild(notice);
}

function renderLessonCard(lesson, index) {
  const canViewLesson = canAccessLesson(lesson);

  const lessonCard = document.createElement("div");
  lessonCard.className = canViewLesson
    ? "lesson-card"
    : "lesson-card locked-lesson-card";

  const freeBadge = lesson.is_free
    ? `<span class="lesson-free-badge">مجاني</span>`
    : "";

  const lockedBadge = !canViewLesson
    ? `<span class="lesson-locked-badge"><i class="fa-solid fa-lock"></i> مقفول</span>`
    : "";

  lessonCard.innerHTML = `
    <div class="lesson-number">
      ${index + 1}
    </div>

    <div class="lesson-content">
      <div class="lesson-title-row">
        <h3>${escapeHtml(lesson.title || "درس بدون عنوان")}</h3>

        <div class="lesson-badges">
          ${freeBadge}
          ${lockedBadge}
        </div>
      </div>

      <p>${escapeHtml(lesson.description || "لا يوجد وصف لهذا الدرس.")}</p>

      <div class="lesson-actions">
        ${renderVideoButton(lesson, canViewLesson)}
        ${renderPdfButton(lesson, canViewLesson)}
        ${renderProgressButton(lesson)}
      </div>
    </div>
  `;

  lessonsContainer.appendChild(lessonCard);
}

function canAccessLesson(lesson) {
  if (lesson.is_free) return true;
  if (isAdmin) return true;
  if (isCourseOwnerTeacher) return true;
  if (isStudentEnrolled) return true;

  return false;
}

function renderVideoButton(lesson, canViewLesson) {
  if (!lesson.youtube_url) {
    return `
      <span class="lesson-action disabled-action">
        <i class="fa-solid fa-video-slash"></i>
        لا يوجد فيديو
      </span>
    `;
  }

  if (!canViewLesson) {
    return `
      <span class="lesson-action locked-action">
        <i class="fa-solid fa-lock"></i>
        الفيديو متاح بعد التفعيل
      </span>
    `;
  }

 return `
  <a href="lesson-view.html?id=${lesson.id}" class="lesson-action video-action">
    <i class="fa-brands fa-youtube"></i>
    مشاهدة الفيديو
  </a>
`;
}

function renderPdfButton(lesson, canViewLesson) {
  if (!lesson.pdf_url) {
    return `
      <span class="lesson-action disabled-action">
        <i class="fa-regular fa-file"></i>
        لا يوجد ملف
      </span>
    `;
  }

  if (!canViewLesson) {
    return `
      <span class="lesson-action locked-action">
        <i class="fa-solid fa-lock"></i>
        الملف متاح بعد التفعيل
      </span>
    `;
  }

  return `
    <a href="${safeUrl(lesson.pdf_url)}" target="_blank" class="lesson-action pdf-action">
      <i class="fa-solid fa-file-pdf"></i>
      فتح الملف
    </a>
  `;
}

function getActivationWhatsappNumber() {
  const teacherWhatsapp = currentCourse?.teachers?.whatsapp_number;

  if (teacherWhatsapp && String(teacherWhatsapp).trim() !== "") {
    return teacherWhatsapp;
  }

  return platformWhatsapp || "";
}

function buildActivationMessage() {
  const courseUrl = window.location.href;

  const isLoggedStudent = currentUser && currentProfile?.role === "student";

  const studentName = isLoggedStudent
    ? currentProfile?.full_name || "غير مسجل"
    : "زائر غير مسجل";

  const studentPhone = isLoggedStudent
    ? currentProfile?.phone || "غير مسجل"
    : "زائر غير مسجل";

  const parentName = isLoggedStudent
    ? currentProfile?.parent_name || "غير مسجل"
    : "زائر غير مسجل";

  const parentPhone = isLoggedStudent
    ? currentProfile?.parent_phone || "غير مسجل"
    : "زائر غير مسجل";

  const governorate = isLoggedStudent
    ? currentProfile?.governorate || "غير مسجلة"
    : "زائر غير مسجل";

  const studentStatus = isLoggedStudent
    ? "طالب مسجل على المنصة"
    : "زائر غير مسجل على المنصة";

  const courseTitle = currentCourse?.title || "كورس غير محدد";
  const subjectName = currentCourse?.subject_name || "مادة غير محددة";
  const teacherName = currentCourse?.teachers?.name || "مدرس غير محدد";
  const coursePrice = Number(currentCourse?.price || 0).toFixed(0);

  const message = `
السلام عليكم، أريد تفعيل كورس من منصة البكالورينجية.

حالة الطالب:
${studentStatus}

بيانات الطالب:
الاسم: ${studentName}
رقم الطالب: ${studentPhone}
ولي الأمر: ${parentName}
رقم ولي الأمر: ${parentPhone}
المحافظة: ${governorate}

بيانات الكورس:
اسم الكورس: ${courseTitle}
المادة: ${subjectName}
المدرس: ${teacherName}
السعر: ${coursePrice} جنيه
رابط الكورس: ${courseUrl}

تم إرسال الطلب من صفحة الكورس.
  `.trim();

  return message;
}

function updateActivationButton() {
  if (!activateCourseBtn || !currentCourse) return;

  const whatsappNumber = getActivationWhatsappNumber();

  if (!whatsappNumber) {
    activateCourseBtn.href = "#";
    activateCourseBtn.removeAttribute("target");

    activateCourseBtn.onclick = (event) => {
      event.preventDefault();
      alert("رقم واتساب التفعيل غير متوفر حاليًا.");
    };

    return;
  }

  const whatsappMessage = buildActivationMessage();

  activateCourseBtn.href = buildWhatsappLink(whatsappNumber, whatsappMessage);
  activateCourseBtn.target = "_blank";
  activateCourseBtn.rel = "noopener noreferrer";
  activateCourseBtn.onclick = null;
}

function buildWhatsappLink(phone, message) {
  const cleanPhone = String(phone || "").replace(/\D/g, "");
  const encodedMessage = encodeURIComponent(message);

  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}

function safeUrl(url) {
  if (!url || url === "#") return "#";
  return url;
}

function showLoading() {
  pageLoading.classList.remove("hidden");
  pageError.classList.add("hidden");
  courseDetailsSection.classList.add("hidden");
  courseLessonsSection.classList.add("hidden");
}

function hideLoading() {
  pageLoading.classList.add("hidden");
  pageError.classList.add("hidden");
  courseDetailsSection.classList.remove("hidden");
  courseLessonsSection.classList.remove("hidden");
}

function showError(message) {
  pageLoading.classList.add("hidden");
  courseDetailsSection.classList.add("hidden");
  courseLessonsSection.classList.add("hidden");

  errorMessage.textContent = message;
  pageError.classList.remove("hidden");
}

async function loadStudentLessonProgress(courseId) {
  lessonProgressData = [];
  completedLessonIds = new Set();

  if (!currentUser || currentProfile?.role !== "student") {
    hideProgressBox();
    return;
  }

  if (!canAccessCourse) {
    hideProgressBox();
    return;
  }

  const { data, error } = await supabaseClient
    .from("lesson_progress")
    .select("id, lesson_id, completed_at")
    .eq("student_id", currentUser.id)
    .eq("course_id", courseId);

  if (error) {
    console.log("Lesson progress error:", error);
    hideProgressBox();
    return;
  }

  lessonProgressData = data || [];
  completedLessonIds = new Set(lessonProgressData.map((item) => item.lesson_id));
}

function renderProgressButton(lesson) {
  if (!currentUser || currentProfile?.role !== "student") {
    return "";
  }

  if (!canAccessCourse) {
    return "";
  }

  const isCompleted = completedLessonIds.has(lesson.id);

  if (isCompleted) {
    return `
      <button class="lesson-progress-btn completed" type="button" disabled>
        <i class="fa-solid fa-check"></i>
        تم مشاهدة الدرس
      </button>
    `;
  }

  return `
    <button class="lesson-progress-btn" type="button" onclick="markLessonCompleted('${lesson.id}')">
      <i class="fa-regular fa-circle-check"></i>
      تم مشاهدة الدرس
    </button>
  `;
}

window.markLessonCompleted = async function (lessonId) {
  if (!currentUser || currentProfile?.role !== "student") {
    alert("يجب تسجيل الدخول كطالب.");
    return;
  }

  if (!canAccessCourse) {
    alert("يجب الاشتراك في الكورس أولًا.");
    return;
  }

  const { data: rpcData, error: rpcError } = await supabaseClient.rpc("mark_lesson_completed", {
    p_course_id: currentCourse.id,
    p_lesson_id: lessonId
  });

  if (!rpcError) {
    completedLessonIds.add(lessonId);
    const progressPercent = Number(rpcData?.progress_percent ?? rpcData?.[0]?.progress_percent);
    if (Number.isFinite(progressPercent)) updateProgressBox(progressPercent);
    renderLessons();
    return;
  }

  // Backward-compatible fallback until the optional Supabase migration is applied.
  const isMissingRpc = String(rpcError?.code || "") === "PGRST202" || /mark_lesson_completed/i.test(String(rpcError?.message || ""));
  if (!isMissingRpc) {
    console.log("Mark lesson RPC error:", rpcError);
  }

  const { error } = await supabaseClient
    .from("lesson_progress")
    .upsert(
      {
        student_id: currentUser.id,
        course_id: currentCourse.id,
        lesson_id: lessonId,
        completed_at: new Date().toISOString()
      },
      {
        onConflict: "student_id,lesson_id"
      }
    );

  if (error) {
    console.log("Mark lesson completed error:", error);
    alert("حدث خطأ أثناء حفظ تقدمك.");
    return;
  }

  completedLessonIds.add(lessonId);

  await Promise.all([
    updateLastOpenedLesson(lessonId),
    updateCourseProgressPercent()
  ]);

  renderLessons();
};

async function updateCourseProgressPercent() {
  const totalLessons = lessonsData.length;
  const completedCount = completedLessonIds.size;

  const progressPercent = totalLessons > 0
    ? Math.round((completedCount / totalLessons) * 100)
    : 0;

  updateProgressBox(progressPercent);

  const { error } = await supabaseClient
    .from("course_enrollments")
    .update({
      progress_percent: progressPercent
    })
    .eq("student_id", currentUser.id)
    .eq("course_id", currentCourse.id)
    .eq("status", "active");

  if (error) {
    console.log("Update enrollment progress error:", error);
  }
}

function updateProgressBox(progressPercent) {
  if (!currentUser || currentProfile?.role !== "student" || !canAccessCourse) {
    hideProgressBox();
    return;
  }

  if (!courseProgressBox || !courseProgressText || !courseProgressFill) return;

  courseProgressBox.classList.remove("hidden");
  courseProgressText.textContent = `${progressPercent}%`;
  courseProgressFill.style.width = `${progressPercent}%`;
}

function hideProgressBox() {
  if (!courseProgressBox) return;

  courseProgressBox.classList.add("hidden");
}

async function updateLastOpenedCourse() {
  if (!currentUser || currentProfile?.role !== "student") {
    return;
  }

  if (!currentCourse || !canAccessCourse) {
    return;
  }

  const { error } = await supabaseClient
    .from("course_enrollments")
    .update({
      last_opened_at: new Date().toISOString()
    })
    .eq("student_id", currentUser.id)
    .eq("course_id", currentCourse.id)
    .eq("status", "active");

  if (error) {
    console.log("Update last opened course error:", error);
  }
}

async function updateLastOpenedLesson(lessonId) {
  if (!currentUser || currentProfile?.role !== "student") {
    return;
  }

  if (!currentCourse || !canAccessCourse) {
    return;
  }

  const { error } = await supabaseClient
    .from("course_enrollments")
    .update({
      last_opened_at: new Date().toISOString(),
      last_lesson_id: lessonId
    })
    .eq("student_id", currentUser.id)
    .eq("course_id", currentCourse.id)
    .eq("status", "active");

  if (error) {
    console.log("Update last opened lesson error:", error);
  }
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}