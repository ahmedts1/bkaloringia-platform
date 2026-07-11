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
let selectedStageName = "";
let selectedTrackName = "";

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
      <h3>${escapeHtml(stage.name || "مرحلة بدون اسم")}</h3>
      <p>
        ${
          stage.is_coming_soon
            ? "هذه المرحلة سيتم فتحها قريبًا."
            : stage.slug === "second-baccalaureate"
              ? "اضغط لعرض المسارات."
              : "اضغط لعرض المواد."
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
      selectedStageName = stage.name || "";
      selectedTrackName = "";

      comingSoonMessage.classList.add("hidden");
      tracksBox.classList.add("hidden");
      tracksContainer.innerHTML = "";

      teachersContainer.innerHTML = `<p class="empty-text">جاري تحميل البيانات...</p>`;

      if (stage.is_coming_soon) {
        comingSoonMessage.classList.remove("hidden");
        teachersTitle.textContent = "المواد المتاحة";
        teachersContainer.innerHTML = `<p class="empty-text">هذه المرحلة ستكون متاحة العام القادم.</p>`;
        scrollToTeachers();
        return;
      }

      if (stage.slug === "second-baccalaureate") {
        await loadTracks(stage.id);
        teachersTitle.textContent = "اختر المسار أولًا";
        teachersContainer.innerHTML = `<p class="empty-text">اختر مسارًا لعرض المواد.</p>`;
        return;
      }

      teachersTitle.textContent = `مواد ${stage.name}`;
      await loadSubjectsForSelection(stage.id, null);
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
        <h3>${escapeHtml(track.name || "مسار بدون اسم")}</h3>
        <p>اضغط لعرض المواد المتاحة في هذا المسار.</p>
      </div>
    `;

    card.addEventListener("click", async () => {
      document.querySelectorAll(".track-card").forEach((el) => {
        el.classList.remove("active");
      });

      card.classList.add("active");

      selectedTrackId = track.id;
      selectedTrackName = track.name || "";

      teachersTitle.textContent = `مواد ${track.name}`;

      await loadSubjectsForSelection(selectedStageId, selectedTrackId);
      scrollToTeachers();
    });

    tracksContainer.appendChild(card);
  });
}

async function loadSubjectsForSelection(stageId, trackId) {
  teachersContainer.innerHTML = `<p class="loading-text">جاري تحميل المواد...</p>`;

  let query = supabaseClient
    .from("subject_stage_tracks")
    .select(`
      id,
      stage_id,
      track_id,
      subjects (
        id,
        name,
        image_url,
        sort_order,
        is_active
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
    console.log("Subjects by stage/track error:", error);
    teachersContainer.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المواد.</p>`;
    return;
  }

  const subjectsMap = new Map();

  (data || []).forEach((row) => {
    const subject = row.subjects;
    if (!subject || subject.is_active === false) return;

    if (!subjectsMap.has(subject.id)) {
      subjectsMap.set(subject.id, {
        id: subject.id,
        name: subject.name || "مادة بدون اسم",
        image_url: subject.image_url || "",
        sort_order: subject.sort_order || 999
      });
    }
  });

  const subjects = Array.from(subjectsMap.values()).sort((a, b) => {
    return Number(a.sort_order || 999) - Number(b.sort_order || 999);
  });

  if (subjects.length === 0) {
    teachersContainer.innerHTML = `<p class="empty-text">لا توجد مواد مضافة لهذا الاختيار حاليًا.</p>`;
    return;
  }

  teachersContainer.innerHTML = "";

  subjects.forEach((subject) => {
    const card = document.createElement("div");
    card.className = "subject-card";

    const subjectImage = subject.image_url || "https://placehold.co/600x400/e2f3ff/1769aa?text=Subject";

    card.innerHTML = `
      <div class="subject-card-image">
        <img src="${escapeHtml(subjectImage)}" alt="${escapeHtml(subject.name)}">
      </div>

      <div class="subject-card-content">
        <h3>${escapeHtml(subject.name)}</h3>
        <p>اضغط لعرض المدرسين المرتبطين بالمادة.</p>
      </div>
    `;

    card.addEventListener("click", async () => {
      document.querySelectorAll(".subject-card").forEach((el) => {
        el.classList.remove("active");
      });

      card.classList.add("active");

      teachersTitle.textContent = `مدرسين مادة ${subject.name}`;
      await loadTeachersBySubject(subject.id, subject.name);
      scrollToTeachers();
    });

    teachersContainer.appendChild(card);
  });
}

async function loadTeachersBySubject(subjectId, subjectName) {
  teachersContainer.innerHTML = `<p class="loading-text">جاري تحميل المدرسين...</p>`;

  const { data, error } = await supabaseClient
    .from("teacher_subjects")
    .select(`
      id,
      teacher_id,
      subject_id,
      subject_name,
      teachers (
        id,
        name,
        image_url
      )
    `)
    .eq("subject_id", subjectId);

  if (error) {
    console.log("Teachers by subject error:", error);
    teachersContainer.innerHTML = `<p class="empty-text">حدث خطأ أثناء تحميل المدرسين.</p>`;
    return;
  }

  const teachersMap = new Map();

  (data || []).forEach((row) => {
    const teacher = row.teachers;
    if (!teacher || teachersMap.has(teacher.id)) return;

    teachersMap.set(teacher.id, {
      id: teacher.id,
      name: teacher.name,
      image_url: teacher.image_url,
      subject_name: subjectName || row.subject_name
    });
  });

  const teachers = Array.from(teachersMap.values());

  if (teachers.length === 0) {
    teachersContainer.innerHTML = `<p class="empty-text">لا يوجد مدرسين مرتبطين بهذه المادة حتى الآن.</p>`;
    return;
  }

  teachersContainer.innerHTML = "";

  teachers.forEach((teacher) => {
    const card = document.createElement("div");
    card.className = "teacher-card";

    card.innerHTML = `
      <img
        src="${teacher.image_url || "https://placehold.co/400x400/e2f3ff/1769aa?text=Teacher"}"
        alt="${escapeHtml(teacher.name || "مدرس")}"
      >

      <h3>${escapeHtml(teacher.name || "مدرس بدون اسم")}</h3>

      <span class="subject-badge">${escapeHtml(teacher.subject_name || "مادة غير محددة")}</span>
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
      subject_id,
      subject_name,
      thumbnail_url,
      price,
      featured_order,
      subjects (
        name
      ),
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
    const subjectName = course.subjects?.name || course.subject_name || "كورس";

    card.innerHTML = `
      <img
        src="${course.thumbnail_url || "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course"}"
        alt="${escapeHtml(course.title || "كورس")}"
      >

      <div class="course-content">
        <h3>${escapeHtml(course.title || "كورس بدون عنوان")}</h3>

        <p>${escapeHtml(course.description || "لا يوجد وصف متاح حاليًا.")}</p>

        <div class="course-meta">
          <span class="subject">${escapeHtml(subjectName)}</span>
          <span class="price">${Number(course.price || 0).toFixed(0)} جنيه</span>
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

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}