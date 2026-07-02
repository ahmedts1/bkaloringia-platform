const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const subjectsCount = document.getElementById("subjectsCount");

const subjectForm = document.getElementById("subjectForm");
const subjectIdInput = document.getElementById("subjectIdInput");
const teacherSelect = document.getElementById("teacherSelect");
const subjectNameInput = document.getElementById("subjectNameInput");
const subjectFormMessage = document.getElementById("subjectFormMessage");
const saveSubjectBtn = document.getElementById("saveSubjectBtn");
const resetSubjectBtn = document.getElementById("resetSubjectBtn");

const filterTeacherSelect = document.getElementById("filterTeacherSelect");
const subjectsList = document.getElementById("subjectsList");

let currentUser = null;
let currentProfile = null;
let teachersData = [];
let subjectsData = [];

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

subjectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveSubject();
});

resetSubjectBtn.addEventListener("click", () => {
  resetSubjectForm();
});

filterTeacherSelect.addEventListener("change", () => {
  renderSubjects();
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
  await loadTeachers();
  await loadSubjects();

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

    showError("هذا الحساب لا يملك صلاحية دخول صفحة إدارة مواد المدرسين.");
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

async function loadSubjects() {
  subjectsList.innerHTML = `<p class="loading-text">جاري تحميل المواد...</p>`;

  const { data, error } = await supabaseClient
    .from("teacher_subjects")
    .select(`
      id,
      teacher_id,
      subject_name,
      created_at,
      teachers (
        id,
        name,
        image_url
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Subjects error:", error);
    subjectsList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المواد.</p>`;
    return;
  }

  subjectsData = data || [];
  subjectsCount.textContent = subjectsData.length;

  renderSubjects();
}

function renderSubjects() {
  const selectedTeacherId = filterTeacherSelect.value;

  let filteredSubjects = subjectsData;

  if (selectedTeacherId) {
    filteredSubjects = subjectsData.filter((item) => item.teacher_id === selectedTeacherId);
  }

  if (filteredSubjects.length === 0) {
    subjectsList.innerHTML = `
      <div class="empty-admin-box">
        <i class="fa-solid fa-book-open"></i>
        <h3>لا توجد مواد حاليًا</h3>
        <p>ابدأ بإضافة مادة لمدرس من النموذج الموجود بجانب القائمة.</p>
      </div>
    `;
    return;
  }

  subjectsList.innerHTML = "";

  filteredSubjects.forEach((subject) => {
    const item = document.createElement("div");
    item.className = "admin-list-item";

    item.innerHTML = `
      <div class="admin-item-main">
        <img
          class="admin-teacher-img"
          src="${subject.teachers?.image_url || "https://placehold.co/300x300/e2f3ff/1769aa?text=Teacher"}"
          alt="${escapeHtml(subject.teachers?.name || "مدرس")}"
        >

        <div>
          <h3>${escapeHtml(subject.subject_name || "مادة بدون اسم")}</h3>
          <p>${escapeHtml(subject.teachers?.name || "مدرس غير محدد")}</p>
        </div>
      </div>

      <div class="item-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editSubject('${subject.id}')">
          تعديل
        </button>

        <button type="button" class="danger-btn mini-btn" onclick="deleteSubject('${subject.id}')">
          حذف
        </button>
      </div>
    `;

    subjectsList.appendChild(item);
  });
}

window.editSubject = function (subjectId) {
  const subject = subjectsData.find((item) => item.id === subjectId);

  if (!subject) return;

  subjectIdInput.value = subject.id;
  teacherSelect.value = subject.teacher_id || "";
  subjectNameInput.value = subject.subject_name || "";

  saveSubjectBtn.innerHTML = `
    <span>تحديث المادة</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("subjectsPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveSubject() {
  const subjectId = subjectIdInput.value;
  const teacherId = teacherSelect.value;
  const subjectName = subjectNameInput.value.trim();

  hideFormMessage(subjectFormMessage);

  if (!teacherId || !subjectName) {
    showFormMessage(subjectFormMessage, "من فضلك اختر المدرس واكتب اسم المادة.", "error");
    return;
  }

  setButtonLoading(saveSubjectBtn, true, subjectId ? "جاري تحديث المادة..." : "جاري حفظ المادة...");

  const payload = {
    teacher_id: teacherId,
    subject_name: subjectName
  };

  let result;

  if (subjectId) {
    result = await supabaseClient
      .from("teacher_subjects")
      .update(payload)
      .eq("id", subjectId);
  } else {
    result = await supabaseClient
      .from("teacher_subjects")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save subject error:", result.error);
    showFormMessage(subjectFormMessage, "حدث خطأ أثناء حفظ المادة. راجع RLS أو أسماء الأعمدة.", "error");
    setButtonLoading(saveSubjectBtn, false, subjectId ? "تحديث المادة" : "حفظ المادة");
    return;
  }

  showFormMessage(subjectFormMessage, subjectId ? "تم تحديث المادة بنجاح." : "تم إضافة المادة بنجاح.", "success");

  resetSubjectForm();
  await loadSubjects();

  setButtonLoading(saveSubjectBtn, false, "حفظ المادة");
}

window.deleteSubject = async function (subjectId) {
  const confirmDelete = confirm("هل أنت متأكد من حذف هذه المادة؟");

  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("teacher_subjects")
    .delete()
    .eq("id", subjectId);

  if (error) {
    alert("حدث خطأ أثناء حذف المادة.");
    console.log("Delete subject error:", error);
    return;
  }

  await loadSubjects();
};

function resetSubjectForm() {
  subjectForm.reset();
  subjectIdInput.value = "";

  hideFormMessage(subjectFormMessage);

  saveSubjectBtn.innerHTML = `
    <span>حفظ المادة</span>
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