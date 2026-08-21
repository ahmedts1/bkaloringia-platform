const quizTitle = document.getElementById("quizTitle");
const quizDescription = document.getElementById("quizDescription");
const quizDuration = document.getElementById("quizDuration");
const quizDegree = document.getElementById("quizDegree");
const questionsCount = document.getElementById("questionsCount");

const questionsContainer = document.getElementById("questionsContainer");
const attemptForm = document.getElementById("attemptForm");
const submitBtn = document.getElementById("submitBtn");
const resultContainer = document.getElementById("resultContainer");

const params = new URLSearchParams(window.location.search);
const quizId = params.get("quiz_id");

let currentUser = null;
let currentProfile = null;
let currentQuiz = null;
let questionsData = [];
let secureQuizMode = false;

document.addEventListener("DOMContentLoaded", async () => {
  const { user, profile, error } = await AppAuth.getContext();

  if (error) {
    console.log("Quiz auth context error:", error);
  }

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = user;
  currentProfile = profile || null;

  if (!currentProfile) {
    showPageError("لم نتمكن من قراءة بيانات حسابك.");
    return;
  }

  await loadQuiz();
  await loadQuestions();
});

attemptForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitAttempt();
});

async function loadQuiz() {
  if (!quizId) {
    showPageError("لم يتم تحديد الاختبار.");
    return;
  }

  const { data, error } = await supabaseClient
    .from("quizzes")
    .select("id, course_id, lesson_id, title, description, duration_minutes, total_degree, is_active")
    .eq("id", quizId)
    .eq("is_active", true)
    .single();

  if (error || !data) {
    console.log("Quiz error:", error);
    showPageError("الاختبار غير موجود أو غير مفعل.");
    return;
  }

  currentQuiz = data;

  quizTitle.textContent = currentQuiz.title || "اختبار بدون عنوان";
  quizDescription.textContent = currentQuiz.description || "قم بالإجابة عن الأسئلة ثم اضغط إرسال.";
  quizDuration.textContent = currentQuiz.duration_minutes
    ? `المدة: ${Number(currentQuiz.duration_minutes)} دقيقة`
    : "المدة: بدون مدة";
  quizDegree.textContent = `الدرجة: ${Number(currentQuiz.total_degree || 0)}`;
}

async function loadQuestions() {
  if (!currentQuiz) return;

  // Secure path: answers stay in PostgreSQL and are never returned to the browser.
  const { data: secureData, error: secureError } = await supabaseClient.rpc("get_quiz_questions", {
    p_quiz_id: currentQuiz.id
  });

  if (!secureError) {
    secureQuizMode = true;
    questionsData = (secureData || []).map((question) => ({
      id: question.id,
      question_text: question.question_text,
      image_url: question.image_url,
      option_a: question.option_a,
      option_b: question.option_b,
      option_c: question.option_c,
      option_d: question.option_d,
      degree: question.degree
    }));
    finishQuestionsLoad();
    return;
  }

  const isMissingRpc = String(secureError?.code || "") === "PGRST202" || /get_quiz_questions/i.test(String(secureError?.message || ""));
  if (!isMissingRpc) {
    console.log("Secure quiz questions RPC error:", secureError);
  }

  // Backward-compatible fallback for the existing database until the SQL migration is applied.
  // IMPORTANT: the quiz_id filter prevents loading questions from every quiz.
  const { data, error } = await supabaseClient
    .from("questions")
    .select("id, question_text, image_url, option_a, option_b, option_c, option_d, correct_answer, degree")
    .eq("quiz_id", currentQuiz.id)
    .order("created_at", { ascending: true });

  if (error) {
    console.log("Questions error:", error);
    showPageError("حدث خطأ أثناء تحميل الأسئلة.");
    return;
  }

  secureQuizMode = false;
  questionsData = data || [];
  finishQuestionsLoad();
}

function finishQuestionsLoad() {
  if (questionsData.length === 0) {
    questionsContainer.innerHTML = `<p class="empty-text">لا توجد أسئلة في هذا الاختبار حتى الآن.</p>`;
    submitBtn.style.display = "none";
    return;
  }

  questionsCount.textContent = `الأسئلة: ${questionsData.length}`;
  renderQuestions();
}

function renderQuestions() {
  questionsContainer.innerHTML = questionsData.map((question, index) => {
    return `
      <div class="attempt-question">
        <h3>${index + 1}. ${escapeHtml(question.question_text || "")}</h3>

        ${question.image_url ? `
          <img
            src="${escapeHtml(question.image_url)}"
            alt="صورة السؤال"
            loading="lazy"
            decoding="async"
            style="width:100%; max-height:360px; object-fit:contain; border-radius:18px; margin:12px 0; background:#fff; border:1px solid rgba(217,237,249,.95);"
          >
        ` : ""}

        ${renderOption(question, "A", question.option_a)}
        ${renderOption(question, "B", question.option_b)}
        ${renderOption(question, "C", question.option_c)}
        ${renderOption(question, "D", question.option_d)}

        <p style="color: var(--muted); font-weight: 800;">
          درجة السؤال: ${Number(question.degree || 1)}
        </p>
      </div>
    `;
  }).join("");
}

function renderOption(question, value, text) {
  return `
    <label class="attempt-option">
      <input type="radio" name="question_${question.id}" value="${value}" required>
      <strong>${value}:</strong>
      ${escapeHtml(text || "")}
    </label>
  `;
}

function collectSelectedAnswers() {
  return questionsData.map((question) => {
    const selectedInput = document.querySelector(`input[name="question_${question.id}"]:checked`);
    return {
      question_id: question.id,
      selected_answer: selectedInput ? selectedInput.value : null
    };
  });
}

async function submitAttempt() {
  if (!currentUser || !currentQuiz || questionsData.length === 0) {
    alert("لا يمكن إرسال الاختبار الآن.");
    return;
  }

  setButtonLoading(submitBtn, true, "جاري حفظ النتيجة...");

  try {
    if (secureQuizMode) {
      const result = await submitSecureAttempt();
      attemptForm.style.display = "none";
      showResult(result.score, result.totalDegree);
      return;
    }

    const result = calculateFallbackResult();
    const attemptId = await createFallbackAttempt(result.score, result.totalDegree);

    if (!attemptId) {
      throw new Error("Attempt was not created");
    }

    await saveFallbackStudentAnswers(attemptId, result.answers);

    attemptForm.style.display = "none";
    showResult(result.score, result.totalDegree);
  } catch (error) {
    console.log("Submit attempt error:", error);
    alert("حدث خطأ أثناء إرسال الإجابات. لم يتم احتساب محاولة ناقصة.");
    setButtonLoading(submitBtn, false, "إرسال الإجابات");
  }
}

async function submitSecureAttempt() {
  const { data, error } = await supabaseClient.rpc("submit_quiz_attempt", {
    p_quiz_id: currentQuiz.id,
    p_answers: collectSelectedAnswers()
  });

  if (error) throw error;

  const row = Array.isArray(data) ? data[0] : data;
  const score = Number(row?.score || 0);
  const totalDegree = Number(row?.total_degree || currentQuiz.total_degree || 0);

  return { score, totalDegree };
}

function calculateFallbackResult() {
  let score = 0;
  let totalDegree = 0;
  const answers = [];

  questionsData.forEach((question) => {
    const selectedInput = document.querySelector(`input[name="question_${question.id}"]:checked`);
    const selectedAnswer = selectedInput ? selectedInput.value : null;

    const degree = Number(question.degree || 1);
    const isCorrect = selectedAnswer === question.correct_answer;
    const degreeAwarded = isCorrect ? degree : 0;

    totalDegree += degree;
    score += degreeAwarded;

    answers.push({
      question_id: question.id,
      selected_answer: selectedAnswer,
      is_correct: isCorrect,
      degree_awarded: degreeAwarded
    });
  });

  return { score, totalDegree, answers };
}

async function createFallbackAttempt(score, totalDegree) {
  const { data, error } = await supabaseClient
    .from("student_quiz_attempts")
    .insert({
      quiz_id: quizId,
      student_id: currentUser.id,
      score,
      total_degree: totalDegree,
      submitted_at: new Date().toISOString(),
      status: "submitted"
    })
    .select("id")
    .single();

  if (error) {
    console.log("Create attempt error:", error);
    return null;
  }

  return data.id;
}

async function saveFallbackStudentAnswers(attemptId, answers) {
  const rows = answers.map((answer) => ({
    attempt_id: attemptId,
    question_id: answer.question_id,
    selected_answer: answer.selected_answer,
    is_correct: answer.is_correct,
    degree_awarded: answer.degree_awarded
  }));

  const { error } = await supabaseClient
    .from("student_answers")
    .insert(rows);

  if (error) {
    console.log("Save answers error:", error);
    throw error;
  }
}

function showResult(score, totalDegree) {
  const percentage = totalDegree > 0 ? Math.round((score / totalDegree) * 100) : 0;

  resultContainer.innerHTML = `
    <div class="result-box">
      <h2>تم إرسال الاختبار بنجاح</h2>
      <p>درجتك: ${score} من ${totalDegree}</p>
      <p>النسبة: ${percentage}%</p>
      <a href="student-profile.html" class="primary-btn" style="margin-top: 16px;">
        الرجوع لحسابي
      </a>
    </div>
  `;
}

function showPageError(message) {
  quizTitle.textContent = "حدث خطأ";
  quizDescription.textContent = message;
  quizDuration.textContent = "المدة: --";
  quizDegree.textContent = "الدرجة: --";
  questionsCount.textContent = "الأسئلة: --";

  questionsContainer.innerHTML = `
    <div class="form-message error">
      ${escapeHtml(message)}
    </div>
  `;

  submitBtn.style.display = "none";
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
      <i class="fa-solid fa-paper-plane"></i>
    `;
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
