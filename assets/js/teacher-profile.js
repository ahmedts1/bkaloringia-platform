const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");

const teacherProfileSection = document.getElementById("teacherProfileSection");
const teacherCoursesSection = document.getElementById("teacherCourses");

const teacherImage = document.getElementById("teacherImage");
const teacherName = document.getElementById("teacherName");
const teacherSubjects = document.getElementById("teacherSubjects");

const coursesTitle = document.getElementById("coursesTitle");
const teacherCoursesContainer = document.getElementById("teacherCoursesContainer");

let platformWhatsapp = "201000000000";
let currentTeacher = null;

document.addEventListener("DOMContentLoaded", async () => {
  const teacherId = getTeacherIdFromUrl();

  if (!teacherId) {
    showError("رابط المدرس غير صحيح. برجاء الرجوع للصفحة الرئيسية واختيار مدرس مرة أخرى.");
    return;
  }

  await loadPlatformSettings();
  await loadTeacherProfile(teacherId);
});

function getTeacherIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

async function loadPlatformSettings() {
  const { data, error } = await supabaseClient
    .from("platform_settings")
    .select("*")
    .limit(1)
    .single();

  if (error) {
    console.log("Platform settings error:", error);
    return;
  }

  if (data && data.default_whatsapp) {
    platformWhatsapp = data.default_whatsapp;
  }
}

async function loadTeacherProfile(teacherId) {
  showLoading();

  const { data, error } = await supabaseClient
    .from("teachers")
    .select(`
      id,
      name,
      image_url,
      whatsapp_number,
      teacher_subjects (
        subject_name
      )
    `)
    .eq("id", teacherId)
    .single();

  if (error) {
    console.log("Teacher profile error:", error);
    showError("لم نتمكن من العثور على بيانات هذا المدرس.");
    return;
  }

  if (!data) {
    showError("هذا المدرس غير موجود.");
    return;
  }

  currentTeacher = data;

  renderTeacher(data);
  await loadTeacherCourses(teacherId);

  hideLoading();
}

function renderTeacher(teacher) {
  document.title = `${teacher.name} - منصة البكالورينجية`;

  teacherName.textContent = teacher.name || "مدرس بدون اسم";

  teacherImage.src =
    teacher.image_url ||
    "https://placehold.co/500x500/e2f3ff/1769aa?text=Teacher";

  teacherImage.alt = teacher.name || "صورة المدرس";

  const subjects = teacher.teacher_subjects || [];

  if (subjects.length === 0) {
    teacherSubjects.innerHTML = `<span class="subject-chip">مادة غير محددة</span>`;
    return;
  }

  teacherSubjects.innerHTML = subjects
    .map((item) => {
      return `<span class="subject-chip">${escapeHtml(item.subject_name || "مادة")}</span>`;
    })
    .join("");
}

async function loadTeacherCourses(teacherId) {
  teacherCoursesContainer.innerHTML = `<p class="loading-text">جاري تحميل الكورسات...</p>`;

  const { data, error } = await supabaseClient
    .from("courses")
    .select(`
      id,
      title,
      description,
      subject_name,
      thumbnail_url,
      price,
      teacher_id,
      stage_id,
      track_id,
      stages (
        name
      ),
      tracks (
        name
      )
    `)
    .eq("teacher_id", teacherId)
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Teacher courses error:", error);
    teacherCoursesContainer.innerHTML = `
      <p class="empty-text">حدث خطأ أثناء تحميل كورسات المدرس.</p>
    `;
    return;
  }

  if (!data || data.length === 0) {
    coursesTitle.textContent = "لا توجد كورسات حاليًا";
    teacherCoursesContainer.innerHTML = `
      <p class="empty-text">لا توجد كورسات متاحة لهذا المدرس حاليًا.</p>
    `;
    return;
  }

  coursesTitle.textContent = `كورسات ${currentTeacher.name}`;

  teacherCoursesContainer.innerHTML = "";

  data.forEach((course) => {
    const card = document.createElement("div");
    card.className = "course-card teacher-course-card";

    const stageName = course.stages?.name || "مرحلة غير محددة";
    const trackName = course.tracks?.name || "";

    const coursePrice = Number(course.price || 0).toFixed(0);

    const whatsappNumber =
      currentTeacher.whatsapp_number && String(currentTeacher.whatsapp_number).trim() !== ""
        ? currentTeacher.whatsapp_number
        : platformWhatsapp;

    const whatsappMessage = `
مرحبًا، أريد تفعيل كورس:
${course.title}

المدرس:
${currentTeacher.name}

على منصة البكالورينجية
    `.trim();

    const whatsappLink = buildWhatsappLink(whatsappNumber, whatsappMessage);

    card.innerHTML = `
      <div class="course-thumb-wrap">
        <img
          src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
          alt="${escapeHtml(course.title || "كورس")}"
        >

        <span class="course-price-badge">${coursePrice} جنيه</span>
      </div>

      <div class="course-content">
        <div class="course-tags">
          <span>${escapeHtml(course.subject_name || "كورس")}</span>
          <span>${escapeHtml(stageName)}</span>
          ${trackName ? `<span>${escapeHtml(trackName)}</span>` : ""}
        </div>

        <h3>${escapeHtml(course.title || "كورس بدون عنوان")}</h3>

        <p>${escapeHtml(course.description || "لا يوجد وصف متاح حاليًا لهذا الكورس.")}</p>

        <div class="teacher-course-actions">
          <a href="course-details.html?id=${course.id}" class="secondary-btn course-details-btn">
            تفاصيل الكورس
          </a>

          <a href="${whatsappLink}" target="_blank" class="primary-btn course-whatsapp-btn">
            <i class="fa-brands fa-whatsapp"></i>
            تفعيل الكورس
          </a>
        </div>
      </div>
    `;

    teacherCoursesContainer.appendChild(card);
  });
}

function buildWhatsappLink(phone, message) {
  const cleanPhone = String(phone || "").replace(/\D/g, "");
  const encodedMessage = encodeURIComponent(message);

  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}

function showLoading() {
  pageLoading.classList.remove("hidden");
  pageError.classList.add("hidden");
  teacherProfileSection.classList.add("hidden");
  teacherCoursesSection.classList.add("hidden");
}

function hideLoading() {
  pageLoading.classList.add("hidden");
  pageError.classList.add("hidden");
  teacherProfileSection.classList.remove("hidden");
  teacherCoursesSection.classList.remove("hidden");
}

function showError(message) {
  pageLoading.classList.add("hidden");
  teacherProfileSection.classList.add("hidden");
  teacherCoursesSection.classList.add("hidden");

  errorMessage.textContent = message;
  pageError.classList.remove("hidden");
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}