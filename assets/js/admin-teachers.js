const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");
const pageContent = document.getElementById("pageContent");

const logoutBtn = document.getElementById("logoutBtn");

const teachersCount = document.getElementById("teachersCount");
const teachersList = document.getElementById("teachersList");

const teacherForm = document.getElementById("teacherForm");
const formTitle = document.getElementById("formTitle");

const teacherIdInput = document.getElementById("teacherIdInput");
const teacherNameInput = document.getElementById("teacherNameInput");
const teacherWhatsappInput = document.getElementById("teacherWhatsappInput");
const teacherUserIdInput = document.getElementById("teacherUserIdInput");
const teacherImageInput = document.getElementById("teacherImageInput");

const currentImageBox = document.getElementById("currentImageBox");
const currentImageLink = document.getElementById("currentImageLink");

const teacherFormMessage = document.getElementById("teacherFormMessage");
const saveTeacherBtn = document.getElementById("saveTeacherBtn");
const resetTeacherBtn = document.getElementById("resetTeacherBtn");

let currentUser = null;
let currentProfile = null;
let teachersData = [];

const TEACHERS_PAGE_SIZE = 30;
let teachersPage = 0;
let teachersTotal = 0;

document.addEventListener("DOMContentLoaded", async () => {
  await initPage();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

teacherForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveTeacher();
});

resetTeacherBtn.addEventListener("click", () => {
  resetTeacherForm();
});

async function initPage() {
  showLoading();

  const { user, profile, error } = await AppAuth.getContext();

  if (error) console.log("Admin auth context error:", error);

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = user;
  currentProfile = profile || null;

  const hasAccess = await loadAdminProfile(currentUser.id);
  if (!hasAccess) return;
  await loadTeachers(teachersPage);

  hideLoading();
}

async function loadAdminProfile(userId) {
  const data = currentProfile;

  if (!data || data.id !== userId) {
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

    showError("هذا الحساب لا يملك صلاحية دخول إدارة المدرسين.");
    return false;
  }

  return true;
}

async function loadTeachers(page = teachersPage) {
  teachersPage = Math.max(0, Number(page || 0));
  teachersList.innerHTML = `<p class="loading-text">جاري تحميل المدرسين...</p>`;

  const from = teachersPage * TEACHERS_PAGE_SIZE;
  const to = from + TEACHERS_PAGE_SIZE - 1;

  const { data, error, count } = await supabaseClient
    .from("teachers")
    .select(`
      id,
      name,
      image_url,
      whatsapp_number,
      user_id,
      created_at,
      teacher_subjects (subject_name),
      courses (id)
    `, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    console.log("Teachers error:", error);
    teachersList.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المدرسين.</p>`;
    return;
  }

  teachersData = data || [];
  teachersTotal = Number(count || 0);
  teachersCount.textContent = teachersTotal;

  const maxPage = Math.max(0, Math.ceil(teachersTotal / TEACHERS_PAGE_SIZE) - 1);
  if (teachersPage > maxPage && teachersTotal > 0) {
    await loadTeachers(maxPage);
    return;
  }

  renderTeachers();
  AppUi.renderPager(teachersList, {
    page: teachersPage,
    pageSize: TEACHERS_PAGE_SIZE,
    total: teachersTotal,
    onPageChange: (nextPage) => loadTeachers(nextPage)
  });
}

function renderTeachers() {
  if (teachersData.length === 0) {
    teachersList.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-chalkboard-user"></i>
        <h3>لا يوجد مدرسين حتى الآن</h3>
        <p>ابدأ بإضافة أول مدرس من النموذج.</p>
      </div>
    `;
    return;
  }

  teachersList.innerHTML = "";

  teachersData.forEach((teacher) => {
    const subjects = teacher.teacher_subjects || [];
    const courses = teacher.courses || [];

    const subjectText = subjects.length
      ? subjects.map((item) => item.subject_name).join(" - ")
      : "لا توجد مواد";

    const linkedText = teacher.user_id ? "مرتبط بحساب" : "غير مرتبط بحساب";

    const item = document.createElement("div");
    item.className = "teacher-item";

    item.innerHTML = `
      <div class="teacher-item-main">
        <img
          src="${teacher.image_url || "https://placehold.co/300x300/e2f3ff/1769aa?text=Teacher"}"
          alt="${escapeHtml(teacher.name || "مدرس")}"
          loading="lazy"
          decoding="async"
        >

        <div>
          <h3>${escapeHtml(teacher.name || "مدرس بدون اسم")}</h3>
          <p>${escapeHtml(subjectText)}</p>

          <div class="teacher-tags">
            <span>${escapeHtml(linkedText)}</span>
            <span>${courses.length} كورس</span>
            <span>${escapeHtml(teacher.whatsapp_number || "لا يوجد واتساب")}</span>
          </div>
        </div>
      </div>

      <div class="item-actions">
        <button type="button" class="secondary-btn mini-btn" onclick="editTeacher('${teacher.id}')">
          تعديل
        </button>

        <a href="teacher-profile.html?id=${teacher.id}" class="primary-btn mini-btn">
          عرض
        </a>

        <button type="button" class="danger-btn mini-btn" onclick="deleteTeacher('${teacher.id}')">
          حذف
        </button>
      </div>
    `;

    teachersList.appendChild(item);
  });
}

window.editTeacher = function (teacherId) {
  const teacher = teachersData.find((item) => item.id === teacherId);

  if (!teacher) return;

  teacherIdInput.value = teacher.id;
  teacherNameInput.value = teacher.name || "";
  teacherWhatsappInput.value = teacher.whatsapp_number || "";
  teacherUserIdInput.value = teacher.user_id || "";

  showCurrentImage(teacher.image_url);

  formTitle.textContent = "تعديل بيانات المدرس";

  saveTeacherBtn.innerHTML = `
    <span>تحديث المدرس</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;

  document.getElementById("teacherFormPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};

async function saveTeacher() {
  const teacherId = teacherIdInput.value;
  const name = teacherNameInput.value.trim();
  const whatsapp = teacherWhatsappInput.value.trim();
  const userId = teacherUserIdInput.value.trim();

  hideFormMessage(teacherFormMessage);

  if (!name) {
    showFormMessage(teacherFormMessage, "من فضلك اكتب اسم المدرس.", "error");
    return;
  }

  setButtonLoading(saveTeacherBtn, true, teacherId ? "جاري تحديث المدرس..." : "جاري حفظ المدرس...");

  let imageUrl = null;

  if (teacherId) {
    const currentTeacher = teachersData.find((item) => item.id === teacherId);
    imageUrl = currentTeacher?.image_url || null;
  }

  const imageFile = teacherImageInput.files && teacherImageInput.files[0];

  if (imageFile) {
    const tempId = teacherId || crypto.randomUUID();
    const uploadResult = await uploadTeacherImage(imageFile, tempId);

    if (!uploadResult.success) {
      showFormMessage(teacherFormMessage, uploadResult.message, "error");
      setButtonLoading(saveTeacherBtn, false, teacherId ? "تحديث المدرس" : "حفظ المدرس");
      return;
    }

    imageUrl = uploadResult.url;
  }

  const payload = {
    name: name,
    whatsapp_number: whatsapp || null,
    user_id: userId || null,
    image_url: imageUrl
  };

  let result;

  if (teacherId) {
    result = await supabaseClient
      .from("teachers")
      .update(payload)
      .eq("id", teacherId);
  } else {
    result = await supabaseClient
      .from("teachers")
      .insert(payload);
  }

  if (result.error) {
    console.log("Save teacher error:", result.error);
    showFormMessage(teacherFormMessage, "حدث خطأ أثناء حفظ المدرس. راجع RLS أو قيمة user_id.", "error");
    setButtonLoading(saveTeacherBtn, false, teacherId ? "تحديث المدرس" : "حفظ المدرس");
    return;
  }

  showFormMessage(teacherFormMessage, teacherId ? "تم تحديث المدرس بنجاح." : "تم إضافة المدرس بنجاح.", "success");

  resetTeacherForm();
  await loadTeachers(teachersPage);

  setButtonLoading(saveTeacherBtn, false, "حفظ المدرس");
}

window.deleteTeacher = async function (teacherId) {
  const teacher = teachersData.find((item) => item.id === teacherId);

  if (!teacher) return;

  const coursesCount = teacher.courses ? teacher.courses.length : 0;

  if (coursesCount > 0) {
    alert("لا يمكن حذف هذا المدرس لأنه مرتبط بكورسات. احذف أو انقل الكورسات أولًا.");
    return;
  }

  const confirmDelete = confirm("هل أنت متأكد من حذف هذا المدرس؟");

  if (!confirmDelete) return;

  const { error } = await supabaseClient
    .from("teachers")
    .delete()
    .eq("id", teacherId);

  if (error) {
    console.log("Delete teacher error:", error);
    alert("حدث خطأ أثناء حذف المدرس.");
    return;
  }

  await loadTeachers(teachersPage);
};

async function uploadTeacherImage(file, teacherId) {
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

  const uploadFile = await AppMedia.optimizeImageFile(file, {
    maxWidth: 800,
    maxHeight: 800,
    quality: 0.82
  });

  const extension = getFileExtension(uploadFile.name);
  const filePath = `teachers/${teacherId}/profile-${Date.now()}.${extension}`;

  const { error } = await supabaseClient.storage
    .from("teacher-images")
    .upload(filePath, uploadFile, {
      cacheControl: "31536000",
      contentType: uploadFile.type || undefined,
      upsert: true
    });

  if (error) {
    console.log("Teacher image upload error:", error);

    return {
      success: false,
      message: "حدث خطأ أثناء رفع صورة المدرس. راجع Storage Policies."
    };
  }

  const { data } = supabaseClient.storage
    .from("teacher-images")
    .getPublicUrl(filePath);

  return {
    success: true,
    url: data.publicUrl
  };
}

function resetTeacherForm() {
  teacherForm.reset();

  teacherIdInput.value = "";
  teacherImageInput.value = "";

  hideCurrentImage();
  hideFormMessage(teacherFormMessage);

  formTitle.textContent = "إضافة مدرس جديد";

  saveTeacherBtn.innerHTML = `
    <span>حفظ المدرس</span>
    <i class="fa-solid fa-floppy-disk"></i>
  `;
}

function showCurrentImage(url) {
  if (!url) {
    hideCurrentImage();
    return;
  }

  currentImageBox.classList.remove("hidden");
  currentImageLink.href = url;
}

function hideCurrentImage() {
  currentImageBox.classList.add("hidden");
  currentImageLink.href = "#";
}

function getFileExtension(fileName) {
  return String(fileName || "")
    .split(".")
    .pop()
    .toLowerCase();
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