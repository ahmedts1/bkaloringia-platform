const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const heroCourseTitle = document.getElementById("heroCourseTitle");
const viewCourseBtn = document.getElementById("viewCourseBtn");
const deleteCourseBtn = document.getElementById("deleteCourseBtn");

const courseForm = document.getElementById("courseForm");
const courseTitleInput = document.getElementById("courseTitleInput");
const courseDescriptionInput = document.getElementById("courseDescriptionInput");
const courseSubjectInput = document.getElementById("courseSubjectInput");
const courseThumbnailInput = document.getElementById("courseThumbnailInput");
const currentThumbnailBox = document.getElementById("currentThumbnailBox");
const currentThumbnailLink = document.getElementById("currentThumbnailLink");
const coursePriceInput = document.getElementById("coursePriceInput");
const stageSelect = document.getElementById("stageSelect");
const trackGroup = document.getElementById("trackGroup");
const trackSelect = document.getElementById("trackSelect");
const courseFormMessage = document.getElementById("courseFormMessage");
const saveCourseBtn = document.getElementById("saveCourseBtn");

const lessonForm = document.getElementById("lessonForm");
const lessonIdInput = document.getElementById("lessonIdInput");
const lessonTitleInput = document.getElementById("lessonTitleInput");
const lessonDescriptionInput = document.getElementById("lessonDescriptionInput");
const lessonYoutubeInput = document.getElementById("lessonYoutubeInput");
const lessonPdfInput = document.getElementById("lessonPdfInput");
const currentPdfBox = document.getElementById("currentPdfBox");
const currentPdfLink = document.getElementById("currentPdfLink");
const lessonOrderInput = document.getElementById("lessonOrderInput");
const lessonIsFreeInput = document.getElementById("lessonIsFreeInput");
const lessonFormMessage = document.getElementById("lessonFormMessage");
const saveLessonBtn = document.getElementById("saveLessonBtn");
const resetLessonBtn = document.getElementById("resetLessonBtn");
const lessonsList = document.getElementById("lessonsList");

let currentUser = null;
let currentProfile = null;
let currentTeacher = null;
let currentCourse = null;
let stagesData = [];
let tracksData = [];
let subjectsData = [];
let lessonsData = [];

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

courseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await updateCourse();
});

lessonForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveLesson();
});

resetLessonBtn.addEventListener("click", () => {
  resetLessonForm();
});

deleteCourseBtn.addEventListener("click", async () => {
  await deleteCourse();
});

stageSelect.addEventListener("change", () => {
  handleStageChange(stageSelect.value, null);
});

function getCourseIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

async function initPage() {
  const courseId = getCourseIdFromUrl();

  if (!courseId) {
    showError("رابط الكورس غير صحيح.");
    return;
  }

  showLoading();

  const context = await window.AppAuth.getContext();
  if (!context?.user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = context.user;
  currentProfile = context.profile;

  if (!loadProfile()) return;

  await Promise.all([
    loadTeacher(currentUser.id),
    loadStagesAndTracks(),
    loadSubjects()
  ]);

  if (currentProfile.role === "teacher" && !currentTeacher) return;

  await Promise.all([
    loadCourse(courseId),
    loadLessons(courseId)
  ]);

  hideLoading();
}

function loadProfile() {
  const data = currentProfile;

  if (!data) {
    showError("لم نتمكن من قراءة بيانات الحساب.");
    return false;
  }

  if (data.role === "student") {
    window.location.href = "student-profile.html";
    return false;
  }

  if (data.role !== "teacher" && data.role !== "admin") {
    showError("هذا الحساب لا يملك صلاحية إدارة الكورس.");
    return false;
  }

  return true;
}

async function loadTeacher(userId) {
  if (currentProfile.role === "admin") {
    currentTeacher = null;
    return;
  }

  const { data, error } = await supabaseClient
    .from("teachers")
    .select("id, name, user_id")
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    console.log("Teacher error:", error);
    showError("لم يتم ربط هذا الحساب بمدرس داخل جدول teachers.");
    return;
  }

  currentTeacher = data;
}

async function loadStagesAndTracks() {
  const { data: stages, error: stagesError } = await supabaseClient
    .from("stages")
    .select("*")
    .order("sort_order", { ascending: true });

  if (stagesError) {
    console.log("Stages error:", stagesError);
    showError("حدث خطأ أثناء تحميل المراحل.");
    return;
  }

  const { data: tracks, error: tracksError } = await supabaseClient
    .from("tracks")
    .select("*")
    .order("sort_order", { ascending: true });

  if (tracksError) {
    console.log("Tracks error:", tracksError);
    showError("حدث خطأ أثناء تحميل المسارات.");
    return;
  }

  stagesData = stages || [];
  tracksData = tracks || [];

  fillStages();
}

function fillStages() {
  stageSelect.innerHTML = `<option value="">اختر المرحلة</option>`;

  stagesData.forEach((stage) => {
    if (stage.is_coming_soon) return;

    const option = document.createElement("option");
    option.value = stage.id;
    option.textContent = stage.name || "مرحلة بدون اسم";
    stageSelect.appendChild(option);
  });
}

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

async function loadSubjects() {
  courseSubjectInput.innerHTML = `<option value="">جاري تحميل المواد...</option>`;

  const { data, error } = await supabaseClient
    .from("subjects")
    .select("id, name, is_active, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.log("Subjects error:", error);
    subjectsData = [];
    courseSubjectInput.innerHTML = `<option value="">حدث خطأ أثناء تحميل المواد</option>`;
    return;
  }

  subjectsData = data || [];
  fillSubjectSelect();
}

function fillSubjectSelect(selectedSubjectId = null) {
  courseSubjectInput.innerHTML = `<option value="">اختر المادة</option>`;

  subjectsData.forEach((subject) => {
    const option = document.createElement("option");
    option.value = subject.id;
    option.textContent = subject.name || "مادة بدون اسم";
    courseSubjectInput.appendChild(option);
  });

  if (selectedSubjectId) {
    courseSubjectInput.value = selectedSubjectId;
  }
}

function getSubjectNameById(subjectId) {
  const subject = subjectsData.find((item) => item.id === subjectId);
  return subject?.name || "";
}

async function loadCourse(courseId) {
  const { data, error } = await supabaseClient
    .from("courses")
    .select(`
      id,
      title,
      description,
      subject_id,
      subject_name,
      thumbnail_url,
      price,
      teacher_id,
      stage_id,
      track_id,
      teachers (
        id,
        name,
        user_id
      )
    `)
    .eq("id", courseId)
    .single();

  if (error || !data) {
    console.log("Course error:", error);
    showError("لم نتمكن من تحميل بيانات الكورس.");
    return;
  }

  if (currentProfile.role === "teacher" && data.teacher_id !== currentTeacher.id) {
    showError("لا يمكنك إدارة كورس غير تابع لك.");
    return;
  }

  currentCourse = data;

  heroCourseTitle.textContent = data.title || "كورس بدون عنوان";
  viewCourseBtn.href = `course-details.html?id=${data.id}`;

  courseTitleInput.value = data.title || "";
  courseDescriptionInput.value = data.description || "";
  fillSubjectSelect(data.subject_id || null);
  showCurrentThumbnail(data.thumbnail_url);
  coursePriceInput.value = data.price || 0;
  stageSelect.value = data.stage_id || "";

  handleStageChange(data.stage_id, data.track_id);
}

async function updateCourse() {
  if (!currentCourse) return;

  const title = courseTitleInput.value.trim();
  const description = courseDescriptionInput.value.trim();
  const subjectId = courseSubjectInput.value;
  const subjectName = getSubjectNameById(subjectId);
  const price = Number(coursePriceInput.value || 0);
  const stageId = stageSelect.value;
  const trackId = trackSelect.value || null;

  hideFormMessage(courseFormMessage);

  if (!title || !subjectId || !stageId) {
    showFormMessage(courseFormMessage, "من فضلك اكتب عنوان الكورس واختر المادة والمرحلة.", "error");
    return;
  }

  const relatedTracks = tracksData.filter((track) => track.stage_id === stageId);

  if (relatedTracks.length > 0 && !trackId) {
    showFormMessage(courseFormMessage, "هذه المرحلة لها مسارات. من فضلك اختر المسار.", "error");
    return;
  }

  setButtonLoading(saveCourseBtn, true, "جاري حفظ التعديلات...");

  let thumbnailUrl = currentCourse.thumbnail_url || null;

  const thumbnailFile = courseThumbnailInput.files && courseThumbnailInput.files[0];

  if (thumbnailFile) {
    const uploadResult = await uploadCourseThumbnail(thumbnailFile, currentCourse.id);

    if (!uploadResult.success) {
      showFormMessage(courseFormMessage, uploadResult.message, "error");
      setButtonLoading(saveCourseBtn, false, "حفظ تعديلات الكورس");
      return;
    }

    thumbnailUrl = uploadResult.url;
  }

  const { error } = await supabaseClient
    .from("courses")
    .update({
      title: title,
      description: description || null,
      subject_id: subjectId,
      subject_name: subjectName,
      thumbnail_url: thumbnailUrl,
      price: price,
      stage_id: stageId,
      track_id: trackId
    })
    .eq("id", currentCourse.id);

  if (error) {
    console.log("Update course error:", error);
    showFormMessage(courseFormMessage, "حدث خطأ أثناء تعديل الكورس. راجع RLS.", "error");
    setButtonLoading(saveCourseBtn, false, "حفظ تعديلات الكورس");
    return;
  }

  showFormMessage(courseFormMessage, "تم حفظ تعديلات الكورس بنجاح.", "success");

  courseThumbnailInput.value = "";

  await loadCourse(currentCourse.id);

  setButtonLoading(saveCourseBtn, false, "حفظ تعديلات الكورس");
}

async function deleteCourse() {
  if (!currentCourse) return;

  const confirmDelete = confirm("هل أنت متأكد من حذف هذا الكورس؟ سيتم حذف الدروس والاشتراكات المرتبطة به.");

  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("courses")
    .delete()
    .eq("id", currentCourse.id);

  if (error) {
    console.log("Delete course error:", error);
    alert("حدث خطأ أثناء حذف الكورس. راجع RLS أو العلاقات المرتبطة.");
    return;
  }

  window.location.href = "teacher-dashboard.html";
}

async function loadLessons(courseId) {
  lessonsList.innerHTML = `<p class="loading-text">جاري تحميل الدروس...</p>`;

  const { data, error } = await supabaseClient
    .from("course_lessons")
    .select("*")
    .eq("course_id", courseId)
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Lessons error:", error);
    lessonsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الدروس.</p>`;
    return;
  }

  lessonsData = data || [];
  renderLessons();
}

function renderLessons() {
  if (lessonsData.length === 0) {
    lessonsList.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-folder-open"></i>
        <h3>لا توجد دروس حاليًا</h3>
        <p>ابدأ بإضافة أول درس من النموذج بالأعلى.</p>
      </div>
    `;
    return;
  }

  lessonsList.innerHTML = "";

  lessonsData.forEach((lesson) => {
    const item = document.createElement("div");
    item.className = "lesson-manage-item";

    item.innerHTML = `
      <div class="lesson-manage-main">
        <div class="lesson-order">${Number(lesson.sort_order || 1)}</div>

        <div>
          <h3>${escapeHtml(lesson.title || "درس بدون عنوان")}</h3>
          <p>${escapeHtml(lesson.description || "لا يوجد وصف.")}</p>

          <div class="lesson-tags">
            <span>${lesson.is_free ? "مجاني" : "مشتركين فقط"}</span>
            <span>${lesson.youtube_url ? "به فيديو" : "بدون فيديو"}</span>
            <span>${lesson.pdf_url ? "به PDF" : "بدون PDF"}</span>
          </div>
        </div>
      </div>

      <div class="item-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editLesson('${lesson.id}')">
          تعديل
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deleteLesson('${lesson.id}')">
          حذف
        </button>
      </div>
    `;

    lessonsList.appendChild(item);
  });
}

window.editLesson = function (lessonId) {
  const lesson = lessonsData.find((item) => item.id === lessonId);

  if (!lesson) return;

  lessonIdInput.value = lesson.id;
  lessonTitleInput.value = lesson.title || "";
  lessonDescriptionInput.value = lesson.description || "";
  lessonYoutubeInput.value = lesson.youtube_url || "";
  showCurrentPdf(lesson.pdf_url);
  lessonOrderInput.value = lesson.sort_order || 1;
  lessonIsFreeInput.checked = Boolean(lesson.is_free);

  saveLessonBtn.innerHTML = `
    <span>تحديث الدرس</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("lessonsData").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveLesson() {
  if (!currentCourse) return;

  const lessonId = lessonIdInput.value;
  const title = lessonTitleInput.value.trim();
  const description = lessonDescriptionInput.value.trim();
  const youtubeUrl = lessonYoutubeInput.value.trim();
  const sortOrder = Number(lessonOrderInput.value || 1);
  const isFree = lessonIsFreeInput.checked;

  hideFormMessage(lessonFormMessage);

  if (!title) {
    showFormMessage(lessonFormMessage, "من فضلك اكتب عنوان الدرس.", "error");
    return;
  }

  setButtonLoading(saveLessonBtn, true, lessonId ? "جاري تحديث الدرس..." : "جاري حفظ الدرس...");

  let existingPdfUrl = null;

  if (lessonId) {
    const currentLesson = lessonsData.find((item) => item.id === lessonId);
    existingPdfUrl = currentLesson?.pdf_url || null;
  }

  let pdfUrl = existingPdfUrl;

  const pdfFile = lessonPdfInput.files && lessonPdfInput.files[0];

  if (pdfFile) {
    const uploadResult = await uploadLessonPdf(pdfFile, currentCourse.id, lessonId || "new");

    if (!uploadResult.success) {
      showFormMessage(lessonFormMessage, uploadResult.message, "error");
      setButtonLoading(saveLessonBtn, false, lessonId ? "تحديث الدرس" : "حفظ الدرس");
      return;
    }

    pdfUrl = uploadResult.url;
  }

  const payload = {
    course_id: currentCourse.id,
    title: title,
    description: description || null,
    youtube_url: youtubeUrl || null,
    pdf_url: pdfUrl,
    sort_order: sortOrder,
    is_free: isFree
  };

  let result;

  if (lessonId) {
    result = await supabaseClient
      .from("course_lessons")
      .update(payload)
      .eq("id", lessonId);
  } else {
    result = await supabaseClient
      .from("course_lessons")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save lesson error:", result.error);
    showFormMessage(lessonFormMessage, "حدث خطأ أثناء حفظ الدرس. راجع RLS.", "error");
    setButtonLoading(saveLessonBtn, false, lessonId ? "تحديث الدرس" : "حفظ الدرس");
    return;
  }

  showFormMessage(lessonFormMessage, lessonId ? "تم تحديث الدرس بنجاح." : "تم إضافة الدرس بنجاح.", "success");

  resetLessonForm();
  await loadLessons(currentCourse.id);

  setButtonLoading(saveLessonBtn, false, "حفظ الدرس");
}

window.deleteLesson = async function (lessonId) {
  const confirmDelete = confirm("هل أنت متأكد من حذف هذا الدرس؟");

  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("course_lessons")
    .delete()
    .eq("id", lessonId);

  if (error) {
    console.log("Delete lesson error:", error);
    alert("حدث خطأ أثناء حذف الدرس. راجع RLS.");
    return;
  }

  await loadLessons(currentCourse.id);
};

function resetLessonForm() {
  lessonForm.reset();
  lessonIdInput.value = "";
  lessonOrderInput.value = 1;
  lessonIsFreeInput.checked = false;

  hideCurrentPdf();

  hideFormMessage(lessonFormMessage);

  saveLessonBtn.innerHTML = `
    <span>حفظ الدرس</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;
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
      <i class="fa-solid fa-floppy-disk"></i>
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

async function uploadCourseThumbnail(file, courseId) {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    return {
      success: false,
      message: "صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WEBP."
    };
  }

  const maxSize = 5 * 1024 * 1024;

  if (file.size > maxSize) {
    return {
      success: false,
      message: "حجم الصورة كبير. الحد الأقصى 5MB."
    };
  }

  const optimizedFile = await window.AppMedia.optimizeImageFile(file, {
    maxWidth: 1280,
    maxHeight: 720,
    quality: 0.82
  });
  const extension = getFileExtension(optimizedFile.name) || "webp";
  const filePath = `courses/${courseId}/thumbnail-${Date.now()}.${extension}`;

  const { error } = await supabaseClient.storage
    .from("course-thumbnails")
    .upload(filePath, optimizedFile, {
      cacheControl: "31536000",
      contentType: optimizedFile.type || file.type,
      upsert: true
    });

  if (error) {
    console.log("Thumbnail upload error:", error);

    return {
      success: false,
      message: "حدث خطأ أثناء رفع صورة الكورس. راجع Storage Policies."
    };
  }

  const { data } = supabaseClient.storage
    .from("course-thumbnails")
    .getPublicUrl(filePath);

  return {
    success: true,
    url: data.publicUrl
  };
}

async function uploadLessonPdf(file, courseId, lessonId) {
  if (file.type !== "application/pdf") {
    return {
      success: false,
      message: "الملف يجب أن يكون PDF فقط."
    };
  }

  const maxSize = 50 * 1024 * 1024;

  if (file.size > maxSize) {
    return {
      success: false,
      message: "حجم ملف PDF كبير. الحد الأقصى 50MB."
    };
  }

  const safeLessonId = lessonId || "new";
  const filePath = `courses/${courseId}/lessons/${safeLessonId}-pdf-${Date.now()}.pdf`;

  const { error } = await supabaseClient.storage
    .from("lesson-files")
    .upload(filePath, file, {
      cacheControl: "31536000",
      contentType: "application/pdf",
      upsert: true
    });

  if (error) {
    console.log("PDF upload error:", error);

    return {
      success: false,
      message: "حدث خطأ أثناء رفع ملف PDF. راجع Storage Policies."
    };
  }

  const { data } = supabaseClient.storage
    .from("lesson-files")
    .getPublicUrl(filePath);

  return {
    success: true,
    url: data.publicUrl
  };
}

function getFileExtension(fileName) {
  return String(fileName || "")
    .split(".")
    .pop()
    .toLowerCase();
}

function showCurrentThumbnail(url) {
  if (!url) {
    currentThumbnailBox.classList.add("hidden");
    currentThumbnailLink.href = "#";
    return;
  }

  currentThumbnailBox.classList.remove("hidden");
  currentThumbnailLink.href = url;
}

function showCurrentPdf(url) {
  if (!url) {
    hideCurrentPdf();
    return;
  }

  currentPdfBox.classList.remove("hidden");
  currentPdfLink.href = url;
}

function hideCurrentPdf() {
  currentPdfBox.classList.add("hidden");
  currentPdfLink.href = "#";
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}