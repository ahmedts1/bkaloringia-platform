const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const assignmentsCount = document.getElementById("assignmentsCount");

const assignmentForm = document.getElementById("assignmentForm");
const assignmentIdInput = document.getElementById("assignmentIdInput");

const teacherSelect = document.getElementById("teacherSelect");
const stageSelect = document.getElementById("stageSelect");
const trackGroup = document.getElementById("trackGroup");
const trackSelect = document.getElementById("trackSelect");

const assignmentFormMessage = document.getElementById("assignmentFormMessage");
const saveAssignmentBtn = document.getElementById("saveAssignmentBtn");
const resetAssignmentBtn = document.getElementById("resetAssignmentBtn");

const filterTeacherSelect = document.getElementById("filterTeacherSelect");
const filterStageSelect = document.getElementById("filterStageSelect");

const assignmentsList = document.getElementById("assignmentsList");

let currentUser = null;
let currentProfile = null;

let teachersData = [];
let stagesData = [];
let tracksData = [];
let assignmentsData = [];

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}
assignmentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveAssignment();
});

resetAssignmentBtn.addEventListener("click", () => {
  resetAssignmentForm();
});

stageSelect.addEventListener("change", () => {
  handleStageChange(stageSelect.value, null);
});

filterTeacherSelect.addEventListener("change", () => {
  renderAssignments();
});

filterStageSelect.addEventListener("change", () => {
  renderAssignments();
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

  await Promise.all([
    loadTeachers(),
    loadStages(),
    loadTracks()
  ]);

  await loadAssignments();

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

    showError("هذا الحساب لا يملك صلاحية دخول صفحة ربط المدرسين.");
    return;
  }

  currentProfile = data;
}

async function loadTeachers() {
  teacherSelect.innerHTML = `<option value="">جاري تحميل المدرسين...</option>`;
  filterTeacherSelect.innerHTML = `<option value="">كل المدرسين</option>`;

  const { data, error } = await supabaseClient
    .from("teachers")
    .select("id, name, image_url")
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
    if (stage.is_coming_soon) return;

    const option = document.createElement("option");
    option.value = stage.id;
    option.textContent = stage.name || "مرحلة بدون اسم";
    stageSelect.appendChild(option);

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
  const stageTracks = tracksData.filter((track) => track.stage_id === stageId);

  trackSelect.innerHTML = `<option value="">اختر المسار</option>`;
  trackGroup.classList.add("hidden");
  trackSelect.removeAttribute("required");

  if (!stageId || stageTracks.length === 0) {
    return;
  }

  trackGroup.classList.remove("hidden");
  trackSelect.setAttribute("required", "required");

  stageTracks.forEach((track) => {
    const option = document.createElement("option");
    option.value = track.id;
    option.textContent = track.name || "مسار بدون اسم";
    trackSelect.appendChild(option);
  });

  if (selectedTrackId) {
    trackSelect.value = selectedTrackId;
  }
}

async function loadAssignments() {
  assignmentsList.innerHTML = `<p class="loading-text">جاري تحميل روابط المدرسين...</p>`;

  const { data, error } = await supabaseClient
    .from("teacher_stage_tracks")
    .select(`
      id,
      teacher_id,
      stage_id,
      track_id,
      created_at,
      teachers (
        id,
        name,
        image_url
      ),
      stages (
        id,
        name,
        slug
      ),
      tracks (
        id,
        name,
        slug
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Assignments error:", error);
    assignmentsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل روابط المدرسين.</p>`;
    return;
  }

  assignmentsData = data || [];
  assignmentsCount.textContent = assignmentsData.length;

  renderAssignments();
}

function renderAssignments() {
  const teacherFilter = filterTeacherSelect.value;
  const stageFilter = filterStageSelect.value;

  let filtered = assignmentsData;

  if (teacherFilter) {
    filtered = filtered.filter((item) => item.teacher_id === teacherFilter);
  }

  if (stageFilter) {
    filtered = filtered.filter((item) => item.stage_id === stageFilter);
  }

  if (filtered.length === 0) {
    assignmentsList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-link-slash"></i>
        <h3>لا توجد روابط حاليًا</h3>
        <p>ابدأ بربط مدرس بمرحلة أو مسار من النموذج الموجود بجانب القائمة.</p>
      </div>
    `;
    return;
  }

  assignmentsList.innerHTML = "";

  filtered.forEach((assignment) => {
    const teacherName = assignment.teachers?.name || "مدرس غير محدد";
    const teacherImage =
      assignment.teachers?.image_url ||
      "https://placehold.co/300x300/e2f3ff/1769aa?text=Teacher";

    const stageName = assignment.stages?.name || "مرحلة غير محددة";
    const trackName = assignment.tracks?.name || "بدون مسار";

    const item = document.createElement("div");
    item.className = "admin-list-item";

    item.innerHTML = `
      <div class="admin-item-main">
        <img
          class="admin-teacher-img"
          src="${teacherImage}"
          alt="${escapeHtml(teacherName)}"
        >

        <div>
          <h3>${escapeHtml(teacherName)}</h3>
          <p>
            ${escapeHtml(stageName)}
            ${assignment.tracks ? ` / ${escapeHtml(trackName)}` : ""}
          </p>
        </div>
      </div>

      <div class="admin-item-meta">
        <span>${escapeHtml(stageName)}</span>
        <span>${escapeHtml(trackName)}</span>
      </div>

      <div class="item-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editAssignment('${assignment.id}')">
          تعديل
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deleteAssignment('${assignment.id}')">
          حذف
        </button>
      </div>
    `;

    assignmentsList.appendChild(item);
  });
}

window.editAssignment = function (assignmentId) {
  const assignment = assignmentsData.find((item) => item.id === assignmentId);

  if (!assignment) return;

  assignmentIdInput.value = assignment.id;
  teacherSelect.value = assignment.teacher_id || "";
  stageSelect.value = assignment.stage_id || "";

  handleStageChange(assignment.stage_id, assignment.track_id);

  saveAssignmentBtn.innerHTML = `
    <span>تحديث الربط</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("assignmentPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveAssignment() {
  const assignmentId = assignmentIdInput.value;
  const teacherId = teacherSelect.value;
  const stageId = stageSelect.value;
  const trackId = trackSelect.value || null;

  hideFormMessage(assignmentFormMessage);

  if (!teacherId || !stageId) {
    showFormMessage(assignmentFormMessage, "من فضلك اختر المدرس والمرحلة.", "error");
    return;
  }

  const stageTracks = tracksData.filter((track) => track.stage_id === stageId);

  if (stageTracks.length > 0 && !trackId) {
    showFormMessage(assignmentFormMessage, "هذه المرحلة لها مسارات. من فضلك اختر المسار.", "error");
    return;
  }

  setButtonLoading(
    saveAssignmentBtn,
    true,
    assignmentId ? "جاري تحديث الربط..." : "جاري حفظ الربط..."
  );

  const payload = {
    teacher_id: teacherId,
    stage_id: stageId,
    track_id: trackId
  };

  let result;

  if (assignmentId) {
    result = await supabaseClient
      .from("teacher_stage_tracks")
      .update(payload)
      .eq("id", assignmentId);
  } else {
    result = await supabaseClient
      .from("teacher_stage_tracks")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save assignment error:", result.error);

    if (result.error.message && result.error.message.includes("duplicate")) {
      showFormMessage(assignmentFormMessage, "هذا الربط موجود بالفعل.", "error");
    } else {
      showFormMessage(assignmentFormMessage, "حدث خطأ أثناء حفظ الربط. راجع RLS أو أسماء الأعمدة.", "error");
    }

    setButtonLoading(saveAssignmentBtn, false, assignmentId ? "تحديث الربط" : "حفظ الربط");
    return;
  }

  showFormMessage(
    assignmentFormMessage,
    assignmentId ? "تم تحديث الربط بنجاح." : "تم إضافة الربط بنجاح.",
    "success"
  );

  resetAssignmentForm();
  await loadAssignments();

  setButtonLoading(saveAssignmentBtn, false, "حفظ الربط");
}

window.deleteAssignment = async function (assignmentId) {
  const confirmDelete = confirm("هل أنت متأكد من حذف هذا الربط؟ المدرس لن يظهر في هذه المرحلة أو المسار بعد الحذف.");

  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("teacher_stage_tracks")
    .delete()
    .eq("id", assignmentId);

  if (error) {
    alert("حدث خطأ أثناء حذف الربط.");
    console.log("Delete assignment error:", error);
    return;
  }

  await loadAssignments();
};

function resetAssignmentForm() {
  assignmentForm.reset();
  assignmentIdInput.value = "";

  trackGroup.classList.add("hidden");
  trackSelect.innerHTML = `<option value="">اختر المسار</option>`;
  trackSelect.removeAttribute("required");

  hideFormMessage(assignmentFormMessage);

  saveAssignmentBtn.innerHTML = `
    <span>حفظ الربط</span>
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

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}