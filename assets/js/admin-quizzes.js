const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const quizzesCount = document.getElementById("quizzesCount");
const coursesCount = document.getElementById("coursesCount");

const quizForm = document.getElementById("quizForm");
const quizIdInput = document.getElementById("quizIdInput");
const courseSelect = document.getElementById("courseSelect");
const lessonSelect = document.getElementById("lessonSelect");
const quizTitleInput = document.getElementById("quizTitleInput");
const quizDescriptionInput = document.getElementById("quizDescriptionInput");
const quizDurationInput = document.getElementById("quizDurationInput");
const isActiveInput = document.getElementById("isActiveInput");

const quizFormMessage = document.getElementById("quizFormMessage");
const saveQuizBtn = document.getElementById("saveQuizBtn");
const resetQuizBtn = document.getElementById("resetQuizBtn");
const formTitle = document.getElementById("formTitle");
const quizzesList = document.getElementById("quizzesList");

let currentUser = null;
let currentProfile = null;
let coursesData = [];
let lessonsData = [];
let quizzesData = [];
const QUIZZES_PAGE_SIZE = 40;
let quizzesPage = 0;
let quizzesTotal = 0;

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

quizForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveQuiz();
});

resetQuizBtn.addEventListener("click", () => {
  resetQuizForm();
});

courseSelect.addEventListener("change", async () => {
  await loadLessonsByCourse(courseSelect.value);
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

  await loadCourses();
  await loadQuizzes(0);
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

    showError("هذا الحساب لا يملك صلاحية دخول إدارة الاختبارات.");
    return false;
  }

  return true;
}

async function loadCourses() {
  courseSelect.innerHTML = `<option value="">جاري تحميل الكورسات...</option>`;

  const { data, error } = await supabaseClient
    .from("courses")
    .select("id, title, subject_name, teacher_id, is_published, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Courses error:", error);
    courseSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل الكورسات</option>`;
    showFormMessage(quizFormMessage, "حدث خطأ أثناء تحميل الكورسات. راجع RLS أو جدول courses.", "error");
    return;
  }

  coursesData = data || [];
  coursesCount.textContent = coursesData.length;

  courseSelect.innerHTML = `<option value="">اختر الكورس</option>`;

  if (coursesData.length === 0) {
    courseSelect.innerHTML = `<option value="">لا توجد كورسات</option>`;
    return;
  }

  coursesData.forEach((course) => {
    const option = document.createElement("option");
    option.value = course.id;
    option.textContent = `${course.title || "كورس بدون عنوان"}${course.subject_name ? " - " + course.subject_name : ""}`;
    courseSelect.appendChild(option);
  });
}

async function loadLessonsByCourse(courseId, selectedLessonId = null) {
  lessonSelect.innerHTML = `<option value="">جاري تحميل الدروس...</option>`;

  if (!courseId) {
    lessonsData = [];
    lessonSelect.innerHTML = `<option value="">اختر الكورس أولًا</option>`;
    return;
  }

  const { data, error } = await supabaseClient
    .from("course_lessons")
    .select("id, course_id, title, sort_order")
    .eq("course_id", courseId)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error(
      "Lessons error:",
      error.message,
      error.details,
      error.hint,
      error.code
    );

    lessonSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل الدروس</option>`;
    return;
  }

  lessonsData = data || [];

  lessonSelect.innerHTML = `<option value="">اختبار عام على الكورس</option>`;

  if (lessonsData.length === 0) {
    return;
  }

  lessonsData.forEach((lesson) => {
    const option = document.createElement("option");
    option.value = lesson.id;
    option.textContent = lesson.title || "درس بدون عنوان";
    lessonSelect.appendChild(option);
  });

  if (selectedLessonId) {
    lessonSelect.value = selectedLessonId;
  }
}

async function loadQuizzes(page = quizzesPage) {
  quizzesList.innerHTML = `<p class="loading-text">جاري تحميل الاختبارات...</p>`;

  quizzesPage = Math.max(0, Number(page) || 0);
  const from = quizzesPage * QUIZZES_PAGE_SIZE;
  const to = from + QUIZZES_PAGE_SIZE - 1;

  const { data, error, count } = await supabaseClient
    .from("quizzes")
    .select("id, course_id, lesson_id, title, description, duration_minutes, total_degree, is_active, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    console.log("Quizzes error:", error);
    quizzesList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الاختبارات.</p>`;
    return;
  }

  quizzesData = data || [];
  quizzesTotal = Number(count || 0);
  quizzesCount.textContent = quizzesTotal;

  if (quizzesData.length === 0 && quizzesPage > 0) {
    return loadQuizzes(quizzesPage - 1);
  }

  renderQuizzes();
  window.AppUi?.renderPager(quizzesList, {
    page: quizzesPage,
    pageSize: QUIZZES_PAGE_SIZE,
    total: quizzesTotal,
    onPageChange: (nextPage) => void loadQuizzes(nextPage)
  });
}

function renderQuizzes() {
  if (quizzesData.length === 0) {
    quizzesList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-circle-question"></i>
        <h3>لا توجد اختبارات حتى الآن</h3>
        <p>ابدأ بإضافة اختبار جديد من النموذج.</p>
      </div>
    `;
    return;
  }

  quizzesList.innerHTML = "";

  quizzesData.forEach((quiz) => {
    const course = coursesData.find((item) => item.id === quiz.course_id);
    const courseName = course?.title || "كورس غير محدد";

    const item = document.createElement("div");
    item.className = "quiz-item";

    item.innerHTML = `
      <div class="quiz-tags">
        <span>${escapeHtml(courseName)}</span>
        <span>${quiz.lesson_id ? "مرتبط بدرس" : "اختبار عام"}</span>
        <span>${quiz.is_active ? "مفعل" : "مخفي"}</span>
        <span>${Number(quiz.total_degree || 0)} درجة</span>
      </div>

      <h3>${escapeHtml(quiz.title || "اختبار بدون عنوان")}</h3>
      <p>${escapeHtml(quiz.description || "لا يوجد وصف.")}</p>
      <p>المدة: ${quiz.duration_minutes ? Number(quiz.duration_minutes) + " دقيقة" : "بدون مدة"}</p>

      <div class="quiz-actions">
        <a class="primary-btn mini-btn" href="admin-questions.html?quiz_id=${quiz.id}">
          إدارة الأسئلة
        </a>

        <a class="secondary-btn mini-btn" href="quiz-attempt.html?quiz_id=${quiz.id}" target="_blank">
          تجربة كطالب
        </a>

        <button type="button" class="secondary-btn mini-btn" onclick="editQuiz('${quiz.id}')">
          تعديل
        </button>

        <button type="button" class="secondary-btn mini-btn" onclick="toggleQuizStatus('${quiz.id}')">
          ${quiz.is_active ? "إخفاء" : "تفعيل"}
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deleteQuiz('${quiz.id}')">
          حذف
        </button>
      </div>
    `;

    quizzesList.appendChild(item);
  });
}

async function saveQuiz() {
  const quizId = quizIdInput.value;
  const courseId = courseSelect.value;
  const lessonId = lessonSelect.value || null;
  const title = quizTitleInput.value.trim();
  const description = quizDescriptionInput.value.trim();
  const durationMinutes = quizDurationInput.value ? Number(quizDurationInput.value) : null;
  const isActive = isActiveInput.checked;

  hideFormMessage(quizFormMessage);

  if (!courseId) {
    showFormMessage(quizFormMessage, "من فضلك اختر الكورس.", "error");
    return;
  }

  if (!title) {
    showFormMessage(quizFormMessage, "من فضلك اكتب عنوان الاختبار.", "error");
    return;
  }

  setButtonLoading(saveQuizBtn, true, quizId ? "جاري تحديث الاختبار..." : "جاري إضافة الاختبار...");

  const payload = {
    course_id: courseId,
    lesson_id: lessonId,
    title,
    description: description || null,
    duration_minutes: durationMinutes,
    is_active: isActive
  };

  let result;

  if (quizId) {
    result = await supabaseClient
      .from("quizzes")
      .update(payload)
      .eq("id", quizId);
  } else {
    result = await supabaseClient
      .from("quizzes")
      .insert({
        ...payload,
        total_degree: 0
      });
  }

  if (result.error) {
    console.log("Save quiz error:", result.error);
    showFormMessage(quizFormMessage, "حدث خطأ أثناء حفظ الاختبار. راجع RLS أو أسماء أعمدة جدول quizzes.", "error");
    setButtonLoading(saveQuizBtn, false, "حفظ الاختبار");
    return;
  }

  showFormMessage(quizFormMessage, quizId ? "تم تحديث الاختبار بنجاح." : "تم إضافة الاختبار بنجاح.", "success");

  resetQuizForm();
  await loadQuizzes(quizzesPage);

  setButtonLoading(saveQuizBtn, false, "حفظ الاختبار");
}

window.editQuiz = async function (quizId) {
  const quiz = quizzesData.find((item) => item.id === quizId);
  if (!quiz) return;

  quizIdInput.value = quiz.id;
  courseSelect.value = quiz.course_id || "";
  await loadLessonsByCourse(quiz.course_id, quiz.lesson_id);

  quizTitleInput.value = quiz.title || "";
  quizDescriptionInput.value = quiz.description || "";
  quizDurationInput.value = quiz.duration_minutes || "";
  isActiveInput.checked = quiz.is_active !== false;

  formTitle.textContent = "تعديل بيانات الاختبار";
  saveQuizBtn.innerHTML = `
    <span>تحديث الاختبار</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  quizForm.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

window.toggleQuizStatus = async function (quizId) {
  const quiz = quizzesData.find((item) => item.id === quizId);
  if (!quiz) return;

  const { error } = await supabaseClient
    .from("quizzes")
    .update({ is_active: !quiz.is_active })
    .eq("id", quizId);

  if (error) {
    console.log("Toggle quiz error:", error);
    alert("حدث خطأ أثناء تغيير حالة الاختبار.");
    return;
  }

  await loadQuizzes(quizzesPage);
};

window.deleteQuiz = async function (quizId) {
  const confirmDelete = confirm("هل أنت متأكد من حذف الاختبار؟ سيتم حذف الأسئلة والمحاولات المرتبطة به لو عامل Cascade في Supabase.");
  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("quizzes")
    .delete()
    .eq("id", quizId);

  if (error) {
    console.log("Delete quiz error:", error);
    alert("حدث خطأ أثناء حذف الاختبار. راجع العلاقات أو RLS.");
    return;
  }

  await loadQuizzes(quizzesPage);
};

function resetQuizForm() {
  quizForm.reset();
  quizIdInput.value = "";
  lessonSelect.innerHTML = `<option value="">اختر الكورس أولًا</option>`;
  isActiveInput.checked = true;
  formTitle.textContent = "إضافة اختبار جديد";

  saveQuizBtn.innerHTML = `
    <span>حفظ الاختبار</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  hideFormMessage(quizFormMessage);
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