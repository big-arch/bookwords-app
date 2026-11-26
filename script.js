const STORAGE_KEY = "bookwords.v1";
const DAILY_GOAL_KEY = "bookwords.dailyGoal.v1";
const STREAK_KEY = "bookwords.streak.v1";
const IMAGE_CACHE_KEY = "bookwords.imageCache.v1";
const CLOUD_CONFIG_KEY = "bookwords.cloudConfig.v1";
const SYNC_QUEUE_KEY = "bookwords.syncQueue.v1";
const LOCAL_UPDATED_KEY = "bookwords.localUpdatedAt.v1";
const DEVICE_SYNC_KEY = "bookwords.deviceSyncKey.v1";
const DEFAULT_SUPABASE_URL = "https://renbakjudvdnkjvjujti.supabase.co";
const DEFAULT_SUPABASE_PUBLIC_KEY = "sb_publishable_tJ2cQXwiFEv-1r6wHRwndg_5hEN-h4C";
const TRANSLATION_DEBOUNCE_MS = 450;
const DAILY_GOAL = 10;
const MAX_STARS = 7;
const APP_VERSION = document.querySelector('meta[name="app-version"]')?.content || "dev";
const AI_IMAGE_ENDPOINT = "https://image.pollinations.ai/prompt/";
const GOOGLE_TRANSLATE_ENDPOINT = "https://translate.googleapis.com/translate_a/single";
const MYMEMORY_TRANSLATE_ENDPOINT = "https://api.mymemory.translated.net/get";
const QUIZ_MODES = ["en-ru", "ru-en", "spell", "listen"];
const ALL_LESSON_MODES = [...QUIZ_MODES, "context", "repair", "letters"];

const fallbackTranslations = {
  apple: ["яблоко"],
  book: ["книга"],
  castle: ["замок", "крепость"],
  cloak: ["плащ", "мантия"],
  door: ["дверь"],
  forest: ["лес"],
  glimpse: ["мимолетный взгляд", "проблеск"],
  hill: ["холм"],
  house: ["дом"],
  journey: ["путешествие"],
  king: ["король"],
  light: ["свет", "легкий"],
  river: ["река"],
  shadow: ["тень"],
  sword: ["меч"],
  wander: ["бродить", "странствовать"],
  wizard: ["волшебник"]
};

const sampleData = {
  collections: [
    {
      id: crypto.randomUUID(),
      name: "The Hobbit",
      createdAt: Date.now(),
      words: [
        {
          id: crypto.randomUUID(),
          en: "burrow",
          ru: "нора",
          example: "The hobbit-hole was not a nasty, dirty, wet hole.",
          image: "",
          score: 1,
          dueAt: Date.now()
        },
        {
          id: crypto.randomUUID(),
          en: "wander",
          ru: "бродить, странствовать",
          example: "Not all those who wander are lost.",
          image: "",
          score: 0,
          dueAt: Date.now()
        },
        {
          id: crypto.randomUUID(),
          en: "cloak",
          ru: "плащ",
          example: "He wrapped his cloak around him.",
          image: "",
          score: 2,
          dueAt: Date.now() + 86400000
        }
      ]
    }
  ]
};

let state = loadState();
let imageCache = loadImageCache();
refreshGeneratedImages();
const SHELF_SELECTION_KEY = 'bookwords.shelf-selection.v1';
const savedSelection = localStorage.getItem(SHELF_SELECTION_KEY);
let activeCollectionId = state.collections.find(book => book.id === savedSelection)?.id ?? state.collections[0]?.id ?? null;
let mixMode = savedSelection === 'mixed' && state.collections.length > 2;
let activeTab = "today";
let cardIndex = 0;
let quizMode = "en-ru";
let contextReview = false;
let extraRound = null;
let currentQuizWord = null;
let quizWaitingForNext = false;
let translationTimer = null;
let lastTranslationQuery = "";
let autoTranslationActive = true;
let wordFilter = "all";
let wordSearch = "";
let dailyGoal = loadDailyGoal();
let streak = loadStreak();
let lastAddedWordId = null;
let audioContext = null;
let audioUnlocked = false;
let deferredInstallPrompt = null;

const els = {
  collectionForm: document.querySelector("#collectionForm"),
  collectionName: document.querySelector("#collectionName"),
  collectionList: document.querySelector("#collectionList"),
  activeTitle: document.querySelector("#activeTitle"),
  totalWords: document.querySelector("#totalWords"),
  knownWords: document.querySelector("#knownWords"),
  dueWords: document.querySelector("#dueWords"),
  starBank: document.querySelector("#starBank"),
  emptyState: document.querySelector("#emptyState"),
  workspace: document.querySelector("#workspace"),
  wordForm: document.querySelector("#wordForm"),
  wordEnglish: document.querySelector("#wordEnglish"),
  wordRussian: document.querySelector("#wordRussian"),
  wordExample: document.querySelector("#wordExample"),
  translationSuggestions: document.querySelector("#translationSuggestions"),
  generatedPreview: document.querySelector("#generatedPreview"),
  wordSearch: document.querySelector("#wordSearch"),
  dailyProgress: document.querySelector("#dailyProgress"),
  dailyProgressBar: document.querySelector("#dailyProgressBar"),
  todayDashboard: document.querySelector("#todayDashboard"),
  syncStatus: document.querySelector("#syncStatus"),
  cloudUserLabel: document.querySelector("#cloudUserLabel"),
  cloudStatusText: document.querySelector("#cloudStatusText"),
  cloudUrl: document.querySelector("#cloudUrl"),
  cloudAnonKey: document.querySelector("#cloudAnonKey"),
  cloudEmail: document.querySelector("#cloudEmail"),
  cloudOtp: document.querySelector("#cloudOtp"),
  saveCloudButton: document.querySelector("#saveCloudButton"),
  loginCloudButton: document.querySelector("#loginCloudButton"),
  verifyCloudButton: document.querySelector("#verifyCloudButton"),
  syncCloudButton: document.querySelector("#syncCloudButton"),
  logoutCloudButton: document.querySelector("#logoutCloudButton"),
  installButton: document.querySelector("#installButton"),
  exportButton: document.querySelector("#exportButton"),
  importButton: document.querySelector("#importButton"),
  importFile: document.querySelector("#importFile"),
  wordList: document.querySelector("#wordList"),
  wordTemplate: document.querySelector("#wordTemplate"),
  flashcard: document.querySelector("#flashcard"),
  prevCard: document.querySelector("#prevCard"),
  nextCard: document.querySelector("#nextCard"),
  quizCard: document.querySelector("#quizCard")
};

function isStandaloneApp() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
}

function updateInstallButton() {
  if (!els.installButton) return;
  els.installButton.classList.toggle("hidden", !deferredInstallPrompt || isStandaloneApp());
}

function registerPwa() {
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    let refreshing = false;

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    const serviceWorkerUrl = `./sw.js?v=${encodeURIComponent(APP_VERSION)}`;
    navigator.serviceWorker.register(serviceWorkerUrl, { updateViaCache: "none" }).then((registration) => {
      registration.update();
    }).catch(() => {
      // PWA is an upgrade path; the app should still work if registration is blocked.
    });
  });
}

function loadCloudConfig() {
  const saved = localStorage.getItem(CLOUD_CONFIG_KEY);
  const deviceSyncKey = localStorage.getItem(DEVICE_SYNC_KEY) || "";

  try {
    const parsed = saved ? JSON.parse(saved) : null;
    const syncKey = parsed?.syncKey || parsed?.email || deviceSyncKey;
    return {
      enabled: Boolean(parsed?.enabled || syncKey),
      provider: parsed?.provider || "supabase",
      supabaseUrl: normalizeSupabaseUrl(parsed?.supabaseUrl || DEFAULT_SUPABASE_URL),
      supabaseAnonKey: parsed?.supabaseAnonKey || DEFAULT_SUPABASE_PUBLIC_KEY,
      email: syncKey,
      syncKey,
      userId: parsed?.userId || syncKey,
      lastSyncAt: parsed?.lastSyncAt || "",
      status: parsed?.status || "local"
    };
  } catch {
    return {
      enabled: false,
      provider: "supabase",
      supabaseUrl: DEFAULT_SUPABASE_URL,
      supabaseAnonKey: DEFAULT_SUPABASE_PUBLIC_KEY,
      email: "",
      syncKey: "",
      userId: "",
      lastSyncAt: "",
      status: "local"
    };
  }
}

var cloudConfig = loadCloudConfig();
var syncTimer = null;
var supabaseClient = null;

function saveCloudConfig() {
  localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cloudConfig));
  if (cloudConfig.syncKey) {
    localStorage.setItem(DEVICE_SYNC_KEY, cloudConfig.syncKey);
  }
}

function getLocalUpdatedAt() {
  return localStorage.getItem(LOCAL_UPDATED_KEY) || "";
}

function markLocalUpdated() {
  const timestamp = new Date().toISOString();
  localStorage.setItem(LOCAL_UPDATED_KEY, timestamp);
  return timestamp;
}

function createDataSnapshot() {
  const updatedAt = getLocalUpdatedAt() || new Date().toISOString();
  return {
    version: 1,
    updatedAt,
    state,
    dailyGoal,
    streak,
    imageCache
  };
}

function queueCloudSync(reason = "change") {
  if (!cloudConfig) return;
  const updatedAt = markLocalUpdated();

  const queueItem = {
    reason,
    queuedAt: new Date().toISOString(),
    snapshot: {
      ...createDataSnapshot(),
      updatedAt
    }
  };

  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queueItem));
  scheduleCloudSync();
  renderSyncStatus();
}

function scheduleCloudSync() {
  window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(syncNow, 800);
}

var syncEngine = null;
const SYNC_REVISION_KEY = "bookwords.syncRevision.v2";
const SYNC_BACKUP_KEY = "bookwords.syncBackup.v2";

function backupSyncSnapshot(snapshot, source) {
  localStorage.setItem(SYNC_BACKUP_KEY, JSON.stringify({ savedAt: new Date().toISOString(), source, snapshot }));
}

async function cloudRpc(code, revision = null, data = null, create = false) {
  if (!supabaseClient) supabaseClient = createCloudClient();
  const { data: result, error } = await supabaseClient.rpc("bookwords_device_sync", {
    p_code: code, p_revision: revision, p_data: data, p_create: create
  }).abortSignal(AbortSignal.timeout(15000));
  if (error) throw error;
  if (!result?.data?.state?.collections || !Number.isSafeInteger(result.revision)) throw new Error("Некорректный ответ облака");
  return result;
}

function makeSyncEngine() {
  const code = cloudConfig.syncKey;
  const identity = `${cloudConfig.supabaseUrl}|${code}`;
  syncEngine = new BookWordsSync({
    idle: renderSyncStatus,
    rpc: (revision, data) => cloudRpc(code, revision, data),
    queue: () => localStorage.getItem(SYNC_QUEUE_KEY),
    snapshot: createDataSnapshot,
    revision: () => {
      try { const saved = JSON.parse(localStorage.getItem(SYNC_REVISION_KEY)); return saved?.identity === identity ? saved.revision : null; }
      catch { return null; }
    },
    setRevision: revision => localStorage.setItem(SYNC_REVISION_KEY, JSON.stringify({identity, revision})),
    clearQueue: queued => { if (localStorage.getItem(SYNC_QUEUE_KEY) === queued) localStorage.removeItem(SYNC_QUEUE_KEY); },
    apply: applyCloudSnapshot,
    backup: backupSyncSnapshot,
    status: (status, error) => {
      cloudConfig.status = status;
      cloudConfig.lastError = error ? readableSyncError(error) : "";
      if (status === "synced") cloudConfig.lastSyncAt = new Date().toISOString();
      saveCloudConfig(); renderSyncStatus();
    }
  });
}

function readableSyncError(error) {
  if (error?.code === "P0002") return "Код не найден. Проверь его на другом устройстве.";
  if (error?.code === "22023") return "Проверь код и формат словаря.";
  return "Не удалось связаться с облаком. Слова сохранены на устройстве. Повторим после восстановления связи.";
}

async function syncNow() {
  if (!cloudConfig.enabled) return false;
  if (!syncEngine) makeSyncEngine();
  return syncEngine.run();
}

function applyCloudSnapshot(snapshot) {
  if (!snapshot?.state?.collections) return false;

  state = snapshot.state;
  dailyGoal = normalizeDailyGoal(snapshot.dailyGoal);
  streak = snapshot.streak ? {
    stars: Math.max(0, Math.min(MAX_STARS, Number(snapshot.streak.stars) || 0)),
    lastStudyDate: snapshot.streak.lastStudyDate || "",
    lastAwardDate: snapshot.streak.lastAwardDate || ""
  } : loadStreak();
  imageCache = snapshot.imageCache && typeof snapshot.imageCache === "object" ? snapshot.imageCache : {};
  if (!state.collections.some(book => book.id === activeCollectionId)) activeCollectionId = state.collections[0]?.id || null;
  mixMode = mixMode && state.collections.length > 2;
  cardIndex = 0;

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localStorage.setItem(DAILY_GOAL_KEY, JSON.stringify(dailyGoal));
  localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
  localStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(imageCache));
  localStorage.setItem(LOCAL_UPDATED_KEY, snapshot.updatedAt || new Date().toISOString());
  refreshGeneratedImages();
  render();
  return true;
}

function cloudIsConfigured() {
  return Boolean(cloudConfig.supabaseUrl && cloudConfig.supabaseAnonKey);
}

function normalizeSyncKey(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

function createSyncKey() {
  const random = crypto.getRandomValues(new Uint8Array(20));
  return `bw-${Array.from(random, n => n.toString(16).padStart(2, "0")).join("")}`;
}

function getAppBaseUrl() {
  const url = new URL(window.location.href);
  url.hash = "";
  url.search = "";
  if (!url.pathname.endsWith("/")) {
    url.pathname = url.pathname.replace(/\/[^/]*$/, "/");
  }
  return url.href;
}

function normalizeSupabaseUrl(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/+$/, "");
  }
}

function createCloudClient() {
  return window.supabase.createClient(cloudConfig.supabaseUrl, cloudConfig.supabaseAnonKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true
    }
  });
}

function validateCloudSettings() {
  const url = normalizeSupabaseUrl(els.cloudUrl.value);
  const key = els.cloudAnonKey.value.trim();

  if (!url || !key) {
    return "Заполни Supabase URL и anon public key.";
  }

  try {
    const parsed = new URL(url);
    const isLocal = ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (!isLocal && !parsed.hostname.endsWith(".supabase.co")) {
      return "Supabase URL должен выглядеть так: https://xxxxx.supabase.co";
    }
  } catch {
    return "Supabase URL должен начинаться с https:// и быть похож на https://xxxxx.supabase.co";
  }

  if (!key.startsWith("eyJ") && !key.startsWith("sb_publishable_")) {
    return "Похоже, это не публичный ключ Supabase. Нужен anon public key старого вида eyJ... или Publishable key нового вида sb_publishable_...";
  }

  return "";
}

function hydrateCloudForm() {
  if (els.cloudUrl) els.cloudUrl.value = cloudConfig.supabaseUrl || "";
  if (els.cloudAnonKey) els.cloudAnonKey.value = cloudConfig.supabaseAnonKey || "";
  if (els.cloudEmail) els.cloudEmail.value = cloudConfig.syncKey || cloudConfig.email || localStorage.getItem(DEVICE_SYNC_KEY) || "";
}

async function initCloud() {
  hydrateCloudForm();
  if (cloudConfig.syncKey) {
    cloudConfig.enabled = true;
    makeSyncEngine();
    if (syncEngine.revision() === null && localStorage.getItem(STORAGE_KEY) && !localStorage.getItem(SYNC_QUEUE_KEY)) queueCloudSync("upgrade");
    await syncNow();
  }
  renderSyncStatus();
}

async function saveCloudSettings() {
  if (syncEngine?.running) return;
  const validation = validateCloudSettings();
  if (validation) { alert(validation); return; }
  cloudConfig.supabaseUrl = normalizeSupabaseUrl(els.cloudUrl.value);
  cloudConfig.supabaseAnonKey = els.cloudAnonKey.value.trim();
  supabaseClient = null; syncEngine = null;
  saveCloudConfig();
  await syncNow();
}

function setCloudBusy(isBusy) {
  [
    els.saveCloudButton,
    els.verifyCloudButton,
    els.syncCloudButton,
    els.logoutCloudButton
  ].forEach((button) => {
    if (button) button.disabled = isBusy;
  });

  if (els.loginCloudButton) {
    els.loginCloudButton.disabled = isBusy || Boolean(cloudConfig.enabled);
  }
}

async function loginCloud() { await connectCloud(true); }
async function verifyCloudCode() { await connectCloud(false); }

async function connectCloud(create) {
  if (syncEngine?.running) return;
  if (cloudConfig.enabled) {
    document.querySelector("#syncNotice").textContent = "Сначала отключи текущий код, чтобы подключить другой.";
    return;
  }
  const pendingKey = "bookwords.pendingCode.v2";
  const code = create ? (localStorage.getItem(pendingKey) || createSyncKey()) : normalizeSyncKey(els.cloudEmail.value);
  if (!code) { document.querySelector("#syncNotice").textContent = "Введи код с другого устройства или создай новый."; return; }
  if (create) localStorage.setItem(pendingKey, code);
  setCloudBusy(true);
  try {
    const before = JSON.parse(JSON.stringify(createDataSnapshot()));
    const queueBefore = localStorage.getItem(SYNC_QUEUE_KEY);
    const remote = await cloudRpc(code, null, create ? before : null, create);
    backupSyncSnapshot(before, 'local');
    cloudConfig.syncKey = code; cloudConfig.email = code; cloudConfig.userId = code; cloudConfig.enabled = true;
    cloudConfig.lastSyncAt = "";
    saveCloudConfig(); hydrateCloudForm(); makeSyncEngine();
    if (create && BookWordsSync.equal(remote.data, before)) {
      syncEngine.setRevision(remote.revision);
      syncEngine.clearQueue(queueBefore);
    } else if (getLocalUpdatedAt() && !localStorage.getItem(SYNC_QUEUE_KEY)) {
      queueCloudSync("connect");
    }
    localStorage.removeItem(pendingKey);
    await syncNow();
  } catch (error) {
    cloudConfig.status = "offline"; cloudConfig.lastError = readableSyncError(error);
    saveCloudConfig(); renderSyncStatus();
  } finally { setCloudBusy(false); renderSyncStatus(); }
}

async function logoutCloud() {
  if (syncEngine?.running) return;
  backupSyncSnapshot(createDataSnapshot(), 'local');
  cloudConfig.enabled = false; cloudConfig.userId = ""; cloudConfig.syncKey = ""; cloudConfig.email = "";
  cloudConfig.status = "local"; cloudConfig.lastError = ""; cloudConfig.lastSyncAt = "";
  syncEngine = null;
  window.clearTimeout(syncTimer);
  localStorage.removeItem(DEVICE_SYNC_KEY);
  localStorage.removeItem(SYNC_REVISION_KEY);
  saveCloudConfig(); hydrateCloudForm(); renderSyncStatus();
}

async function manualCloudSync() {
  if (!cloudConfig.enabled) { document.querySelector(".cloud-panel").open = true; els.cloudEmail.focus(); return; }
  await syncNow();
}

function renderSyncStatus() {
  if (!els.syncStatus) return;

  const hasQueue = Boolean(localStorage.getItem(SYNC_QUEUE_KEY));
  const labels = {
    syncing: "Синхронизация...",
    conflict: "Выбери версию словаря",
    pending: "Изменения ждут отправки",
    synced: "Сохранено в облаке",
    offline: "Облако ждёт сеть",
    local: cloudIsConfigured() ? "Введи код синхронизации" : "Настрой облако",
    "login-sent": "Введи код синхронизации",
    "rate-limited": "Подожди перед новым кодом"
  };
  const statusText = hasQueue && cloudConfig.enabled && !["syncing", "conflict", "offline"].includes(cloudConfig.status) ? "Есть несохранённые изменения" : labels[cloudConfig.status] || labels.local;
  els.syncStatus.textContent = statusText;
  const syncLink = document.querySelector('#openSyncDialog');
  syncLink.dataset.status = cloudConfig.status;
  syncLink.textContent = cloudConfig.status === 'conflict' ? 'Синхронизация · выбор версии' : 'Синхронизация';
  syncLink.title = statusText;
  els.syncStatus.title = cloudConfig.lastError || (cloudConfig.lastSyncAt ? `Последняя синхронизация: ${cloudConfig.lastSyncAt}` : "Supabase синхронизация.");

  const notice = document.querySelector("#syncNotice");
  if (notice) notice.textContent = cloudConfig.lastError || (cloudConfig.status === "synced" && cloudConfig.lastSyncAt
    ? `Сохранено: ${new Date(cloudConfig.lastSyncAt).toLocaleString("ru-RU")}` : statusText);
  const conflict = document.querySelector("#syncConflict");
  if (conflict) {
    conflict.hidden = cloudConfig.status !== "conflict";
    if (!conflict.hidden && syncEngine?.conflict) {
      const describe = snapshot => `${snapshot.state.collections.length} книг, ${snapshot.state.collections.reduce((sum, c) => sum + c.words.length, 0)} слов`;
      document.querySelector("#syncComparison").textContent = `Здесь: ${describe(createDataSnapshot())}. В облаке: ${describe(syncEngine.conflict.data)}.`;
    }
    if (!conflict.hidden) document.querySelector(".cloud-panel").open = true;
  }
  els.cloudEmail.readOnly = Boolean(cloudConfig.enabled);
  document.querySelector("#copyCloudCode").disabled = !cloudConfig.enabled;
  els.verifyCloudButton.disabled = Boolean(cloudConfig.enabled) || Boolean(syncEngine?.running);
  els.logoutCloudButton.disabled = Boolean(syncEngine?.running);

  if (els.cloudUserLabel) {
    els.cloudUserLabel.textContent = cloudConfig.userId ? "подключено" : "не подключено";
  }

  if (els.cloudStatusText) {
    els.cloudStatusText.textContent = cloudConfig.userId
      ? "Введи этот же код на телефоне"
      : "Один код на всех устройствах";
  }

  if (els.loginCloudButton) {
    els.loginCloudButton.disabled = Boolean(cloudConfig.userId) || Boolean(syncEngine?.running);
    els.loginCloudButton.textContent = "Создать код";
  }
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return sampleData;

  try {
    const parsed = JSON.parse(saved);
    return parsed.collections ? parsed : sampleData;
  } catch {
    return sampleData;
  }
}

function loadImageCache() {
  const saved = localStorage.getItem(IMAGE_CACHE_KEY);

  try {
    const parsed = saved ? JSON.parse(saved) : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveImageCache() {
  localStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(imageCache));
  queueCloudSync("image-cache");
}

function getTodayKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function diffDays(fromKey, toKey = getTodayKey()) {
  if (!fromKey) return Infinity;
  const from = new Date(`${fromKey}T00:00:00`);
  const to = new Date(`${toKey}T00:00:00`);
  return Math.round((to - from) / 86400000);
}

function createEmptyDailyGoal() {
  return {
    date: getTodayKey(),
    completed: false,
    modes: Object.fromEntries(ALL_LESSON_MODES.map((mode) => [mode, []]))
  };
}

function normalizeDailyGoal(goal) {
  const normalized = createEmptyDailyGoal();
  if (!goal || goal.date !== normalized.date) return normalized;

  ALL_LESSON_MODES.forEach((mode) => {
    normalized.modes[mode] = Array.isArray(goal.modes?.[mode]) ? goal.modes[mode] : [];
  });
  normalized.completed = Boolean(goal.completed);
  return normalized;
}

function loadDailyGoal() {
  const saved = localStorage.getItem(DAILY_GOAL_KEY);

  try {
    const parsed = saved ? JSON.parse(saved) : null;
    return normalizeDailyGoal(parsed);
  } catch {
    // Ignore damaged progress data and start a fresh day.
  }

  return createEmptyDailyGoal();
}

function loadStreak() {
  const saved = localStorage.getItem(STREAK_KEY);

  try {
    const parsed = saved ? JSON.parse(saved) : null;
    if (!parsed) return { stars: 0, lastStudyDate: "", lastAwardDate: "" };
    if (parsed.lastStudyDate && diffDays(parsed.lastStudyDate) > 1) {
      return { stars: 0, lastStudyDate: "", lastAwardDate: "" };
    }
    return {
      stars: Math.max(0, Math.min(MAX_STARS, Number(parsed.stars) || 0)),
      lastStudyDate: parsed.lastStudyDate || "",
      lastAwardDate: parsed.lastAwardDate || ""
    };
  } catch {
    return { stars: 0, lastStudyDate: "", lastAwardDate: "" };
  }
}

function saveDailyGoal() {
  localStorage.setItem(DAILY_GOAL_KEY, JSON.stringify(dailyGoal));
  queueCloudSync("daily-goal");
}

function saveStreak() {
  localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
  queueCloudSync("streak");
}

function getModeProgress(mode) {
  return Math.min((dailyGoal.modes[mode] || []).length, DAILY_GOAL);
}

function isDailyGoalComplete() {
  return QUIZ_MODES.every((mode) => getModeProgress(mode) >= DAILY_GOAL);
}

function recordLessonProgress(wordId, mode, isCorrect) {
  if (!isCorrect || !ALL_LESSON_MODES.includes(mode)) {
    renderDailyGoal();
    return { counted: false, completed: dailyGoal.completed };
  }

  const previousStudyDate = streak.lastStudyDate;
  const modeWords = dailyGoal.modes[mode];
  const wasAlreadyCounted = modeWords.includes(wordId);
  if (!modeWords.includes(wordId)) {
    modeWords.push(wordId);
  }

  if (isDailyGoalComplete() && !dailyGoal.completed) {
    dailyGoal.completed = true;
    awardDailyStar(previousStudyDate);
  }

  streak.lastStudyDate = getTodayKey();
  saveStreak();
  saveDailyGoal();
  renderDailyGoal();
  return { counted: !wasAlreadyCounted, completed: dailyGoal.completed };
}

function awardDailyStar(previousStudyDate) {
  const today = getTodayKey();
  if (streak.lastAwardDate === today) return;

  const yesterdayWasStudy = diffDays(previousStudyDate, today) === 1;
  streak.stars = yesterdayWasStudy ? Math.min(MAX_STARS, streak.stars + 1) : 1;
  streak.lastStudyDate = today;
  streak.lastAwardDate = today;
  saveStreak();
  renderStars(true);
  launchStarBurst();
}

function renderDailyGoal() {
  const completed = QUIZ_MODES.reduce((sum, mode) => sum + getModeProgress(mode), 0);
  const total = DAILY_GOAL * QUIZ_MODES.length;
  const percent = Math.round((completed / total) * 100);
  const collection = getActiveCollection();
  const wordCount = collection?.words.length || 0;
  els.dailyProgress.textContent = `${completed} / ${total}`;
  els.dailyProgressBar.style.width = `${percent}%`;
  els.dailyProgressBar.parentElement.setAttribute("aria-valuenow", completed);
  document.querySelectorAll("[data-mode-progress]").forEach((node) => {
    const mode = node.dataset.modeProgress;
    if (mode === "context") {
      const words = BookWordsContext.eligible(collection?.words || []);
      node.textContent = `${getContextProgress(words)} / ${Math.min(DAILY_GOAL, words.length)} сегодня`;
      return;
    }
    const progress = getModeProgress(mode);
    const left = Math.max(0, DAILY_GOAL - progress);
    const wordsMissing = Math.max(0, DAILY_GOAL - wordCount);

    if (wordsMissing && progress >= wordCount) {
      node.textContent = `${progress} / ${DAILY_GOAL}, добавь ${wordsMissing} слов`;
    } else {
      node.textContent = left ? `${progress} / ${DAILY_GOAL}, осталось ${left}` : `${DAILY_GOAL} / ${DAILY_GOAL}, готово`;
    }
  });
}

function renderStars(highlight = false) {
  els.starBank.innerHTML = "";
  els.starBank.setAttribute("aria-label", `Звёзды за занятия: ${streak.stars} из ${MAX_STARS}`);
  for (let index = 0; index < MAX_STARS; index += 1) {
    const star = document.createElement("span");
    star.className = `star ${index < streak.stars ? "filled" : ""}`;
    if (highlight && index === streak.stars - 1) star.classList.add("star-earned");
    star.textContent = "★";
    els.starBank.append(star);
  }
}

function launchStarBurst() {
  const burst = document.createElement("div");
  burst.className = "star-burst";
  burst.textContent = "★";
  document.body.append(burst);
  setTimeout(() => burst.remove(), 1200);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  queueCloudSync("state");
}

function getActiveCollection() {
  if (mixMode) {
    return {
      id: "mixed",
      name: "Все книги",
      mixed: true,
      words: state.collections.flatMap((collection) =>
        collection.words.map((word) => ({
          ...word,
          collectionId: collection.id,
          collectionName: collection.name
        }))
      )
    };
  }

  return state.collections.find((collection) => collection.id === activeCollectionId) || null;
}

function findDuplicateWord(englishWord) {
  const normalized = normalize(englishWord);
  if (!normalized) return null;

  for (const collection of state.collections) {
    const duplicate = collection.words.find((word) => normalize(word.en) === normalized);
    if (duplicate) return { collection, word: duplicate };
  }

  return null;
}

function findStoredWord(word) {
  if (!word) return null;
  if (!word.collectionId) return word;
  const collection = state.collections.find((item) => item.id === word.collectionId);
  return collection?.words.find((item) => item.id === word.id) || null;
}

function refreshGeneratedImages() {
  let changed = false;
  state.collections.forEach((collection) => {
    collection.words.forEach((word) => {
      const imageKey = getImageCacheKey(word.en, word.ru);
      if (word.imageKey !== imageKey || !word.image) {
        word.imageKey = imageKey;
        word.image = generateWordImage(word.en, word.ru);
        changed = true;
      }
    });
  });
  if (changed) saveState();
}

function normalize(value) {
  return value.trim().toLowerCase().replaceAll("ё", "е");
}

function uniqueTranslations(values) {
  const seen = new Set();
  return values
    .map((value) => String(value || "").replace(/<[^>]*>/g, "").trim())
    .filter(Boolean)
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}

async function fetchJsonWithTimeout(url, timeoutMs = 2500) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error("Translation request failed");
    return response.json();
  } finally {
    clearTimeout(timeoutId);
  }
}

function parseGoogleTranslations(data) {
  const sentenceTranslations = Array.isArray(data?.[0])
    ? data[0].map((item) => item?.[0])
    : [];

  const dictionaryTranslations = Array.isArray(data?.[1])
    ? data[1].flatMap((entry) => entry?.[1] || [])
    : [];

  return uniqueTranslations([...sentenceTranslations, ...dictionaryTranslations]);
}

async function fetchGoogleTranslations(query) {
  const params = new URLSearchParams({
    client: "gtx",
    sl: "en",
    tl: "ru",
    q: query
  });

  params.append("dt", "t");
  params.append("dt", "bd");
  const data = await fetchJsonWithTimeout(`${GOOGLE_TRANSLATE_ENDPOINT}?${params.toString()}`);
  return parseGoogleTranslations(data);
}

async function fetchMyMemoryTranslations(query) {
  const params = new URLSearchParams({
    q: query,
    langpair: "en|ru"
  });
  const data = await fetchJsonWithTimeout(`${MYMEMORY_TRANSLATE_ENDPOINT}?${params.toString()}`, 1800);
  return uniqueTranslations([
    data.responseData?.translatedText,
    ...(data.matches || []).map((match) => match.translation)
  ]);
}

async function fetchTranslations(word) {
  const query = word.trim().toLowerCase();
  if (!query) return [];

  const fallback = fallbackTranslations[query] || [];

  try {
    const google = await fetchGoogleTranslations(query);
    if (google.length) return uniqueTranslations([...google, ...fallback]);
  } catch {
    // Fallback below keeps word adding usable when Google is unavailable.
  }

  try {
    const myMemory = await fetchMyMemoryTranslations(query);
    return uniqueTranslations([...myMemory, ...fallback]);
  } catch {
    return uniqueTranslations(fallback);
  }
}

function showTranslationStatus(text) {
  els.translationSuggestions.classList.remove("hidden");
  els.translationSuggestions.innerHTML = `<div class="suggestion-note">${escapeHtml(text)}</div>`;
}

function hideTranslationSuggestions() {
  els.translationSuggestions.classList.add("hidden");
  els.translationSuggestions.innerHTML = "";
}

function renderTranslationSuggestions(translations) {
  if (!translations.length) {
    showTranslationStatus("Перевод не найден. Можно ввести вручную.");
    return;
  }

  if (autoTranslationActive || !els.wordRussian.value.trim()) {
    els.wordRussian.value = translations[0];
    renderGeneratedPreview();
  }

  if (translations.length === 1) {
    hideTranslationSuggestions();
    return;
  }

  els.translationSuggestions.classList.remove("hidden");
  els.translationSuggestions.innerHTML = translations
    .map((translation) => `<button type="button" data-translation="${escapeHtml(translation)}">${escapeHtml(translation)}</button>`)
    .join("");

  els.translationSuggestions.querySelectorAll("[data-translation]").forEach((button) => {
    button.addEventListener("click", () => {
      els.wordRussian.value = button.dataset.translation;
      autoTranslationActive = true;
      hideTranslationSuggestions();
      renderGeneratedPreview();
    });
  });
}

function requestTranslationsForCurrentWord() {
  const word = els.wordEnglish.value.trim();
  clearTimeout(translationTimer);

  if (word.length < 2) {
    hideTranslationSuggestions();
    renderGeneratedPreview();
    return;
  }

  translationTimer = setTimeout(async () => {
    if (word === lastTranslationQuery) return;
    lastTranslationQuery = word;
    showTranslationStatus("Ищу перевод...");
    const translations = await fetchTranslations(word);
    if (els.wordEnglish.value.trim() !== word) return;
    renderTranslationSuggestions(translations);
  }, TRANSLATION_DEBOUNCE_MS);
}

function shortLabel(word) {
  return word.en.slice(0, 2);
}

function formatWordCount(value) {
  const lastTwo = Math.abs(value) % 100;
  const last = lastTwo % 10;
  const noun = lastTwo >= 11 && lastTwo <= 14 ? "слов" : last === 1 ? "слово" : last >= 2 && last <= 4 ? "слова" : "слов";
  return `${value} ${noun}`;
}

function uiIcon(name) {
  const paths = {
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    sound: '<path d="M11 5 6 9H3v6h3l5 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    write: '<path d="m15 4 5 5-10 10-6 1 1-6L15 4Zm-8 9 5 5M13 6l5 5"/>',
    book: '<path d="M3 4c4-1 6 0 9 2 3-2 5-3 9-2v15c-4-1-6 0-9 2-3-2-5-3-9-2V4Zm9 2v15"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/>',
    graduate: '<path d="m2 9 10-5 10 5-10 5L2 9Zm4 2v6c4 3 8 3 12 0v-6m4-2v8"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    cloud: '<path d="M7 18a5 5 0 0 1-1-10 6 6 0 0 1 12-1 5.5 5.5 0 0 1 0 11H7Z"/>',
    cards: '<rect x="3" y="3" width="14" height="14" rx="2"/><path d="M8 20h11a2 2 0 0 0 2-2V8"/>',
    chart: '<path d="M4 20V12m8 8V4m8 16V8"/>',
    upload: '<path d="M12 16V3M7 8l5-5 5 5M4 15v5h16v-5"/>',
    download: '<path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/>'
  };
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.book}</svg>`;
}

function toggleWordPanel(open) {
  const panel = document.querySelector("#addWordPanel");
  const expanded = open ?? panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !expanded);
  document.querySelector("#addWordToggle").setAttribute("aria-expanded", String(expanded));
  if (expanded) {
    panel.scrollIntoView({ block: "nearest" });
    els.wordEnglish.focus({ preventScroll: true });
  } else {
    document.querySelector("#addWordToggle").focus({ preventScroll: true });
  }
}

function closeMobileLibrary() {
  document.querySelector(".sidebar").classList.remove("library-open");
  document.querySelector("#libraryToggle").setAttribute("aria-expanded", "false");
}

function statusText(score) {
  if (score >= 4) return "знаю";
  if (score >= 2) return "почти";
  if (score === 1) return "учу";
  return "новое";
}

function matchesWordFilter(word) {
  if (wordFilter === "due") return word.dueAt <= Date.now();
  if (wordFilter === "new") return word.score === 0;
  if (wordFilter === "known") return word.score >= 4;
  return true;
}

function matchesWordSearch(word) {
  if (!wordSearch) return true;
  const query = normalize(wordSearch);
  return [word.en, word.ru, word.example].some((value) => normalize(value || "").includes(query));
}

function getFilteredWords(words) {
  return words.filter((word) => matchesWordFilter(word) && matchesWordSearch(word));
}

function scheduleWord(word, isCorrect, shouldRender = true) {
  const storedWord = findStoredWord(word);
  if (!storedWord) return;

  storedWord.score = Math.max(0, Math.min(5, storedWord.score + (isCorrect ? 1 : -1)));
  const days = [0, 1, 2, 4, 7, 14][storedWord.score] || 14;
  storedWord.dueAt = Date.now() + days * 86400000;
  saveState();
  if (shouldRender) render();
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.86;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioContext) audioContext = new AudioContextClass();
  return audioContext;
}

async function unlockAudio() {
  if (audioUnlocked) return;
  const context = getAudioContext();
  if (!context) return;

  if (context.state === "suspended") {
    try {
      await context.resume();
    } catch {
      return;
    }
  }

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.01);
  audioUnlocked = true;
}

function playTone(frequency, duration, delay = 0, type = "sine", volume = 0.06) {
  const context = getAudioContext();
  if (!context) return;

  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

async function playAnswerSound(isCorrect) {
  const context = getAudioContext();
  if (!context) return;
  if (context.state === "suspended") {
    try {
      await context.resume();
    } catch {
      return;
    }
  }

  if (isCorrect) {
    playTone(659.25, 0.13, 0, "sine", 0.09);
    playTone(987.77, 0.18, 0.12, "sine", 0.075);
  } else {
    playTone(246.94, 0.17, 0, "triangle", 0.085);
    playTone(185, 0.24, 0.12, "triangle", 0.075);
  }
}

function stableSeed(value) {
  return String(value)
    .split("")
    .reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 2166136261);
}

function getImageCacheKey(word, translation) {
  return normalize(`${word}|${translation}`);
}

function buildImagePrompt(word, translation) {
  const cleanWord = word.trim() || "word";
  const cleanTranslation = translation.trim() || "meaning";
  return [
    "one clear educational vocabulary image",
    `concept: ${cleanWord}`,
    `meaning: ${cleanTranslation}`,
    "show exactly one main object or one simple everyday situation that explains the word",
    "clean realistic storybook illustration, sharp subject, simple background, strong silhouette",
    "minimal composition, no clutter, no collage, no extra random objects, no distorted objects",
    "no written text, no letters, no captions, no watermark, no logo",
    "16:9 landscape flashcard image, centered subject, easy to understand in one second"
  ].join(", ");
}

function generateWordImage(word, translation) {
  const cacheKey = getImageCacheKey(word, translation);
  if (imageCache[cacheKey]) return imageCache[cacheKey];

  const prompt = buildImagePrompt(word, translation);
  const seed = stableSeed(`${word}|${translation}`);
  const url = `${AI_IMAGE_ENDPOINT}${encodeURIComponent(prompt)}?width=1024&height=576&seed=${seed}&nologo=true&enhance=true&model=flux`;
  imageCache[cacheKey] = url;
  saveImageCache();
  return url;
}

function generateFallbackImage(word, translation) {
  const cleanWord = word.trim() || "word";
  const cleanTranslation = translation.trim() || "перевод";
  const scene = getSceneMarkup(cleanWord, cleanTranslation);

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stop-color="${scene.sky}"/>
          <stop offset="1" stop-color="${scene.ground}"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" rx="28" fill="url(#bg)"/>
      <rect x="22" y="22" width="596" height="316" rx="24" fill="#ffffff" opacity="0.70"/>
      ${scene.markup}
      <rect x="34" y="262" width="572" height="58" rx="16" fill="#ffffff" opacity="0.92"/>
      <text x="58" y="298" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="800" fill="#1f2933">${escapeSvg(cleanWord)}</text>
      <text x="390" y="298" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="#687382" text-anchor="middle">${escapeSvg(cleanTranslation)}</text>
    </svg>
  `;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function getSceneMarkup(word, translation) {
  const key = `${word} ${translation}`.toLowerCase();
  const includes = (...values) => values.some((value) => key.includes(value));
  const common = {
    sky: "#dff1f4",
    ground: "#eaf2df"
  };

  if (includes("castle", "замок", "крепость")) return { ...common, markup: sceneCastle() };
  if (includes("forest", "лес")) return { ...common, markup: sceneForest() };
  if (includes("river", "река")) return { sky: "#dff3ff", ground: "#dbeefa", markup: sceneRiver() };
  if (includes("door", "двер")) return { ...common, markup: sceneDoor() };
  if (includes("house", "home", "дом")) return { ...common, markup: sceneHouse() };
  if (includes("book", "книга")) return { sky: "#f7efe1", ground: "#efe5d6", markup: sceneBook() };
  if (includes("apple", "яблок")) return { sky: "#f5eadf", ground: "#edf4df", markup: sceneApple() };
  if (includes("sword", "меч")) return { sky: "#e8eef5", ground: "#e6e6e6", markup: sceneSword() };
  if (includes("shadow", "тень")) return { sky: "#dfe5ec", ground: "#e9ecef", markup: sceneShadow() };
  if (includes("light", "свет")) return { sky: "#fff3cc", ground: "#f4ead7", markup: sceneLight() };
  if (includes("cloak", "плащ", "мантия")) return { sky: "#e9edf4", ground: "#e1e7ed", markup: sceneCloak() };
  if (includes("wizard", "волшеб")) return { sky: "#ebe7f6", ground: "#e5f1ed", markup: sceneWizard() };
  if (includes("king", "король")) return { sky: "#f7edcf", ground: "#efe4d0", markup: sceneKing() };
  if (includes("journey", "wander", "брод", "странств", "путеше")) return { sky: "#e3f0f4", ground: "#e8eddc", markup: sceneJourney() };
  if (includes("glimpse", "взгляд", "проблеск")) return { sky: "#edf3f6", ground: "#e8ebe5", markup: sceneGlimpse() };
  if (includes("burrow", "нора")) return { sky: "#e6f0dd", ground: "#dac6a8", markup: sceneBurrow() };
  if (includes("hill", "холм")) return { sky: "#e5f3f6", ground: "#dfe9cf", markup: sceneHill() };
  if (includes("whisper", "шеп")) return { sky: "#e8edf2", ground: "#eef1f4", markup: sceneWhisper() };

  return { sky: "#eef3f1", ground: "#f5efe4", markup: sceneAssociation(word, translation) };
}

function sceneCastle() {
  return `
    <rect x="172" y="126" width="296" height="130" rx="10" fill="#b8c3cc"/>
    <rect x="198" y="84" width="58" height="172" rx="8" fill="#9eabb6"/>
    <rect x="384" y="84" width="58" height="172" rx="8" fill="#9eabb6"/>
    <path d="M198 84 h18 v-24 h20 v24 h20 v-24 h20 v24 h18 v34 h-96z" fill="#82919d"/>
    <path d="M384 84 h18 v-24 h20 v24 h20 v-24 h20 v24 h18 v34 h-96z" fill="#82919d"/>
    <path d="M276 126 h88 v-42 l-44-34-44 34z" fill="#8fa0ad"/>
    <path d="M300 256 v-62 q20-34 40 0 v62z" fill="#5d4a3f"/>
    <rect x="214" y="146" width="28" height="38" rx="14" fill="#eef6f8"/>
    <rect x="398" y="146" width="28" height="38" rx="14" fill="#eef6f8"/>
    <path d="M70 256 C162 222 246 232 320 250 C398 270 486 220 570 256 V338 H70z" fill="#9fbe7d" opacity="0.75"/>
  `;
}

function sceneForest() {
  return `
    <path d="M100 250 L154 92 L208 250z" fill="#2f7d58"/>
    <path d="M204 250 L270 70 L336 250z" fill="#1f6f4e"/>
    <path d="M330 250 L398 96 L466 250z" fill="#35885f"/>
    <path d="M444 250 L506 112 L568 250z" fill="#276f52"/>
    <rect x="145" y="218" width="18" height="54" fill="#8b6242"/>
    <rect x="264" y="214" width="20" height="58" fill="#805a3e"/>
    <rect x="395" y="218" width="18" height="54" fill="#8b6242"/>
    <path d="M70 270 C170 240 294 250 372 270 C460 294 520 254 590 278 V338 H70z" fill="#b7c987"/>
  `;
}

function sceneRiver() {
  return `
    <path d="M70 250 C164 204 226 296 320 248 C410 202 486 252 570 218 V338 H70z" fill="#69aee6"/>
    <path d="M80 280 C176 238 244 306 330 264 C422 218 488 266 560 236" fill="none" stroke="#ffffff" stroke-width="10" opacity="0.7"/>
    <path d="M96 236 C172 186 232 190 300 226" fill="none" stroke="#8fb56d" stroke-width="30" stroke-linecap="round"/>
    <path d="M390 220 C460 178 510 184 558 198" fill="none" stroke="#8fb56d" stroke-width="28" stroke-linecap="round"/>
  `;
}

function sceneDoor() {
  return `
    <rect x="232" y="76" width="176" height="202" rx="12" fill="#9b6545"/>
    <rect x="254" y="98" width="132" height="180" rx="8" fill="#b87a50"/>
    <circle cx="368" cy="190" r="8" fill="#f3c35f"/>
    <path d="M214 278 H426" stroke="#6f4d36" stroke-width="16" stroke-linecap="round"/>
    <path d="M414 134 C472 134 506 164 524 214" fill="none" stroke="#a8c6d4" stroke-width="10" stroke-linecap="round"/>
  `;
}

function sceneHouse() {
  return `
    <path d="M168 166 L320 66 L472 166z" fill="#c8584a"/>
    <rect x="198" y="158" width="244" height="112" rx="14" fill="#f2d8b8"/>
    <rect x="290" y="204" width="60" height="66" rx="8" fill="#8a5b43"/>
    <rect x="226" y="188" width="42" height="38" rx="6" fill="#dff3ff"/>
    <rect x="372" y="188" width="42" height="38" rx="6" fill="#dff3ff"/>
    <path d="M96 278 C180 248 270 254 338 274 C414 296 494 254 556 276 V338 H96z" fill="#a9c97f"/>
  `;
}

function sceneBook() {
  return `
    <path d="M126 110 Q222 74 320 126 V270 Q220 222 126 260z" fill="#ffffff"/>
    <path d="M514 110 Q418 74 320 126 V270 Q420 222 514 260z" fill="#f8f1e6"/>
    <path d="M320 126 V270" stroke="#c5b49c" stroke-width="8"/>
    <path d="M164 142 C208 124 252 130 292 150 M164 178 C212 158 252 166 292 184 M164 214 C214 196 252 202 292 220" stroke="#9b8d7b" stroke-width="8" stroke-linecap="round"/>
    <path d="M348 148 C390 128 434 126 476 142 M348 184 C394 162 434 164 476 178 M348 220 C392 200 434 202 476 212" stroke="#9b8d7b" stroke-width="8" stroke-linecap="round"/>
  `;
}

function sceneApple() {
  return `
    <path d="M302 126 C252 86 180 130 198 204 C216 282 284 276 320 244 C356 276 424 282 442 204 C460 130 388 86 338 126 C330 132 310 132 302 126z" fill="#d84b3f"/>
    <path d="M320 126 C318 92 336 72 366 58" fill="none" stroke="#6d4c36" stroke-width="12" stroke-linecap="round"/>
    <path d="M364 60 C408 56 426 82 424 106 C388 108 366 92 364 60z" fill="#4e9b63"/>
    <ellipse cx="276" cy="170" rx="18" ry="30" fill="#ffffff" opacity="0.28"/>
    <path d="M130 282 C236 254 404 254 510 282 V338 H130z" fill="#b8cc83"/>
  `;
}

function sceneSword() {
  return `
    <path d="M342 62 L366 86 L276 218 L252 194z" fill="#d8e2e8"/>
    <path d="M342 62 L326 178 L276 218z" fill="#b9c7d0"/>
    <rect x="224" y="190" width="102" height="22" rx="11" transform="rotate(45 275 201)" fill="#c49435"/>
    <rect x="206" y="220" width="86" height="34" rx="12" transform="rotate(45 249 237)" fill="#5d4a3f"/>
    <circle cx="218" cy="268" r="18" fill="#c49435"/>
    <path d="M132 278 H514" stroke="#b0b9bf" stroke-width="12" stroke-linecap="round"/>
  `;
}

function sceneShadow() {
  return `
    <circle cx="238" cy="102" r="44" fill="#f4c95d"/>
    <rect x="330" y="122" width="64" height="112" rx="28" fill="#687382"/>
    <circle cx="362" cy="92" r="30" fill="#687382"/>
    <path d="M356 232 C270 250 214 274 144 310 H448 C420 274 394 250 356 232z" fill="#1f2933" opacity="0.30"/>
    <path d="M96 272 H552" stroke="#bac2ca" stroke-width="12" stroke-linecap="round"/>
  `;
}

function sceneLight() {
  return `
    <circle cx="320" cy="128" r="56" fill="#f8ce4a"/>
    <g stroke="#f8ce4a" stroke-width="12" stroke-linecap="round">
      <path d="M320 42 V18"/><path d="M320 238 V214"/><path d="M234 128 H208"/><path d="M432 128 H406"/>
      <path d="M260 68 L240 48"/><path d="M380 188 L400 208"/><path d="M380 68 L400 48"/><path d="M260 188 L240 208"/>
    </g>
    <path d="M206 270 C250 222 390 222 434 270z" fill="#ffffff" opacity="0.58"/>
  `;
}

function sceneCloak() {
  return `
    <circle cx="320" cy="86" r="32" fill="#d7a77a"/>
    <path d="M276 116 C230 164 218 224 206 286 H434 C422 224 410 164 364 116 C346 132 294 132 276 116z" fill="#40536b"/>
    <path d="M280 124 C286 178 284 226 266 286" fill="none" stroke="#2d3a4b" stroke-width="14" stroke-linecap="round"/>
    <path d="M360 124 C354 178 356 226 374 286" fill="none" stroke="#2d3a4b" stroke-width="14" stroke-linecap="round"/>
    <circle cx="320" cy="138" r="10" fill="#d99a2b"/>
  `;
}

function sceneWizard() {
  return `
    <path d="M284 112 L320 36 L356 112z" fill="#4d5a9a"/>
    <circle cx="320" cy="122" r="32" fill="#d7a77a"/>
    <path d="M270 156 H370 L398 284 H242z" fill="#5b6ab5"/>
    <path d="M392 116 L478 64" stroke="#7b5f3d" stroke-width="10" stroke-linecap="round"/>
    <path d="M484 58 L498 36 M484 58 L510 62 M484 58 L496 82" stroke="#f8ce4a" stroke-width="8" stroke-linecap="round"/>
    <path d="M286 148 C306 166 334 166 354 148" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
  `;
}

function sceneKing() {
  return `
    <path d="M242 116 L278 72 L320 116 L362 72 L398 116 V158 H242z" fill="#d99a2b"/>
    <circle cx="320" cy="174" r="46" fill="#d7a77a"/>
    <path d="M236 260 C252 208 388 208 404 260 V292 H236z" fill="#7b3f57"/>
    <circle cx="278" cy="128" r="8" fill="#e8f1f4"/><circle cx="320" cy="128" r="8" fill="#e8f1f4"/><circle cx="362" cy="128" r="8" fill="#e8f1f4"/>
  `;
}

function sceneJourney() {
  return `
    <path d="M86 276 C178 178 236 322 320 222 C398 130 466 214 558 126" fill="none" stroke="#c09255" stroke-width="18" stroke-linecap="round"/>
    <path d="M98 284 C184 204 240 330 326 232 C402 146 468 226 552 140" fill="none" stroke="#f5e6c8" stroke-width="8" stroke-linecap="round"/>
    <circle cx="214" cy="190" r="20" fill="#2f8f83"/>
    <path d="M214 210 V260 M214 226 L184 250 M214 226 L244 250" stroke="#2f8f83" stroke-width="10" stroke-linecap="round"/>
    <path d="M474 108 L550 108 L550 156 L474 156z" fill="#c94f64"/>
  `;
}

function sceneGlimpse() {
  return `
    <rect x="150" y="72" width="340" height="190" rx="18" fill="#7d8f9f"/>
    <rect x="176" y="98" width="288" height="138" rx="10" fill="#dff3ff"/>
    <path d="M320 98 V236 M176 167 H464" stroke="#7d8f9f" stroke-width="10"/>
    <path d="M238 210 C276 150 364 150 402 210 C364 234 276 234 238 210z" fill="#ffffff" opacity="0.86"/>
    <circle cx="320" cy="204" r="20" fill="#2f73c8"/>
    <path d="M498 104 C536 130 556 166 560 214" fill="none" stroke="#d99a2b" stroke-width="12" stroke-linecap="round"/>
  `;
}

function sceneBurrow() {
  return `
    <path d="M112 260 C188 140 452 140 528 260z" fill="#a88967"/>
    <ellipse cx="320" cy="250" rx="92" ry="68" fill="#4b382b"/>
    <ellipse cx="320" cy="262" rx="58" ry="42" fill="#2d211a"/>
    <path d="M118 260 C210 232 438 232 522 260 V338 H118z" fill="#8fb56d"/>
    <path d="M168 230 C194 178 232 158 282 148" fill="none" stroke="#6f8f4e" stroke-width="14" stroke-linecap="round"/>
  `;
}

function sceneHill() {
  return `
    <path d="M70 278 C180 114 454 114 570 278 V338 H70z" fill="#9fbe7d"/>
    <path d="M120 288 C220 180 414 180 520 288" fill="none" stroke="#799b5c" stroke-width="12" stroke-linecap="round"/>
    <circle cx="482" cy="82" r="34" fill="#f2c85b"/>
  `;
}

function sceneWhisper() {
  return `
    <circle cx="246" cy="130" r="36" fill="#d7a77a"/>
    <path d="M196 248 C206 182 286 182 296 248z" fill="#5d7fa3"/>
    <circle cx="394" cy="130" r="36" fill="#d7a77a"/>
    <path d="M344 248 C354 182 434 182 444 248z" fill="#9d6b7b"/>
    <path d="M286 122 C320 100 350 100 382 122" fill="none" stroke="#8b9aa5" stroke-width="7" stroke-dasharray="10 12" stroke-linecap="round"/>
    <text x="320" y="92" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="#687382" text-anchor="middle">shh...</text>
  `;
}

function sceneAssociation(word, translation) {
  return `
    <rect x="118" y="86" width="178" height="128" rx="16" fill="#ffffff"/>
    <path d="M138 122 H276 M138 156 H244 M138 190 H266" stroke="#a5b2bc" stroke-width="10" stroke-linecap="round"/>
    <circle cx="426" cy="132" r="42" fill="#d7a77a"/>
    <path d="M352 252 C368 186 484 186 500 252z" fill="#2f8f83"/>
    <path d="M292 150 C334 128 360 126 392 132" fill="none" stroke="#d99a2b" stroke-width="12" stroke-linecap="round"/>
    <rect x="330" y="64" width="178" height="48" rx="12" fill="#ffffff" opacity="0.92"/>
    <text x="419" y="96" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#1f2933" text-anchor="middle">${escapeSvg(word)}</text>
    <text x="320" y="238" font-family="Segoe UI, Arial, sans-serif" font-size="18" fill="#687382" text-anchor="middle">ассоциация: ${escapeSvg(translation)}</text>
  `;
}

function escapeSvg(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function renderGeneratedPreview() {
  const word = els.wordEnglish.value.trim();
  const translation = els.wordRussian.value.trim();
  const image = word && translation ? generateWordImage(word, translation) : "";

  els.generatedPreview.innerHTML = "";
  if (!image) {
    els.generatedPreview.textContent = "Сцена появится после перевода";
    return;
  }

  const img = document.createElement("img");
  img.src = image;
  img.alt = word || "preview";
  img.onerror = () => {
    img.src = generateFallbackImage(word, translation);
  };
  els.generatedPreview.append(img);
}

function visualNode(word, className = "word-thumb") {
  const node = document.createElement("div");
  node.className = className;

  if (word.image) {
    const img = document.createElement("img");
    img.src = word.image;
    img.alt = word.en;
    img.onerror = () => {
      img.src = generateFallbackImage(word.en, word.ru);
      img.onerror = null;
    };
    node.append(img);
  } else {
    node.textContent = shortLabel(word);
  }

  return node;
}

function renderCollections() {
  localStorage.setItem(SHELF_SELECTION_KEY, mixMode ? 'mixed' : activeCollectionId || '');
  els.collectionList.innerHTML = "";
  document.querySelector("#collectionCount").textContent = state.collections.length;

  if (state.collections.length > 2) {
    const mixedButton = document.createElement("button");
    mixedButton.type = "button";
    mixedButton.className = `collection-button mix-button ${mixMode ? "active" : ""}`;
    const allWords = state.collections.reduce((sum, collection) => sum + collection.words.length, 0);
    mixedButton.innerHTML = `
      <span>
        <strong>Смешать книги</strong>
        <span>${formatWordCount(allWords)} · все книги</span>
      </span>
      <span aria-hidden="true">→</span>
    `;
    mixedButton.addEventListener("click", () => {
      mixMode = true;
      cardIndex = 0;
      render();
    });
    els.collectionList.append(mixedButton);
  }

  state.collections.forEach((collection) => {
    const item = document.createElement("div");
    item.className = `collection-item ${!mixMode && collection.id === activeCollectionId ? "active" : ""}`;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "collection-button";
    button.setAttribute("aria-pressed", String(!mixMode && collection.id === activeCollectionId));
    button.innerHTML = `
      <span class="collection-cover cover-${stableSeed(collection.name) % 3}" aria-hidden="true" data-cover-title="${escapeHtml(collection.name)}">${escapeHtml(collection.name.trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase())}</span>
      <span class="shelf-copy">
        <strong>${escapeHtml(collection.name)}</strong>
        <span>${formatWordCount(collection.words.length)}</span>
        ${collection.id === activeCollectionId && !mixMode ? '<small>Выбрана</small>' : ''}
      </span>
    `;
    button.addEventListener("click", () => {
      mixMode = false;
      activeCollectionId = collection.id;
      cardIndex = 0;
      render();
      closeMobileLibrary();
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "collection-delete";
    deleteButton.textContent = "×";
    deleteButton.title = `Удалить книгу ${collection.name}`;
    deleteButton.setAttribute("aria-label", `Удалить книгу ${collection.name}`);
    deleteButton.addEventListener("click", (event) => {
      event.stopPropagation();
      deleteCollection(collection.id);
    });

    item.append(button, deleteButton);
    els.collectionList.append(item);
  });
  BookCovers.observe(els.collectionList);
}

function renderTopbar(collection) {
  els.activeTitle.textContent = collection ? collection.name : "Выберите книгу";
  const words = collection?.words || [];
  els.totalWords.textContent = words.length;
  document.querySelector("#wordCountBadge").textContent = words.length;
  document.querySelector("#collectionSummary").textContent = formatWordCount(words.length);
  document.querySelector("#addWordToggle").disabled = !collection || collection.mixed;
  document.querySelector("#addWordToggle").title = collection?.mixed ? "Для добавления слова выбери конкретную книгу" : "Добавить слово в текущую книгу";
  if (collection?.mixed) {
    document.querySelector("#addWordPanel").classList.add("hidden");
    document.querySelector("#addWordToggle").setAttribute("aria-expanded", "false");
  }
  els.knownWords.textContent = words.filter((word) => word.score >= 4).length;
  els.dueWords.textContent = words.filter((word) => word.dueAt <= Date.now()).length;
  els.emptyState.classList.toggle("hidden", Boolean(collection));
  els.workspace.classList.toggle("hidden", !collection);
}

function renderWords(collection) {
  els.wordList.innerHTML = "";

  const visibleWords = getFilteredWords(collection.words);

  if (!collection.words.length) {
    els.wordList.innerHTML = `<div class="empty-list">Пока нет слов. Добавь первое слово из книги.</div>`;
    return;
  }

  if (!visibleWords.length) {
    els.wordList.innerHTML = `<div class="empty-list">По этому фильтру слов не найдено.</div>`;
    return;
  }

  visibleWords
    .slice()
    .sort((a, b) => a.dueAt - b.dueAt)
    .forEach((word) => {
      const item = els.wordTemplate.content.firstElementChild.cloneNode(true);
      if (word.id === lastAddedWordId) {
        item.classList.add("just-added");
        setTimeout(() => {
          if (lastAddedWordId === word.id) lastAddedWordId = null;
        }, 900);
      }
      item.querySelector(".word-thumb").replaceWith(visualNode(word));
      item.querySelector("h4").textContent = word.en;
      item.querySelector(".status-pill").textContent = statusText(word.score);
      item.querySelector(".translation").textContent = word.ru;
      item.querySelector(".example").textContent = collection.mixed
        ? `${word.collectionName} · ${word.example || "Без примера"}`
        : word.example || "Без примера";
      item.querySelector(".speak").innerHTML = uiIcon("sound");
      item.querySelector(".speak").addEventListener("click", () => speak(word.en));
      item.querySelector(".bump").addEventListener("click", () => scheduleWord(word, true));
      item.querySelector(".forget").addEventListener("click", () => scheduleWord(word, false));
      const deleteButton = item.querySelector(".delete");
      if (collection.mixed) {
        deleteButton.disabled = true;
        deleteButton.title = "Удаление доступно внутри конкретной папки";
      } else {
        deleteButton.addEventListener("click", () => deleteWord(collection, word.id));
      }
      els.wordList.append(item);
    });
}

function renderToday(collection) {
  if (!collection) return;
  const words = collection.words || [];
  const due = words.filter((word) => word.dueAt <= Date.now()).length;
  const newWords = words.filter((word) => word.score === 0).length;
  const known = words.filter((word) => word.score >= 4).length;
  const completed = QUIZ_MODES.reduce((sum, mode) => sum + getModeProgress(mode), 0);
  const total = DAILY_GOAL * QUIZ_MODES.length;
  const percent = Math.round(completed / total * 100);
  const nextMode = QUIZ_MODES.find((mode) => getModeProgress(mode) < DAILY_GOAL) || 'en-ru';
  const finished = completed === total;
  const metrics = [
    ['due', 'К повтору', due, 'refresh'],
    ['new', 'Новые', newWords, 'write'],
    ['known', 'Знаю', known, 'graduate'],
    ['all', 'Всего слов', words.length, 'book']
  ];
  els.todayDashboard.innerHTML = `
    <section class="today-hero glow-panel">
      <div class="hero-copy">
        <p class="eyebrow">${uiIcon('calendar')} План на сегодня</p>
        <h3>${finished ? 'Отличная работа. Цель достигнута.' : 'Слова становятся твоими.'}</h3>
        <p>${finished ? 'Четыре упражнения позади, новая звезда в твоей серии. Можно вернуться к чтению или повторить знакомое.' : 'Закрой 4 упражнения по 10 слов. Сначала повторяем то, чему нужно внимание, и закрепляем новые открытия.'}</p>
        <button class="hero-continue" data-start-mode="${nextMode}" type="button" ${words.length ? '' : 'disabled'}>${finished ? 'Повторить слова' : completed ? 'Продолжить занятие' : 'Начать занятие'} ${uiIcon('arrow')}</button>
      </div>
      <div class="today-meter" role="progressbar" aria-label="Дневной план" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${completed}">
        <svg viewBox="0 0 160 160" aria-hidden="true"><circle class="meter-track" cx="80" cy="80" r="64"/><circle class="meter-fill" cx="80" cy="80" r="64" stroke-dasharray="402.124" stroke-dashoffset="${402.124 * (1 - completed / total)}"/></svg>
        <div><strong>${percent}%</strong><span>${completed} / ${total}</span></div>
      </div>
    </section>
    <section class="today-metrics" aria-label="Состояние словаря">
      ${metrics.map(([filter, label, value, icon]) => `<button class="metric-tile metric-${filter} glow-panel" type="button" data-dashboard-filter="${filter}"><span class="metric-icon" aria-hidden="true">${uiIcon(icon)}</span><span class="metric-copy"><span>${label}</span><strong>${value}</strong></span>${uiIcon('chevron')}</button>`).join('')}
    </section>
    <section class="lesson-grid" aria-label="Прогресс по упражнениям">${QUIZ_MODES.map((mode) => renderLessonCard(mode, words.length)).join('')}</section>
    <section class="context-invitation glow-panel" aria-label="Слова в контексте">
      <div><p class="eyebrow">${uiIcon('book')} Практика по твоей книге</p><h3>Вспомни слово внутри истории</h3><p>Заполни пропуск в сохранённом предложении. ${BookWordsContext.eligible(words).length} слов с подходящими примерами.</p></div>
      <button class="primary-button" data-start-mode="context" type="button">В контексте ${uiIcon('arrow')}</button>
    </section>
    <div class="extra-practice">
      <button type="button" data-start-mode="repair"><strong>Работа над ошибками</strong><span>${formatWordCount(words.filter(word => word.needsRepair).length)} на разбор</span></button>
      <button type="button" data-start-mode="letters"><strong>Собери слово</strong><span>Составь ответ из букв по переводу</span></button>
    </div>
    <div class="learning-note">${uiIcon('spark')}<span>${words.length < DAILY_GOAL ? `Для полной дневной цели добавь ещё ${DAILY_GOAL - words.length} слов. Уже добавленные можно тренировать сейчас.` : 'Одна звезда за полный дневной план. Семь звёзд за семь дней подряд.'}</span><span class="note-stars" aria-label="${streak.stars} звёзд из 7">${Array.from({length: MAX_STARS}, (_, index) => `<span class="${index < streak.stars ? 'filled' : ''}" aria-hidden="true">★</span>`).join('')}</span></div>
  `;
  els.todayDashboard.querySelectorAll('[data-start-mode]').forEach((button) => {
    button.addEventListener('click', () => {
      setActiveTab('quiz');
      setQuizMode(button.dataset.startMode);
    });
  });
  els.todayDashboard.querySelectorAll('[data-dashboard-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      wordFilter = button.dataset.dashboardFilter;
      document.querySelectorAll('.filter-button').forEach((filter) => {
        filter.classList.toggle('active', filter.dataset.filter === wordFilter);
        filter.setAttribute('aria-pressed', String(filter.dataset.filter === wordFilter));
      });
      setActiveTab('words');
    });
  });
}

function renderLessonCard(mode, wordCount) {
  const progress = getModeProgress(mode);
  const left = Math.max(0, DAILY_GOAL - progress);
  const wordsMissing = Math.max(0, DAILY_GOAL - wordCount);
  const note = wordsMissing && progress >= wordCount ? `Добавь еще ${wordsMissing} слов` : left ? `Осталось ${left}` : "Готово";
  const percent = Math.round((progress / DAILY_GOAL) * 100);
  const lesson = {
    "en-ru": ["Английский → Русский", "Узнай значение слова", "EN"],
    "ru-en": ["Русский → Английский", "Вспомни английское слово", "RU"],
    spell: ["Правописание", "Закрепи слово по буквам", uiIcon("write")],
    listen: ["На слух", "Услышь и запиши", uiIcon("sound")]
  }[mode];

  return `
    <article class="lesson-card glow-panel ${left ? "" : "is-complete"}">
      <span class="lesson-icon" aria-hidden="true">${left ? lesson[2] : "✓"}</span>
      <div class="lesson-copy">
        <h4>${mode === "en-ru" ? "EN → RU" : mode === "ru-en" ? "RU → EN" : lesson[0]}</h4>
        <p>${note}</p>
      </div>
      <div class="lesson-progress"><strong>${progress} <span>/ ${DAILY_GOAL}</span></strong><div class="lesson-track" role="progressbar" aria-label="${lesson[0]}" aria-valuemin="0" aria-valuemax="${DAILY_GOAL}" aria-valuenow="${progress}"><span style="width: ${percent}%"></span></div></div>
      <button type="button" data-start-mode="${mode}" aria-label="${left ? "Начать" : "Повторить"}: ${lesson[0]}" ${wordCount ? "" : "disabled"}>${left ? "Начать" : "Повторить"} ${uiIcon("arrow")}</button>
    </article>
  `;
}

function renderCard(collection) {
  const words = collection.words;
  document.querySelector("#cardPosition").textContent = words.length ? `${cardIndex + 1} / ${words.length}` : "";
  if (!words.length) {
    els.flashcard.innerHTML = `<div class="empty-list">Добавь слова, и здесь появятся карточки.</div>`;
    return;
  }

  cardIndex = (cardIndex + words.length) % words.length;
  const word = words[cardIndex];
  document.querySelector("#cardPosition").textContent = `${cardIndex + 1} / ${words.length}`;
  els.flashcard.innerHTML = "";
  els.flashcard.append(visualNode(word, "card-art"));
  els.flashcard.insertAdjacentHTML(
    "beforeend",
    `
      <div class="flashcard-head">
        <div>
          <h3>${escapeHtml(word.en)}</h3>
          <p class="card-hint">Нажми, чтобы открыть перевод</p>
        </div>
        <button class="speak-card" type="button" aria-label="Произнести слово">${uiIcon("sound")}</button>
      </div>
      <button type="button" class="ghost-button reveal-button">Показать перевод</button>
      <div class="card-reveal hidden">
        <p class="big-translation">${escapeHtml(word.ru)}</p>
        <p class="example">${escapeHtml(word.example || "Добавь пример из книги, чтобы слово жило в контексте.")}</p>
        <p class="dictionary-links">Значения и примеры: <a href="https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(word.en.toLowerCase())}" target="_blank" rel="noopener noreferrer">Cambridge ↗</a></p>
        <div class="memory-actions">
          <button type="button" data-memory="again">Забыл</button>
          <button type="button" data-memory="hard">Трудно</button>
          <button type="button" data-memory="good">Хорошо</button>
          <button type="button" data-memory="easy">Легко</button>
        </div>
      </div>
    `
  );
  els.flashcard.querySelector(".speak-card").addEventListener("click", (event) => {
    event.stopPropagation();
    speak(word.en);
  });
  const revealCard = () => {
    els.flashcard.querySelector(".card-reveal").classList.remove("hidden");
    els.flashcard.querySelector(".reveal-button").classList.add("hidden");
    els.flashcard.querySelector(".card-hint").textContent = "Перевод открыт";
  };
  els.flashcard.onclick = revealCard;
  els.flashcard.querySelector(".dictionary-links").addEventListener("click", (event) => event.stopPropagation());
  els.flashcard.querySelectorAll("[data-memory]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      applyMemoryGrade(word, button.dataset.memory);
    });
  });
}

function applyMemoryGrade(word, grade) {
  const storedWord = findStoredWord(word);
  if (!storedWord) return;

  const delta = {
    again: -2,
    hard: -1,
    good: 1,
    easy: 2
  }[grade];

  storedWord.score = Math.max(0, Math.min(5, storedWord.score + delta));
  const days = { again: 0, hard: 1, good: 4, easy: 10 }[grade];
  storedWord.dueAt = Date.now() + days * 86400000;
  saveState();

  cardIndex += 1;
  const collection = getActiveCollection();
  if (collection) {
    renderTopbar(collection);
    renderWords(collection);
    renderCard(collection);
  }
}

function getContextProgress(words) {
  const completed = new Set(dailyGoal.modes.context || []);
  return Math.min(DAILY_GOAL, words.filter(word => completed.has(word.id)).length);
}

function contextSentence(question, reveal = false) {
  return question.parts.map(part => part.blank
    ? reveal ? `<mark>${escapeHtml(part.text)}</mark>` : '<span class="context-blank" aria-label="пропущенное слово">•••</span>'
    : escapeHtml(part.text)).join('');
}

function renderContextEditor(collection) {
  quizWaitingForNext = false; currentQuizWord = null; els.quizCard.onkeydown = null;
  if (!collection.words.length) {
    els.quizCard.innerHTML = '<div class="empty-list"><h3>Начни со слова из книги</h3><p>Добавь английское слово, перевод и предложение с этим словом. Затем возвращайся к тренировке.</p></div>';
    return;
  }
  els.quizCard.innerHTML = `<p class="prompt">Пример из твоей книги</p><h3>Дай слову контекст</h3>
    <p class="context-help">Выбери слово и вставь английское предложение, где оно встречается в той же форме. Например: forest → We walked through the forest.</p>
    <form id="contextExampleForm" class="context-editor">
      <label for="contextWord">Слово</label><select id="contextWord">${collection.words.map(w => `<option value="${escapeHtml(w.id)}">${escapeHtml(w.en)} — ${escapeHtml(w.ru)}</option>`).join('')}</select>
      <label for="contextExample">Предложение из книги</label><textarea id="contextExample" rows="4" maxlength="2000" required></textarea>
      <p id="contextExampleError" class="feedback bad" role="status"></p>
      <button class="primary" type="submit">Сохранить пример и заниматься</button>
    </form>`;
  const select = els.quizCard.querySelector('#contextWord');
  const field = els.quizCard.querySelector('#contextExample');
  const hydrate = () => { field.value = collection.words.find(w => w.id === select.value)?.example || ''; };
  hydrate(); select.addEventListener('change', hydrate);
  els.quizCard.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const word = collection.words.find(w => w.id === select.value);
    if (!word || !BookWordsContext.create({...word, example:field.value})) {
      els.quizCard.querySelector('#contextExampleError').textContent = 'Нужно предложение, содержащее выбранное слово целиком, а не только само слово.';
      return;
    }
    findStoredWord(word).example = field.value.trim();
    saveState(); contextReview = false; renderQuiz(getActiveCollection());
  });
}

function shuffleItems(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function prepareExtraWord(collection) {
  const spelling = quizMode === 'letters';
  if (!extraRound || extraRound.book !== collection.id || extraRound.mode !== quizMode) {
    const candidates = collection.words.filter(word => spelling
      ? /^[a-z]{2,18}$/i.test(word.en) && new Set(word.en.toLowerCase()).size > 1
      : word.needsRepair === true);
    extraRound = { book:collection.id, mode:quizMode, ids:shuffleItems(candidates.map(word => word.id)).slice(0, 8), index:0, correct:0 };
  }
  while (extraRound.index < extraRound.ids.length) {
    if (extraRound.answered === extraRound.index) { extraRound.index++; continue; }
    currentQuizWord = collection.words.find(word => word.id === extraRound.ids[extraRound.index]);
    if (currentQuizWord) return true;
    extraRound.index += 1;
  }
  const finished = extraRound.ids.length > 0;
  const title = finished ? 'Занятие завершено' : spelling ? 'Нужны слова для сборки' : 'Пока нет ошибок для разбора';
  const hint = finished ? 'Правильных ответов: ' + extraRound.correct + ' из ' + extraRound.ids.length + '.'
    : spelling ? 'Добавь английское слово из 2–18 букв, например forest.' : 'Здесь появятся слова из этой книги, когда ты ошибёшься в упражнении.';
  els.quizCard.innerHTML = '<h3>' + title + '</h3><p>' + hint + '</p><button class="ghost-button" id="finishRound" type="button">К занятиям</button>';
  const finish = els.quizCard.querySelector('#finishRound');
  finish.onclick = () => { extraRound = null; setActiveTab('today'); document.querySelector('[data-start-mode="' + quizMode + '"]')?.focus(); };
  if (activeTab === 'quiz') finish.focus({preventScroll:true});
  return false;
}

function addLetterTiles(answer) {
  const input = els.quizCard.querySelector('#quizAnswer');
  const letters = shuffleItems(answer.toLowerCase());
  if (letters.join('') === answer.toLowerCase()) letters.push(letters.shift());
  const tray = document.createElement('div');
  tray.className = 'letter-tray';
  tray.setAttribute('role', 'group');
  tray.setAttribute('aria-label', 'Буквы для ответа');
  const tiles = letters.map(letter => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = letter;
    button.onclick = () => {
      input.value += letter;
      refresh();
      input.focus({preventScroll:true});
    };
    tray.append(button);
    return button;
  });
  const undo = document.createElement('button');
  undo.type = 'button';
  undo.textContent = 'Стереть букву';
  undo.onclick = () => { input.value = input.value.slice(0, -1); refresh(); input.focus({preventScroll:true}); };
  tray.append(undo);
  function refresh() {
    const used = [...input.value.toLowerCase()];
    for (const tile of tiles) {
      const index = used.indexOf(tile.textContent);
      tile.disabled = index >= 0;
      if (index >= 0) used.splice(index, 1);
    }
    undo.disabled = !input.value;
  }
  input.addEventListener('input', refresh);
  input.closest('.answer-row').before(tray);
  refresh();
}

function renderQuiz(collection) {
  els.quizCard.onkeydown = null;
  els.quizCard.classList.remove("answer-correct", "answer-incorrect");
  delete els.quizCard.dataset.verdict;
  document.querySelectorAll(".mode-button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.mode === quizMode)));
  const words = quizMode === 'context' ? BookWordsContext.eligible(collection.words) : collection.words;
  if (quizMode === 'context' && !words.length) { renderContextEditor(collection); return; }
  if (quizMode === 'context' && !contextReview && getContextProgress(words) >= Math.min(DAILY_GOAL, words.length)) {
    quizWaitingForNext = false; currentQuizWord = null; els.quizCard.onkeydown = null;
    els.quizCard.innerHTML = `<p class="prompt">Практика завершена</p><h3>Слова снова стали частью истории.</h3><p class="context-help">Сегодня в этой книге: ${getContextProgress(words)} / ${Math.min(DAILY_GOAL, words.length)}. Можно повторить примеры или добавить новые.</p><div class="context-actions"><button id="repeatContext" class="primary" type="button">Повторить ещё</button><button id="editContext" class="ghost-button" type="button">Добавить примеры</button></div>`;
    els.quizCard.querySelector('#repeatContext').onclick = () => { contextReview = true; renderQuiz(collection); };
    els.quizCard.querySelector('#editContext').onclick = () => renderContextEditor(collection);
    return;
  }
  if (!words.length) {
    els.quizCard.innerHTML = `<div class="empty-list">Для теста нужно хотя бы одно слово.</div>`;
    return;
  }

  quizWaitingForNext = false;
  const extra = quizMode === 'letters' || quizMode === 'repair';
  if (extra) {
    if (!prepareExtraWord(collection)) return;
  } else currentQuizWord = pickQuizWord(words);
  const promptMap = {
    "en-ru": ["Переведи на русский", currentQuizWord.en, currentQuizWord.ru],
    "ru-en": ["Переведи на английский", currentQuizWord.ru, currentQuizWord.en],
    spell: ["Напиши слово по буквам", currentQuizWord.ru, currentQuizWord.en],
    listen: ["Определи слово на слух", "Нажми кнопку и слушай", currentQuizWord.en],
    context: ["Вставь слово из своего словаря", "", currentQuizWord.en],
    letters: ["Собери английское слово", currentQuizWord.ru, currentQuizWord.en],
    repair: ["Вспомни слово, в котором ошибся", currentQuizWord.ru, currentQuizWord.en]
  };
  const [label, question, answer] = promptMap[quizMode];

  if (quizMode === "listen" && activeTab === "quiz") {
    const spokenWord = currentQuizWord;
    setTimeout(() => {
      if (activeTab === "quiz" && quizMode === "listen" && currentQuizWord === spokenWord) speak(spokenWord.en);
    }, 200);
  }

  const choices = quizMode === "en-ru" || quizMode === "ru-en" ? buildChoices(words, answer) : "";
  els.quizCard.innerHTML = `
    <div class="answer-effect" aria-hidden="true"></div>
    <p class="prompt">${label}</p>
    ${quizMode === 'context' ? `<p class="context-source">${escapeHtml(currentQuizWord.collectionName || collection.name)} · ${getContextProgress(words)} / ${Math.min(DAILY_GOAL, words.length)} сегодня</p><blockquote class="context-sentence" lang="en">${contextSentence(BookWordsContext.create(currentQuizWord))}</blockquote><p class="context-help">Вспомни слово по смыслу предложения.</p>` : `<h3>${escapeHtml(question)}</h3><button class="ghost-button speak-quiz" id="speakQuizWord" type="button">${uiIcon("sound")} Слушать произношение</button>`}
    ${
      choices
        ? `<div class="choice-grid">${choices.map((choice) => `<button type="button" data-answer="${escapeHtml(choice)}">${escapeHtml(choice)}</button>`).join("")}</div>`
        : `<div class="answer-row"><input id="quizAnswer" type="text" lang="en" aria-label="Ответ на английском" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Напиши слово…" /><button class="primary" id="checkAnswer" type="button">Проверить</button></div>`
    }
    <div id="feedback" class="feedback" role="status" aria-live="polite"></div>
    <div id="correctAnswer" class="correct-answer hidden" aria-live="polite"></div>
    <button class="ghost-button" id="skipQuiz" type="button">Следующее слово</button>
  `;

  els.quizCard.querySelector("#speakQuizWord")?.addEventListener("click", () => speak(currentQuizWord.en));
  if (extra) {
    els.quizCard.querySelector('#speakQuizWord')?.remove();
    els.quizCard.querySelector('.prompt').append(' · ' + (extraRound.index + 1) + ' из ' + extraRound.ids.length);
    if (quizMode === 'letters') addLetterTiles(answer);
  }
  els.quizCard.querySelectorAll("[data-answer]").forEach((button) => {
    button.addEventListener("click", () => checkAnswer(button.dataset.answer, answer));
  });

  els.quizCard.querySelector("#checkAnswer")?.addEventListener("click", () => {
    submitTypedQuizAnswer(answer);
  });
  els.quizCard.querySelector("#quizAnswer")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      submitTypedQuizAnswer(answer);
    }
  });
  els.quizCard.querySelector("#skipQuiz").addEventListener("click", () => goToNextQuizWord());
  els.quizCard.onkeydown = (event) => {
    if (event.key !== "Enter") return;
    if (event.target.closest('button')) return;
    event.preventDefault();
    submitTypedQuizAnswer(answer);
  };
  els.quizCard.tabIndex = -1;
  focusQuizInput();
}

function focusQuizInput() {
  if (activeTab !== "quiz") return;
  const input = els.quizCard.querySelector("#quizAnswer");
  if (!input) return;

  requestAnimationFrame(() => {
    input.focus({ preventScroll: true });
    input.select();
  });
}

function pickQuizWord(words) {
  const completedForMode = dailyGoal.modes[quizMode] || [];
  const remainingForMode = words.filter((word) => !completedForMode.includes(word.id));
  const available = getModeProgress(quizMode) < DAILY_GOAL && remainingForMode.length ? remainingForMode : words;
  const due = available.filter((word) => word.dueAt <= Date.now());
  const source = due.length ? due : available;
  return source[Math.floor(Math.random() * source.length)];
}

function buildChoices(words, answer) {
  const pool = words
    .map((word) => (quizMode === "en-ru" ? word.ru : word.en))
    .filter((value) => value !== answer);
  const shuffled = [...new Set(pool)].sort(() => Math.random() - 0.5).slice(0, 3);
  return [answer, ...shuffled].sort(() => Math.random() - 0.5);
}

function getAnswerFeedback(isCorrect, answer, progressResult) {
  const nextHint = "Нажми Enter, чтобы перейти дальше.";
  if (!isCorrect) return `Почти. Правильный ответ: ${answer}. ${nextHint}`;
  if (quizMode === 'repair') return 'Верно. Слово снято с разбора ошибок. ' + nextHint;
  if (quizMode === 'letters') return 'Верно. Слово собрано. ' + nextHint;
  if (quizMode === 'context') return `Верно. ${progressResult.counted ? 'Слово засчитано в практике по контексту.' : 'Ты уже вспомнил это слово сегодня.'} ${nextHint}`;
  if (progressResult.completed) return `Верно. Цель дня закрыта. ${nextHint}`;
  if (progressResult.counted) return `Верно. Прогресс засчитан. ${nextHint}`;
  return `Верно. Это слово уже засчитано в этом упражнении. ${nextHint}`;
}

function goToNextQuizWord() {
  const collection = getActiveCollection();
  if (collection && activeTab === "quiz") {
    if (extraRound && (quizMode === 'letters' || quizMode === 'repair')) extraRound.index += 1;
    renderTopbar(collection);
    renderWords(collection);
    renderCard(collection);
    renderDailyGoal();
    renderQuiz(collection);
  }
}

function submitTypedQuizAnswer(answer) {
  if (quizWaitingForNext) {
    goToNextQuizWord();
    return;
  }

  const input = els.quizCard.querySelector("#quizAnswer");
  if (!input) return;
  checkAnswer(input.value, answer);
}

function checkAnswer(value, answer) {
  if (quizWaitingForNext) {
    goToNextQuizWord();
    return;
  }

  const feedback = els.quizCard.querySelector("#feedback");
  if (!String(value).trim()) { feedback.textContent = 'Впиши слово перед проверкой.'; return; }
  const correctAnswer = els.quizCard.querySelector("#correctAnswer");
  const isCorrect = normalize(value) === normalize(answer);
  const stored = findStoredWord(currentQuizWord);
  if (stored && !isCorrect) stored.needsRepair = true;
  if (stored && isCorrect && quizMode === 'repair') delete stored.needsRepair;
  if (extraRound && (quizMode === 'letters' || quizMode === 'repair')) {
    extraRound.answered = extraRound.index;
    if (isCorrect) extraRound.correct += 1;
  }
  playAnswerSound(isCorrect);
  const progressResult = recordLessonProgress(currentQuizWord.id, quizMode, isCorrect);
  feedback.textContent = getAnswerFeedback(isCorrect, answer, progressResult);
  feedback.className = `feedback ${isCorrect ? "good" : "bad"}`;
  if (correctAnswer) {
    correctAnswer.classList.toggle("hidden", isCorrect);
    correctAnswer.innerHTML = isCorrect ? "" : `Правильно: <strong>${escapeHtml(answer)}</strong>`;
  }
  if (quizMode === 'context') {
    const collection = getActiveCollection();
    const eligible = BookWordsContext.eligible(collection.words);
    els.quizCard.querySelector('.context-source').textContent = `${currentQuizWord.collectionName || collection.name} · ${getContextProgress(eligible)} / ${Math.min(DAILY_GOAL, eligible.length)} сегодня`;
    els.quizCard.querySelector('.context-help').textContent = 'Прочитай предложение целиком и послушай, как оно звучит.';
    els.quizCard.querySelector('.context-sentence').innerHTML = contextSentence(BookWordsContext.create(currentQuizWord), true);
    correctAnswer.classList.remove('hidden');
    correctAnswer.innerHTML = `<strong>${escapeHtml(currentQuizWord.en)}</strong> — ${escapeHtml(currentQuizWord.ru)}<button id="speakContext" class="ghost-button" type="button">${uiIcon('sound')} Послушать предложение</button>`;
    correctAnswer.querySelector('button').onclick = () => speak(currentQuizWord.example);
    els.quizCard.querySelector('#quizAnswer').readOnly = true;
  }
  showAnswerAnimation(isCorrect, value, answer);
  if (quizMode === 'letters' || quizMode === 'repair') {
    els.quizCard.querySelector('#quizAnswer').readOnly = true;
    els.quizCard.querySelectorAll('.letter-tray button').forEach(button => button.disabled = true);
  }
  scheduleWord(currentQuizWord, isCorrect, false);
  quizWaitingForNext = true;

  els.quizCard.querySelectorAll("[data-answer], #checkAnswer").forEach((button) => {
    button.disabled = true;
  });

  const skipButton = els.quizCard.querySelector("#skipQuiz");
  if (skipButton) {
    skipButton.textContent = "Следующее слово";
    skipButton.focus({ preventScroll: true });
  }
}

function showAnswerAnimation(isCorrect, value, answer) {
  const card = els.quizCard;
  card.dataset.verdict = isCorrect ? "correct" : "incorrect";
  card.classList.toggle("answer-correct", isCorrect);
  card.classList.toggle("answer-incorrect", !isCorrect);

  const effect = card.querySelector(".answer-effect");
  if (effect) {
    const icon = isCorrect
      ? '<path class="verdict-stroke" pathLength="1" d="m8 16 5 5L25 9"/>'
      : '<path class="verdict-stroke" pathLength="1" d="m10 10 12 12m0-12L10 22"/>';
    const particles = isCorrect ? Array.from({ length: 8 }, (_, index) => {
      const angle = index * Math.PI / 4;
      const distance = 34 + (index % 2) * 10;
      return `<i class="answer-spark" style="--spark-x:${(Math.cos(angle) * distance).toFixed(1)}px;--spark-y:${(Math.sin(angle) * distance).toFixed(1)}px;--spark-delay:${index % 3 * 25}ms"></i>`;
    }).join("") : "";
    effect.innerHTML = `<span class="verdict-halo"></span><span class="verdict-ring"></span><span class="verdict-symbol"><svg viewBox="0 0 32 32">${icon}</svg></span>${particles}`;
  }

  card.querySelector("#quizAnswer")?.setAttribute("aria-invalid", String(!isCorrect));
  card.querySelectorAll("[data-answer]").forEach((button) => {
    const correctChoice = normalize(button.dataset.answer) === normalize(answer);
    const chosenWrong = !isCorrect && normalize(button.dataset.answer) === normalize(value);
    button.classList.toggle("answer-choice-correct", correctChoice);
    button.classList.toggle("answer-choice-wrong", chosenWrong);
  });
}

function deleteWord(collection, wordId) {
  collection.words = collection.words.filter((word) => word.id !== wordId);
  pruneDailyGoalProgress();
  saveState();
  saveDailyGoal();
  render();
}

function deleteCollection(collectionId) {
  const collection = state.collections.find((item) => item.id === collectionId);
  if (!collection) return;

  const wordLabel = collection.words.length === 1 ? "1 слово" : `${collection.words.length} слов`;
  const confirmed = window.confirm(`Удалить книгу "${collection.name}" и все её слова (${wordLabel})?`);
  if (!confirmed) return;

  state.collections = state.collections.filter((item) => item.id !== collectionId);
  pruneDailyGoalProgress();

  if (activeCollectionId === collectionId) {
    activeCollectionId = state.collections[0]?.id || null;
    cardIndex = 0;
  }

  if (state.collections.length <= 2) {
    mixMode = false;
  }

  saveState();
  saveDailyGoal();
  render();
}

function pruneDailyGoalProgress() {
  const existingWordIds = new Set(state.collections.flatMap((collection) => collection.words.map((word) => word.id)));

  ALL_LESSON_MODES.forEach((mode) => {
    dailyGoal.modes[mode] = (dailyGoal.modes[mode] || []).filter((wordId) => existingWordIds.has(wordId));
  });

  dailyGoal.completed = isDailyGoalComplete();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildBackupPayload() {
  const backup = {
    app: "BookWords",
    version: 1,
    exportedAt: new Date().toISOString(),
    state,
    dailyGoal,
    streak,
    imageCache
  };
  return JSON.stringify(backup, null, 2);
}

function downloadBackupFile(fileText) {
  const blob = new Blob([fileText], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bookwords-backup-${getTodayKey()}.json`;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportBackup() {
  const fileText = buildBackupPayload();
  const fileName = `bookwords-backup-${getTodayKey()}.json`;

  try {
    if (window.showSaveFilePicker) {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: "BookWords backup",
            accept: { "application/json": [".json"] }
          }
        ]
      });
      const writable = await handle.createWritable();
      await writable.write(fileText);
      await writable.close();
      return;
    }

    downloadBackupFile(fileText);
  } catch (error) {
    if (error?.name === "AbortError") return;
    downloadBackupFile(fileText);
  }
}

function importBackup(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const backup = JSON.parse(reader.result);
      const nextState = backup.state || backup;
      if (!nextState.collections || !Array.isArray(nextState.collections)) {
        throw new Error("Invalid backup");
      }

      state = nextState;
      dailyGoal = normalizeDailyGoal(backup.dailyGoal);
      streak = backup.streak ? {
        stars: Math.max(0, Math.min(MAX_STARS, Number(backup.streak.stars) || 0)),
        lastStudyDate: backup.streak.lastStudyDate || "",
        lastAwardDate: backup.streak.lastAwardDate || ""
      } : loadStreak();
      imageCache = backup.imageCache && typeof backup.imageCache === "object" ? backup.imageCache : {};
      activeCollectionId = state.collections[0]?.id || null;
      cardIndex = 0;

      saveState();
      saveDailyGoal();
      saveStreak();
      saveImageCache();
      refreshGeneratedImages();
      render();
    } catch {
      alert("Не удалось импортировать файл. Проверь, что это backup BookWords.");
    } finally {
      els.importFile.value = "";
    }
  });
  reader.readAsText(file);
}

function render() {
  const collection = getActiveCollection();
  renderCollections();
  renderTopbar(collection);
  renderDailyGoal();
  renderStars();
  renderSyncStatus();

  if (!collection) return;
  renderToday(collection);
  renderWords(collection);
  renderCard(collection);
  if (activeTab === "quiz") renderQuiz(collection);
}

function setActiveTab(tabName) {
  const previousTab = activeTab;
  activeTab = tabName;
  document.body.classList.toggle("is-studying", tabName === "quiz");
  document.dispatchEvent(new Event("bookwords:viewchange"));
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === tabName);
    tab.setAttribute("aria-selected", String(tab.dataset.tab === tabName));
    tab.tabIndex = tab.dataset.tab === tabName ? 0 : -1;
  });
  document.querySelectorAll(".view").forEach((view) => {
    view.classList.remove("active");
    view.hidden = true;
  });
  document.querySelector(`#${tabName}View`).classList.add("active");
  document.querySelector(`#${tabName}View`).hidden = false;
  const collection = getActiveCollection();
  if (collection && tabName === "today") renderToday(collection);
  if (collection && tabName === "words") renderWords(collection);
  if (collection && tabName === "quiz" && (previousTab !== "quiz" || !els.quizCard.children.length)) renderQuiz(collection);
  if (tabName === "quiz") focusQuizInput();
  if (tabName !== "quiz" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

function setQuizMode(modeName) {
  if (!ALL_LESSON_MODES.includes(modeName)) return;
  contextReview = false;
  extraRound = null;
  quizMode = modeName;
  document.querySelectorAll(".mode-button").forEach((mode) => {
    mode.classList.toggle("active", mode.dataset.mode === modeName);
  });
  const collection = getActiveCollection();
  if (collection && activeTab === "quiz") renderQuiz(collection);
}

els.collectionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = els.collectionName.value.trim();
  if (!name) return;

  const collection = {
    id: crypto.randomUUID(),
    name,
    createdAt: Date.now(),
    words: []
  };
  state.collections.unshift(collection);
  mixMode = false;
  activeCollectionId = collection.id;
  els.collectionName.value = "";
  saveState();
  render();
  closeMobileLibrary();
  toggleWordPanel(true);
});

["pointerdown", "touchstart", "keydown"].forEach((eventName) => {
  window.addEventListener(eventName, unlockAudio, { once: true, passive: true });
});

els.wordForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const collection = getActiveCollection();
  if (!collection) return;

  const en = els.wordEnglish.value.trim();
  const ru = els.wordRussian.value.trim();
  if (!en || !ru || collection.mixed) return;
  const duplicate = findDuplicateWord(en);
  if (duplicate) {
    alert(`Слово "${duplicate.word.en}" уже есть в словаре.\n\nКнига: ${duplicate.collection.name}\nПеревод: ${duplicate.word.ru}`);
    activeCollectionId = duplicate.collection.id;
    mixMode = false;
    wordSearch = duplicate.word.en;
    wordFilter = "all";
    document.querySelectorAll(".filter-button").forEach((button) => button.classList.toggle("active", button.dataset.filter === "all"));
    if (els.wordSearch) els.wordSearch.value = duplicate.word.en;
    render();
    toggleWordPanel(false);
    setActiveTab("words");
    return;
  }

  const image = generateWordImage(en, ru);

  const newWord = {
    id: crypto.randomUUID(),
    en,
    ru,
    example: els.wordExample.value.trim(),
    image,
    score: 0,
    dueAt: Date.now()
  };

  collection.words.unshift(newWord);
  lastAddedWordId = newWord.id;

  els.wordForm.reset();
  autoTranslationActive = true;
  lastTranslationQuery = "";
  hideTranslationSuggestions();
  renderGeneratedPreview();
  saveState();
  render();
  wordSearch = "";
  els.wordSearch.value = "";
  wordFilter = "all";
  document.querySelectorAll(".filter-button").forEach((button) => button.classList.toggle("active", button.dataset.filter === "all"));
  toggleWordPanel(false);
  setActiveTab("words");
});

els.wordEnglish.addEventListener("input", () => {
  autoTranslationActive = true;
  requestTranslationsForCurrentWord();
});

els.wordRussian.addEventListener("input", () => {
  autoTranslationActive = false;
  hideTranslationSuggestions();
  renderGeneratedPreview();
});

document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".translation-field") && event.target !== els.wordEnglish) hideTranslationSuggestions();
});

els.wordRussian.addEventListener("focus", () => {
  requestTranslationsForCurrentWord();
});

els.wordSearch.addEventListener("input", () => {
  wordSearch = els.wordSearch.value.trim();
  if (wordSearch && activeTab !== "words") setActiveTab("words");
  const collection = getActiveCollection();
  if (collection) renderWords(collection);
});

els.exportButton.addEventListener("click", exportBackup);
els.importButton.addEventListener("click", () => els.importFile.click());
els.importFile.addEventListener("change", () => importBackup(els.importFile.files[0]));
els.saveCloudButton?.addEventListener("click", saveCloudSettings);
els.loginCloudButton?.addEventListener("click", loginCloud);
els.verifyCloudButton?.addEventListener("click", verifyCloudCode);
els.syncCloudButton?.addEventListener("click", manualCloudSync);
els.logoutCloudButton?.addEventListener("click", logoutCloud);
els.installButton?.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;

  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  updateInstallButton();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  updateInstallButton();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  updateInstallButton();
});

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    wordFilter = button.dataset.filter;
    document.querySelectorAll(".filter-button").forEach((filter) => {
      filter.classList.toggle("active", filter === button);
    });
    const collection = getActiveCollection();
    if (activeTab !== "words") setActiveTab("words");
    if (collection) renderWords(collection);
  });
});

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    setActiveTab(button.dataset.tab);
  });
  button.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = [...document.querySelectorAll(".tab")];
    const index = tabs.indexOf(button);
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setActiveTab(tabs[next].dataset.tab);
    tabs[next].focus();
  });
});

document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => {
    setQuizMode(button.dataset.mode);
  });
});

els.prevCard.addEventListener("click", () => {
  cardIndex -= 1;
  const collection = getActiveCollection();
  if (collection) renderCard(collection);
});

els.nextCard.addEventListener("click", () => {
  cardIndex += 1;
  const collection = getActiveCollection();
  if (collection) renderCard(collection);
});

document.querySelector("#addWordToggle").addEventListener("click", () => toggleWordPanel());
document.querySelector("#closeAddWord").addEventListener("click", () => toggleWordPanel(false));
document.querySelector("#libraryToggle").addEventListener("click", () => {
  const open = document.querySelector(".sidebar").classList.toggle("library-open");
  document.querySelector("#libraryToggle").setAttribute("aria-expanded", String(open));
});
document.querySelector('#openSyncDialog').addEventListener('click', () => document.querySelector('#syncDialog').showModal());
document.querySelector("#addWordPanel").addEventListener("keydown", (event) => {
  if (event.key === "Escape") toggleWordPanel(false);
});
const todayDate = document.querySelector("#todayDate");
todayDate.textContent = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", weekday: "long" }).format(new Date());
todayDate.dateTime = getTodayKey();

document.querySelector("#focusSearch").innerHTML = uiIcon("search");
document.querySelector("#focusSearch").addEventListener("click", () => {
  setActiveTab("words");
  els.wordSearch.focus();
});
document.querySelector(".summary-book").innerHTML = uiIcon("book");
document.querySelector(".search-box").insertAdjacentHTML("afterbegin", uiIcon("search"));
els.wordEnglish.parentElement.insertAdjacentHTML("afterbegin", '<span class="field-symbol" aria-hidden="true">A</span>');
els.wordRussian.parentElement.insertAdjacentHTML("afterbegin", `<span class="field-symbol" aria-hidden="true">${uiIcon("spark")}</span>`);
els.wordExample.parentElement.insertAdjacentHTML("afterbegin", `<span class="field-symbol" aria-hidden="true">${uiIcon("write")}</span>`);
document.querySelector("#exportButton").insertAdjacentHTML("afterbegin", uiIcon("upload"));
document.querySelector("#importButton").insertAdjacentHTML("afterbegin", uiIcon("download"));
document.querySelector("#syncCloudButton").insertAdjacentHTML("afterbegin", uiIcon("cloud"));
document.querySelector(".stat-total").insertAdjacentHTML("afterbegin", uiIcon("book"));
document.querySelector(".stat-known").insertAdjacentHTML("afterbegin", uiIcon("graduate"));
document.querySelector(".stat-due").insertAdjacentHTML("afterbegin", uiIcon("refresh"));
const tabIcons = { today: "calendar", words: "book", cards: "cards", quiz: "chart" };
document.querySelectorAll(".tab").forEach((tab) => tab.insertAdjacentHTML("afterbegin", uiIcon(tabIcons[tab.dataset.tab])));

render();
renderGeneratedPreview();
registerPwa();
initCloud();
window.setInterval(renderSyncStatus, 30000);

window.addEventListener("online", () => syncNow());
window.addEventListener("offline", () => {
  if (cloudConfig.enabled) { cloudConfig.status = "offline"; renderSyncStatus(); }
});
function syncWhenIdle() {
  if (document.visibilityState === "visible" && activeTab !== "quiz" && !els.wordEnglish.value && !els.wordRussian.value && !els.wordExample.value && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) syncNow();
}
document.addEventListener("visibilitychange", syncWhenIdle);
window.setInterval(syncWhenIdle, 20000);
document.querySelector("#copyCloudCode").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(cloudConfig.syncKey); document.querySelector("#syncNotice").textContent = "Код скопирован. Вставь его в BookWords на другом устройстве."; }
  catch { els.cloudEmail.type = "text"; els.cloudEmail.select(); document.querySelector("#syncNotice").textContent = "Выделен код — скопируй его вручную."; }
});
document.querySelector("#showCloudCode").addEventListener("click", event => {
  const show = els.cloudEmail.type === "password";
  els.cloudEmail.type = show ? "text" : "password";
  event.currentTarget.textContent = show ? "Скрыть код" : "Показать код";
});
for (const choice of ["local", "cloud"]) document.querySelector(`#use-${choice}`).addEventListener("click", () => syncEngine?.run(choice));
document.querySelector("#downloadSyncBackup").addEventListener("click", () => {
  const backup = localStorage.getItem(SYNC_BACKUP_KEY);
  if (!backup) { document.querySelector("#syncNotice").textContent = "Резервная копия появится перед заменой словаря."; return; }
  const data = JSON.parse(backup).snapshot;
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:"application/json"}));
  const link = document.createElement("a"); link.href = url; link.download = "BookWords-before-sync.json"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
