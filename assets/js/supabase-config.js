const SUPABASE_URL = "https://oigqrkmqegwssumikjig.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pZ3Fya21xZWd3c3N1bWlramlnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI1ODYzMjcsImV4cCI6MjA5ODE2MjMyN30.bMvdDFjkXfjePZieCMjVjfUGzv1BWRw8AbbM76a11QM";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

/*
  Shared runtime helpers.
  - One auth/profile read per page instead of repeating it in auth-ui + page scripts.
  - Short-lived cache for public data that rarely changes.
  - Client-side image compression before Storage uploads.
  - Reusable server-side pagination controls for admin screens.
*/
(() => {
  const PROFILE_FIELDS = [
    "id",
    "full_name",
    "phone",
    "governorate",
    "parent_name",
    "parent_phone",
    "email",
    "role",
    "stage_id",
    "track_id"
  ].join(",");

  let authContextPromise = null;
  let authContextUserId = null;

  async function loadAuthContext() {
    const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();

    if (sessionError) {
      return { user: null, profile: null, error: sessionError };
    }

    const user = sessionData?.session?.user || null;

    if (!user) {
      authContextUserId = null;
      return { user: null, profile: null, error: null };
    }

    const { data: profile, error: profileError } = await supabaseClient
      .from("profiles")
      .select(PROFILE_FIELDS)
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return { user, profile: null, error: profileError };
    }

    authContextUserId = user.id;
    return { user, profile: profile || null, error: null };
  }

  async function getAuthContext(options = {}) {
    const force = Boolean(options.force);

    if (force || !authContextPromise) {
      authContextPromise = loadAuthContext().catch((error) => {
        authContextPromise = null;
        return { user: null, profile: null, error };
      });
    }

    const context = await authContextPromise;

    if (context?.user?.id && authContextUserId && context.user.id !== authContextUserId) {
      authContextPromise = loadAuthContext();
      return authContextPromise;
    }

    return context;
  }

  function clearAuthContext() {
    authContextPromise = null;
    authContextUserId = null;
  }

  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (["SIGNED_OUT", "USER_UPDATED", "PASSWORD_RECOVERY"].includes(event)) {
      clearAuthContext();
      return;
    }

    if (
      event === "SIGNED_IN" &&
      authContextUserId &&
      session?.user?.id &&
      session.user.id !== authContextUserId
    ) {
      clearAuthContext();
    }
  });

  const CACHE_PREFIX = "baka-cache-v2:";

  function readCache(key) {
    try {
      const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;

      if (Number(parsed.expiresAt || 0) <= Date.now()) {
        localStorage.removeItem(`${CACHE_PREFIX}${key}`);
        return null;
      }

      return parsed.value;
    } catch (error) {
      return null;
    }
  }

  function writeCache(key, value, ttlMs) {
    try {
      localStorage.setItem(
        `${CACHE_PREFIX}${key}`,
        JSON.stringify({
          value,
          expiresAt: Date.now() + Math.max(1000, Number(ttlMs || 0))
        })
      );
    } catch (error) {
      // Storage may be unavailable/private. The page should keep working without it.
    }

    return value;
  }

  async function remember(key, ttlMs, loader) {
    const cached = readCache(key);
    if (cached !== null) return cached;

    const value = await loader();
    if (value !== undefined && value !== null) {
      writeCache(key, value, ttlMs);
    }

    return value;
  }

  function removeCache(key) {
    try {
      localStorage.removeItem(`${CACHE_PREFIX}${key}`);
    } catch (error) {
      // Ignore cache cleanup failures.
    }
  }

  async function optimizeImageFile(file, options = {}) {
    if (!file || !String(file.type || "").startsWith("image/")) return file;
    if (file.type === "image/svg+xml" || file.size < 180 * 1024) return file;

    const maxWidth = Number(options.maxWidth || 1600);
    const maxHeight = Number(options.maxHeight || 1600);
    const quality = Math.min(0.95, Math.max(0.55, Number(options.quality || 0.82)));

    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d", { alpha: true });
      context.drawImage(bitmap, 0, 0, width, height);
      if (typeof bitmap.close === "function") bitmap.close();

      const blob = await new Promise((resolve) => {
        canvas.toBlob(resolve, "image/webp", quality);
      });

      if (!blob || blob.size >= file.size) return file;

      const baseName = String(file.name || "image")
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "-") || "image";

      return new File([blob], `${baseName}.webp`, {
        type: "image/webp",
        lastModified: Date.now()
      });
    } catch (error) {
      console.log("Image optimization skipped:", error);
      return file;
    }
  }

  function renderPager(listElement, options = {}) {
    if (!listElement || !listElement.parentNode) return;

    const page = Math.max(0, Number(options.page || 0));
    const pageSize = Math.max(1, Number(options.pageSize || 50));
    const total = Math.max(0, Number(options.total || 0));
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const pagerId = `${listElement.id || "data-list"}-pager`;

    let pager = document.getElementById(pagerId);

    if (!pager) {
      pager = document.createElement("nav");
      pager.id = pagerId;
      pager.className = "data-pager";
      pager.setAttribute("aria-label", "التنقل بين الصفحات");
      listElement.insertAdjacentElement("afterend", pager);
    }

    if (total <= pageSize) {
      pager.innerHTML = "";
      pager.classList.add("hidden");
      return;
    }

    pager.classList.remove("hidden");
    pager.innerHTML = `
      <button type="button" class="secondary-btn mini-btn" data-page-action="prev" ${page <= 0 ? "disabled" : ""}>
        السابق
      </button>
      <span>صفحة ${page + 1} من ${totalPages} — ${total} عنصر</span>
      <button type="button" class="secondary-btn mini-btn" data-page-action="next" ${page >= totalPages - 1 ? "disabled" : ""}>
        التالي
      </button>
    `;

    const onPageChange = typeof options.onPageChange === "function" ? options.onPageChange : null;
    if (!onPageChange) return;

    pager.querySelector('[data-page-action="prev"]')?.addEventListener("click", () => {
      if (page > 0) onPageChange(page - 1);
    });

    pager.querySelector('[data-page-action="next"]')?.addEventListener("click", () => {
      if (page < totalPages - 1) onPageChange(page + 1);
    });
  }

  window.AppAuth = {
    getContext: getAuthContext,
    clear: clearAuthContext
  };

  window.AppCache = {
    read: readCache,
    write: writeCache,
    remember,
    remove: removeCache
  };

  window.AppMedia = {
    optimizeImageFile
  };

  window.AppUi = {
    renderPager
  };
})();
