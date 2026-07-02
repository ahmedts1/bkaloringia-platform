const loginForm = document.getElementById("loginForm");

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const formMessage = document.getElementById("formMessage");
const loginBtn = document.getElementById("loginBtn");

document.addEventListener("DOMContentLoaded", async () => {
  await checkExistingSession();
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  hideMessage();

  if (!email || !password) {
    showMessage("من فضلك اكتب البريد الإلكتروني وكلمة المرور.", "error");
    return;
  }

  setLoading(true);

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: email,
    password: password
  });

  if (error) {
    console.log("Login error:", error);
    showMessage(getLoginErrorMessage(error.message), "error");
    setLoading(false);
    return;
  }

  const user = data.user;

  if (!user) {
    showMessage("حدث خطأ أثناء تسجيل الدخول. حاول مرة أخرى.", "error");
    setLoading(false);
    return;
  }

  showMessage("تم تسجيل الدخول بنجاح. جاري تحويلك...", "success");

  await redirectUserByRole(user.id);
});

async function checkExistingSession() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    console.log("Session error:", error);
    return;
  }

  const session = data.session;

  if (!session || !session.user) return;

  await redirectUserByRole(session.user.id);
}

async function redirectUserByRole(userId) {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  if (error) {
    console.log("Profile role error:", error);

    showMessage(
      "تم تسجيل الدخول، لكن لم نتمكن من قراءة نوع الحساب. تأكد أن المستخدم موجود في جدول profiles.",
      "error"
    );

    setLoading(false);
    return;
  }

  const role = data?.role || "student";

  if (role === "admin") {
    window.location.href = "admin-dashboard.html";
    return;
  }

  if (role === "teacher") {
    window.location.href = "teacher-dashboard.html";
    return;
  }

  window.location.href = "student-profile.html";
}

function setLoading(isLoading) {
  loginBtn.disabled = isLoading;

  if (isLoading) {
    loginBtn.innerHTML = `
      <span>جاري تسجيل الدخول...</span>
      <i class="fa-solid fa-spinner fa-spin"></i>
    `;
  } else {
    loginBtn.innerHTML = `
      <span>تسجيل الدخول</span>
      <i class="fa-solid fa-arrow-left"></i>
    `;
  }
}

function showMessage(message, type) {
  formMessage.textContent = message;
  formMessage.className = `form-message ${type}`;
  formMessage.classList.remove("hidden");
}

function hideMessage() {
  formMessage.textContent = "";
  formMessage.className = "form-message hidden";
}

function getLoginErrorMessage(message) {
  if (!message) return "حدث خطأ أثناء تسجيل الدخول.";

  if (message.includes("Invalid login credentials")) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  }

  if (message.includes("Email not confirmed")) {
    return "يجب تأكيد البريد الإلكتروني أولًا قبل تسجيل الدخول.";
  }

  if (message.includes("Invalid email")) {
    return "البريد الإلكتروني غير صحيح.";
  }

  return message;
}