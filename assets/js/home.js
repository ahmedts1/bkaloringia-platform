const platformNameEl = document.getElementById("platformName");
const platformDescriptionEl = document.getElementById("platformDescription");
const heroImageEl = document.getElementById("heroImage");
const socialLinksEl = document.getElementById("socialLinks");
const whatsappBtn = document.getElementById("whatsappBtn");

const stagesContainer = document.getElementById("stagesContainer");
const tracksBox = document.getElementById("tracksBox");
const tracksContainer = document.getElementById("tracksContainer");
const comingSoonMessage = document.getElementById("comingSoonMessage");

const teachersContainer = document.getElementById("teachersContainer");
const teachersTitle = document.getElementById("teachersTitle");
const featuredCoursesContainer = document.getElementById("featuredCoursesContainer");

let selectedStageId = null;
let selectedTrackId = null;

document.addEventListener("DOMContentLoaded", async () => {
  await loadPlatformSettings();
  await loadStages();
  await loadFeaturedCourses();
});

async function loadPlatformSettings() {
  const { data, error } = await supabaseClient
    .from("platform_settings")
    .select("*")
    .limit(1)
    .single();

  if (error) {
    console.log("Settings error:", error);
    return;
  }

  platformNameEl.textContent = data.platform_name || "منصة البكالورينجية";

  platformDescriptionEl.textContent =
    data.short_description ||
    "منصة تعليمية تساعد طلاب البكالوريا على الوصول لأفضل المدرسين والكورسات بسهولة.";

  if (data.hero_image_url && data.hero_image_url.trim() !== "") {
  heroImageEl.src = data.hero_image_url;
} else {
  heroImageEl.src = "assets/images/hero-image.png.png";
}

  socialLinksEl.innerHTML = `
    <a href="${safeUrl(data.facebook_url)}" aria-label="Facebook" target="_blank">
      <i class="fa-brands fa-facebook-f"></i>
    </a>

    <a href="${safeUrl(data.instagram_url)}" aria-label="Instagram" target="_blank">
      <i class="fa-brands fa-instagram"></i>
    </a>

    <a href="${safeUrl(data.tiktok_url)}" aria-label="TikTok" target="_blank">
      <i class="fa-brands fa-tiktok"></i>
    </a>

    <a href="${safeUrl(data.youtube_url)}" aria-label="YouTube" target="_blank">
      <i class="fa-brands fa-youtube"></i>
    </a>
  `;

  const whatsappNumber = data.default_whatsapp || "201000000000";

  whatsappBtn.href = buildWhatsappLink(
    whatsappNumber,
    "مرحبًا، أريد الاستفسار عن تفعيل كورس على منصة البكالورينجية"
  );
}

async function loadStages() {
  stagesContainer.innerHTML = `<p class="loading-text">جاري تحميل المراحل...</p>`;

  const { data, error } = await supabaseClient
    .from("stages")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Stages error:", error);
    stagesContainer.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المراحل.</p>`;
    return;
  }

  if (!data || data.length === 0) {
    stagesContainer.innerHTML = `<p class="empty-text">لا توجد مراحل متاحة حاليًا.</p>`;
    return;
  }

  stagesContainer.innerHTML = "";

  data.forEach((stage) => {
    const card = document.createElement("div");
    card.className = "stage-card";
    card.dataset.id = stage.id;
    card.dataset.slug = stage.slug;

    card.innerHTML = `
      <h3>${stage.name}</h3>
      <p>
        ${
          stage.is_coming_soon
            ? "هذه المرحلة سيتم فتحها قريبًا."
            : stage.slug === "second-baccalaureate"
              ? "اضغط لعرض المسارات."
              : "اضغط لعرض المدرسين."
        }
      </p>
    `;

    card.addEventListener("click", async () => {
      document.querySelectorAll(".stage-card").forEach((el) => {
        el.classList.remove("active");
      });

      card.classList.add("active");

      selectedStageId = stage.id;
      selectedTrackId = null;

      comingSoonMessage.classList.add("hidden");
      tracksBox.classList.add("hidden");
      tracksContainer.innerHTML = "";

      teachersContainer.innerHTML = `<p class="empty-text">جاري تحميل البيانات...</p>`;

      if (stage.is_coming_soon) {
        comingSoonMessage.classList.remove("hidden");
        teachersTitle.textContent = "المدرسين المتاحين";
        teachersContainer.innerHTML = `<p class="empty-text">هذه المرحلة ستكون متاحة العام القادم.</p>`;
        scrollToTeachers();
        return;
      }

      if (stage.slug === "second-baccalaureate") {
        await loadTracks(stage.id);
        teachersTitle.textContent = "اختر المسار أولًا";
        teachersContainer.innerHTML = `<p class="empty-text">اختر مسارًا لعرض المدرسين.</p>`;
        return;
      }

      teachersTitle.textContent = `مدرسين ${stage.name}`;
      await loadTeachers(stage.id, null);
      scrollToTeachers();
    });

    stagesContainer.appendChild(card);
  });
}

async function loadTracks(stageId) {
  tracksBox.classList.remove("hidden");
  tracksContainer.innerHTML = `<p class="loading-text">جاري تحميل المسارات...</p>`;

  const { data, error } = await supabaseClient
    .from("tracks")
    .select("*")
    .eq("stage_id", stageId)
    .order("sort_order", { ascending: true });

  if (error) {
    console.log("Tracks error:", error);
    tracksContainer.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المسارات.</p>`;
    return;
  }

  if (!data || data.length === 0) {
    tracksContainer.innerHTML = `<p class="empty-text">لا توجد مسارات متاحة حاليًا.</p>`;
    return;
  }

  tracksContainer.innerHTML = "";

  data.forEach((track) => {
    const card = document.createElement("div");
    card.className = "track-card";
    card.dataset.id = track.id;

    card.innerHTML = `
      <div class="track-info">
        <h3>${track.name}</h3>
        <p>اضغط لعرض المدرسين المتاحين في هذا المسار.</p>
      </div>
    `;

    card.addEventListener("click", async () => {
      document.querySelectorAll(".track-card").forEach((el) => {
        el.classList.remove("active");
      });

      card.classList.add("active");

      selectedTrackId = track.id;
      teachersTitle.textContent = `مدرسين ${track.name}`;

      await loadTeachers(selectedStageId, selectedTrackId);
      scrollToTeachers();
    });

    tracksContainer.appendChild(card);
  });
}

async function loadTeachers(stageId, trackId) {
  teachersContainer.innerHTML = `<p class="loading-text">جاري تحميل المدرسين...</p>`;

  let query = supabaseClient
    .from("teacher_stage_tracks")
    .select(`
      teacher_id,
      stage_id,
      track_id,
      teachers (
        id,
        name,
        image_url,
        teacher_subjects (
          subject_name
        )
      )
    `)
    .eq("stage_id", stageId);

  if (trackId) {
    query = query.eq("track_id", trackId);
  } else {
    query = query.is("track_id", null);
  }

  const { data, error } = await query;

  if (error) {
    console.log("Teachers error:", error);
    teachersContainer.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المدرسين.</p>`;
    return;
  }

  if (!data || data.length === 0) {
    teachersContainer.innerHTML = `<p class="empty-text">لا يوجد مدرسين متاحين حاليًا لهذا الاختيار.</p>`;
    return;
  }

  teachersContainer.innerHTML = "";

  data.forEach((item) => {
    const teacher = item.teachers;

    if (!teacher) return;

    const subjects = teacher.teacher_subjects || [];

    const subjectText = subjects.length
      ? subjects.map((s) => s.subject_name).join(" - ")
      : "مادة غير محددة";

    const card = document.createElement("div");
    card.className = "teacher-card";

    card.innerHTML = `
      <img
        src="${teacher.image_url || "https://placehold.co/400x400/e2f3ff/1769aa?text=Teacher"}"
        alt="${teacher.name}"
      >

      <h3>${teacher.name}</h3>

      <span class="subject-badge">${subjectText}</span>
    `;

    card.addEventListener("click", () => {
      window.location.href = `teacher-profile.html?id=${teacher.id}`;
    });

    teachersContainer.appendChild(card);
  });
}

async function loadFeaturedCourses() {
  featuredCoursesContainer.innerHTML = `<p class="loading-text">جاري تحميل الكورسات...</p>`;

  const { data, error } = await supabaseClient
    .from("courses")
    .select(`
      id,
      title,
      description,
      subject_name,
      thumbnail_url,
      price,
      featured_order,
      teachers (
        name
      )
    `)
    .eq("is_featured", true)
    .eq("is_published", true)
    .order("featured_order", { ascending: true });

  if (error) {
    console.log("Courses error:", error);
    featuredCoursesContainer.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل الكورسات.</p>`;
    return;
  }

  if (!data || data.length === 0) {
    featuredCoursesContainer.innerHTML = `<p class="empty-text">لا توجد كورسات مميزة حاليًا.</p>`;
    return;
  }

  featuredCoursesContainer.innerHTML = "";

  data.forEach((course) => {
    const card = document.createElement("div");
    card.className = "course-card";

    card.innerHTML = `
      <img
        src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
        alt="${course.title}"
      >

      <div class="course-content">
        <h3>${course.title}</h3>

        <p>${course.description || "لا يوجد وصف متاح حاليًا."}</p>

        <div class="course-meta">
          <span class="subject">${course.subject_name || "كورس"}</span>
          <span class="price">${Number(course.price).toFixed(0)} جنيه</span>
        </div>
      </div>
    `;

    card.addEventListener("click", () => {
      window.location.href = `course-details.html?id=${course.id}`;
    });

    featuredCoursesContainer.appendChild(card);
  });
}

function safeUrl(url) {
  if (!url || url === "#") return "#";
  return url;
}

function buildWhatsappLink(phone, message) {
  const cleanPhone = String(phone || "").replace(/\D/g, "");
  const encodedMessage = encodeURIComponent(message);

  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}

function scrollToTeachers() {
  const teachersSection = document.getElementById("teachersSection");

  if (!teachersSection) return;

  setTimeout(() => {
    teachersSection.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, 250);
}