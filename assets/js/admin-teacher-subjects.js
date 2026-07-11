const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");
const subjectsCount = document.getElementById("subjectsCount");

const platformSubjectForm = document.getElementById("platformSubjectForm");
const platformSubjectIdInput = document.getElementById("platformSubjectIdInput");
const platformSubjectNameInput = document.getElementById("platformSubjectNameInput");
const platformSubjectImageInput = document.getElementById("platformSubjectImageInput");
const currentPlatformSubjectImageBox = document.getElementById("currentPlatformSubjectImageBox");
const currentPlatformSubjectImageLink = document.getElementById("currentPlatformSubjectImageLink");
const platformSubjectStageSelect = document.getElementById("platformSubjectStageSelect");
const platformSubjectTracksGroup = document.getElementById("platformSubjectTracksGroup");
const platformSubjectTracksList = document.getElementById("platformSubjectTracksList");
const platformSubjectOrderInput = document.getElementById("platformSubjectOrderInput");
const platformSubjectActiveInput = document.getElementById("platformSubjectActiveInput");
const platformSubjectFormTitle = document.getElementById("platformSubjectFormTitle");
const platformSubjectFormMessage = document.getElementById("platformSubjectFormMessage");
const savePlatformSubjectBtn = document.getElementById("savePlatformSubjectBtn");
const resetPlatformSubjectBtn = document.getElementById("resetPlatformSubjectBtn");
const platformSubjectsList = document.getElementById("platformSubjectsList");

const subjectForm = document.getElementById("subjectForm");
const subjectIdInput = document.getElementById("subjectIdInput");
const teacherSelect = document.getElementById("teacherSelect");
const subjectSelect = document.getElementById("subjectSelect");
const teacherSubjectFormTitle = document.getElementById("teacherSubjectFormTitle");
const subjectFormMessage = document.getElementById("subjectFormMessage");
const saveSubjectBtn = document.getElementById("saveSubjectBtn");
const resetSubjectBtn = document.getElementById("resetSubjectBtn");

const filterTeacherSelect = document.getElementById("filterTeacherSelect");
const subjectsList = document.getElementById("subjectsList");

let currentUser = null;
let currentProfile = null;
let teachersData = [];
let stagesData = [];
let tracksData = [];
let platformSubjectsData = [];
let teacherSubjectsData = [];

const subjectPlaceholderImage = "https://placehold.co/600x400/e2f3ff/1769aa?text=Subject";

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

if (platformSubjectForm) {
  platformSubjectForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await savePlatformSubject();
  });
}

if (resetPlatformSubjectBtn) {
  resetPlatformSubjectBtn.addEventListener("click", () => {
    resetPlatformSubjectForm();
  });
}

if (platformSubjectStageSelect) {
  platformSubjectStageSelect.addEventListener("change", async () => {
    if (!tracksData || tracksData.length === 0) {
      await loadTracks();
    }
    renderSubjectTrackCheckboxes(platformSubjectStageSelect.value, []);
  });
}

if (subjectForm) {
  subjectForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await saveTeacherSubject();
  });
}

if (resetSubjectBtn) {
  resetSubjectBtn.addEventListener("click", () => {
    resetTeacherSubjectForm();
  });
}

if (filterTeacherSelect) {
  filterTeacherSelect.addEventListener("change", () => {
    renderTeacherSubjects();
  });
}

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

  if (!currentProfile || currentProfile.role !== "admin") return;

  await loadTeachers();
  await loadStages();
  await loadTracks();
  await loadPlatformSubjects();
  await loadTeacherSubjects();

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

    showError("هذا الحساب لا يملك صلاحية دخول صفحة إدارة المواد.");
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
  platformSubjectStageSelect.innerHTML = `<option value="">جاري تحميل المراحل...</option>`;

  const { data, error } = await supabaseClient
    .from("stages")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Stages error:", error);
    stagesData = [];
    platformSubjectStageSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل المراحل</option>`;
    return;
  }

  stagesData = data || [];

  platformSubjectStageSelect.innerHTML = `<option value="">اختر المرحلة</option>`;
  stagesData.forEach((stage) => {
    const option = document.createElement("option");
    option.value = stage.id;
    option.textContent = stage.name || "مرحلة بدون اسم";
    platformSubjectStageSelect.appendChild(option);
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

async function loadPlatformSubjects() {
  platformSubjectsList.innerHTML = `<p class="loading-text">جاري تحميل مواد المنصة...</p>`;
  subjectSelect.innerHTML = `<option value="">جاري تحميل المواد...</option>`;

  const { data, error } = await supabaseClient
    .from("subjects")
    .select(`
      id,
      name,
      image_url,
      sort_order,
      is_active,
      created_at,
      subject_stage_tracks (
        id,
        stage_id,
        track_id,
        stages (id, name),
        tracks (id, name)
      )
    `)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.log("Platform subjects error:", error);
    platformSubjectsData = [];
    platformSubjectsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل مواد المنصة.</p>`;
    subjectSelect.innerHTML = `<option value="">حدث خطأ أثناء تحميل المواد</option>`;
    return;
  }

  platformSubjectsData = data || [];
  subjectsCount.textContent = platformSubjectsData.length;

  renderPlatformSubjects();
  fillSubjectSelect();
}

function fillSubjectSelect() {
  subjectSelect.innerHTML = `<option value="">اختر المادة</option>`;

  platformSubjectsData
    .filter((subject) => subject.is_active !== false)
    .forEach((subject) => {
      const option = document.createElement("option");
      option.value = subject.id;
      option.textContent = subject.name || "مادة بدون اسم";
      subjectSelect.appendChild(option);
    });
}

function renderSubjectTrackCheckboxes(stageId, selectedTrackIds = []) {
  const stageTracks = tracksData.filter((track) => track.stage_id === stageId);

  platformSubjectTracksList.innerHTML = "";

  if (!stageId || stageTracks.length === 0) {
    platformSubjectTracksGroup.classList.add("hidden");
    return;
  }

  platformSubjectTracksGroup.classList.remove("hidden");

  stageTracks.forEach((track) => {
    const label = document.createElement("label");
    label.className = "multi-check-item";

    label.innerHTML = `
      <input
        type="checkbox"
        name="platformSubjectTrack"
        value="${track.id}"
        ${selectedTrackIds.includes(track.id) ? "checked" : ""}
      >
      <span>${escapeHtml(track.name || "مسار بدون اسم")}</span>
    `;

    platformSubjectTracksList.appendChild(label);
  });
}

function getSelectedTrackIds() {
  return Array.from(document.querySelectorAll('input[name="platformSubjectTrack"]:checked'))
    .map((input) => input.value);
}

function getSubjectAssignments(subject) {
  return subject.subject_stage_tracks || [];
}

function formatSubjectAssignments(subject) {
  const assignments = getSubjectAssignments(subject);

  if (!assignments.length) {
    return "غير مرتبطة بمرحلة";
  }

  const grouped = new Map();

  assignments.forEach((assignment) => {
    const stageName = assignment.stages?.name || "مرحلة غير محددة";
    const trackName = assignment.tracks?.name || "بدون مسار";

    if (!grouped.has(stageName)) {
      grouped.set(stageName, []);
    }

    grouped.get(stageName).push(trackName);
  });

  return Array.from(grouped.entries())
    .map(([stageName, trackNames]) => {
      return `${stageName}: ${trackNames.join("، ")}`;
    })
    .join(" | ");
}

function renderPlatformSubjects() {
  if (!platformSubjectsData.length) {
    platformSubjectsList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-book-open-reader"></i>
        <h3>لا توجد مواد مضافة</h3>
        <p>ابدأ بإضافة أول مادة من النموذج.</p>
      </div>
    `;
    return;
  }

  platformSubjectsList.innerHTML = "";

  platformSubjectsData.forEach((subject) => {
    const item = document.createElement("div");
    item.className = "admin-list-item";

    item.innerHTML = `
      <div class="admin-item-main">
        <img
          class="admin-teacher-img"
          src="${escapeHtml(subject.image_url || subjectPlaceholderImage)}"
          alt="${escapeHtml(subject.name || "مادة")}" 
        >

        <div>
          <h3>${escapeHtml(subject.name || "مادة بدون اسم")}</h3>
          <p>
            ترتيب: ${Number(subject.sort_order || 1)}
            -
            ${subject.is_active === false ? "مخفية" : "مفعلة"}
          </p>
          <p>${escapeHtml(formatSubjectAssignments(subject))}</p>
        </div>
      </div>

      <div class="item-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editPlatformSubject('${subject.id}')">
          تعديل
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deletePlatformSubject('${subject.id}')">
          حذف
        </button>
      </div>
    `;

    platformSubjectsList.appendChild(item);
  });
}

window.editPlatformSubject = function (subjectId) {
  const subject = platformSubjectsData.find((item) => item.id === subjectId);
  if (!subject) return;

  const assignments = getSubjectAssignments(subject);
  const firstAssignment = assignments[0];
  const stageId = firstAssignment?.stage_id || "";
  const selectedTrackIds = assignments
    .filter((assignment) => assignment.stage_id === stageId && assignment.track_id)
    .map((assignment) => assignment.track_id);

  platformSubjectIdInput.value = subject.id;
  platformSubjectNameInput.value = subject.name || "";
  platformSubjectOrderInput.value = subject.sort_order || 1;
  platformSubjectActiveInput.checked = subject.is_active !== false;
  platformSubjectStageSelect.value = stageId;
  renderSubjectTrackCheckboxes(stageId, selectedTrackIds);
  showCurrentPlatformSubjectImage(subject.image_url);

  platformSubjectFormTitle.textContent = "تعديل مادة";
  savePlatformSubjectBtn.innerHTML = `
    <span>تحديث المادة</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("platformSubjectPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function savePlatformSubject() {
  const subjectId = platformSubjectIdInput.value;
  const name = platformSubjectNameInput.value.trim();
  const stageId = platformSubjectStageSelect.value;
  const selectedTrackIds = getSelectedTrackIds();
  const stageTracks = tracksData.filter((track) => track.stage_id === stageId);
  const sortOrder = Number(platformSubjectOrderInput.value || 1);
  const isActive = platformSubjectActiveInput.checked;

  hideFormMessage(platformSubjectFormMessage);

  if (!name) {
    showFormMessage(platformSubjectFormMessage, "من فضلك اكتب اسم المادة.", "error");
    return;
  }

  if (!stageId) {
    showFormMessage(platformSubjectFormMessage, "من فضلك اختر المرحلة المرتبطة بالمادة.", "error");
    return;
  }

  if (stageTracks.length > 0 && selectedTrackIds.length === 0) {
    showFormMessage(platformSubjectFormMessage, "من فضلك اختر مسار واحد على الأقل لهذه المرحلة.", "error");
    return;
  }

  setButtonLoading(
    savePlatformSubjectBtn,
    true,
    subjectId ? "جاري تحديث المادة..." : "جاري إضافة المادة..."
  );

  let imageUrl = null;

  if (subjectId) {
    const currentSubject = platformSubjectsData.find((item) => item.id === subjectId);
    imageUrl = currentSubject?.image_url || null;
  }

  const imageFile = platformSubjectImageInput?.files && platformSubjectImageInput.files[0];

  if (imageFile) {
    const tempId = subjectId || crypto.randomUUID();
    const uploadResult = await uploadSubjectImage(imageFile, tempId);

    if (!uploadResult.success) {
      showFormMessage(platformSubjectFormMessage, uploadResult.message, "error");
      setButtonLoading(savePlatformSubjectBtn, false, subjectId ? "تحديث المادة" : "حفظ المادة");
      return;
    }

    imageUrl = uploadResult.url;
  }

  const payload = {
    name,
    slug: makeSlug(name),
    image_url: imageUrl,
    sort_order: sortOrder,
    is_active: isActive
  };

  let savedSubjectId = subjectId;
  let result;

  if (subjectId) {
    result = await supabaseClient
      .from("subjects")
      .update(payload)
      .eq("id", subjectId)
      .select("id")
      .single();
  } else {
    result = await supabaseClient
      .from("subjects")
      .insert(payload)
      .select("id")
      .single();
  }

  if (result.error) {
    console.log("Save platform subject error:", result.error);
    showFormMessage(platformSubjectFormMessage, "حدث خطأ أثناء حفظ المادة. راجع RLS أو أسماء الأعمدة.", "error");
    setButtonLoading(savePlatformSubjectBtn, false, subjectId ? "تحديث المادة" : "حفظ المادة");
    return;
  }

  savedSubjectId = result.data?.id || subjectId;

  const assignmentsResult = await saveSubjectStageTracks(savedSubjectId, stageId, selectedTrackIds, stageTracks.length);

  if (!assignmentsResult.success) {
    showFormMessage(platformSubjectFormMessage, assignmentsResult.message, "error");
    setButtonLoading(savePlatformSubjectBtn, false, subjectId ? "تحديث المادة" : "حفظ المادة");
    return;
  }

  showFormMessage(platformSubjectFormMessage, subjectId ? "تم تحديث المادة بنجاح." : "تم إضافة المادة بنجاح.", "success");

  resetPlatformSubjectForm();
  await loadPlatformSubjects();
  await loadTeacherSubjects();

  setButtonLoading(savePlatformSubjectBtn, false, "حفظ المادة");
}

async function saveSubjectStageTracks(subjectId, stageId, selectedTrackIds, stageTracksCount) {
  const { error: deleteError } = await supabaseClient
    .from("subject_stage_tracks")
    .delete()
    .eq("subject_id", subjectId);

  if (deleteError) {
    console.log("Delete subject assignments error:", deleteError);
    return {
      success: false,
      message: "تم حفظ المادة، لكن حدث خطأ أثناء تحديث ربط المرحلة والمسارات."
    };
  }

  const rows = stageTracksCount > 0
    ? selectedTrackIds.map((trackId) => ({
      subject_id: subjectId,
      stage_id: stageId,
      track_id: trackId
    }))
    : [{
      subject_id: subjectId,
      stage_id: stageId,
      track_id: null
    }];

  const { error: insertError } = await supabaseClient
    .from("subject_stage_tracks")
    .insert(rows);

  if (insertError) {
    console.log("Insert subject assignments error:", insertError);
    return {
      success: false,
      message: "تم حفظ المادة، لكن حدث خطأ أثناء ربطها بالمرحلة أو المسارات."
    };
  }

  return { success: true };
}

window.deletePlatformSubject = async function (subjectId) {
  const usedInTeacherSubjects = teacherSubjectsData.some((item) => item.subject_id === subjectId);
  const confirmMessage = usedInTeacherSubjects
    ? "هذه المادة مرتبطة بمدرسين. حذفها سيحذف ربطها بالمرحلة، وقد يترك ربط المدرسين بدون مادة محددة. هل تريد المتابعة؟"
    : "هل أنت متأكد من حذف هذه المادة؟";

  const confirmDelete = confirm(confirmMessage);
  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("subjects")
    .delete()
    .eq("id", subjectId);

  if (error) {
    alert("حدث خطأ أثناء حذف المادة. قد تكون مستخدمة في كورسات أو قيود قاعدة البيانات تمنع حذفها.");
    console.log("Delete platform subject error:", error);
    return;
  }

  await loadPlatformSubjects();
  await loadTeacherSubjects();
};

function resetPlatformSubjectForm() {
  platformSubjectForm.reset();
  platformSubjectIdInput.value = "";
  platformSubjectOrderInput.value = 1;
  platformSubjectActiveInput.checked = true;
  platformSubjectStageSelect.value = "";
  platformSubjectTracksList.innerHTML = "";
  platformSubjectTracksGroup.classList.add("hidden");
  if (platformSubjectImageInput) {
    platformSubjectImageInput.value = "";
  }
  hideCurrentPlatformSubjectImage();

  platformSubjectFormTitle.textContent = "إضافة مادة جديدة";
  hideFormMessage(platformSubjectFormMessage);

  savePlatformSubjectBtn.innerHTML = `
    <span>حفظ المادة</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;
}

async function loadTeacherSubjects() {
  subjectsList.innerHTML = `<p class="loading-text">جاري تحميل ربط المواد...</p>`;

  const { data, error } = await supabaseClient
    .from("teacher_subjects")
    .select(`
      id,
      teacher_id,
      subject_id,
      subject_name,
      created_at,
      teachers (
        id,
        name,
        image_url
      ),
      subjects (
        id,
        name,
        image_url
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Teacher subjects error:", error);
    subjectsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل ربط المواد.</p>`;
    return;
  }

  teacherSubjectsData = data || [];
  renderTeacherSubjects();
}

function renderTeacherSubjects() {
  const selectedTeacherId = filterTeacherSelect.value;

  let filteredSubjects = teacherSubjectsData;

  if (selectedTeacherId) {
    filteredSubjects = teacherSubjectsData.filter((item) => item.teacher_id === selectedTeacherId);
  }

  if (filteredSubjects.length === 0) {
    subjectsList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-book-open"></i>
        <h3>لا توجد مواد مرتبطة بمدرسين</h3>
        <p>اختر مدرس ومادة من النموذج لبدء الربط.</p>
      </div>
    `;
    return;
  }

  subjectsList.innerHTML = "";

  filteredSubjects.forEach((subject) => {
    const item = document.createElement("div");
    item.className = "admin-list-item";

    const subjectName = subject.subjects?.name || subject.subject_name || "مادة بدون اسم";

    item.innerHTML = `
      <div class="admin-item-main">
        <img
          class="admin-teacher-img"
          src="${escapeHtml(subject.teachers?.image_url || "https://placehold.co/300x300/e2f3ff/1769aa?text=Teacher")}" 
          alt="${escapeHtml(subject.teachers?.name || "مدرس")}" 
        >

        <div>
          <h3>${escapeHtml(subjectName)}</h3>
          <p>${escapeHtml(subject.teachers?.name || "مدرس غير محدد")}</p>
        </div>
      </div>

      <div class="item-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editTeacherSubject('${subject.id}')">
          تعديل
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deleteTeacherSubject('${subject.id}')">
          حذف
        </button>
      </div>
    `;

    subjectsList.appendChild(item);
  });
}

window.editTeacherSubject = function (teacherSubjectId) {
  const teacherSubject = teacherSubjectsData.find((item) => item.id === teacherSubjectId);
  if (!teacherSubject) return;

  subjectIdInput.value = teacherSubject.id;
  teacherSelect.value = teacherSubject.teacher_id || "";
  subjectSelect.value = teacherSubject.subject_id || "";

  teacherSubjectFormTitle.textContent = "تعديل ربط المادة";
  saveSubjectBtn.innerHTML = `
    <span>تحديث الربط</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("subjectsPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveTeacherSubject() {
  const teacherSubjectId = subjectIdInput.value;
  const teacherId = teacherSelect.value;
  const subjectId = subjectSelect.value;
  const selectedSubject = platformSubjectsData.find((subject) => subject.id === subjectId);
  const subjectName = selectedSubject?.name || "";

  hideFormMessage(subjectFormMessage);

  if (!teacherId || !subjectId) {
    showFormMessage(subjectFormMessage, "من فضلك اختر المدرس والمادة.", "error");
    return;
  }

  const duplicate = teacherSubjectsData.find((item) => {
    return item.teacher_id === teacherId &&
      item.subject_id === subjectId &&
      item.id !== teacherSubjectId;
  });

  if (duplicate) {
    showFormMessage(subjectFormMessage, "هذا المدرس مرتبط بهذه المادة بالفعل.", "error");
    return;
  }

  setButtonLoading(saveSubjectBtn, true, teacherSubjectId ? "جاري تحديث الربط..." : "جاري حفظ الربط...");

  const payload = {
    teacher_id: teacherId,
    subject_id: subjectId,
    subject_name: subjectName
  };

  let result;

  if (teacherSubjectId) {
    result = await supabaseClient
      .from("teacher_subjects")
      .update(payload)
      .eq("id", teacherSubjectId);
  } else {
    result = await supabaseClient
      .from("teacher_subjects")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save teacher subject error:", result.error);
    showFormMessage(subjectFormMessage, "حدث خطأ أثناء حفظ الربط. راجع RLS أو أسماء الأعمدة.", "error");
    setButtonLoading(saveSubjectBtn, false, teacherSubjectId ? "تحديث الربط" : "حفظ الربط");
    return;
  }

  showFormMessage(subjectFormMessage, teacherSubjectId ? "تم تحديث الربط بنجاح." : "تم حفظ الربط بنجاح.", "success");

  resetTeacherSubjectForm();
  await loadTeacherSubjects();

  setButtonLoading(saveSubjectBtn, false, "حفظ الربط");
}

window.deleteTeacherSubject = async function (teacherSubjectId) {
  const confirmDelete = confirm("هل أنت متأكد من حذف ربط المدرس بهذه المادة؟");
  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("teacher_subjects")
    .delete()
    .eq("id", teacherSubjectId);

  if (error) {
    alert("حدث خطأ أثناء حذف الربط.");
    console.log("Delete teacher subject error:", error);
    return;
  }

  await loadTeacherSubjects();
};

function resetTeacherSubjectForm() {
  subjectForm.reset();
  subjectIdInput.value = "";

  teacherSubjectFormTitle.textContent = "ربط مدرس بمادة";
  hideFormMessage(subjectFormMessage);

  saveSubjectBtn.innerHTML = `
    <span>حفظ الربط</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;
}

async function uploadSubjectImage(file, subjectId) {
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

  const extension = getFileExtension(file.name);
  const filePath = `subjects/${subjectId}-${Date.now()}.${extension}`;

  const { error } = await supabaseClient.storage
    .from("subject-images")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: true
    });

  if (error) {
    console.log("Subject image upload error:", error);

    return {
      success: false,
      message: "حدث خطأ أثناء رفع صورة المادة. راجع Storage Policies."
    };
  }

  const { data } = supabaseClient.storage
    .from("subject-images")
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

function showCurrentPlatformSubjectImage(url) {
  if (!currentPlatformSubjectImageBox || !currentPlatformSubjectImageLink) return;

  if (!url) {
    hideCurrentPlatformSubjectImage();
    return;
  }

  currentPlatformSubjectImageBox.classList.remove("hidden");
  currentPlatformSubjectImageLink.href = url;
}

function hideCurrentPlatformSubjectImage() {
  if (!currentPlatformSubjectImageBox || !currentPlatformSubjectImageLink) return;

  currentPlatformSubjectImageBox.classList.add("hidden");
  currentPlatformSubjectImageLink.href = "#";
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


function makeSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\u0600-\u06FF-]/g, "")
    .replace(/-+/g, "-");
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
