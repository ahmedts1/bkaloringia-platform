const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const stagesCount = document.getElementById("stagesCount");

const stageForm = document.getElementById("stageForm");
const stageIdInput = document.getElementById("stageIdInput");
const stageNameInput = document.getElementById("stageNameInput");
const stageSlugInput = document.getElementById("stageSlugInput");
const stageOrderInput = document.getElementById("stageOrderInput");
const stageComingSoonInput = document.getElementById("stageComingSoonInput");
const stageFormMessage = document.getElementById("stageFormMessage");
const saveStageBtn = document.getElementById("saveStageBtn");
const resetStageBtn = document.getElementById("resetStageBtn");
const stagesList = document.getElementById("stagesList");

const trackForm = document.getElementById("trackForm");
const trackIdInput = document.getElementById("trackIdInput");
const trackStageSelect = document.getElementById("trackStageSelect");
const trackNameInput = document.getElementById("trackNameInput");
const trackSlugInput = document.getElementById("trackSlugInput");
const trackOrderInput = document.getElementById("trackOrderInput");
const trackFormMessage = document.getElementById("trackFormMessage");
const saveTrackBtn = document.getElementById("saveTrackBtn");
const resetTrackBtn = document.getElementById("resetTrackBtn");
const tracksList = document.getElementById("tracksList");

let currentUser = null;
let currentProfile = null;
let stagesData = [];
let tracksData = [];

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

stageForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveStage();
});

trackForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveTrack();
});

resetStageBtn.addEventListener("click", () => {
  resetStageForm();
});

resetTrackBtn.addEventListener("click", () => {
  resetTrackForm();
});

stageNameInput.addEventListener("input", () => {
  if (!stageSlugInput.value.trim()) {
    stageSlugInput.value = makeSlug(stageNameInput.value);
  }
});

trackNameInput.addEventListener("input", () => {
  if (!trackSlugInput.value.trim()) {
    trackSlugInput.value = makeSlug(trackNameInput.value);
  }
});

async function initPage() {
  showLoading();

  const { data: userData, error: userError } = await supabaseClient.auth.getUser();

  if (userError) {
    console.log("Get user error:", userError);
    showError("حدث خطأ أثناء التحقق من تسجيل الدخول.");
    return;
  }

  if (!userData || !userData.user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = userData.user;

  await loadAdminProfile(currentUser.id);
  await loadStages();
  await loadTracks();

  hideLoading();
}

async function loadAdminProfile(userId) {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", userId)
    .single();

  if (error) {
    console.log("Admin profile error:", error);
    showError("لم نتمكن من قراءة بيانات الحساب من جدول profiles.");
    return;
  }

  if (!data) {
    showError("هذا الحساب غير موجود داخل جدول profiles.");
    return;
  }

  if (data.role !== "admin") {
    if (data.role === "student") {
      window.location.href = "student-profile.html";
      return;
    }

    if (data.role === "teacher") {
      window.location.href = "teacher-dashboard.html";
      return;
    }

    showError("هذا الحساب لا يملك صلاحية دخول صفحة إدارة المراحل.");
    return;
  }

  currentProfile = data;
}

async function loadStages() {
  stagesList.innerHTML = `<p class="loading-text">جاري تحميل المراحل...</p>`;
  trackStageSelect.innerHTML = `<option value="">جاري تحميل المراحل...</option>`;

  const { data, error } = await supabaseClient
    .from("stages")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Stages error:", error);
    stagesList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المراحل.</p>`;
    trackStageSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل المراحل</option>`;
    return;
  }

  stagesData = data || [];
  stagesCount.textContent = stagesData.length;

  renderStages();
  fillStagesSelect();
}

function renderStages() {
  if (stagesData.length === 0) {
    stagesList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-school"></i>
        <h3>لا توجد مراحل حتى الآن</h3>
        <p>ابدأ بإضافة أول مرحلة من النموذج.</p>
      </div>
    `;
    return;
  }

  stagesList.innerHTML = "";

  stagesData.forEach((stage) => {
    const item = document.createElement("div");
    item.className = "admin-list-item";

    item.innerHTML = `
      <div class="admin-item-main">
        <div class="admin-avatar">
          <i class="fa-solid fa-school"></i>
        </div>

        <div>
          <h3>${escapeHtml(stage.name || "مرحلة بدون اسم")}</h3>
          <p>${escapeHtml(stage.slug || "-")}</p>
        </div>
      </div>

      <div class="admin-item-meta">
        <span>الترتيب: ${Number(stage.sort_order || 1)}</span>
        <span>${stage.is_coming_soon ? "غير متاحة حاليًا" : "متاحة"}</span>
      </div>

      <div class="item-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editStage('${stage.id}')">
          تعديل
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deleteStage('${stage.id}')">
          حذف
        </button>
      </div>
    `;

    stagesList.appendChild(item);
  });
}

function fillStagesSelect() {
  trackStageSelect.innerHTML = `<option value="">اختر المرحلة</option>`;

  stagesData.forEach((stage) => {
    const option = document.createElement("option");
    option.value = stage.id;
    option.textContent = stage.name || "مرحلة بدون اسم";
    trackStageSelect.appendChild(option);
  });
}

window.editStage = function (stageId) {
  const stage = stagesData.find((item) => item.id === stageId);

  if (!stage) return;

  stageIdInput.value = stage.id;
  stageNameInput.value = stage.name || "";
  stageSlugInput.value = stage.slug || "";
  stageOrderInput.value = stage.sort_order || 1;
  stageComingSoonInput.checked = Boolean(stage.is_coming_soon);

  saveStageBtn.innerHTML = `
    <span>تحديث المرحلة</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("stagesPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveStage() {
  const stageId = stageIdInput.value;
  const name = stageNameInput.value.trim();
  const slug = stageSlugInput.value.trim();
  const sortOrder = Number(stageOrderInput.value || 1);
  const isComingSoon = stageComingSoonInput.checked;

  hideFormMessage(stageFormMessage);

  if (!name || !slug) {
    showFormMessage(stageFormMessage, "من فضلك اكتب اسم المرحلة والـ slug.", "error");
    return;
  }

  setButtonLoading(saveStageBtn, true, stageId ? "جاري تحديث المرحلة..." : "جاري حفظ المرحلة...");

  const payload = {
    name: name,
    slug: slug,
    sort_order: sortOrder,
    is_coming_soon: isComingSoon
  };

  let result;

  if (stageId) {
    result = await supabaseClient
      .from("stages")
      .update(payload)
      .eq("id", stageId);
  } else {
    result = await supabaseClient
      .from("stages")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save stage error:", result.error);
    showFormMessage(stageFormMessage, "حدث خطأ أثناء حفظ المرحلة. راجع RLS أو أسماء الأعمدة.", "error");
    setButtonLoading(saveStageBtn, false, stageId ? "تحديث المرحلة" : "حفظ المرحلة");
    return;
  }

  showFormMessage(stageFormMessage, stageId ? "تم تحديث المرحلة بنجاح." : "تم إضافة المرحلة بنجاح.", "success");

  resetStageForm();
  await loadStages();
  await loadTracks();

  setButtonLoading(saveStageBtn, false, "حفظ المرحلة");
}

window.deleteStage = async function (stageId) {
  const confirmDelete = confirm("هل أنت متأكد من حذف هذه المرحلة؟ سيتم التأثير على المسارات والكورسات المرتبطة بها.");

  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("stages")
    .delete()
    .eq("id", stageId);

  if (error) {
    alert("حدث خطأ أثناء حذف المرحلة. قد تكون مرتبطة بكورسات أو طلاب.");
    console.log("Delete stage error:", error);
    return;
  }

  await loadStages();
  await loadTracks();
};

function resetStageForm() {
  stageForm.reset();
  stageIdInput.value = "";
  stageOrderInput.value = 1;
  stageComingSoonInput.checked = false;

  hideFormMessage(stageFormMessage);

  saveStageBtn.innerHTML = `
    <span>حفظ المرحلة</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;
}

async function loadTracks() {
  tracksList.innerHTML = `<p class="loading-text">جاري تحميل المسارات...</p>`;

  const { data, error } = await supabaseClient
    .from("tracks")
    .select(`
      id,
      name,
      slug,
      sort_order,
      stage_id,
      stages (
        name
      )
    `)
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Tracks error:", error);
    tracksList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المسارات.</p>`;
    return;
  }

  tracksData = data || [];
  renderTracks();
}

function renderTracks() {
  if (tracksData.length === 0) {
    tracksList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-route"></i>
        <h3>لا توجد مسارات حتى الآن</h3>
        <p>ابدأ بإضافة المسارات الخاصة بتانية بكالوريا أو أي مرحلة أخرى.</p>
      </div>
    `;
    return;
  }

  tracksList.innerHTML = "";

  tracksData.forEach((track) => {
    const item = document.createElement("div");
    item.className = "admin-list-item";

    item.innerHTML = `
      <div class="admin-item-main">
        <div class="admin-avatar">
          <i class="fa-solid fa-route"></i>
        </div>

        <div>
          <h3>${escapeHtml(track.name || "مسار بدون اسم")}</h3>
          <p>${escapeHtml(track.slug || "-")}</p>
        </div>
      </div>

      <div class="admin-item-meta">
        <span>${escapeHtml(track.stages?.name || "مرحلة غير محددة")}</span>
        <span>الترتيب: ${Number(track.sort_order || 1)}</span>
      </div>

      <div class="item-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editTrack('${track.id}')">
          تعديل
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deleteTrack('${track.id}')">
          حذف
        </button>
      </div>
    `;

    tracksList.appendChild(item);
  });
}

window.editTrack = function (trackId) {
  const track = tracksData.find((item) => item.id === trackId);

  if (!track) return;

  trackIdInput.value = track.id;
  trackStageSelect.value = track.stage_id || "";
  trackNameInput.value = track.name || "";
  trackSlugInput.value = track.slug || "";
  trackOrderInput.value = track.sort_order || 1;

  saveTrackBtn.innerHTML = `
    <span>تحديث المسار</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("tracksPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveTrack() {
  const trackId = trackIdInput.value;
  const stageId = trackStageSelect.value;
  const name = trackNameInput.value.trim();
  const slug = trackSlugInput.value.trim();
  const sortOrder = Number(trackOrderInput.value || 1);

  hideFormMessage(trackFormMessage);

  if (!stageId || !name || !slug) {
    showFormMessage(trackFormMessage, "من فضلك اختر المرحلة واكتب اسم المسار والـ slug.", "error");
    return;
  }

  setButtonLoading(saveTrackBtn, true, trackId ? "جاري تحديث المسار..." : "جاري حفظ المسار...");

  const payload = {
    stage_id: stageId,
    name: name,
    slug: slug,
    sort_order: sortOrder
  };

  let result;

  if (trackId) {
    result = await supabaseClient
      .from("tracks")
      .update(payload)
      .eq("id", trackId);
  } else {
    result = await supabaseClient
      .from("tracks")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save track error:", result.error);
    showFormMessage(trackFormMessage, "حدث خطأ أثناء حفظ المسار. راجع RLS أو أسماء الأعمدة.", "error");
    setButtonLoading(saveTrackBtn, false, trackId ? "تحديث المسار" : "حفظ المسار");
    return;
  }

  showFormMessage(trackFormMessage, trackId ? "تم تحديث المسار بنجاح." : "تم إضافة المسار بنجاح.", "success");

  resetTrackForm();
  await loadTracks();

  setButtonLoading(saveTrackBtn, false, "حفظ المسار");
}

window.deleteTrack = async function (trackId) {
  const confirmDelete = confirm("هل أنت متأكد من حذف هذا المسار؟");

  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("tracks")
    .delete()
    .eq("id", trackId);

  if (error) {
    alert("حدث خطأ أثناء حذف المسار. قد يكون مرتبطًا بكورسات أو طلاب.");
    console.log("Delete track error:", error);
    return;
  }

  await loadTracks();
};

function resetTrackForm() {
  trackForm.reset();
  trackIdInput.value = "";
  trackOrderInput.value = 1;

  hideFormMessage(trackFormMessage);

  saveTrackBtn.innerHTML = `
    <span>حفظ المسار</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;
}

function makeSlug(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replaceAll("أ", "a")
    .replaceAll("إ", "a")
    .replaceAll("آ", "a")
    .replaceAll("ا", "a")
    .replaceAll("ب", "b")
    .replaceAll("ت", "t")
    .replaceAll("ث", "th")
    .replaceAll("ج", "g")
    .replaceAll("ح", "h")
    .replaceAll("خ", "kh")
    .replaceAll("د", "d")
    .replaceAll("ذ", "z")
    .replaceAll("ر", "r")
    .replaceAll("ز", "z")
    .replaceAll("س", "s")
    .replaceAll("ش", "sh")
    .replaceAll("ص", "s")
    .replaceAll("ض", "d")
    .replaceAll("ط", "t")
    .replaceAll("ظ", "z")
    .replaceAll("ع", "a")
    .replaceAll("غ", "gh")
    .replaceAll("ف", "f")
    .replaceAll("ق", "q")
    .replaceAll("ك", "k")
    .replaceAll("ل", "l")
    .replaceAll("م", "m")
    .replaceAll("ن", "n")
    .replaceAll("ه", "h")
    .replaceAll("و", "w")
    .replaceAll("ي", "y")
    .replaceAll("ى", "a")
    .replaceAll("ة", "h")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function setButtonLoading(button, isLoading, text) {
  button.disabled = isLoading;

  if (isLoading) {
    button.innerHTML = `
      <span>${text}</span>
      <i class="fa-solid fa-spinner fa-spin"></i>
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