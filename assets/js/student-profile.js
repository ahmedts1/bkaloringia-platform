const pageLoading = document.getElementById("pageLoading");
const pageError = document.getElementById("pageError");
const errorMessage = document.getElementById("errorMessage");

const studentProfileSection = document.getElementById("studentProfileSection");
const studentDashboardSection = document.getElementById("studentDashboardSection");

const logoutBtn = document.getElementById("logoutBtn");

const studentName = document.getElementById("studentName");
const summaryName = document.getElementById("summaryName");
const summaryStage = document.getElementById("summaryStage");
const summaryTrack = document.getElementById("summaryTrack");
const summaryCoursesCount = document.getElementById("summaryCoursesCount");

const profileFullName = document.getElementById("profileFullName");
const profileEmail = document.getElementById("profileEmail");
const profilePhone = document.getElementById("profilePhone");
const profileGovernorate = document.getElementById("profileGovernorate");
const profileStage = document.getElementById("profileStage");
const profileTrack = document.getElementById("profileTrack");
const profileParentName = document.getElementById("profileParentName");
const profileParentPhone = document.getElementById("profileParentPhone");

const enrolledCoursesContainer = document.getElementById("enrolledCoursesContainer");
const paymentsContainer = document.getElementById("paymentsContainer");
const lastOpenedCoursesContainer = document.getElementById("lastOpenedCoursesContainer");

let currentUser = null;
let currentProfile = null;

document.addEventListener("DOMContentLoaded", async () => {
  await initStudentProfile();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });
}

async function initStudentProfile() {
  showLoading();

  const { data: userData, error: userError } = await supabaseClient.auth.getUser();

  if (userError || !userData?.user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = userData.user;

  const profileLoaded = await loadStudentProfile();

  if (!profileLoaded) {
    return;
  }

  await loadEnrolledCourses();
  await loadLastOpenedCourses();
  await loadStudentPayments();

  hideLoading();
}

async function loadStudentProfile() {
  if (!currentUser || !currentUser.id) {
    showError("لم نتمكن من تحميل بيانات الطالب. تأكد أنك مسجل الدخول.");
    return false;
  }

  const { data, error } = await supabaseClient
    .from("profiles")
    .select(`
      id,
      full_name,
      phone,
      governorate,
      parent_name,
      parent_phone,
      email,
      role,
      stage_id,
      track_id
    `)
    .eq("id", currentUser.id)
    .single();

  if (error || !data) {
    console.log("Profile load error:", error);
    showError("لم نتمكن من تحميل بيانات الطالب. تأكد أن بياناته موجودة في جدول profiles.");
    return false;
  }

  if (data.role !== "student") {
    redirectNonStudent(data.role);
    return false;
  }

  currentProfile = data;
  await renderStudentProfile(data);

  return true;
}

async function renderStudentProfile(profile) {
  const stageName = await getStageName(profile.stage_id);
  const trackName = await getTrackName(profile.track_id);

  const fullName = profile.full_name || "طالب";
  const email = profile.email || currentUser?.email || "-";
  const phone = profile.phone || "-";
  const governorate = profile.governorate || "-";
  const parentName = profile.parent_name || "-";
  const parentPhone = profile.parent_phone || "-";

  document.title = `${fullName} - حساب الطالب`;

  setText("studentName", fullName);
  setText("summaryName", fullName);
  setText("summaryStage", stageName || "-");
  setText("summaryTrack", trackName || "لا يوجد");

  setText("profileFullName", fullName);
  setText("profileEmail", email);
  setText("profilePhone", phone);
  setText("profileGovernorate", governorate);
  setText("profileStage", stageName || "-");
  setText("profileTrack", trackName || "-");
  setText("profileParentName", parentName);
  setText("profileParentPhone", parentPhone);
}

async function loadEnrolledCourses() {
  if (!enrolledCoursesContainer) return;

  if (!currentUser || !currentUser.id) {
    console.log("No current user for enrollments");
    enrolledCoursesContainer.innerHTML = `
      <div class="empty-dashboard-box">
        <i class="fa-solid fa-circle-info"></i>
        <h3>لا يمكن تحميل الكورسات</h3>
        <p>تأكد أنك مسجل الدخول.</p>
      </div>
    `;

    summaryCoursesCount.textContent = "0";
    return;
  }

  enrolledCoursesContainer.innerHTML = `<p class="loading-text">جاري تحميل الكورسات...</p>`;

  const { data, error } = await supabaseClient
    .from("course_enrollments")
    .select(`
      id,
      student_id,
      course_id,
      status,
      progress_percent,
      created_at,
      courses (
        id,
        title,
        description,
        subject_name,
        thumbnail_url,
        price,
        teachers (
          name
        )
      )
    `)
    .eq("student_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Enrollments error:", error);

    enrolledCoursesContainer.innerHTML = `
      <div class="empty-dashboard-box">
        <i class="fa-solid fa-circle-info"></i>
        <h3>حدث خطأ أثناء تحميل الكورسات</h3>
        <p>
          تأكد من سياسات RLS الخاصة بجدول course_enrollments.
        </p>
      </div>
    `;

    summaryCoursesCount.textContent = "0";
    return;
  }

  if (!data || data.length === 0) {
    enrolledCoursesContainer.innerHTML = `
      <div class="empty-dashboard-box">
        <i class="fa-solid fa-folder-open"></i>
        <h3>لا توجد كورسات مشترك فيها حاليًا</h3>
        <p>
          بعد تفعيل أي كورس للطالب من الأدمن، سيظهر هنا داخل حساب الطالب.
        </p>
      </div>
    `;

    summaryCoursesCount.textContent = "0";
    return;
  }

  summaryCoursesCount.textContent = data.length;

  enrolledCoursesContainer.innerHTML = "";

  data.forEach((enrollment) => {
    const course = enrollment.courses;

    if (!course) return;

    const progress = Number(enrollment.progress_percent || 0);
    const statusText = getEnrollmentStatusText(enrollment.status);

    const card = document.createElement("div");
    card.className = "student-course-item";

    card.innerHTML = `
      <img
        src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
        alt="${escapeHtml(course.title || "كورس")}"
      />

      <div class="student-course-content">
        <div class="student-course-top">
          <span>${escapeHtml(course.subject_name || "كورس")}</span>
          <strong>${statusText}</strong>
        </div>

        <h3>${escapeHtml(course.title || "كورس بدون عنوان")}</h3>

        <p>
          المدرس:
          ${escapeHtml(course.teachers?.name || "غير محدد")}
        </p>

        <div class="progress-box">
          <div class="progress-info">
            <span>نسبة التقدم</span>
            <strong>${progress}%</strong>
          </div>

          <div class="progress-track">
            <div class="progress-fill" style="width: ${progress}%;"></div>
          </div>
        </div>

        <a href="course-details.html?id=${course.id}" class="primary-btn small-course-btn">
          دخول الكورس
          <i class="fa-solid fa-arrow-left"></i>
        </a>
      </div>
    `;

    enrolledCoursesContainer.appendChild(card);
  });
}

async function loadLastOpenedCourses() {
  if (!lastOpenedCoursesContainer) return;

  lastOpenedCoursesContainer.innerHTML = `
    <p class="loading-text">جاري تحميل آخر الكورسات...</p>
  `;

  if (!currentUser || !currentUser.id) {
    lastOpenedCoursesContainer.innerHTML = `
      <p class="empty-text">يجب تسجيل الدخول أولًا.</p>
    `;
    return;
  }

  const { data, error } = await supabaseClient
    .from("course_enrollments")
    .select(`
      id,
      status,
      progress_percent,
      last_opened_at,
      last_lesson_id,
      courses (
        id,
        title,
        description,
        subject_name,
        thumbnail_url,
        price,
        teachers (
          name
        )
      ),
      course_lessons:last_lesson_id (
        id,
        title
      )
    `)
    .eq("student_id", currentUser.id)
    .eq("status", "active")
    .not("last_opened_at", "is", null)
    .order("last_opened_at", { ascending: false })
    .limit(3);

  if (error) {
    console.log("Last opened courses error:", error);
    lastOpenedCoursesContainer.innerHTML = `
      <p class="empty-text">حدث خطأ أثناء تحميل آخر الكورسات.</p>
    `;
    return;
  }

  const lastCourses = data || [];

  if (lastCourses.length === 0) {
    lastOpenedCoursesContainer.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-clock-rotate-left"></i>
        <h3>لم تفتح أي كورس بعد</h3>
        <p>بعد فتح أي كورس مشترك فيه، سيظهر هنا للمتابعة السريعة.</p>
      </div>
    `;
    return;
  }

  lastOpenedCoursesContainer.innerHTML = "";

  lastCourses.forEach((enrollment) => {
    const course = enrollment.courses;
    const lastLesson = enrollment.course_lessons;
    const progress = enrollment.progress_percent || 0;

    if (!course) return;

    const card = document.createElement("div");
    card.className = "student-course-card last-opened-card";

    card.innerHTML = `
      <img
        src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
        alt="${escapeHtml(course.title || "كورس")}"
      >

      <div class="student-course-content">
        <div class="student-course-top">
          <span>${escapeHtml(course.subject_name || "كورس")}</span>
          <strong>آخر فتح</strong>
        </div>

        <h3>${escapeHtml(course.title || "كورس بدون عنوان")}</h3>

        <p>
          المدرس:
          ${escapeHtml(course.teachers?.name || "غير محدد")}
        </p>

        ${
          lastLesson
            ? `<p class="last-lesson-text">آخر درس: ${escapeHtml(lastLesson.title || "درس")}</p>`
            : `<p class="last-lesson-text">لم يتم تحديد آخر درس بعد</p>`
        }

        <div class="progress-box">
          <div class="progress-info">
            <span>نسبة التقدم</span>
            <strong>${progress}%</strong>
          </div>

          <div class="progress-track">
            <div class="progress-fill" style="width: ${progress}%;"></div>
          </div>
        </div>

        <a href="course-details.html?id=${course.id}" class="primary-btn small-course-btn">
          متابعة الكورس
          <i class="fa-solid fa-arrow-left"></i>
        </a>
      </div>
    `;

    lastOpenedCoursesContainer.appendChild(card);
  });
}

async function loadStudentPayments() {
  if (!paymentsContainer) {
    return;
  }

  if (!currentUser || !currentUser.id) {
    paymentsContainer.innerHTML = `
      <p class="empty-text">لا يمكن تحميل المدفوعات حاليًا.</p>
    `;
    return;
  }

  paymentsContainer.innerHTML = `
    <p class="loading-text">جاري تحميل سجل المدفوعات...</p>
  `;

  const { data, error } = await supabaseClient
    .from("student_payments")
    .select(`
      id,
      amount,
      status,
      payment_method,
      notes,
      created_at,
      courses (
        title,
        subject_name
      )
    `)
    .eq("student_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("Payments error:", error);
    paymentsContainer.innerHTML = `
      <p class="empty-text">حدث خطأ أثناء تحميل المدفوعات.</p>
    `;
    return;
  }

  const payments = data || [];

  if (payments.length === 0) {
    paymentsContainer.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-receipt"></i>
        <h3>لا توجد مدفوعات بعد</h3>
        <p>ستظهر هنا المدفوعات بعد تفعيل الكورسات.</p>
      </div>
    `;
    return;
  }

  paymentsContainer.innerHTML = "";

  payments.forEach((payment) => {
    const item = document.createElement("div");
    item.className = "payment-item";

    item.innerHTML = `
      <div>
        <h3>${escapeHtml(payment.courses?.title || "كورس غير محدد")}</h3>
        <p>${escapeHtml(payment.courses?.subject_name || "مادة غير محددة")}</p>
      </div>

      <div>
        <strong>${Number(payment.amount || 0).toFixed(0)} جنيه</strong>
        <span>${getPaymentStatusText(payment.status)}</span>
      </div>
    `;

    paymentsContainer.appendChild(item);
  });
}

async function getStageName(stageId) {
  if (!stageId) return "-";

  const { data, error } = await supabaseClient
    .from("stages")
    .select("name")
    .eq("id", stageId)
    .maybeSingle();

  if (error) {
    console.log("Stage name error:", error);
    return "-";
  }

  return data?.name || "-";
}

async function getTrackName(trackId) {
  if (!trackId) return "-";

  const { data, error } = await supabaseClient
    .from("tracks")
    .select("name")
    .eq("id", trackId)
    .maybeSingle();

  if (error) {
    console.log("Track name error:", error);
    return "-";
  }

  return data?.name || "-";
}

function setText(id, value) {
  const element = document.getElementById(id);

  if (!element) {
    console.log(`Element not found: ${id}`);
    return;
  }

  element.textContent = value || "-";
}

function redirectNonStudent(role) {
  if (role === "admin") {
    window.location.href = "admin-dashboard.html";
    return;
  }

  if (role === "teacher") {
    window.location.href = "teacher-dashboard.html";
    return;
  }

  showError("هذا الحساب لا يملك صلاحية الدخول إلى صفحة الطالب.");
}

function getEnrollmentStatusText(status) {
  if (status === "active") return "مفعل";
  if (status === "pending") return "قيد التفعيل";
  if (status === "expired") return "منتهي";
  if (status === "cancelled") return "ملغي";

  return "غير محدد";
}

function getPaymentStatusText(status) {
  if (status === "paid") return "مدفوع";
  if (status === "pending") return "قيد المراجعة";
  if (status === "rejected") return "مرفوض";
  if (status === "refunded") return "مسترجع";

  return "غير محدد";
}

function formatDate(dateValue) {
  if (!dateValue) return "-";

  const date = new Date(dateValue);

  return date.toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

function showLoading() {
  pageLoading.classList.remove("hidden");
  pageError.classList.add("hidden");
  studentProfileSection.classList.add("hidden");
  studentDashboardSection.classList.add("hidden");
}

function hideLoading() {
  pageLoading.classList.add("hidden");
  pageError.classList.add("hidden");
  studentProfileSection.classList.remove("hidden");
  studentDashboardSection.classList.remove("hidden");
}

function showError(message) {
  pageLoading.classList.add("hidden");
  studentProfileSection.classList.add("hidden");
  studentDashboardSection.classList.add("hidden");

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