const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const coursesCount = document.getElementById("coursesCount");
const coursesList = document.getElementById("coursesList");

const courseForm = document.getElementById("courseForm");
const formTitle = document.getElementById("formTitle");

const courseIdInput = document.getElementById("courseIdInput");
const courseTitleInput = document.getElementById("courseTitleInput");
const courseDescriptionInput = document.getElementById("courseDescriptionInput");
const courseSubjectInput = document.getElementById("courseSubjectInput");
const teacherSelect = document.getElementById("teacherSelect");
const stageSelect = document.getElementById("stageSelect");
const trackGroup = document.getElementById("trackGroup");
const trackSelect = document.getElementById("trackSelect");
const coursePriceInput = document.getElementById("coursePriceInput");
const courseThumbnailInput = document.getElementById("courseThumbnailInput");

const currentThumbnailBox = document.getElementById("currentThumbnailBox");
const currentThumbnailLink = document.getElementById("currentThumbnailLink");

const isFeaturedInput = document.getElementById("isFeaturedInput");
const featuredOrderInput = document.getElementById("featuredOrderInput");
const isPublishedInput = document.getElementById("isPublishedInput");

const courseFormMessage = document.getElementById("courseFormMessage");
const saveCourseBtn = document.getElementById("saveCourseBtn");
const resetCourseBtn = document.getElementById("resetCourseBtn");

const filterTeacherSelect = document.getElementById("filterTeacherSelect");
const filterStageSelect = document.getElementById("filterStageSelect");

let currentUser = null;
let currentProfile = null;

let teachersData = [];
let stagesData = [];
let tracksData = [];
let subjectsData = [];
let coursesData = [];
const COURSES_PAGE_SIZE = 30;
let coursesPage = 0;
let coursesTotal = 0;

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
  await saveCourse();
});

resetCourseBtn.addEventListener("click", () => {
  resetCourseForm();
});

stageSelect.addEventListener("change", () => {
  handleStageChange(stageSelect.value, null);
});

filterTeacherSelect.addEventListener("change", () => {
  void loadCourses(0);
});

filterStageSelect.addEventListener("change", () => {
  void loadCourses(0);
});

async function initPage() {
  showLoading();

  const context = await window.AppAuth.getContext();
  if (!context?.user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = context.user;
  currentProfile = context.profile;

  if (!loadAdminProfile()) return;

  await Promise.all([
    loadTeachers(),
    loadStages(),
    loadTracks(),
    loadSubjects()
  ]);

  await loadCourses(0);
  hideLoading();
}

function loadAdminProfile() {
  const data = currentProfile;

  if (!data) {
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

    showError("هذا الحساب لا يملك صلاحية دخول إدارة الكورسات.");
    return false;
  }

  return true;
}

async function loadTeachers() {
  teacherSelect.innerHTML = `<option value="">جاري تحميل المدرسين...</option>`;
  filterTeacherSelect.innerHTML = `<option value="">كل المدرسين</option>`;

  const { data, error } = await supabaseClient
    .from("teachers")
    .select("id, name")
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Teachers error:", error);
    teacherSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل المدرسين</option>`;
    return;
  }

  teachersData = data || [];

  teacherSelect.innerHTML = `<option value="">اختر المدرس</option>`;
  filterTeacherSelect.innerHTML = `<option value="">كل المدرسين</option>`;

  teachersData.forEach((teacher) => {
    const option = document.createElement("option");
    option.value = teacher.id;
    option.textContent = teacher.name || "مدرس بدون اسم";
    teacherSelect.appendChild(option);

    const filterOption = document.createElement("option");
    filterOption.value = teacher.id;
    filterOption.textContent = teacher.name || "مدرس بدون اسم";
    filterTeacherSelect.appendChild(filterOption);
  });
}

async function loadStages() {
  stageSelect.innerHTML = `<option value="">جاري تحميل المراحل...</option>`;
  filterStageSelect.innerHTML = `<option value="">كل المراحل</option>`;

  const { data, error } = await supabaseClient
    .from("stages")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Stages error:", error);
    stageSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل المراحل</option>`;
    return;
  }

  stagesData = data || [];

  stageSelect.innerHTML = `<option value="">اختر المرحلة</option>`;
  filterStageSelect.innerHTML = `<option value="">كل المراحل</option>`;

  stagesData.forEach((stage) => {
    if (!stage.is_coming_soon) {
      const option = document.createElement("option");
      option.value = stage.id;
      option.textContent = stage.name || "مرحلة بدون اسم";
      stageSelect.appendChild(option);
    }

    const filterOption = document.createElement("option");
    filterOption.value = stage.id;
    filterOption.textContent = stage.name || "مرحلة بدون اسم";
    filterStageSelect.appendChild(filterOption);
  });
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

async function loadCourses(page = coursesPage) {
  coursesList.innerHTML = `<p class="loading-text">جاري تحميل الكورسات...</p>`;

  coursesPage = Math.max(0, Number(page) || 0);
  const from = coursesPage * COURSES_PAGE_SIZE;
  const to = from + COURSES_PAGE_SIZE - 1;

  let query = supabaseClient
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
      is_featured,
      featured_order,
      is_published,
      created_at,
      subjects (id, name),
      teachers (id, name),
      stages (id, name),
      tracks (id, name),
      course_lessons (id),
      course_enrollments (id)
    `, { count: "exact" });

  const teacherFilter = filterTeacherSelect.value;
  const stageFilter = filterStageSelect.value;

  if (teacherFilter) query = query.eq("teacher_id", teacherFilter);
  if (stageFilter) query = query.eq("stage_id", stageFilter);

  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    console.log("Courses error:", error);
    coursesList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الكورسات.</p>`;
    return;
  }

  coursesData = data || [];
  coursesTotal = Number(count || 0);
  coursesCount.textContent = coursesTotal;

  if (coursesData.length === 0 && coursesPage > 0) {
    return loadCourses(coursesPage - 1);
  }

  renderCourses();
  window.AppUi?.renderPager(coursesList, {
    page: coursesPage,
    pageSize: COURSES_PAGE_SIZE,
    total: coursesTotal,
    onPageChange: (nextPage) => void loadCourses(nextPage)
  });
}

function renderCourses() {
  if (coursesData.length === 0) {
    coursesList.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-book-open"></i>
        <h3>لا توجد كورسات</h3>
        <p>لا توجد نتائج مطابقة للفلاتر الحالية.</p>
      </div>
    `;
    return;
  }

  coursesList.innerHTML = "";

  coursesData.forEach((course) => {
    const lessonsCount = course.course_lessons ? course.course_lessons.length : 0;
    const enrollmentsCount = course.course_enrollments ? course.course_enrollments.length : 0;

    const item = document.createElement("div");
    item.className = "course-item";

    item.innerHTML = `
      <img
        src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
        alt="${escapeHtml(course.title || "كورس")}"
        loading="lazy"
        decoding="async"
      >

      <div class="course-item-content">
        <div class="course-tags">
          <span>${escapeHtml(course.subjects?.name || course.subject_name || "مادة")}</span>
          <span>${escapeHtml(course.teachers?.name || "مدرس غير محدد")}</span>
          <span>${escapeHtml(course.stages?.name || "مرحلة غير محددة")}</span>
          ${course.tracks?.name ? `<span>${escapeHtml(course.tracks.name)}</span>` : ""}
          <span>${course.is_published ? "ظاهر" : "مخفي"}</span>
          ${course.is_featured ? `<span>مميز: ${course.featured_order || 1}</span>` : ""}
        </div>

        <h3>${escapeHtml(course.title || "كورس بدون عنوان")}</h3>
        <p>${escapeHtml(course.description || "لا يوجد وصف.")}</p>

        <div class="course-meta">
          <strong>${Number(course.price || 0).toFixed(0)} جنيه</strong>
          <span>${lessonsCount} درس</span>
          <span>${enrollmentsCount} طالب مشترك</span>
        </div>

        <div class="item-actions">
          <button type="button" class="secondary-btn mini-btn" onclick="editCourse('${course.id}')">تعديل</button>
          <a href="teacher-course-manage.html?id=${course.id}" class="primary-btn mini-btn">إدارة الدروس</a>
          <a href="course-details.html?id=${course.id}" class="secondary-btn mini-btn">عرض</a>
          <button type="button" class="danger-btn mini-btn" onclick="deleteCourse('${course.id}')">حذف</button>
        </div>
      </div>
    `;

    coursesList.appendChild(item);
  });
}

window.editCourse = function (courseId) {
  const course = coursesData.find((item) => item.id === courseId);

  if (!course) return;

  courseIdInput.value = course.id;
  courseTitleInput.value = course.title || "";
  courseDescriptionInput.value = course.description || "";
  fillSubjectSelect(course.subject_id || null);
  teacherSelect.value = course.teacher_id || "";
  stageSelect.value = course.stage_id || "";
  coursePriceInput.value = course.price || 0;
  isFeaturedInput.checked = Boolean(course.is_featured);
  featuredOrderInput.value = course.featured_order || 1;
  isPublishedInput.checked = course.is_published !== false;

  handleStageChange(course.stage_id, course.track_id);
  showCurrentThumbnail(course.thumbnail_url);

  formTitle.textContent = "تعديل بيانات الكورس";

  saveCourseBtn.innerHTML = `
    <span>تحديث الكورس</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("courseFormPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveCourse() {
  const courseId = courseIdInput.value;

  const title = courseTitleInput.value.trim();
  const description = courseDescriptionInput.value.trim();
  const subjectId = courseSubjectInput.value;
  const subjectName = getSubjectNameById(subjectId);
  const teacherId = teacherSelect.value;
  const stageId = stageSelect.value;
  const trackId = trackSelect.value || null;
  const price = Number(coursePriceInput.value || 0);
  const isFeatured = isFeaturedInput.checked;
  const featuredOrder = isFeatured ? Number(featuredOrderInput.value || 1) : null;
  const isPublished = isPublishedInput.checked;

  hideFormMessage(courseFormMessage);

  if (!title || !subjectId || !teacherId || !stageId) {
    showFormMessage(courseFormMessage, "من فضلك اكتب العنوان واختر المادة والمدرس والمرحلة.", "error");
    return;
  }

  const relatedTracks = tracksData.filter((track) => track.stage_id === stageId);

  if (relatedTracks.length > 0 && !trackId) {
    showFormMessage(courseFormMessage, "هذه المرحلة لها مسارات. من فضلك اختر المسار.", "error");
    return;
  }

  setButtonLoading(saveCourseBtn, true, courseId ? "جاري تحديث الكورس..." : "جاري إضافة الكورس...");

  let thumbnailUrl = null;

  if (courseId) {
    const currentCourse = coursesData.find((item) => item.id === courseId);
    thumbnailUrl = currentCourse?.thumbnail_url || null;
  }

  const imageFile = courseThumbnailInput.files && courseThumbnailInput.files[0];

  if (imageFile) {
    const tempId = courseId || crypto.randomUUID();
    const uploadResult = await uploadCourseThumbnail(imageFile, tempId);

    if (!uploadResult.success) {
      showFormMessage(courseFormMessage, uploadResult.message, "error");
      setButtonLoading(saveCourseBtn, false, courseId ? "تحديث الكورس" : "حفظ الكورس");
      return;
    }

    thumbnailUrl = uploadResult.url;
  }

  const payload = {
    title,
    description: description || null,
    subject_id: subjectId,
    subject_name: subjectName,
    teacher_id: teacherId,
    stage_id: stageId,
    track_id: trackId,
    price,
    thumbnail_url: thumbnailUrl,
    is_featured: isFeatured,
    featured_order: featuredOrder,
    is_published: isPublished
  };

  let result;

  if (courseId) {
    result = await supabaseClient
      .from("courses")
      .update(payload)
      .eq("id", courseId);
  } else {
    result = await supabaseClient
      .from("courses")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save course error:", result.error);
    showFormMessage(courseFormMessage, "حدث خطأ أثناء حفظ الكورس. راجع RLS أو أسماء الأعمدة.", "error");
    setButtonLoading(saveCourseBtn, false, courseId ? "تحديث الكورس" : "حفظ الكورس");
    return;
  }

  showFormMessage(courseFormMessage, courseId ? "تم تحديث الكورس بنجاح." : "تم إضافة الكورس بنجاح.", "success");

  resetCourseForm();
  await loadCourses(coursesPage);

  setButtonLoading(saveCourseBtn, false, "حفظ الكورس");
}

window.deleteCourse = async function (courseId) {
  const course = coursesData.find((item) => item.id === courseId);

  if (!course) return;

  const enrollmentsCount = course.course_enrollments ? course.course_enrollments.length : 0;

  if (enrollmentsCount > 0) {
    const confirmDeleteWithEnrollments = confirm(
      "هذا الكورس لديه طلاب مشتركين. حذف الكورس قد يحذف الاشتراكات والدروس المرتبطة به. هل تريد المتابعة؟"
    );

    if (!confirmDeleteWithEnrollments) return;
  } else {
    const confirmDelete = confirm("هل أنت متأكد من حذف هذا الكورس؟");

    if (!confirmDelete) return;
  }

  const { error } = await supabaseClient
    .from("courses")
    .delete()
    .eq("id", courseId);

  if (error) {
    console.log("Delete course error:", error);
    alert("حدث خطأ أثناء حذف الكورس. راجع العلاقات أو RLS.");
    return;
  }

  await loadCourses(coursesPage);
};

function resetCourseForm() {
  courseForm.reset();

  courseIdInput.value = "";
  courseSubjectInput.value = "";
  coursePriceInput.value = 0;
  featuredOrderInput.value = 1;
  isPublishedInput.checked = true;
  isFeaturedInput.checked = false;

  trackGroup.classList.add("hidden");
  trackSelect.innerHTML = `<option value="">اختر المسار</option>`;
  trackSelect.removeAttribute("required");

  courseThumbnailInput.value = "";
  hideCurrentThumbnail();
  hideFormMessage(courseFormMessage);

  formTitle.textContent = "إضافة كورس جديد";

  saveCourseBtn.innerHTML = `
    <span>حفظ الكورس</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;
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

function showCurrentThumbnail(url) {
  if (!url) {
    hideCurrentThumbnail();
    return;
  }

  currentThumbnailBox.classList.remove("hidden");
  currentThumbnailLink.href = url;
}

function hideCurrentThumbnail() {
  currentThumbnailBox.classList.add("hidden");
  currentThumbnailLink.href = "#";
}

function getFileExtension(fileName) {
  return String(fileName || "")
    .split(".")
    .pop()
    .toLowerCase();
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

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}