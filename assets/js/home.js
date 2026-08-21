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
const featuredCoursesContainer = document.getElementById(
  "featuredCoursesContainer"
);

const teachersMarqueeTrack = document.getElementById(
  "teachersMarqueeTrack"
);

let selectedStageId = null;
let selectedTrackId = null;
let selectedStageName = "";
let selectedTrackName = "";

document.addEventListener("DOMContentLoaded", async () => {
  await Promise.all([
    loadPlatformSettings(),
    loadTeachersMarquee(),
    loadStages(),
    loadFeaturedCourses()
  ]);
});

function renderPlatformName(platformName) {
  const safeName = String(
    platformName || "منصة البكالورينجية"
  ).trim();

  const brandWord = "البكالورينجية";

  if (safeName.includes(brandWord)) {
    const beforeBrand = safeName
      .replace(brandWord, "")
      .trim() || "منصة";

    platformNameEl.innerHTML = `
      <span class="hero-title-prefix">
        ${escapeHtml(beforeBrand)}
      </span>

      <span class="hero-brand-word">
        ${brandWord}
      </span>
    `;
  } else {
    const words = safeName.split(/\s+/);
    const highlightedWord = words.pop() || safeName;
    const prefix = words.join(" ");

    platformNameEl.innerHTML = `
      ${
        prefix
          ? `<span class="hero-title-prefix">${escapeHtml(prefix)}</span>`
          : ""
      }

      <span class="hero-brand-word">
        ${escapeHtml(highlightedWord)}
      </span>
    `;
  }

  platformNameEl.setAttribute(
    "aria-label",
    safeName
  );
}

async function loadPlatformSettings() {
  const data = await AppCache.remember("home:platform-settings", 10 * 60 * 1000, async () => {
    const { data, error } = await supabaseClient
      .from("platform_settings")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (error) {
      console.log("Settings error:", error);
      return null;
    }

    return data || {};
  });

  if (!data) return;

  renderPlatformName(data.platform_name || "منصة البكالورينجية");

  platformDescriptionEl.textContent =
    data.short_description ||
    "منصة تعليمية تساعد طلاب البكالوريا على الوصول لأفضل المدرسين والكورسات بسهولة.";

  heroImageEl.src = data.hero_image_url?.trim()
    ? data.hero_image_url
    : "assets/images/hero-image.webp";
  heroImageEl.decoding = "async";
  heroImageEl.fetchPriority = "high";

  socialLinksEl.innerHTML = `
    <a href="${safeUrl(data.facebook_url)}" aria-label="Facebook" target="_blank" rel="noopener noreferrer">
      <i class="fa-brands fa-facebook-f"></i>
    </a>
    <a href="${safeUrl(data.instagram_url)}" aria-label="Instagram" target="_blank" rel="noopener noreferrer">
      <i class="fa-brands fa-instagram"></i>
    </a>
    <a href="${safeUrl(data.tiktok_url)}" aria-label="TikTok" target="_blank" rel="noopener noreferrer">
      <i class="fa-brands fa-tiktok"></i>
    </a>
    <a href="${safeUrl(data.youtube_url)}" aria-label="YouTube" target="_blank" rel="noopener noreferrer">
      <i class="fa-brands fa-youtube"></i>
    </a>
  `;

  const whatsappNumber = data.default_whatsapp || "201000000000";
  whatsappBtn.href = buildWhatsappLink(
    whatsappNumber,
    "مرحبًا، أريد الاستفسار عن تفعيل كورس على منصة البكالورينجية"
  );
}

async function loadTeachersMarquee() {
  if (!teachersMarqueeTrack) return;

  teachersMarqueeTrack.style.animation = "";

  teachersMarqueeTrack.innerHTML = `
    <p class="teachers-marquee-message">
      جاري تحميل المدرسين...
    </p>
  `;

  const data = await AppCache.remember("home:teachers-marquee", 10 * 60 * 1000, async () => {
    const { data, error } = await supabaseClient
      .from("teachers")
      .select("id, name, image_url")
      .order("name", { ascending: true })
      .limit(18);

    if (error) {
      console.log("Teachers marquee error:", error);
      return null;
    }

    return data || [];
  });

  if (!data) {

    teachersMarqueeTrack.innerHTML = `
      <p class="teachers-marquee-message">
        تعذر تحميل المدرسين حاليًا.
      </p>
    `;

    teachersMarqueeTrack.style.animation = "none";
    return;
  }

  if (!data || data.length === 0) {
    teachersMarqueeTrack.innerHTML = `
      <p class="teachers-marquee-message">
        لا يوجد مدرسون مضافون حاليًا.
      </p>
    `;

    teachersMarqueeTrack.style.animation = "none";
    return;
  }

  /*
    حذف أي مدرس مكرر بالاعتماد على ID المدرس.
    لو المدرس مرتبط بأكثر من مرحلة أو مادة،
    سيظهر مرة واحدة فقط داخل الشريط.
  */
  const uniqueTeachersMap = new Map();

  data.forEach((teacher) => {
    if (!teacher || !teacher.id) return;

    const teacherId = String(teacher.id);

    if (!uniqueTeachersMap.has(teacherId)) {
      uniqueTeachersMap.set(teacherId, teacher);
    }
  });

  const uniqueTeachers = Array.from(
    uniqueTeachersMap.values()
  );

  const teacherCards = uniqueTeachers
    .map((teacher) => {
      const imageUrl =
        teacher.image_url ||
        "https://placehold.co/500x500/e2f3ff/1769aa?text=Teacher";

      return `
        <article class="marquee-teacher-card">
          <a
            href="teacher-profile.html?id=${encodeURIComponent(
              teacher.id
            )}"
            aria-label="زيارة بروفايل ${escapeHtml(
              teacher.name || "المدرس"
            )}"
          >
            <img
              src="${escapeHtml(imageUrl)}"
              alt="${escapeHtml(
                teacher.name || "مدرس"
              )}"
              loading="lazy"
              decoding="async"
            >

            <h3>
              ${escapeHtml(
                teacher.name || "مدرس بدون اسم"
              )}
            </h3>

          </a>
        </article>
      `;
    })
    .join("");

  /*
    نعرض مجموعة المدرسين مرة واحدة للمستخدم، ثم ننشئ نسخة
    غير تفاعلية منها فقط لضمان حركة Marquee دائرية بدون فراغات.
  */
  teachersMarqueeTrack.innerHTML = teacherCards;

  const originalTeacherCards = Array.from(
    teachersMarqueeTrack.querySelectorAll(".marquee-teacher-card")
  );

  if (originalTeacherCards.length > 1) {
    originalTeacherCards.forEach((teacherCard) => {
      const clonedCard = teacherCard.cloneNode(true);
      const clonedLink = clonedCard.querySelector("a");

      clonedCard.classList.add("is-marquee-clone");
      clonedCard.setAttribute("aria-hidden", "true");

      if (clonedLink) {
        clonedLink.setAttribute("tabindex", "-1");
      }

      teachersMarqueeTrack.appendChild(clonedCard);
    });

    /* إعادة تشغيل الحركة بعد تحميل العناصر. */
    teachersMarqueeTrack.style.animation = "none";
    void teachersMarqueeTrack.offsetWidth;
    teachersMarqueeTrack.style.animation = "";
  } else {
    teachersMarqueeTrack.style.animation = "none";
  }
}

async function loadStages() {
  stagesContainer.innerHTML = `
    <p class="loading-text">
      جاري تحميل المراحل...
    </p>
  `;

  const data = await AppCache.remember("home:stages", 10 * 60 * 1000, async () => {
    const { data, error } = await supabaseClient
      .from("stages")
      .select("id, name, slug, is_coming_soon, sort_order")
      .order("sort_order", { ascending: true });

    if (error) {
      console.log("Stages error:", error);
      return null;
    }

    return data || [];
  });

  if (!data) {
    stagesContainer.innerHTML = `
      <p class="empty-text">
        حدث خطأ أثناء تحميل المراحل.
      </p>
    `;
    return;
  }

  if (!data || data.length === 0) {
    stagesContainer.innerHTML = `
      <p class="empty-text">
        لا توجد مراحل متاحة حاليًا.
      </p>
    `;

    return;
  }

  stagesContainer.innerHTML = "";

  data.forEach((stage, stageIndex) => {
    const card = document.createElement("button");
    const stageSlug = String(stage.slug || "").toLowerCase();

    let stageIcon = "fa-graduation-cap";

    if (stageSlug.includes("first")) {
      stageIcon = "fa-seedling";
    } else if (stageSlug.includes("second")) {
      stageIcon = "fa-compass-drafting";
    } else if (stageSlug.includes("third")) {
      stageIcon = "fa-rocket";
    }

    card.type = "button";
    card.className = "stage-card";
    card.dataset.id = stage.id;
    card.dataset.slug = stage.slug;

    card.innerHTML = `
      <span class="stage-card-top">
        <span class="stage-icon" aria-hidden="true">
          <i class="fa-solid ${stageIcon}"></i>
        </span>
        <span class="stage-number">${String(stageIndex + 1).padStart(2, "0")}</span>
      </span>

      <span class="stage-card-copy">
        <h3>
          ${escapeHtml(stage.name || "مرحلة بدون اسم")}
        </h3>

        <p>
          ${
            stage.is_coming_soon
              ? "هذه المرحلة سيتم فتحها قريبًا."
              : stage.slug === "second-baccalaureate"
                ? "اضغط لعرض المسارات."
                : "اضغط لعرض المواد."
          }
        </p>
      </span>

      <span class="stage-card-action" aria-hidden="true">
        <span>${stage.is_coming_soon ? "قريبًا" : "ابدأ من هنا"}</span>
        <i class="fa-solid fa-arrow-left"></i>
      </span>
    `;

    card.addEventListener("click", async () => {
      document
        .querySelectorAll(".stage-card")
        .forEach((el) => {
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

      teachersContainer.innerHTML = `
        <p class="empty-text">
          جاري تحميل البيانات...
        </p>
      `;

      if (stage.is_coming_soon) {
        comingSoonMessage.classList.remove("hidden");

        teachersTitle.textContent = "المواد المتاحة";

        teachersContainer.innerHTML = `
          <p class="empty-text">
            هذه المرحلة ستكون متاحة العام القادم.
          </p>
        `;

        scrollToTeachers();
        return;
      }

      if (stage.slug === "second-baccalaureate") {
        // Place the tracks directly after the selected second-stage card.
        if (card.nextElementSibling !== tracksBox) {
          stagesContainer.insertBefore(tracksBox, card.nextSibling);
        }

        await loadTracks(stage.id, true);

        teachersTitle.textContent =
          "اختر المسار أولًا";

        teachersContainer.innerHTML = `
          <p class="empty-text">
            اختر مسارًا لعرض المواد.
          </p>
        `;

        return;
      }

      teachersTitle.textContent =
        `مواد ${stage.name}`;

      await loadSubjectsForSelection(
        stage.id,
        null
      );

      scrollToTeachers();
    });

    stagesContainer.appendChild(card);
  });
}

async function loadTracks(stageId, shouldScroll = false) {
  tracksBox.classList.remove("hidden");

  if (shouldScroll) {
    requestAnimationFrame(() => {
      tracksBox.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    });
  }

  tracksContainer.innerHTML = `
    <p class="loading-text">
      جاري تحميل المسارات...
    </p>
  `;

  const data = await AppCache.remember(`home:tracks:${stageId}`, 10 * 60 * 1000, async () => {
    const { data, error } = await supabaseClient
      .from("tracks")
      .select("id, stage_id, name, sort_order")
      .eq("stage_id", stageId)
      .order("sort_order", { ascending: true });

    if (error) {
      console.log("Tracks error:", error);
      return null;
    }

    return data || [];
  });

  if (!data) {
    tracksContainer.innerHTML = `
      <p class="empty-text">
        حدث خطأ أثناء تحميل المسارات.
      </p>
    `;
    return;
  }

  if (!data || data.length === 0) {
    tracksContainer.innerHTML = `
      <p class="empty-text">
        لا توجد مسارات متاحة حاليًا.
      </p>
    `;

    return;
  }

  tracksContainer.innerHTML = "";

  data.forEach((track) => {
    const card = document.createElement("button");
    const trackName = String(track.name || "مسار بدون اسم");
    const normalizedTrackName = trackName.toLowerCase();

    let trackIcon = "fa-route";

    if (
      normalizedTrackName.includes("هندسة") ||
      normalizedTrackName.includes("حاسب") ||
      normalizedTrackName.includes("computer")
    ) {
      trackIcon = "fa-microchip";
    } else if (
      normalizedTrackName.includes("طب") ||
      normalizedTrackName.includes("حياة") ||
      normalizedTrackName.includes("medical")
    ) {
      trackIcon = "fa-heart-pulse";
    } else if (
      normalizedTrackName.includes("آداب") ||
      normalizedTrackName.includes("اداب") ||
      normalizedTrackName.includes("فنون") ||
      normalizedTrackName.includes("arts")
    ) {
      trackIcon = "fa-palette";
    } else if (
      normalizedTrackName.includes("إدارة") ||
      normalizedTrackName.includes("ادارة") ||
      normalizedTrackName.includes("أعمال") ||
      normalizedTrackName.includes("اعمال") ||
      normalizedTrackName.includes("business")
    ) {
      trackIcon = "fa-chart-line";
    }

    card.type = "button";
    card.className = "track-card";
    card.dataset.id = track.id;
    card.setAttribute("aria-pressed", "false");

    card.innerHTML = `
      <span class="track-icon" aria-hidden="true">
        <i class="fa-solid ${trackIcon}"></i>
      </span>

      <span class="track-info">
        <h3>${escapeHtml(trackName)}</h3>
        <p>اضغط لعرض المواد والمدرسين المتاحين.</p>
      </span>

      <span class="track-arrow" aria-hidden="true">
        <i class="fa-solid fa-arrow-left"></i>
      </span>
    `;

    card.addEventListener("click", async () => {
      document
        .querySelectorAll(".track-card")
        .forEach((el) => {
          el.classList.remove("active");
          el.setAttribute("aria-pressed", "false");
        });

      card.classList.add("active");
      card.setAttribute("aria-pressed", "true");

      selectedTrackId = track.id;
      selectedTrackName = track.name || "";

      teachersTitle.textContent =
        `مواد ${track.name}`;

      await loadSubjectsForSelection(
        selectedStageId,
        selectedTrackId
      );

      scrollToTeachers();
    });

    tracksContainer.appendChild(card);
  });
}

function getLearningIcon(label) {
  const normalizedLabel = String(label || "").toLowerCase();

  const iconRules = [
    {
      keywords: ["رياض", "math"],
      icon: "fa-square-root-variable",
    },
    {
      keywords: ["فيز", "physics"],
      icon: "fa-atom",
    },
    {
      keywords: ["كيم", "chem"],
      icon: "fa-flask-vial",
    },
    {
      keywords: ["أحياء", "احياء", "biology", "علوم الحياة"],
      icon: "fa-dna",
    },
    {
      keywords: ["عربي", "لغة عربية"],
      icon: "fa-pen-nib",
    },
    {
      keywords: ["انجليزي", "إنجليزي", "english"],
      icon: "fa-language",
    },
    {
      keywords: ["تاريخ", "history"],
      icon: "fa-landmark",
    },
    {
      keywords: ["جغراف", "geography"],
      icon: "fa-earth-africa",
    },
    {
      keywords: ["فلسف", "منطق", "psychology", "علم النفس"],
      icon: "fa-brain",
    },
    {
      keywords: ["حاسب", "كمبيوتر", "computer", "برمج"],
      icon: "fa-laptop-code",
    },
    {
      keywords: ["اقتصاد", "إدارة", "ادارة", "business"],
      icon: "fa-chart-line",
    },
    {
      keywords: ["فن", "رسم", "art"],
      icon: "fa-palette",
    },
  ];

  const matchedRule = iconRules.find((rule) =>
    rule.keywords.some((keyword) =>
      normalizedLabel.includes(keyword)
    )
  );

  return matchedRule?.icon || "fa-book-open-reader";
}

function truncateText(value, maxLength = 115) {
  const cleanText = String(value || "").trim();

  if (cleanText.length <= maxLength) {
    return cleanText;
  }

  return `${cleanText.slice(0, maxLength).trim()}...`;
}

async function loadSubjectsForSelection(
  stageId,
  trackId
) {
  teachersContainer.innerHTML = `
    <p class="loading-text">
      جاري تحميل المواد...
    </p>
  `;

  const cacheKey = `home:subjects:${stageId}:${trackId || "none"}`;
  const data = await AppCache.remember(cacheKey, 10 * 60 * 1000, async () => {
    let query = supabaseClient
      .from("subject_stage_tracks")
      .select(`
        id,
        stage_id,
        track_id,
        subjects (
          id,
          name,
          sort_order,
          is_active
        )
      `)
      .eq("stage_id", stageId);

    query = trackId ? query.eq("track_id", trackId) : query.is("track_id", null);
    const { data, error } = await query;

    if (error) {
      console.log("Subjects by stage/track error:", error);
      return null;
    }

    return data || [];
  });

  if (!data) {
    teachersContainer.innerHTML = `
      <p class="empty-text">
        حدث خطأ أثناء تحميل المواد.
      </p>
    `;
    return;
  }

  const subjectsMap = new Map();

  (data || []).forEach((row) => {
    const subject = row.subjects;

    if (!subject || subject.is_active === false) {
      return;
    }

    if (!subjectsMap.has(subject.id)) {
      subjectsMap.set(subject.id, {
        id: subject.id,
        name: subject.name || "مادة بدون اسم",
        sort_order: subject.sort_order || 999,
      });
    }
  });

  const subjects = Array.from(
    subjectsMap.values()
  ).sort((a, b) => {
    return (
      Number(a.sort_order || 999) -
      Number(b.sort_order || 999)
    );
  });

  if (subjects.length === 0) {
    teachersContainer.innerHTML = `
      <p class="empty-text">
        لا توجد مواد مضافة لهذا الاختيار حاليًا.
      </p>
    `;

    return;
  }

  teachersContainer.innerHTML = "";

  subjects.forEach((subject, subjectIndex) => {
    const card = document.createElement("button");
    const subjectIcon = getLearningIcon(subject.name);
    const subjectNumber = String(subjectIndex + 1).padStart(2, "0");

    card.type = "button";
    card.className = "subject-card subject-typography-card";
    card.dataset.id = subject.id;
    card.setAttribute("aria-pressed", "false");
    card.setAttribute(
      "aria-label",
      `عرض مدرسين مادة ${subject.name}`
    );

    card.innerHTML = `
      <span class="learning-card-decoration" aria-hidden="true"></span>

      <span class="learning-card-number" aria-hidden="true">
        ${subjectNumber}
      </span>

      <span class="learning-card-icon" aria-hidden="true">
        <i class="fa-solid ${subjectIcon}"></i>
      </span>

      <span class="learning-card-copy">
        <span class="learning-card-kicker">مادة دراسية</span>
        <h3>${escapeHtml(subject.name)}</h3>
        <p>اختار المادة وشوف المدرسين والكورسات المتاحة.</p>
      </span>

      <span class="learning-card-action" aria-hidden="true">
        <span>عرض المدرسين</span>
        <i class="fa-solid fa-arrow-left"></i>
      </span>
    `;

    card.addEventListener("click", async () => {
      document
        .querySelectorAll(".subject-card")
        .forEach((el) => {
          el.classList.remove("active");
          el.setAttribute("aria-pressed", "false");
        });

      card.classList.add("active");
      card.setAttribute("aria-pressed", "true");

      teachersTitle.textContent =
        `مدرسين مادة ${subject.name}`;

      await loadTeachersBySubject(
        subject.id,
        subject.name
      );

      scrollToTeachers();
    });

    teachersContainer.appendChild(card);
  });
}

async function loadTeachersBySubject(
  subjectId,
  subjectName
) {
  teachersContainer.innerHTML = `
    <p class="loading-text">
      جاري تحميل المدرسين...
    </p>
  `;

  const data = await AppCache.remember(`home:teachers-by-subject:${subjectId}`, 5 * 60 * 1000, async () => {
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
      return null;
    }

    return data || [];
  });

  if (!data) {
    teachersContainer.innerHTML = `
      <p class="empty-text">
        حدث خطأ أثناء تحميل المدرسين.
      </p>
    `;
    return;
  }

  const teachersMap = new Map();

  (data || []).forEach((row) => {
    const teacher = row.teachers;

    if (
      !teacher ||
      teachersMap.has(teacher.id)
    ) {
      return;
    }

    teachersMap.set(teacher.id, {
      id: teacher.id,
      name: teacher.name,
      image_url: teacher.image_url,
      subject_name:
        subjectName || row.subject_name,
    });
  });

  const teachers = Array.from(
    teachersMap.values()
  );

  if (teachers.length === 0) {
    teachersContainer.innerHTML = `
      <p class="empty-text">
        لا يوجد مدرسين مرتبطين بهذه المادة حتى الآن.
      </p>
    `;

    return;
  }

  teachersContainer.innerHTML = "";

  teachers.forEach((teacher) => {
    const card = document.createElement("div");

    card.className = "teacher-card";

    const teacherImage =
      teacher.image_url ||
      "https://placehold.co/400x400/e2f3ff/1769aa?text=Teacher";

    card.innerHTML = `
      <img
        src="${escapeHtml(teacherImage)}"
        alt="${escapeHtml(
          teacher.name || "مدرس"
        )}"
        loading="lazy"
        decoding="async"
      >

      <h3>
        ${escapeHtml(
          teacher.name || "مدرس بدون اسم"
        )}
      </h3>

      <span class="subject-badge">
        ${escapeHtml(
          teacher.subject_name ||
            "مادة غير محددة"
        )}
      </span>
    `;

    card.addEventListener("click", () => {
      window.location.href =
        `teacher-profile.html?id=${encodeURIComponent(
          teacher.id
        )}`;
    });

    teachersContainer.appendChild(card);
  });
}

async function loadFeaturedCourses() {
  featuredCoursesContainer.innerHTML = `
    <p class="loading-text">
      جاري تحميل الكورسات...
    </p>
  `;

  const data = await AppCache.remember("home:featured-courses", 5 * 60 * 1000, async () => {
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
        subjects (name),
        teachers (name)
      `)
      .eq("is_featured", true)
      .eq("is_published", true)
      .order("featured_order", { ascending: true })
      .limit(12);

    if (error) {
      console.log("Courses error:", error);
      return null;
    }

    return data || [];
  });

  if (!data) {
    featuredCoursesContainer.innerHTML = `
      <p class="empty-text">
        حدث خطأ أثناء تحميل الكورسات.
      </p>
    `;
    return;
  }

  if (!data || data.length === 0) {
    featuredCoursesContainer.innerHTML = `
      <p class="empty-text">
        لا توجد كورسات مميزة حاليًا.
      </p>
    `;

    return;
  }

  featuredCoursesContainer.innerHTML = "";

  data.forEach((course, courseIndex) => {
    const card = document.createElement("button");

    const subjectName =
      course.subjects?.name ||
      course.subject_name ||
      "كورس تعليمي";

    const teacherName =
      course.teachers?.name ||
      "مدرس المنصة";

    const courseIcon = getLearningIcon(subjectName);
    const courseNumber = String(courseIndex + 1).padStart(2, "0");
    const courseDescription = truncateText(
      course.description ||
        "محتوى تعليمي منظم يساعدك على الفهم والتطبيق خطوة بخطوة."
    );
    const coursePrice = Number(course.price || 0);
    const courseImage =
      course.thumbnail_url ||
      "https://placehold.co/1280x720/e2f3ff/1769aa?text=Course";

    card.type = "button";
    card.className = "course-card course-typography-card course-card-with-image";
    card.setAttribute(
      "aria-label",
      `عرض تفاصيل كورس ${course.title || "بدون عنوان"}`
    );

    card.innerHTML = `
      <span class="course-card-media">
        <img
          src="${escapeHtml(courseImage)}"
          alt="${escapeHtml(course.title || "صورة الكورس")}"
          loading="lazy"
        >

        <span class="course-media-shade" aria-hidden="true"></span>

        <span class="course-popular-badge course-popular-badge-overlay">
          <i class="fa-solid fa-eye" aria-hidden="true"></i>
          الأكثر مشاهدة
        </span>

        <span class="course-media-number" aria-hidden="true">
          ${courseNumber}
        </span>
      </span>

      <span class="course-card-body">
        <span class="course-subject-row">
          <span class="course-subject-icon" aria-hidden="true">
            <i class="fa-solid ${courseIcon}"></i>
          </span>

          <span class="learning-card-kicker">
            ${escapeHtml(subjectName)}
          </span>
        </span>

        <span class="learning-card-copy course-card-copy">
          <h3>
            ${escapeHtml(course.title || "كورس بدون عنوان")}
          </h3>

          <span class="course-teacher-name">
            <i class="fa-solid fa-chalkboard-user" aria-hidden="true"></i>
            ${escapeHtml(teacherName)}
          </span>

          <p>${escapeHtml(courseDescription)}</p>
        </span>

        <span class="course-card-footer">
          <span class="course-price-block">
            <small>سعر الكورس</small>
            <strong>
              ${coursePrice > 0 ? `${coursePrice.toFixed(0)} جنيه` : "مجاني"}
            </strong>
          </span>

          <span class="learning-card-action" aria-hidden="true">
            <span>عرض التفاصيل</span>
            <i class="fa-solid fa-arrow-left"></i>
          </span>
        </span>
      </span>
    `;

    card.addEventListener("click", () => {
      window.location.href =
        `course-details.html?id=${encodeURIComponent(
          course.id
        )}`;
    });

    featuredCoursesContainer.appendChild(card);
  });
}

function safeUrl(url) {
  if (!url || url === "#") {
    return "#";
  }

  return url;
}

function buildWhatsappLink(phone, message) {
  const cleanPhone = String(
    phone || ""
  ).replace(/\D/g, "");

  const encodedMessage =
    encodeURIComponent(message);

  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}

function scrollToTeachers() {
  const teachersSection =
    document.getElementById("teachersSection");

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