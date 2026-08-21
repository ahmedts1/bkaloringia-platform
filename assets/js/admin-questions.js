const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const quizInfo = document.getElementById("quizInfo");
const questionsCount = document.getElementById("questionsCount");
const totalDegree = document.getElementById("totalDegree");

const questionForm = document.getElementById("questionForm");
const questionIdInput = document.getElementById("questionIdInput");
const questionTextInput = document.getElementById("questionTextInput");
const optionAInput = document.getElementById("optionAInput");
const optionBInput = document.getElementById("optionBInput");
const optionCInput = document.getElementById("optionCInput");
const optionDInput = document.getElementById("optionDInput");
const correctAnswerInput = document.getElementById("correctAnswerInput");
const degreeInput = document.getElementById("degreeInput");

const questionImageInput = document.getElementById("questionImageInput");
const currentQuestionImageBox = document.getElementById("currentQuestionImageBox");
const currentQuestionImageLink = document.getElementById("currentQuestionImageLink");

const questionFormMessage = document.getElementById("questionFormMessage");
const saveQuestionBtn = document.getElementById("saveQuestionBtn");
const resetQuestionBtn = document.getElementById("resetQuestionBtn");
const questionsList = document.getElementById("questionsList");

const params = new URLSearchParams(window.location.search);
const quizId = params.get("quiz_id");

let currentUser = null;
let currentProfile = null;
let currentQuiz = null;
let questionsData = [];

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

if (questionForm) {
  questionForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await saveQuestion();
  });
}

if (resetQuestionBtn) {
  resetQuestionBtn.addEventListener("click", () => {
    resetQuestionForm();
  });
}

async function initPage() {
  showLoading();

  if (!quizId) {
    showError("لم يتم تحديد الاختبار. افتح الصفحة من زر إدارة الأسئلة داخل إدارة الاختبارات.");
    return;
  }

  const context = await window.AppAuth.getContext();
  if (!context?.user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = context.user;
  currentProfile = context.profile;

  if (!loadAdminProfile()) return;

  await Promise.all([loadQuiz(), loadQuestions()]);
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

    showError("هذا الحساب لا يملك صلاحية دخول إدارة الأسئلة.");
    return false;
  }

  return true;
}

async function loadQuiz() {
  const { data, error } = await supabaseClient
    .from("quizzes")
    .select("id, course_id, lesson_id, title, description, duration_minutes, total_degree, is_active")
    .eq("id", quizId)
    .single();

  if (error || !data) {
    console.log("Quiz load error:", error);
    showError("لم يتم العثور على الاختبار.");
    return;
  }

  currentQuiz = data;

  quizInfo.innerHTML = `
    <strong>${escapeHtml(currentQuiz.title || "اختبار بدون عنوان")}</strong><br>
    ${escapeHtml(currentQuiz.description || "لا يوجد وصف.")}<br>
    المدة: ${currentQuiz.duration_minutes ? Number(currentQuiz.duration_minutes) + " دقيقة" : "بدون مدة"}<br>
    الحالة: ${currentQuiz.is_active ? "مفعل" : "مخفي"}
  `;
}

async function loadQuestions() {
  questionsList.innerHTML = `<p class="loading-text">جاري تحميل الأسئلة...</p>`;

  const { data, error } = await supabaseClient
    .from("questions")
    .select(`
      id,
      quiz_id,
      question_text,
      image_url,
      option_a,
      option_b,
      option_c,
      option_d,
      correct_answer,
      degree,
      created_at
    `)
    .eq("quiz_id", quizId)
    .order("created_at", { ascending: true });

  if (error) {
    console.log("Questions load error:", error);
    questionsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الأسئلة.</p>`;
    return;
  }

  questionsData = data || [];

  const degreeSum = questionsData.reduce((sum, question) => {
    return sum + Number(question.degree || 1);
  }, 0);

  questionsCount.textContent = questionsData.length;
  totalDegree.textContent = degreeSum;

  await updateQuizTotalDegree(degreeSum);

  renderQuestions();
}

function renderQuestions() {
  if (questionsData.length === 0) {
    questionsList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-circle-question"></i>
        <h3>لا توجد أسئلة حتى الآن</h3>
        <p>ابدأ بإضافة أول سؤال للاختبار.</p>
      </div>
    `;
    return;
  }

  questionsList.innerHTML = "";

  questionsData.forEach((question, index) => {
    const item = document.createElement("div");
    item.className = "question-item";

    item.innerHTML = `
      <h3>${index + 1}. ${escapeHtml(question.question_text || "")}</h3>

      ${question.image_url ? `
        <img
          src="${escapeHtml(question.image_url)}"
          alt="صورة السؤال"
          loading="lazy"
          decoding="async"
          style="width:100%; max-height:280px; object-fit:contain; border-radius:18px; background:#fff; border:1px solid rgba(217,237,249,.95); margin: 10px 0;"
        >
      ` : ""}

      <div class="question-options">
        <span class="${question.correct_answer === "A" ? "correct" : ""}">
          A: ${escapeHtml(question.option_a || "")}
        </span>

        <span class="${question.correct_answer === "B" ? "correct" : ""}">
          B: ${escapeHtml(question.option_b || "")}
        </span>

        <span class="${question.correct_answer === "C" ? "correct" : ""}">
          C: ${escapeHtml(question.option_c || "")}
        </span>

        <span class="${question.correct_answer === "D" ? "correct" : ""}">
          D: ${escapeHtml(question.option_d || "")}
        </span>
      </div>

      <div class="quiz-tags">
        <span>الإجابة الصحيحة: ${escapeHtml(question.correct_answer || "-")}</span>
        <span>الدرجة: ${Number(question.degree || 1)}</span>
        ${question.image_url ? `<span>بها صورة</span>` : `<span>بدون صورة</span>`}
      </div>

      <div class="quiz-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editQuestion('${question.id}')">
          تعديل
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deleteQuestion('${question.id}')">
          حذف
        </button>
      </div>
    `;

    questionsList.appendChild(item);
  });
}

async function saveQuestion() {
  const questionId = questionIdInput.value;

  const questionText = questionTextInput.value.trim();
  const optionA = optionAInput.value.trim();
  const optionB = optionBInput.value.trim();
  const optionC = optionCInput.value.trim();
  const optionD = optionDInput.value.trim();
  const correctAnswer = correctAnswerInput.value;
  const degree = Number(degreeInput.value || 1);

  hideFormMessage(questionFormMessage);

  if (!questionText || !optionA || !optionB || !optionC || !optionD || !correctAnswer) {
    showFormMessage(questionFormMessage, "من فضلك املأ كل بيانات السؤال.", "error");
    return;
  }

  if (degree < 1) {
    showFormMessage(questionFormMessage, "درجة السؤال لازم تكون 1 أو أكثر.", "error");
    return;
  }

  setButtonLoading(
    saveQuestionBtn,
    true,
    questionId ? "جاري تحديث السؤال..." : "جاري إضافة السؤال..."
  );

  let imageUrl = null;

  if (questionId) {
    const currentQuestion = questionsData.find((item) => item.id === questionId);
    imageUrl = currentQuestion?.image_url || null;
  }

  const imageFile = questionImageInput?.files && questionImageInput.files[0];

  if (imageFile) {
    const tempId = questionId || crypto.randomUUID();
    const uploadResult = await uploadQuestionImage(imageFile, tempId);

    if (!uploadResult.success) {
      showFormMessage(questionFormMessage, uploadResult.message, "error");
      setButtonLoading(saveQuestionBtn, false, questionId ? "تحديث السؤال" : "حفظ السؤال");
      return;
    }

    imageUrl = uploadResult.url;
  }

  const payload = {
    quiz_id: quizId,
    question_text: questionText,
    image_url: imageUrl,
    option_a: optionA,
    option_b: optionB,
    option_c: optionC,
    option_d: optionD,
    correct_answer: correctAnswer,
    degree
  };

  let result;

  if (questionId) {
    result = await supabaseClient
      .from("questions")
      .update(payload)
      .eq("id", questionId);
  } else {
    result = await supabaseClient
      .from("questions")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save question error:", result.error);
    showFormMessage(
      questionFormMessage,
      "حدث خطأ أثناء حفظ السؤال. راجع RLS أو أسماء أعمدة جدول questions.",
      "error"
    );
    setButtonLoading(saveQuestionBtn, false, questionId ? "تحديث السؤال" : "حفظ السؤال");
    return;
  }

  showFormMessage(
    questionFormMessage,
    questionId ? "تم تحديث السؤال بنجاح." : "تم إضافة السؤال بنجاح.",
    "success"
  );

  resetQuestionForm();
  await loadQuestions();

  setButtonLoading(saveQuestionBtn, false, "حفظ السؤال");
}

window.editQuestion = function (questionId) {
  const question = questionsData.find((item) => item.id === questionId);
  if (!question) return;

  questionIdInput.value = question.id;
  questionTextInput.value = question.question_text || "";
  optionAInput.value = question.option_a || "";
  optionBInput.value = question.option_b || "";
  optionCInput.value = question.option_c || "";
  optionDInput.value = question.option_d || "";
  correctAnswerInput.value = question.correct_answer || "";
  degreeInput.value = question.degree || 1;

  showCurrentQuestionImage(question.image_url);

  saveQuestionBtn.innerHTML = `
    <span>تحديث السؤال</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  questionForm.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

window.deleteQuestion = async function (questionId) {
  const confirmDelete = confirm("هل أنت متأكد من حذف السؤال؟");
  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("questions")
    .delete()
    .eq("id", questionId);

  if (error) {
    console.log("Delete question error:", error);
    alert("حدث خطأ أثناء حذف السؤال.");
    return;
  }

  await loadQuestions();
};

async function updateQuizTotalDegree(value) {
  const { error } = await supabaseClient
    .from("quizzes")
    .update({ total_degree: value })
    .eq("id", quizId);

  if (error) {
    console.log("Update quiz total degree error:", error);
  }
}

function resetQuestionForm() {
  questionForm.reset();

  questionIdInput.value = "";
  degreeInput.value = 1;

  if (questionImageInput) {
    questionImageInput.value = "";
  }

  hideCurrentQuestionImage();

  saveQuestionBtn.innerHTML = `
    <span>حفظ السؤال</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  hideFormMessage(questionFormMessage);
}

async function uploadQuestionImage(file, questionId) {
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
    maxWidth: 1600,
    maxHeight: 1200,
    quality: 0.84
  });
  const extension = getFileExtension(optimizedFile.name) || "webp";
  const safeQuestionId = questionId || crypto.randomUUID();
  const filePath = `questions/${quizId}/${safeQuestionId}-${Date.now()}.${extension}`;

  const { error } = await supabaseClient.storage
    .from("question-images")
    .upload(filePath, optimizedFile, {
      cacheControl: "31536000",
      contentType: optimizedFile.type || file.type,
      upsert: true
    });

  if (error) {
    console.log("Question image upload error:", error);

    return {
      success: false,
      message: "حدث خطأ أثناء رفع صورة السؤال. راجع Storage Policies."
    };
  }

  const { data } = supabaseClient.storage
    .from("question-images")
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

function showCurrentQuestionImage(url) {
  if (!currentQuestionImageBox || !currentQuestionImageLink) return;

  if (!url) {
    hideCurrentQuestionImage();
    return;
  }

  currentQuestionImageBox.classList.remove("hidden");
  currentQuestionImageLink.href = url;
}

function hideCurrentQuestionImage() {
  if (!currentQuestionImageBox || !currentQuestionImageLink) return;

  currentQuestionImageBox.classList.add("hidden");
  currentQuestionImageLink.href = "#";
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