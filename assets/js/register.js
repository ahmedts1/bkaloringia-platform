const registerForm = document.getElementById("registerForm");

const fullNameInput = document.getElementById("fullName");
const phoneInput = document.getElementById("phone");
const governorateInput = document.getElementById("governorate");

const stageSelect = document.getElementById("stageSelect");
const trackGroup = document.getElementById("trackGroup");
const trackSelect = document.getElementById("trackSelect");

const parentNameInput = document.getElementById("parentName");
const parentPhoneInput = document.getElementById("parentPhone");

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");

const formMessage = document.getElementById("formMessage");
const registerBtn = document.getElementById("registerBtn");

let stagesList = [];
let selectedStage = null;

document.addEventListener("DOMContentLoaded", async () => {
  await loadStages();
});

stageSelect.addEventListener("change", async () => {
  const stageId = stageSelect.value;

  selectedStage = stagesList.find((stage) => stage.id === stageId);

  trackSelect.innerHTML = `<option value="">اختر المسار</option>`;
  trackGroup.classList.add("hidden");
  trackSelect.removeAttribute("required");

  if (!selectedStage) return;

  if (selectedStage.is_coming_soon) {
    showMessage("هذه المرحلة ستكون متاحة العام القادم.", "error");
    stageSelect.value = "";
    selectedStage = null;
    return;
  }

  if (selectedStage.slug === "second-baccalaureate") {
    trackGroup.classList.remove("hidden");
    trackSelect.setAttribute("required", "required");
    await loadTracks(selectedStage.id);
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const fullName = fullNameInput.value.trim();
  const phone = phoneInput.value.trim();
  const governorate = governorateInput.value.trim();

  const stageId = stageSelect.value;
  const trackId = trackSelect.value || null;

  const parentName = parentNameInput.value.trim();
  const parentPhone = parentPhoneInput.value.trim();

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  hideMessage();

  if (!fullName || !phone || !governorate || !stageId || !parentName || !parentPhone || !email || !password) {
    showMessage("من فضلك أكمل كل البيانات المطلوبة.", "error");
    return;
  }

  if (selectedStage && selectedStage.slug === "second-baccalaureate" && !trackId) {
    showMessage("من فضلك اختر المسار الخاص بتانية بكالوريا.", "error");
    return;
  }

  if (password.length < 6) {
    showMessage("كلمة المرور يجب أن تكون 6 أحرف على الأقل.", "error");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("كلمة المرور وتأكيد كلمة المرور غير متطابقين.", "error");
    return;
  }

  setLoading(true);

  const { data: authData, error: authError } = await supabaseClient.auth.signUp({
    email: email,
    password: password
  });

  if (authError) {
    console.log("Auth signup error:", authError);
    showMessage(getAuthErrorMessage(authError.message), "error");
    setLoading(false);
    return;
  }

  const user = authData.user;

  if (!user) {
    showMessage("تم إرسال رسالة تأكيد إلى بريدك الإلكتروني. بعد التأكيد يمكنك تسجيل الدخول.", "success");
    registerForm.reset();
    trackGroup.classList.add("hidden");
    setLoading(false);
    return;
  }

  const { error: profileError } = await supabaseClient
    .from("profiles")
    .insert({
      id: user.id,
      full_name: fullName,
      phone: phone,
      governorate: governorate,
      stage_id: stageId,
      track_id: trackId,
      parent_name: parentName,
      parent_phone: parentPhone,
      email: email,
      role: "student"
    });

  if (profileError) {
    console.log("Profile insert error:", profileError);

    showMessage(
      "تم إنشاء الحساب، لكن حدثت مشكلة في حفظ بيانات الطالب. راجع إعدادات جدول profiles أو RLS.",
      "error"
    );

    setLoading(false);
    return;
  }

  showMessage("تم إنشاء الحساب بنجاح. سيتم تحويلك لتسجيل الدخول الآن.", "success");

  setTimeout(() => {
    window.location.href = "login.html";
  }, 1600);
});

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

  if (!data || data.length === 0) {
    stageSelect.innerHTML = `<option value="">لا توجد مراحل متاحة</option>`;
    return;
  }

  stagesList = data;

  stageSelect.innerHTML = `<option value="">اختر المرحلة</option>`;

  data.forEach((stage) => {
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

  if (!data || data.length === 0) {
    trackSelect.innerHTML = `<option value="">لا توجد مسارات متاحة</option>`;
    return;
  }

  trackSelect.innerHTML = `<option value="">اختر المسار</option>`;

  data.forEach((track) => {
    const option = document.createElement("option");
    option.value = track.id;
    option.textContent = track.name;
    trackSelect.appendChild(option);
  });
}

function setLoading(isLoading) {
  registerBtn.disabled = isLoading;

  if (isLoading) {
    registerBtn.innerHTML = `
      <span>جاري إنشاء الحساب...</span>
      <i class="fa-solid fa-spinner fa-spin"></i>
    `;
  } else {
    registerBtn.innerHTML = `
      <span>إنشاء الحساب</span>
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

function getAuthErrorMessage(message) {
  if (!message) return "حدث خطأ أثناء إنشاء الحساب.";

  if (message.includes("User already registered")) {
    return "هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول.";
  }

  if (message.includes("Password should be at least")) {
    return "كلمة المرور ضعيفة. يجب أن تكون 6 أحرف على الأقل.";
  }

  if (message.includes("Invalid email")) {
    return "البريد الإلكتروني غير صحيح.";
  }

  return message;
}