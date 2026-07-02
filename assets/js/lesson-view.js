const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const lessonViewSection = document.getElementById("lessonViewSection");

const courseSubject = document.getElementById("courseSubject");
const lessonTitle = document.getElementById("lessonTitle");
const lessonDescription = document.getElementById("lessonDescription");
const backToCourseBtn = document.getElementById("backToCourseBtn");
const videoFrame = document.getElementById("videoFrame");
const markCompletedBtn = document.getElementById("markCompletedBtn");
const openPdfBtn = document.getElementById("openPdfBtn");

let currentUser = null;
let currentProfile = null;
let currentLesson = null;
let currentCourse = null;
let canAccessLesson = false;

document.addEventListener("DOMContentLoaded", async () => {
  await initLessonPage();
});

markCompletedBtn.addEventListener("click", async () => {
  await markLessonCompleted();
});

async function initLessonPage() {
  try {
    const lessonId = getLessonIdFromUrl();

    if (!lessonId) {
      showError("رابط الدرس غير صحيح.");
      return;
    }

    showLoading();

    await loadCurrentUser();

    const lessonLoaded = await loadLesson(lessonId);

    if (!lessonLoaded) {
      return;
    }

    await checkAccess();

    if (!canAccessLesson) {
      showError("هذا الدرس غير متاح لك حاليًا. يجب تفعيل الكورس أولًا.");
      return;
    }

    renderLesson();

    hideLoading();
  } catch (error) {
    console.log("Lesson page fatal error:", error);
    showError("حدث خطأ أثناء تحميل صفحة الدرس.");
  }
}
function getLessonIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

async function loadCurrentUser() {
  const { data, error } = await supabaseClient.auth.getUser();

  if (error || !data?.user) {
    currentUser = null;
    currentProfile = null;
    return;
  }

  currentUser = data.user;

  const { data: profileData, error: profileError } = await supabaseClient
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", currentUser.id)
    .maybeSingle();

  if (profileError || !profileData) {
    currentProfile = null;
    return;
  }

  currentProfile = profileData;
}

async function loadLesson(lessonId) {
  const { data, error } = await supabaseClient
    .from("course_lessons")
    .select(`
      id,
      course_id,
      title,
      description,
      youtube_url,
      pdf_url,
      sort_order,
      is_free,
      courses (
        id,
        title,
        subject_name,
        teacher_id,
        is_published,
        teachers (
          id,
          user_id,
          name
        )
      )
    `)
    .eq("id", lessonId)
    .single();

  if (error || !data) {
    console.log("Lesson load error:", error);
    showError("لم نتمكن من العثور على هذا الدرس.");
    return false;
  }

  currentLesson = data;
  currentCourse = data.courses;

  if (!currentCourse) {
    showError("هذا الدرس غير مرتبط بكورس صحيح.");
    return false;
  }

  return true;
}

async function checkAccess() {
  canAccessLesson = false;

  if (!currentLesson || !currentCourse) {
    return;
  }

  if (currentLesson.is_free) {
    canAccessLesson = true;
    return;
  }

  if (!currentUser || !currentProfile) {
    canAccessLesson = false;
    return;
  }

  if (currentProfile.role === "admin") {
    canAccessLesson = true;
    return;
  }

  if (
    currentProfile.role === "teacher" &&
    currentCourse.teachers &&
    currentCourse.teachers.user_id === currentUser.id
  ) {
    canAccessLesson = true;
    return;
  }

  if (currentProfile.role === "student") {
    const { data, error } = await supabaseClient
      .from("course_enrollments")
      .select("id, status")
      .eq("student_id", currentUser.id)
      .eq("course_id", currentCourse.id)
      .eq("status", "active")
      .maybeSingle();

    if (error) {
      console.log("Enrollment access error:", error);
      canAccessLesson = false;
      return;
    }

    canAccessLesson = Boolean(data);
  }
}

function renderLesson() {
  document.title = `${currentLesson.title || "مشاهدة الدرس"} - منصة البكالورينجية`;

  courseSubject.textContent = currentCourse.subject_name || "درس";
  lessonTitle.textContent = currentLesson.title || "درس بدون عنوان";
  lessonDescription.textContent = currentLesson.description || "لا يوجد وصف لهذا الدرس.";

  backToCourseBtn.href = `course-details.html?id=${currentCourse.id}`;

  renderVideo();

  if (currentLesson.pdf_url) {
    openPdfBtn.href = currentLesson.pdf_url;
    openPdfBtn.classList.remove("hidden");
  } else {
    openPdfBtn.classList.add("hidden");
  }
}

function renderVideo() {
  if (!currentLesson.youtube_url) {
    videoFrame.innerHTML = `
      <div class="no-video-box">
        <i class="fa-solid fa-video-slash"></i>
        <h3>لا يوجد فيديو لهذا الدرس</h3>
        <p>يمكنك العودة للكورس أو فتح ملف الدرس إن وجد.</p>
      </div>
    `;
    return;
  }

  const videoId = extractYouTubeId(currentLesson.youtube_url);

  if (!videoId) {
    videoFrame.innerHTML = `
      <div class="no-video-box">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <h3>رابط الفيديو غير صحيح</h3>
        <p>راجع رابط YouTube الخاص بالدرس من لوحة التحكم.</p>
      </div>
    `;
    return;
  }

  videoFrame.innerHTML = `
    <iframe
      src="https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1"
      title="${escapeHtml(currentLesson.title || "فيديو الدرس")}"
      frameborder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen>
    </iframe>
  `;
}

function extractYouTubeId(url) {
  if (!url) return null;

  const value = String(url).trim();

  try {
    const parsedUrl = new URL(value);

    if (parsedUrl.hostname.includes("youtu.be")) {
      return parsedUrl.pathname.replace("/", "").split("?")[0];
    }

    if (parsedUrl.hostname.includes("youtube.com")) {
      if (parsedUrl.pathname === "/watch") {
        return parsedUrl.searchParams.get("v");
      }

      if (parsedUrl.pathname.startsWith("/embed/")) {
        return parsedUrl.pathname.split("/embed/")[1]?.split("?")[0];
      }

      if (parsedUrl.pathname.startsWith("/shorts/")) {
        return parsedUrl.pathname.split("/shorts/")[1]?.split("?")[0];
      }
    }
  } catch (error) {
    console.log("Invalid YouTube URL:", error);
  }

  return null;
}
async function markLessonCompleted() {
  if (!currentUser || currentProfile?.role !== "student") {
    alert("خاصية حفظ التقدم متاحة للطلاب فقط.");
    return;
  }

  if (!canAccessLesson) {
    alert("يجب تفعيل الكورس أولًا.");
    return;
  }

  markCompletedBtn.disabled = true;
  markCompletedBtn.innerHTML = `
    <i class="fa-solid fa-spinner fa-spin"></i>
    جاري الحفظ...
  `;

  const { error } = await supabaseClient
    .from("lesson_progress")
    .upsert(
      {
        student_id: currentUser.id,
        course_id: currentCourse.id,
        lesson_id: currentLesson.id,
        completed_at: new Date().toISOString()
      },
      {
        onConflict: "student_id,lesson_id"
      }
    );

  if (error) {
    console.log("Lesson progress save error:", error);
    alert("حدث خطأ أثناء حفظ تقدمك.");
    markCompletedBtn.disabled = false;
    markCompletedBtn.innerHTML = `
      <i class="fa-regular fa-circle-check"></i>
      تم مشاهدة الدرس
    `;
    return;
  }

  await updateCourseProgressPercent();
  await updateLastOpenedLesson();

  markCompletedBtn.innerHTML = `
    <i class="fa-solid fa-check"></i>
    تم حفظ مشاهدة الدرس
  `;
}

async function updateCourseProgressPercent() {
  const { data: lessons, error: lessonsError } = await supabaseClient
    .from("course_lessons")
    .select("id")
    .eq("course_id", currentCourse.id);

  if (lessonsError) {
    console.log("Lessons count error:", lessonsError);
    return;
  }

  const totalLessons = lessons?.length || 0;

  const { data: progressRows, error: progressError } = await supabaseClient
    .from("lesson_progress")
    .select("id")
    .eq("student_id", currentUser.id)
    .eq("course_id", currentCourse.id);

  if (progressError) {
    console.log("Progress count error:", progressError);
    return;
  }

  const completedCount = progressRows?.length || 0;

  const progressPercent = totalLessons > 0
    ? Math.round((completedCount / totalLessons) * 100)
    : 0;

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

async function updateLastOpenedLesson() {
  const { error } = await supabaseClient
    .from("course_enrollments")
    .update({
      last_opened_at: new Date().toISOString(),
      last_lesson_id: currentLesson.id
    })
    .eq("student_id", currentUser.id)
    .eq("course_id", currentCourse.id)
    .eq("status", "active");

  if (error) {
    console.log("Update last opened lesson error:", error);
  }
}

function showLoading() {
  pageLoading.classList.remove("hidden");
  pageError.classList.add("hidden");
  lessonViewSection.classList.add("hidden");
}

function hideLoading() {
  pageLoading.classList.add("hidden");
  pageError.classList.add("hidden");
  lessonViewSection.classList.remove("hidden");
}

function showError(message) {
  pageLoading.classList.add("hidden");
  lessonViewSection.classList.add("hidden");

  errorMessage.textContent = message;
  pageError.classList.remove("hidden");
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}