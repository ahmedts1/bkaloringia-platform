const authActionsContainer = document.getElementById("authActions");

document.addEventListener("DOMContentLoaded", async () => {
  await renderAuthUI();
});

async function renderAuthUI() {
  if (!authActionsContainer) return;

  authActionsContainer.innerHTML = `
    <a href="login.html" class="login-btn">تسجيل الدخول</a>
    <a href="register.html" class="primary-btn small-header-btn">إنشاء حساب</a>
  `;

  const { user: currentUser, profile: profileData, error } = await AppAuth.getContext();

  if (error) {
    console.log("Auth UI context error:", error);
  }

  if (!currentUser || !profileData) {
    renderGuestHeader();
    return;
  }

  if (profileData.role === "admin") {
    renderAdminHeader(profileData);
    return;
  }

  if (profileData.role === "teacher") {
    renderTeacherHeader(profileData);
    return;
  }

  renderStudentHeader(profileData);
}

function renderGuestHeader() {
  authActionsContainer.innerHTML = `
    <a href="login.html" class="login-btn">تسجيل الدخول</a>
    <a href="register.html" class="primary-btn small-header-btn">إنشاء حساب</a>
  `;
}

function renderStudentHeader(profile) {
  const displayName = getShortName(profile.full_name) || "حسابي";

  authActionsContainer.innerHTML = `
    <a href="student-profile.html" class="user-chip">
      <i class="fa-solid fa-user-graduate"></i>
      <span>${escapeHtml(displayName)}</span>
    </a>

    <button type="button" class="logout-header-btn" id="authLogoutBtn">
      <i class="fa-solid fa-right-from-bracket"></i>
      خروج
    </button>
  `;

  attachLogoutEvent();
}

function renderTeacherHeader(profile) {
  const displayName = getShortName(profile.full_name) || "المدرس";

  authActionsContainer.innerHTML = `
    <a href="teacher-dashboard.html" class="user-chip">
      <i class="fa-solid fa-chalkboard-user"></i>
      <span>${escapeHtml(displayName)}</span>
    </a>

    <button type="button" class="logout-header-btn" id="authLogoutBtn">
      <i class="fa-solid fa-right-from-bracket"></i>
      خروج
    </button>
  `;

  attachLogoutEvent();
}

function renderAdminHeader(profile) {
  const displayName = getShortName(profile.full_name) || "الأدمن";

  authActionsContainer.innerHTML = `
    <a href="admin-dashboard.html" class="user-chip admin-chip">
      <i class="fa-solid fa-user-shield"></i>
      <span>${escapeHtml(displayName)}</span>
    </a>

    <button type="button" class="logout-header-btn" id="authLogoutBtn">
      <i class="fa-solid fa-right-from-bracket"></i>
      خروج
    </button>
  `;

  attachLogoutEvent();
}

function attachLogoutEvent() {
  const logoutBtn = document.getElementById("authLogoutBtn");

  if (!logoutBtn) return;

  logoutBtn.addEventListener("click", async () => {
    logoutBtn.disabled = true;
    logoutBtn.innerHTML = `
      <i class="fa-solid fa-spinner fa-spin"></i>
      خروج...
    `;

    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

function getShortName(fullName) {
  if (!fullName) return "";

  const parts = String(fullName)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "";

  if (parts.length === 1) return parts[0];

  return `${parts[0]} ${parts[1]}`;
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}