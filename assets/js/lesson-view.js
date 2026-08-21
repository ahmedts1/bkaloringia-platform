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

    const lessonLoaded = await loadLessonMetadata(lessonId);
    if (!lessonLoaded) return;

    await checkAccess();

    if (!canAccessLesson) {
      showError("هذا الدرس غير متاح لك حاليًا. يجب تفعيل الكورس أولًا.");
      return;
    }

    const contentLoaded = await loadLessonContent(lessonId);
    if (!contentLoaded) return;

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
  const { user, profile, error } = await AppAuth.getContext();

  if (error) {
    console.log("Lesson auth context error:", error);
  }

  currentUser = user || null;
  currentProfile = profile || null;
}

async function loadLessonMetadata(lessonId) {
  const { data, error } = await supabaseClient
    .from("course_lessons")
    .select(`
      id,
      course_id,
      title,
      description,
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
    console.log("Lesson metadata error:", error);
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

  if (!currentLesson || !currentCourse) return;

  if (currentLesson.is_free) {
    canAccessLesson = true;
    return;
  }

  if (!currentUser || !currentProfile) return;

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
      .select("id")
      .eq("student_id", currentUser.id)
      .eq("course_id", currentCourse.id)
      .eq("status", "active")
      .maybeSingle();

    if (error) {
      console.log("Enrollment access error:", error);
      return;
    }

    canAccessLesson = Boolean(data);
  }
}

async function loadLessonContent(lessonId) {
  // Preferred path after running supabase/performance-security.sql.
  const { data: rpcData, error: rpcError } = await supabaseClient.rpc("get_lesson_content", {
    p_lesson_id: lessonId
  });

  if (!rpcError) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    currentLesson.youtube_url = row?.youtube_url || null;
    currentLesson.pdf_url = row?.pdf_url || null;
    return true;
  }

  // Backward-compatible fallback: the current production DB keeps working before migration.
  const isMissingRpc = String(rpcError?.code || "") === "PGRST202" || /get_lesson_content/i.test(String(rpcError?.message || ""));
  if (!isMissingRpc) {
    console.log("Lesson content RPC error:", rpcError);
  }

  const { data, error } = await supabaseClient
    .from("course_lessons")
    .select("youtube_url, pdf_url")
    .eq("id", lessonId)
    .single();

  if (error || !data) {
    console.log("Lesson content error:", error);
    showError("لم نتمكن من تحميل محتوى الدرس.");
    return false;
  }

  currentLesson.youtube_url = data.youtube_url || null;
  currentLesson.pdf_url = data.pdf_url || null;
  return true;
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
    openPdfBtn.rel = "noopener noreferrer";
    openPdfBtn.classList.remove("hidden");
  } else {
    openPdfBtn.classList.add("hidden");
  }

  if (!currentUser || currentProfile?.role !== "student") {
    markCompletedBtn.classList.add("hidden");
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

  const thumbnailUrl = `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;

  videoFrame.innerHTML = `
    <button type="button" class="lite-youtube" id="playLessonVideo" aria-label="تشغيل ${escapeHtml(currentLesson.title || "فيديو الدرس")}">
      <img src="${thumbnailUrl}" alt="" loading="eager" decoding="async">
      <span class="lite-youtube-overlay" aria-hidden="true"></span>
      <span class="lite-youtube-play" aria-hidden="true">
        <i class="fa-solid fa-play"></i>
      </span>
      <span class="lite-youtube-label">اضغط لتشغيل الفيديو</span>
    </button>
  `;

  document.getElementById("playLessonVideo")?.addEventListener("click", () => {
    mountYouTubeIframe(videoId);
  }, { once: true });
}

function mountYouTubeIframe(videoId) {
  videoFrame.innerHTML = `
    <iframe
      src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1&autoplay=1"
      title="${escapeHtml(currentLesson.title || "فيديو الدرس")}"
      loading="lazy"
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

  setCompletionLoading(true);

  const { data: rpcData, error: rpcError } = await supabaseClient.rpc("mark_lesson_completed", {
    p_course_id: currentCourse.id,
    p_lesson_id: currentLesson.id
  });

  if (!rpcError) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    setCompletionSuccess(row?.progress_percent);
    return;
  }

  const isMissingRpc = String(rpcError?.code || "") === "PGRST202" || /mark_lesson_completed/i.test(String(rpcError?.message || ""));
  if (!isMissingRpc) {
    console.log("Lesson progress RPC error:", rpcError);
  }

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
    setCompletionLoading(false);
    return;
  }

  await Promise.all([
    updateCourseProgressPercent(),
    updateLastOpenedLesson()
  ]);

  setCompletionSuccess();
}

function setCompletionLoading(isLoading) {
  markCompletedBtn.disabled = isLoading;
  markCompletedBtn.innerHTML = isLoading
    ? `<i class="fa-solid fa-spinner fa-spin"></i> جاري الحفظ...`
    : `<i class="fa-regular fa-circle-check"></i> تم مشاهدة الدرس`;
}

function setCompletionSuccess(progressPercent) {
  markCompletedBtn.disabled = true;
  markCompletedBtn.innerHTML = `
    <i class="fa-solid fa-check"></i>
    تم حفظ مشاهدة الدرس
  `;

  if (Number.isFinite(Number(progressPercent))) {
    markCompletedBtn.title = `نسبة تقدمك في الكورس: ${Number(progressPercent)}%`;
  }
}

async function updateCourseProgressPercent() {
  const [lessonsResult, progressResult] = await Promise.all([
    supabaseClient
      .from("course_lessons")
      .select("id", { count: "exact", head: true })
      .eq("course_id", currentCourse.id),
    supabaseClient
      .from("lesson_progress")
      .select("id", { count: "exact", head: true })
      .eq("student_id", currentUser.id)
      .eq("course_id", currentCourse.id)
  ]);

  if (lessonsResult.error || progressResult.error) {
    console.log("Progress count error:", lessonsResult.error || progressResult.error);
    return;
  }

  const totalLessons = Number(lessonsResult.count || 0);
  const completedCount = Number(progressResult.count || 0);
  const progressPercent = totalLessons > 0
    ? Math.round((completedCount / totalLessons) * 100)
    : 0;

  const { error } = await supabaseClient
    .from("course_enrollments")
    .update({ progress_percent: progressPercent })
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
