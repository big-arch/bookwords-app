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
          example: "A rabbit disappeared into its burrow under the hill.",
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
const SHELF_SELECTION_KEY = 'bookwords.shelf-selection.v1';
const savedSelection = localStorage.getItem(SHELF_SELECTION_KEY);
let activeCollectionId = state.collections.find(book => book.id === savedSelection)?.id ?? state.collections[0]?.id ?? null;
let mixMode = savedSelection === 'mixed' && state.collections.length > 1;
let activeTab = "today";
let cardIndex = 0;
let quizMode = "en-ru";
let repeatRound = null;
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
  bookShelf: document.querySelector("#bookShelf"),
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
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;

  window.addEventListener("load", () => {
    let refreshing = false;
    const updating = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!updating || refreshing) return;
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
  if (!cloudConfig || reason === "image-cache") return;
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

function scheduleCloudSync(delay = 800) {
  window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(syncNow, delay);
}

var syncEngine = null;
let resumeAfterReconnect = false;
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
  const books = result?.data?.state?.collections;
  const validBook = book => typeof book?.name === "string" && Array.isArray(book.words) &&
    book.words.every(word => typeof word?.en === "string" && typeof word.ru === "string");
  if (!Array.isArray(books) || !books.every(validBook) || !Number.isSafeInteger(result.revision)) {
    throw new Error("Некорректный ответ облака");
  }
  return result;
}

function syncSnapshot(snapshot) {
  return {
    ...snapshot,
    dailyGoal: normalizeDailyGoal(snapshot.dailyGoal),
    streak: normalizeStreak(snapshot.streak)
  };
}

function canRefreshDictionary() {
  return activeTab !== "quiz" && activeTab !== "cards" &&
    !document.querySelector("#pairsDialog[open], #editWord[open], #gallery[open]") &&
    !els.wordEnglish.value && !els.wordRussian.value && !els.wordExample.value &&
    !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
}

function makeSyncEngine() {
  const code = cloudConfig.syncKey;
  const identity = `${cloudConfig.supabaseUrl}|${code}`;
  let retryDelay = 3000;
  syncEngine = new BookWordsSync({
    idle: () => {
      renderSyncStatus();
      if (cloudConfig.status === "synced") retryDelay = 3000;
      if (resumeAfterReconnect || cloudConfig.status === "pending") {
        resumeAfterReconnect = false;
        scheduleCloudSync();
      } else if (cloudConfig.status === "offline" && localStorage.getItem(SYNC_QUEUE_KEY) &&
                 navigator.onLine && !document.hidden) {
        // Some browsers report online on a cold offline reload and never fire online again.
        scheduleCloudSync(retryDelay);
        retryDelay = Math.min(retryDelay * 2, 20000);
      }
    },
    rpc: async (revision, data) => {
      const result = await cloudRpc(code, revision, data);
      return { ...result, data: syncSnapshot(result.data) };
    },
    canApply: canRefreshDictionary,
    queue: () => localStorage.getItem(SYNC_QUEUE_KEY),
    // Another tab can have newer edits in the shared queue than this tab's UI.
    snapshot: queued => syncSnapshot((queued && JSON.parse(queued).snapshot) || createDataSnapshot()),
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
  if (navigator.onLine === false) {
    if (!syncEngine?.conflict) cloudConfig.status = "offline";
    renderSyncStatus();
    return false;
  }
  if (!syncEngine) makeSyncEngine();
  return syncEngine.run();
}

function applyCloudSnapshot(snapshot) {
  if (!snapshot?.state?.collections) return false;

  state = snapshot.state;
  dailyGoal = normalizeDailyGoal(snapshot.dailyGoal);
  streak = normalizeStreak(snapshot.streak);
  imageCache = snapshot.imageCache && typeof snapshot.imageCache === "object" ? snapshot.imageCache : {};
  if (!state.collections.some(book => book.id === activeCollectionId)) activeCollectionId = state.collections[0]?.id || null;
  mixMode = mixMode && state.collections.length > 1;
  cardIndex = 0;

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localStorage.setItem(DAILY_GOAL_KEY, JSON.stringify(dailyGoal));
  localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
  localStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(imageCache));
  localStorage.setItem(LOCAL_UPDATED_KEY, snapshot.updatedAt || new Date().toISOString());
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
    deferred: "Загрузим изменения после занятия или ввода слова",
    pending: "Изменения ждут отправки",
    synced: "Сохранено в облаке",
    offline: "Облако ждёт сеть",
    local: cloudIsConfigured() ? "Введи код синхронизации" : "Настрой облако",
    "login-sent": "Введи код синхронизации",
    "rate-limited": "Подожди перед новым кодом"
  };
  const displayStatus = hasQueue && cloudConfig.enabled && !["syncing", "conflict", "offline"].includes(cloudConfig.status)
    ? "pending" : cloudConfig.status;
  const statusText = labels[displayStatus] || labels.local;
  els.syncStatus.textContent = statusText;
  const syncLink = document.querySelector('#openSyncDialog');
  syncLink.dataset.status = displayStatus;
  const syncLabel = syncLink.querySelector('span') || syncLink;
  syncLabel.textContent = cloudConfig.status === 'conflict' ? 'Синхронизация · выбор версии' : 'Синхронизация';
  syncLink.title = statusText;
  els.syncStatus.title = cloudConfig.lastError || (cloudConfig.lastSyncAt ? `Последняя синхронизация: ${cloudConfig.lastSyncAt}` : "Supabase синхронизация.");

  const notice = document.querySelector("#syncNotice");
  if (notice) notice.textContent = cloudConfig.lastError || (!hasQueue && cloudConfig.status === "synced" && cloudConfig.lastSyncAt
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
  if (!saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleData));
    return sampleData;
  }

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
    normalized.modes[mode] = Array.isArray(goal.modes?.[mode]) ? [...new Set(goal.modes[mode])] : [];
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

function normalizeStreak(value) {
  if (!value || diffDays(value.lastAwardDate || value.lastStudyDate) > 1) {
    return { stars: 0, lastStudyDate: "", lastAwardDate: "" };
  }
  return {
    stars: Math.max(0, Math.min(MAX_STARS, Number(value.stars) || 0)),
    lastStudyDate: value.lastStudyDate || "",
    lastAwardDate: value.lastAwardDate || ""
  };
}

function loadStreak() {
  const saved = localStorage.getItem(STREAK_KEY);

  try {
    return normalizeStreak(saved ? JSON.parse(saved) : null);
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

function ensureStudyDay() {
  if (dailyGoal.date === getTodayKey()) return;
  dailyGoal = createEmptyDailyGoal();
  streak = normalizeStreak(streak);
}

function refreshStudyDay(event) {
  if (document.hidden || els.dailyProgress.dataset.date === getTodayKey()) return;
  renderDailyGoal();
  if (activeTab === 'today' && event?.type !== 'bookwords:viewchange') renderToday(getActiveCollection());
}

function getLessonTarget() {
  const ids = new Set();
  for (const collection of state.collections) {
    for (const word of collection.words) {
      ids.add(word.id);
      if (ids.size >= DAILY_GOAL) return DAILY_GOAL;
    }
  }
  return ids.size;
}

function getModeProgress(mode, target = getLessonTarget()) {
  return Math.min((dailyGoal.modes[mode] || []).length, target);
}

function getDayPlan() {
  ensureStudyDay();
  const target = getLessonTarget();
  const completed = QUIZ_MODES.reduce((sum, mode) => sum + getModeProgress(mode, target), 0);
  const total = target * QUIZ_MODES.length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  return { target, completed, total, percent, finished: total > 0 && completed === total };
}

function pendingWords(words, mode) {
  const completed = new Set(dailyGoal.modes[mode]);
  return words.filter(word => !completed.has(word.id));
}

function chooseNextLesson(words, target) {
  const pending = QUIZ_MODES.filter(mode => getModeProgress(mode, target) < target);
  const local = pending.find(mode => pendingWords(words, mode).length);
  return {
    nextMode: local || pending[0] || QUIZ_MODES[0],
    needsMix: target > 0 && (!words.length || (pending.length > 0 && !local))
  };
}

function recordLessonProgress(wordId, mode, isCorrect) {
  ensureStudyDay();
  if (!isCorrect || !ALL_LESSON_MODES.includes(mode)) {
    renderDailyGoal();
    return { counted: false, completed: getDayPlan().finished };
  }

  const modeWords = dailyGoal.modes[mode];
  const wasAlreadyCounted = modeWords.includes(wordId);
  if (!wasAlreadyCounted) modeWords.push(wordId);

  const { finished } = getDayPlan();
  if (QUIZ_MODES.includes(mode) && finished && !dailyGoal.completed) {
    dailyGoal.completed = true;
    awardDailyStar();
  }

  streak.lastStudyDate = getTodayKey();
  saveStreak();
  saveDailyGoal();
  renderDailyGoal();
  return { counted: !wasAlreadyCounted, completed: finished };
}

function awardDailyStar() {
  const today = getTodayKey();
  if (streak.lastAwardDate === today) return;

  const earnedYesterday = diffDays(streak.lastAwardDate, today) === 1;
  streak.stars = earnedYesterday ? Math.min(MAX_STARS, streak.stars + 1) : 1;
  streak.lastStudyDate = today;
  streak.lastAwardDate = today;
  renderStars(true);
  launchStarBurst();
}

function renderDailyGoal() {
  const { target, completed, total, percent } = getDayPlan();
  if (els.dailyProgress.dataset.date && els.dailyProgress.dataset.date !== dailyGoal.date) renderStars();
  els.dailyProgress.dataset.date = dailyGoal.date;
  const collection = getActiveCollection();
  els.dailyProgress.textContent = `${completed} / ${total}`;
  els.dailyProgressBar.style.width = `${percent}%`;
  els.dailyProgressBar.parentElement.setAttribute("aria-valuemax", total);
  els.dailyProgressBar.parentElement.setAttribute("aria-valuenow", completed);
  document.querySelectorAll("[data-mode-progress]").forEach((node) => {
    const mode = node.dataset.modeProgress;
    if (mode === "context") {
      const words = BookWordsContext.eligible(collection?.words || []);
      node.textContent = `${getContextProgress(words)} / ${Math.min(DAILY_GOAL, words.length)} сегодня`;
      return;
    }
    const progress = getModeProgress(mode, target);
    const left = target - progress;
    node.textContent = !target ? 'Нужны слова' : left ? `${progress} / ${target}, осталось ${left}` : `${target} / ${target}, готово`;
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
  if (!navigator.onLine) return fallback;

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
    if (els.wordEnglish.value.trim() !== word || !autoTranslationActive) return;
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

function closeLibrary() {
  document.querySelector("#libraryContent").close();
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
  const days = [0, 1, 2, 4, 7, 14][storedWord.score] ?? 14;
  storedWord.dueAt = Date.now() + days * 86400000;
  saveState();
  if (shouldRender) render();
}

function speak(text, button) {
  let context;
  try { context = getAudioContext(); } catch { /* System speech may still work. */ }
  BookSpeech.play(text, button, context);
}

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioContext || audioContext.state === "closed") audioContext = new AudioContextClass();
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

let draftArt = "";

function visualNode(word, className = "word-thumb") {
  const node = document.createElement("span");
  node.className = className + " illustration";
  node.setAttribute("aria-hidden", "true");
  if (!word.art && /^data:image\/(png|jpeg|webp);base64,/.test(word.image)) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.src = word.image;
    node.append(img);
    return node;
  }
  const scene = BookArt.resolve(word);
  const [x,y,w,h] = scene.rect;
  const picture = document.createElement("span");
  picture.className = "card-picture sheet-" + scene.sheet;
  picture.style.backgroundSize = (100/w) + "% " + (100/h) + "%";
  picture.style.backgroundPosition = (100*x/(1-w)) + "% " + (100*y/(1-h)) + "%";
  picture.style.setProperty("--ratio", scene.aspect);
  node.append(picture);
  return node;
}

function chooseArt(word, onChoose) {
  const dialog = document.querySelector("#artPicker");
  const options = dialog.querySelector(".art-options");
  const choices = dialog.querySelector(".art-choices");
  options.replaceChildren();
  choices.replaceChildren();
  function option(id, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.art = id;
    button.setAttribute("aria-pressed", String((word.art || "") === id));
    button.append(visualNode({...word, art:id}, "pick-art"), label);
    button.onclick = () => {
      dialog.close();
      onChoose(id);
    };
    return button;
  }
  options.append(option("", "Автоматически"), option("cover", "Книжная сцена"));
  for (const scene of BookArt.choices) choices.append(option(scene.id, scene.label));
  const search = dialog.querySelector("#artSearch");
  const empty = dialog.querySelector("#artEmpty");
  search.value = "";
  empty.hidden = true;
  search.oninput = () => {
    const query = normalize(search.value).replaceAll("ё", "е");
    const match = BookArt.resolve({en:query, ru:query});
    let visible = 0;
    for (const button of choices.children) {
      const description = (button.dataset.art + " " + button.textContent).toLowerCase().replaceAll("ё", "е");
      button.hidden = match.id !== button.dataset.art && !description.includes(query);
      if (!button.hidden) visible++;
    }
    empty.hidden = visible > 0;
    choices.scrollTop = 0;
  };
  dialog.showModal();
  choices.scrollTop = 0;
  dialog.querySelector('[aria-pressed="true"]')?.focus();
}

function draftWord() {
  return {en:els.wordEnglish.value.trim(), ru:els.wordRussian.value.trim(), art:draftArt};
}

function renderGeneratedPreview() {
  const word = draftWord();
  els.generatedPreview.disabled = !word.en;
  els.generatedPreview.innerHTML = word.en ? uiIcon("write") : "Иллюстрация";
  if (word.en) els.generatedPreview.prepend(visualNode(word, "preview-art"));
}

function selectCollection(collection) {
  const fromShelf = !document.querySelector("#libraryContent").open;
  if (!fromShelf) closeLibrary();
  const same = collection ? !mixMode && activeCollectionId === collection.id : mixMode;
  if (same) return;
  mixMode = !collection;
  if (collection) activeCollectionId = collection.id;
  cardIndex = 0;
  wordSearch = els.wordSearch.value = "";
  wordFilter = "all";
  render();
  if (fromShelf) els.bookShelf.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
}

// One selector for the visible shelf and the management dialog. A null book
// selects the combined vocabulary without changing the last individual book.
function bookButton(collection, onShelf) {
  const button = document.createElement("button");
  const selected = collection ? !mixMode && collection.id === activeCollectionId : mixMode;
  button.type = "button";
  button.className = onShelf ? "shelf-book" : "collection-button";
  button.setAttribute("aria-pressed", String(selected));
  if (collection) {
    const name = collection.name;
    const initials = name.trim().split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase();
    button.dataset.bookId = collection.id;
    button.title = name;
    button.innerHTML = `
      <span class="collection-cover cover-${stableSeed(name) % 3}" aria-hidden="true" data-cover-title="${escapeHtml(name)}">${escapeHtml(initials)}</span>
      <span class="shelf-copy">
        <strong>${escapeHtml(name)}</strong>
        <span>${formatWordCount(collection.words.length)}</span>
        ${selected && !onShelf ? '<small>Выбрана</small>' : ''}
      </span>`;
  } else {
    const total = state.collections.reduce((sum, book) => sum + book.words.length, 0);
    button.classList.add(onShelf ? "shelf-mixed" : "mix-button");
    button.classList.toggle("active", selected);
    button.title = "Заниматься со словами из всех книг";
    button.innerHTML = `
      ${onShelf ? uiIcon("cards") : ""}
      <span class="shelf-copy"><strong>Все книги</strong><span>${formatWordCount(total)}${onShelf ? "" : " · общий словарь"}</span></span>
      ${onShelf ? "" : uiIcon("arrow")}`;
  }
  button.addEventListener("click", () => selectCollection(collection));
  return button;
}

function renderCollections() {
  localStorage.setItem(SHELF_SELECTION_KEY, mixMode ? "mixed" : activeCollectionId || "");
  const { collections } = state;
  els.bookShelf.replaceChildren();
  els.collectionList.replaceChildren();
  document.querySelector("#collectionCount").textContent = collections.length;
  if (collections.length > 1) els.collectionList.append(bookButton(null, false));
  for (const book of collections) {
    els.bookShelf.append(bookButton(book, true));
    const item = document.createElement("div");
    item.className = "collection-item";
    item.classList.toggle("active", !mixMode && book.id === activeCollectionId);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "collection-delete";
    remove.textContent = "×";
    remove.title = `Удалить книгу ${book.name}`;
    remove.setAttribute("aria-label", remove.title);
    remove.addEventListener("click", () => deleteCollection(book.id));
    item.append(bookButton(book, false), remove);
    els.collectionList.append(item);
  }
  if (collections.length > 1) els.bookShelf.append(bookButton(null, true));
  BookCovers.observe(document);
}

function renderTopbar(collection) {
  const words = collection?.words || [];
  document.querySelector("#openGallery").hidden = !words.length;
  document.querySelector("#focusSearch").disabled = !collection;
  document.querySelector(".tabs").hidden = !collection;
  document.querySelector(".main").classList.toggle("no-book", !collection);
  document.querySelector("#addWordToggle").hidden = !collection || !!collection.mixed;
  document.querySelector("#wordCountBadge").textContent = words.length;
  document.querySelector("#addWordToggle").disabled = !collection || collection.mixed;
  document.querySelector("#addWordToggle").title = collection?.mixed ? "Для добавления слова выбери конкретную книгу" : "Добавить слово в текущую книгу";
  if (collection?.mixed) {
    document.querySelector("#addWordPanel").classList.add("hidden");
    document.querySelector("#addWordToggle").setAttribute("aria-expanded", "false");
  }
  els.emptyState.classList.toggle("hidden", Boolean(collection));
  els.workspace.classList.toggle("hidden", !collection);
}

function editWord(word) {
  const stored = findStoredWord(word);
  if (!stored) return;
  const dialog = document.querySelector("#editWord");
  const form = dialog.querySelector("#editForm");
  const message = form.querySelector('[role="alert"]');
  message.hidden = true;
  for (const field of ["en", "ru", "example"]) form.elements[field].value = stored[field] || "";
  const editArt = form.querySelector("#editArt");
  let choice = stored.art || "";
  const draft = () => {
    const en = form.elements.en.value.trim(), ru = form.elements.ru.value.trim();
    const image = en === stored.en && ru === stored.ru ? stored.image : "";
    return {en, ru, image, art:choice};
  };
  const preview = () => {
    const current = draft();
    const label = document.createElement("span");
    label.textContent = !choice ? "Автоматически" : BookArt.resolve(current).label;
    editArt.innerHTML = '<span>Иллюстрация</span>' + uiIcon("write");
    editArt.firstElementChild.append(label);
    editArt.prepend(visualNode(current, "preview-art"));
  };
  form.elements.en.oninput = () => {
    choice = normalize(form.elements.en.value) === normalize(stored.en) ? stored.art || "" : "";
    preview();
  };
  form.elements.ru.oninput = preview;
  editArt.onclick = () => chooseArt(draft(), id => { choice = id; preview(); });
  preview();
  form.onsubmit = event => {
    event.preventDefault();
    const en = form.elements.en.value.trim();
    const ru = form.elements.ru.value.trim();
    const duplicate = findDuplicateWord(en);
    if (!en || !ru || (duplicate && duplicate.word.id !== stored.id)) {
      message.hidden = false;
      message.textContent = !en || !ru ? "Заполни оба поля." : "Слово уже есть в книге «" + duplicate.collection.name + "».";
      return;
    }
    if (en !== stored.en || ru !== stored.ru) {
      stored.image = "";
      delete stored.imageKey;
    }
    if (choice) stored.art = choice;
    else delete stored.art;
    Object.assign(stored, {en, ru, example:form.elements.example.value.trim()});
    saveState();
    dialog.close();
    if (wordSearch && !matchesWordSearch(stored)) wordSearch = els.wordSearch.value = "";
    render();
    if (activeTab === "cards") {
      els.flashcard.querySelector(".edit-card")?.focus({preventScroll:true});
      return;
    }
    els.wordList.querySelectorAll(".edit").forEach(button => {
      if (button.dataset.wordId === stored.id) button.focus({ preventScroll:true });
    });
  };
  dialog.showModal();
  form.elements.en.focus();
}

function renderWords(collection) {
  els.wordList.innerHTML = "";
  document.querySelectorAll(".filter-button").forEach(button => {
    const selected = wordFilter === button.dataset.filter;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });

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
      const example = word.example || BookArt.resolve(word).example;
      item.querySelector(".example").textContent = [collection.mixed && word.collectionName, example].filter(Boolean).join(" · ");
      item.querySelector(".speak").innerHTML = uiIcon("sound");
      item.querySelector(".speak").addEventListener("click", event => speak(word.en, event.currentTarget));
      if (example && /[a-z]/i.test(example)) {
        const listen = document.createElement("button");
        listen.type = "button";
        listen.className = "listen-example";
        listen.title = "Слушать пример";
        listen.setAttribute("aria-label", "Слушать пример для " + word.en);
        listen.innerHTML = uiIcon("sound");
        listen.onclick = () => speak(example, listen);
        item.querySelector(".example").append(listen);
      }
      const edit = item.querySelector(".edit");
      edit.dataset.wordId = word.id;
      edit.innerHTML = uiIcon("write");
      edit.onclick = () => editWord(word);
      item.querySelector(".bump").addEventListener("click", () => scheduleWord(word, true));
      item.querySelector(".forget").addEventListener("click", () => scheduleWord(word, false));
      const deleteButton = item.querySelector(".delete");
      if (collection.mixed) {
        deleteButton.disabled = true;
        deleteButton.title = "Для удаления выбери книгу";
      } else {
        deleteButton.addEventListener("click", () => {
          if (window.confirm("Удалить слово «" + word.en + "» и его прогресс?")) deleteWord(collection, word.id);
        });
      }
      els.wordList.append(item);
    });
}

// A short recall prompt, independent of the graded flashcards and lesson queue.
function setupBookPreview(collection) {
  const panel = els.todayDashboard.querySelector(".reading-preview");
  if (!panel) return;
  const { words } = collection;
  let index = stableSeed(getTodayKey() + collection.id) % words.length;
  const word = panel.querySelector("[lang=en]");
  const source = panel.querySelector(".reading-source");
  const answer = panel.querySelector("#readingAnswer");
  const reveal = panel.querySelector("#readingReveal");
  const play = panel.querySelector("#readingPlay");
  const setAnswer = open => {
    answer.hidden = !open;
    reveal.setAttribute("aria-expanded", String(open));
    reveal.textContent = open ? "Скрыть" : "Перевод";
  };
  function show() {
    const current = words[index];
    setAnswer(false);
    source.textContent = collection.mixed ? current.collectionName : "Слово из книги";
    word.textContent = current.en;
    answer.textContent = current.ru;
    play.setAttribute("aria-label", "Произнести " + current.en);
  }
  play.onclick = () => speak(words[index].en, play);
  reveal.onclick = () => setAnswer(answer.hidden);
  panel.querySelector("#readingNext").onclick = () => {
    BookSpeech.stop();
    index = (index + 1) % words.length;
    show();
  };
  show();
}

function renderToday(collection) {
  if (!collection) return;
  const words = collection.words || [];
  const due = words.filter((word) => word.dueAt <= Date.now()).length;
  const newWords = words.filter((word) => word.score === 0).length;
  const known = words.filter((word) => word.score >= 4).length;
  const { target, completed, total, percent, finished } = getDayPlan();
  const { nextMode, needsMix } = chooseNextLesson(words, target);
  const metrics = [
    ['due', 'К повтору', due, 'refresh'],
    ['new', 'Новые', newWords, 'write'],
    ['known', 'Знаю', known, 'graduate'],
    ['all', 'Всего слов', words.length, 'book']
  ];
  els.todayDashboard.innerHTML = `
    <section class="today-hero">
      <div class="book-scene" aria-hidden="true"></div>
      <div class="hero-copy">
        <p class="eyebrow">${uiIcon('calendar')} <time datetime="${getTodayKey()}">${new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", weekday: "long" }).format(new Date())}</time></p>
        <h2>${!target ? 'Добавь первое<br><em>слово</em>' : finished ? 'Цель дня<br><em>достигнута!</em>' : 'План на<br><em>сегодня</em>'}</h2>
        <p class="daily-brief">${!target ? 'Сохрани слово с переводом, чтобы начать.' : finished ? 'Все четыре урока пройдены. Можно закрепить результат.' : `4 урока по ${formatWordCount(target)}${state.collections.length>1 ? ' · по всей библиотеке' : ''}`}</p>
        ${target ? `<div class="plan-bar"><div class="progress-stack" role="progressbar" aria-label="Дневной план" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${completed}">
          ${QUIZ_MODES.map(mode=>`<i><b style="width:${100 * getModeProgress(mode,target) / target}%"></b></i>`).join('')}
        </div><span>${completed} / ${total}</span></div>` : ''}
        <button class="primary-button hero-continue" ${target ? `data-start-mode="${nextMode}"` : 'data-add-first'} type="button" ${needsMix ? 'data-mix-books' : ''}>${!target ? 'Добавить слово' : needsMix ? 'Заниматься по всем книгам' : finished ? 'Повторить слова' : completed ? 'Продолжить урок' : 'Начать занятие'} ${uiIcon('arrow')}</button>
      </div>
      ${words.length ? `<section class="reading-preview" aria-label="Слово из книги">
        <div class="reading-word" aria-live="polite" aria-atomic="true">
          <span class="reading-source"></span>
          <strong lang="en"></strong>
          <span id="readingAnswer" hidden></span>
        </div>
        <div class="reading-actions">
          <button id="readingPlay" type="button" title="Произнести слово">${uiIcon("sound")}</button>
          <button id="readingReveal" type="button" aria-expanded="false" aria-controls="readingAnswer">Перевод</button>
          <button id="readingNext" type="button" aria-label="Следующее слово" title="Следующее слово" ${words.length === 1 ? "hidden" : ""}>${uiIcon("arrow")}</button>
        </div>
      </section>` : ''}
    </section>
    <div class="lesson-heading"><h3>Уроки дня</h3><span>${QUIZ_MODES.filter(mode => target && getModeProgress(mode, target) >= target).length} из 4</span></div>
    <section class="lesson-grid" aria-label="Прогресс по упражнениям">${QUIZ_MODES.map((mode) => renderLessonCard(mode, words, target)).join('')}</section>
    <div class="lesson-heading"><h3>Дополнительная практика</h3></div>
    <div class="extra-practice">
      <button type="button" data-open-pairs aria-haspopup="dialog">${uiIcon('cards')}<strong>Найди пары</strong><span>Соедини слово с переводом</span></button>
      <button type="button" data-start-mode="context">${uiIcon('book')}<strong>В контексте</strong><span>${BookWordsContext.eligible(words).length ? 'Заполни пропуск в примере' : 'Добавь пример из книги'}</span></button>
      <button type="button" data-start-mode="letters">${uiIcon('write')}<strong>Собери слово</strong><span>Расставь буквы по порядку</span></button>
      <button type="button" data-start-mode="repair">${uiIcon('refresh')}<strong>Работа над ошибками</strong><span>${formatWordCount(words.filter(word => word.needsRepair).length)} на разбор</span></button>
    </div>
    <div class="lesson-heading"><h3>Мой словарь</h3></div>
    <section class="today-metrics" aria-label="Состояние словаря">
      ${metrics.map(([filter, label, value, icon]) => `<button class="metric-tile metric-${filter}" type="button" data-dashboard-filter="${filter}">${uiIcon(icon)}<span>${label}</span><strong>${value}</strong>${uiIcon('chevron')}</button>`).join('')}
    </section>
  `;
  setupBookPreview(collection);
  els.todayDashboard.querySelector('[data-add-first]')?.addEventListener('click', () => {
    if (collection.mixed) document.querySelector("#libraryToggle").click();
    else toggleWordPanel(true);
  });
  els.todayDashboard.querySelectorAll('[data-start-mode]').forEach((button) => {
    button.addEventListener('click', () => {
      startLesson(button.dataset.startMode, button.hasAttribute('data-mix-books'));
    });
  });
  els.todayDashboard.querySelectorAll('[data-dashboard-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      els.wordSearch.value = wordSearch = "";
      wordFilter = button.dataset.dashboardFilter;
      document.querySelectorAll('.filter-button').forEach((filter) => {
        filter.classList.toggle('active', filter.dataset.filter === wordFilter);
        filter.setAttribute('aria-pressed', String(filter.dataset.filter === wordFilter));
      });
      setActiveTab('words');
    });
  });
}

function renderLessonCard(mode, words, target) {
  const progress = getModeProgress(mode);
  const left = Math.max(0, target - progress);
  const needsMix = target > 0 && (!words.length || (left && !pendingWords(words, mode).length));
  const action = !target ? 'Добавь слова' : needsMix ? 'Все книги' : !left ? 'Повторить' : progress ? 'Продолжить' : 'Начать';
  const percent = target ? Math.round((progress / target) * 100) : 0;
  const [name, hint, symbol] = {
    "en-ru": ["EN → RU", "Выбери перевод", "A"],
    "ru-en": ["RU → EN", "Вспомни слово", "Я"],
    spell: ["Правописание", "Напиши по памяти", uiIcon("write")],
    listen: ["На слух", "Послушай и запиши", uiIcon("sound")]
  }[mode];

  return `<button class="lesson-card glow-panel ${left || !target ? '' : 'is-complete'}" type="button"
      data-start-mode="${mode}" aria-label="${action} · ${name} · ${progress} из ${target}" ${needsMix ? 'data-mix-books' : ''} ${target ? "" : "disabled"}>
      <span class="lesson-icon" aria-hidden="true"><i>${symbol}</i></span>
      <span class="lesson-arrow">${left || !target ? uiIcon("arrow") : '✓'}</span>
      <strong>${name}</strong>
      <span class="lesson-hint">${needsMix ? 'Продолжить со всеми книгами' : !left && target ? 'Готово · повторить' : hint}</span>
      <span class="lesson-progress"><span class="lesson-track"><i style="width:${percent}%"></i></span>${progress} / ${target}</span>
    </button>`;
}

const memoryGrades = {
  again: { label:"Забыл", days:0, delta:-2 },
  hard: { label:"Трудно", days:1, delta:-1 },
  good: { label:"Хорошо", days:4, delta:1 },
  easy: { label:"Легко", days:10, delta:2 }
};

function renderCard(collection) {
  if (activeTab === "cards") BookSpeech.stop();
  const words = collection.words;
  const card = els.flashcard;
  card.onclick = null;
  card.classList.remove("revealed");
  els.prevCard.disabled = els.nextCard.disabled = words.length < 2;
  const position = document.querySelector("#cardPosition");
  if (!words.length) {
    position.textContent = "";
    card.innerHTML = `<div class="empty-list">Добавь слова, и здесь появятся карточки.</div>`;
    return;
  }

  cardIndex = (cardIndex % words.length + words.length) % words.length;
  const word = words[cardIndex];
  position.textContent = `${cardIndex + 1} / ${words.length}`;
  const scene = BookArt.resolve(word);
  const example = String(word.example || "").trim() || scene.example || "";
  const question = BookWordsContext.create({en:word.en, example});
  const sentence = question ? contextSentence(question, true) : escapeHtml(example);
  const listen = /[a-z]/i.test(example)
    ? `<button type="button" class="listen-example" title="Слушать пример" aria-label="Слушать пример">${uiIcon("sound")}</button>`
    : "";
  const exampleHtml = example ? `<div class="example-line"><p class="example" lang="en">${sentence}</p>${listen}</div>` : "";
  // Bilingual notes can contain the answer. Keep them behind the reveal.
  const hideExample = /[а-яё]/i.test(example);
  const actions = Object.entries(memoryGrades).map(([key, {label, days}]) => {
    const next = days === 0 ? "Сейчас" : days === 1 ? "Завтра" : `Через ${days} ${days < 5 ? "дня" : "дней"}`;
    return `<button type="button" data-memory="${key}">${label}<span>${next}</span></button>`;
  }).join("");
  const art = visualNode(word, "card-art");
  if (scene.id === "cover" && !art.querySelector("img")) {
    art.removeAttribute("aria-hidden");
    const pick = document.createElement("button");
    pick.className = "pick-scene";
    pick.type = "button";
    pick.setAttribute("aria-haspopup", "dialog");
    pick.innerHTML = uiIcon("write") + "Выбрать рисунок";
    pick.onclick = event => {
      event.stopPropagation();
      chooseArt(word, id => {
        const stored = findStoredWord(word);
        if (!stored) return;
        if (id) stored.art = id;
        else delete stored.art;
        saveState();
        const revealed = card.classList.contains("revealed");
        renderCard(getActiveCollection());
        if (revealed) card.querySelector(".reveal-button").click();
        else card.querySelector(".reveal-button").focus({preventScroll:true});
      });
    };
    art.append(pick);
  }
  if (scene.cue && !art.querySelector("img")) {
    const cue = document.createElement("span");
    cue.className = "art-caption";
    cue.id = "cardCue";
    cue.textContent = scene.cue;
    art.removeAttribute("aria-hidden");
    art.append(cue);
  }
  card.replaceChildren(art);
  card.insertAdjacentHTML("beforeend", `
    <div class="card-copy">
      <div class="card-origin">
        ${uiIcon("book")}<span>${escapeHtml(word.collectionName || collection.name)}</span>
        <button type="button" class="edit-card" title="Изменить слово и иллюстрацию" aria-label="Изменить слово и иллюстрацию" aria-haspopup="dialog">${uiIcon("write")}</button>
      </div>
      <div class="card-question">
        <div class="flashcard-head">
          <h3 id="cardTerm" lang="en">${escapeHtml(word.en)}</h3>
          <button class="speak-card" type="button" aria-label="Произнести слово">${uiIcon("sound")}</button>
        </div>
        ${hideExample ? "" : exampleHtml}
      </div>
      <button type="button" class="primary-button reveal-button" aria-expanded="false" aria-controls="cardTranslation" aria-describedby="cardTerm">Показать перевод ${uiIcon("arrow")}</button>
      <div id="cardTranslation" class="card-reveal hidden" tabindex="-1" role="group" aria-labelledby="answerText">
        <div class="answer-line">
          <p id="answerText" class="big-translation">${escapeHtml(word.ru)}</p>
          <a class="card-dictionary" href="https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(word.en.toLowerCase())}" target="_blank" rel="noopener noreferrer">Cambridge ↗</a>
        </div>
        ${hideExample ? exampleHtml : ""}
        <p class="grade-label">Как запомнилось слово?</p>
        <div class="memory-actions">${actions}</div>
      </div>
    </div>`);
  card.querySelector(".speak-card").onclick = event => {
    event.stopPropagation();
    speak(word.en, event.currentTarget);
  };
  card.querySelector(".listen-example")?.addEventListener("click", event => {
    event.stopPropagation();
    speak(example, event.currentTarget);
  });
  card.querySelector(".edit-card").onclick = event => {
    event.stopPropagation();
    editWord(word);
  };
  card.onclick = () => {
    card.onclick = null;
    card.classList.add("revealed");
    const translation = card.querySelector(".card-reveal");
    const button = card.querySelector(".reveal-button");
    if (art.querySelector(".art-caption")) translation.setAttribute("aria-describedby", "cardCue");
    button.setAttribute("aria-expanded", "true");
    button.classList.add("hidden");
    translation.classList.remove("hidden");
    translation.focus({preventScroll:true});
    translation.scrollIntoView({block:"nearest", behavior:"instant"});
  };
  card.querySelectorAll("[data-memory]").forEach(button => {
    button.onclick = event => {
      event.stopPropagation();
      applyMemoryGrade(word, button.dataset.memory);
    };
  });
}

function applyMemoryGrade(word, grade) {
  const storedWord = findStoredWord(word);
  if (!storedWord) return;
  const {delta, days} = memoryGrades[grade];
  storedWord.score = Math.max(0, Math.min(5, storedWord.score + delta));
  storedWord.dueAt = Date.now() + days * 86400000;
  saveState();

  cardIndex += 1;
  const collection = getActiveCollection();
  if (collection) {
    renderTopbar(collection);
    renderWords(collection);
    renderCard(collection);
    els.flashcard.querySelector(".reveal-button")?.focus({ preventScroll: true });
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
    saveState(); repeatRound = null; renderQuiz(getActiveCollection());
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

function beginRepeatRound(collection) {
  repeatRound = { book: collection.id, mode: quizMode, date: getTodayKey(), solved: new Set() };
}

function getLessonWords(words) {
  if (repeatRound) {
    if (repeatRound.solved.size >= DAILY_GOAL) return [];
    return words.filter(word => !repeatRound.solved.has(word.id));
  }
  if (quizMode === 'context') {
    if (getContextProgress(words) >= DAILY_GOAL) return [];
  } else if (getModeProgress(quizMode) >= getLessonTarget()) return [];
  return pendingWords(words, quizMode);
}

function renderLessonResult(collection) {
  const { target, completed, total, finished } = getDayPlan();
  const { nextMode, needsMix } = chooseNextLesson(collection.words, target);
  const labels = { 'en-ru': 'EN → RU', 'ru-en': 'RU → EN', spell: 'Правописание', listen: 'На слух' };
  const title = repeatRound ? 'Повторение завершено' : finished ? 'Цель дня достигнута'
    : getModeProgress(quizMode, target) < target ? 'Упражнение по этой книге завершено' : 'Упражнение завершено';
  const nextLabel = (needsMix ? 'Все книги' : 'Дальше') + ' · ' + labels[nextMode];
  const progress = repeatRound ? 'Повторили ' + formatWordCount(repeatRound.solved.size)
    : labels[quizMode] + ' · ' + getModeProgress(quizMode, target) + ' из ' + target;
  els.quizCard.innerHTML = `<section class="lesson-result">
    <p class="prompt">${progress}</p>
    <h3>${title}</h3>
    <p class="context-help">Выполнено за день · ${completed} из ${total}.${needsMix ? ' Продолжим со словами из других книг.' : ''}</p>
    <div class="context-actions">
      ${finished ? '' : `<button id="nextLesson" class="primary" type="button">${nextLabel}</button>`}
      <button id="backToPlan" class="${finished ? 'primary' : 'ghost-button'}" type="button">К плану на сегодня</button>
      <button id="retryLesson" class="ghost-button" type="button">Повторить ещё</button>
    </div>
  </section>`;
  const next = els.quizCard.querySelector('#nextLesson');
  if (next) next.onclick = () => startLesson(nextMode, needsMix);
  els.quizCard.querySelector('#retryLesson').onclick = () => { beginRepeatRound(collection); renderQuiz(collection); };
  const back = els.quizCard.querySelector('#backToPlan');
  back.onclick = () => {
    repeatRound = null;
    setActiveTab('today');
    els.todayDashboard.querySelector('[data-start-mode]')?.focus();
  };
  (next || back).focus({ preventScroll: true });
}

let listenTimer;
function renderQuiz(collection) {
  clearTimeout(listenTimer);
  BookSpeech.stop();
  ensureStudyDay();
  if (repeatRound && (repeatRound.book !== collection.id || repeatRound.mode !== quizMode || repeatRound.date !== dailyGoal.date)) {
    repeatRound = null;
  }
  quizWaitingForNext = false;
  els.quizCard.onkeydown = null;
  els.quizCard.classList.remove("answer-correct", "answer-incorrect");
  delete els.quizCard.dataset.verdict;
  document.querySelectorAll(".mode-button").forEach((button) => {
    const active = button.dataset.mode === quizMode;
    button.setAttribute("aria-pressed", String(active));
    const controls = button.parentElement;
    if (active && controls.scrollWidth > controls.clientWidth) {
      button.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
    }
  });
  const words = quizMode === 'context' ? BookWordsContext.eligible(collection.words) : collection.words;
  if (quizMode === 'context' && !words.length) { renderContextEditor(collection); return; }
  const extra = quizMode === 'letters' || quizMode === 'repair';
  const candidates = extra ? words : getLessonWords(words);
  if (quizMode === 'context' && !candidates.length) {
    currentQuizWord = null;
    els.quizCard.innerHTML = `<p class="prompt">Практика завершена</p><h3>Слова снова стали частью истории.</h3><p class="context-help">Сегодня в этой книге: ${getContextProgress(words)} / ${Math.min(DAILY_GOAL, words.length)}. Можно повторить примеры или добавить новые.</p><div class="context-actions"><button id="repeatContext" class="primary" type="button">Повторить ещё</button><button id="editContext" class="ghost-button" type="button">Добавить примеры</button></div>`;
    const repeat = els.quizCard.querySelector('#repeatContext');
    repeat.onclick = () => { beginRepeatRound(collection); renderQuiz(collection); };
    repeat.focus({ preventScroll: true });
    els.quizCard.querySelector('#editContext').onclick = () => renderContextEditor(collection);
    return;
  }
  if (!words.length) {
    currentQuizWord = null;
    els.quizCard.innerHTML = `<div class="empty-list">Для теста нужно хотя бы одно слово.</div>`;
    return;
  }

  if (extra) {
    if (!prepareExtraWord(collection)) return;
  } else if (!candidates.length) {
    currentQuizWord = null;
    renderLessonResult(collection);
    return;
  } else currentQuizWord = pickQuizWord(candidates);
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

  const choices = quizMode === "en-ru" || quizMode === "ru-en" ? buildChoices(words, answer) : [];
  els.quizCard.innerHTML = `
    <div class="answer-effect" aria-hidden="true"></div>
    <p class="prompt">${label}</p>
    ${quizMode === 'context' ? `<p class="context-source">${escapeHtml(currentQuizWord.collectionName || collection.name)} · ${getContextProgress(words)} / ${Math.min(DAILY_GOAL, words.length)} сегодня</p><blockquote class="context-sentence" lang="en">${contextSentence(BookWordsContext.create(currentQuizWord))}</blockquote><p class="context-help">Вспомни слово по смыслу предложения.</p>` : `<h3>${escapeHtml(question)}</h3><button class="ghost-button speak-quiz" id="speakQuizWord" type="button">${uiIcon("sound")} Слушать произношение</button>`}
    ${
      choices.length > 1
        ? `<div class="choice-grid">${choices.map((choice) => `<button type="button" data-answer="${escapeHtml(choice)}">${escapeHtml(choice)}</button>`).join("")}</div>`
        : `<div class="answer-row"><input id="quizAnswer" type="text" ${quizMode === "en-ru" ? 'lang="ru" aria-label="Ответ на русском"' : 'lang="en" aria-label="Ответ на английском"'} autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Напиши слово…" /><button class="primary" id="checkAnswer" type="button">Проверить</button></div>`
    }
    <div id="feedback" class="feedback" role="status" aria-live="polite"></div>
    <div id="correctAnswer" class="correct-answer hidden" aria-live="polite"></div>
    <button class="ghost-button" id="skipQuiz" type="button">Следующее слово</button>
  `;

  const speaker = els.quizCard.querySelector("#speakQuizWord");
  if (speaker && (quizMode === 'ru-en' || quizMode === 'spell')) {
    speaker.innerHTML = uiIcon("sound") + " Подсказка · послушать ответ";
  }
  speaker?.addEventListener("click", () => {
    clearTimeout(listenTimer);
    speak(currentQuizWord.en, speaker);
  });
  if (quizMode === "listen" && activeTab === "quiz") {
    listenTimer = setTimeout(() => {
      if (activeTab === "quiz" && !quizWaitingForNext && speaker.isConnected) speak(currentQuizWord.en, speaker);
    }, 200);
  }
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
      if (!event.repeat && !event.isComposing) submitTypedQuizAnswer(answer);
    }
  });
  els.quizCard.querySelector("#skipQuiz").addEventListener("click", () => goToNextQuizWord());
  els.quizCard.onkeydown = (event) => {
    if (event.key !== "Enter") return;
    if (event.repeat) { event.preventDefault(); return; }
    if (event.target.closest('button')) return;
    event.preventDefault();
    submitTypedQuizAnswer(answer);
  };
  els.quizCard.tabIndex = -1;
  focusQuizInput();
}

function focusQuizInput() {
  if (activeTab !== "quiz") return;
  const input = els.quizCard.querySelector("#quizAnswer, [data-answer]");
  if (!input) return;

  requestAnimationFrame(() => {
    if (!input.isConnected || activeTab !== "quiz" || quizWaitingForNext) return;
    input.focus({ preventScroll: true });
    input.select?.();
  });
}

function pickQuizWord(words) {
  const others = words.filter(word => word.id !== currentQuizWord?.id);
  const available = others.length ? others : words;
  const due = available.filter((word) => word.dueAt <= Date.now());
  const source = due.length ? due : available;
  return source[Math.floor(Math.random() * source.length)];
}

function buildChoices(words, answer) {
  const [questionKey, answerKey] = quizMode === "en-ru" ? ["en", "ru"] : ["ru", "en"];
  const pool = new Map();
  for (const word of words) {
    if (normalize(word[questionKey]) === normalize(currentQuizWord[questionKey])) continue;
    const key = normalize(word[answerKey]);
    if (key !== normalize(answer)) pool.set(key, word[answerKey]);
  }
  return shuffleItems([answer, ...shuffleItems(pool.values()).slice(0, 3)]);
}

function getAnswerFeedback(isCorrect, progressResult) {
  const nextHint = "Нажми Enter, чтобы перейти дальше.";
  if (!isCorrect) return quizMode === 'repair'
    ? 'Пока неверно. Оставим слово на повторение.'
    : 'Пока неверно. Вернёмся к слову в «Работе над ошибками».';
  if (quizMode === 'repair') return 'Верно. Слово снято с разбора ошибок. ' + nextHint;
  if (quizMode === 'letters') return 'Верно. Слово собрано. ' + nextHint;
  if (repeatRound) return 'Верно. Слово повторено. ' + nextHint;
  if (quizMode === 'context') return `Верно. ${progressResult.counted ? 'Слово засчитано в практике по контексту.' : 'Ты уже вспомнил это слово сегодня.'} ${nextHint}`;
  if (progressResult.completed) return `Верно. Цель дня закрыта. ${nextHint}`;
  if (progressResult.counted) return `Верно. Прогресс засчитан. ${nextHint}`;
  return `Верно. Это слово уже засчитано в этом упражнении. ${nextHint}`;
}

function goToNextQuizWord() {
  const collection = getActiveCollection();
  if (collection && activeTab === "quiz") {
    if (extraRound && (quizMode === 'letters' || quizMode === 'repair')) extraRound.index += 1;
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
  if (quizWaitingForNext || !currentQuizWord) return;

  const feedback = els.quizCard.querySelector("#feedback");
  if (!String(value).trim()) { feedback.textContent = 'Впиши слово перед проверкой.'; return; }
  const correctAnswer = els.quizCard.querySelector("#correctAnswer");
  quizWaitingForNext = true;
  const input = els.quizCard.querySelector('#quizAnswer');
  if (input) input.readOnly = true;
  const isCorrect = normalize(value) === normalize(answer)
    || (quizMode === 'en-ru' && Boolean(input) && answer.split(/[,;]/).some(part => normalize(part) === normalize(value)));
  if (isCorrect && repeatRound) repeatRound.solved.add(currentQuizWord.id);
  const stored = findStoredWord(currentQuizWord);
  if (stored && !isCorrect) stored.needsRepair = true;
  if (stored && isCorrect && quizMode === 'repair') delete stored.needsRepair;
  if (extraRound && (quizMode === 'letters' || quizMode === 'repair')) {
    extraRound.answered = extraRound.index;
    if (isCorrect) extraRound.correct += 1;
  }
  playAnswerSound(isCorrect);
  const progressResult = recordLessonProgress(currentQuizWord.id, quizMode, isCorrect);
  feedback.textContent = getAnswerFeedback(isCorrect, progressResult);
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
    correctAnswer.querySelector('button').onclick = event => speak(currentQuizWord.example, event.currentTarget);
  }
  showAnswerAnimation(isCorrect, value, answer);
  if (quizMode === 'letters' || quizMode === 'repair') {
    els.quizCard.querySelectorAll('.letter-tray button').forEach(button => button.disabled = true);
  }
  scheduleWord(currentQuizWord, isCorrect, false);

  els.quizCard.querySelectorAll("[data-answer], #checkAnswer").forEach((button) => {
    button.disabled = true;
  });

  const skipButton = els.quizCard.querySelector("#skipQuiz");
  if (skipButton) {
    const words = getActiveCollection().words;
    const last = extraRound ? extraRound.index + 1 >= extraRound.ids.length
      : !getLessonWords(quizMode === 'context' ? BookWordsContext.eligible(words) : words).length;
    skipButton.textContent = last ? "Итоги урока" : "Следующее слово";
    skipButton.focus({ preventScroll: true });
    skipButton.scrollIntoView({ block: "nearest", behavior: "instant" });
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

  const wordLabel = formatWordCount(collection.words.length);
  const confirmed = window.confirm(`Удалить книгу "${collection.name}" и все её слова (${wordLabel})?`);
  if (!confirmed) return;

  state.collections = state.collections.filter((item) => item.id !== collectionId);
  pruneDailyGoalProgress();

  if (activeCollectionId === collectionId) {
    activeCollectionId = state.collections[0]?.id || null;
    cardIndex = 0;
  }

  if (state.collections.length <= 1) {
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

  dailyGoal.completed = getDayPlan().finished;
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
      if (!Array.isArray(nextState.collections) || !nextState.collections.every(book =>
        book?.id && typeof book.name === "string" && Array.isArray(book.words) &&
        book.words.every(word => word?.id && typeof word.en === "string" && typeof word.ru === "string" &&
          (!word.example || typeof word.example === "string") && Number.isFinite(word.score)))) {
        throw new Error("Invalid backup");
      }
      backupSyncSnapshot(createDataSnapshot(), 'local');
      state = nextState;
      dailyGoal = normalizeDailyGoal(backup.dailyGoal);
      streak = backup.streak ? normalizeStreak(backup.streak) : loadStreak();
      imageCache = backup.imageCache && typeof backup.imageCache === "object" ? backup.imageCache : {};
      activeCollectionId = state.collections[0]?.id || null;
      mixMode = false;
      cardIndex = 0;

      saveState();
      saveDailyGoal();
      saveStreak();
      localStorage.setItem(IMAGE_CACHE_KEY,JSON.stringify(imageCache));
      render();
      document.querySelector("#syncNotice").textContent = "Словарь загружен. Книг в библиотеке — " + state.collections.length + ".";
    } catch {
      alert("Не удалось импортировать файл. Проверь, что это backup BookWords.");
    } finally {
      els.importFile.value = "";
    }
  });
  reader.readAsText(file);
}

function render() {
  BookSpeech.stop();
  const collection = getActiveCollection();
  renderCollections();
  renderTopbar(collection);
  renderDailyGoal();
  renderStars();
  renderSyncStatus();

  if (!collection) return;
  renderToday(collection);
  if (activeTab === "words") renderWords(collection);
  renderCard(collection);
  if (activeTab === "quiz") renderQuiz(collection);
}

function setActiveTab(tabName) {
  clearTimeout(listenTimer);
  BookSpeech.stop();
  const previousTab = activeTab;
  activeTab = tabName;
  window.scrollTo(0, 0);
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
}

function startLesson(mode, useAllBooks = false) {
  if (useAllBooks && !mixMode && state.collections.length > 1) {
    mixMode = true;
    cardIndex = 0;
    const collection = getActiveCollection();
    renderCollections();
    renderTopbar(collection);
    renderDailyGoal();
    renderCard(collection);
  }
  window.scrollTo(0, 0);
  setQuizMode(mode);
  if (activeTab !== "quiz") setActiveTab("quiz");
}

function setQuizMode(modeName) {
  if (!ALL_LESSON_MODES.includes(modeName)) return;
  ensureStudyDay();
  repeatRound = null;
  extraRound = null;
  quizMode = modeName;
  document.querySelectorAll(".mode-button").forEach((mode) => {
    mode.classList.toggle("active", mode.dataset.mode === modeName);
  });
  const collection = getActiveCollection();
  if (collection && QUIZ_MODES.includes(modeName) && getModeProgress(modeName) >= getLessonTarget()) {
    beginRepeatRound(collection);
  }
  if (collection && activeTab === "quiz") renderQuiz(collection);
}

// The optional gallery also works with Canvas 2D when the WebGL bundle is unavailable.
let galleryEngine;
function loadGalleryEngine() {
  if (!galleryEngine) galleryEngine = new Promise(resolve => {
    const loader = document.createElement("script");
    loader.src = document.querySelector("#openGallery").dataset.engineSrc;
    loader.onload = () => resolve();
    loader.onerror = () => { galleryEngine = null; resolve(); };
    document.head.append(loader);
  });
  return galleryEngine;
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
  closeLibrary();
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


  const newWord = {
    id: crypto.randomUUID(),
    en,
    ru,
    example: els.wordExample.value.trim(),
    ...(draftArt ? {art:draftArt} : {}),
    image: "",
    score: 0,
    dueAt: Date.now()
  };

  collection.words.unshift(newWord);
  lastAddedWordId = newWord.id;

  els.wordForm.reset();
  draftArt = "";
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

els.generatedPreview.onclick = () => chooseArt(draftWord(), id => {
  draftArt = id;
  renderGeneratedPreview();
});

els.wordEnglish.addEventListener("input", () => {
  draftArt = "";
  if (autoTranslationActive) els.wordRussian.value = "";
  renderGeneratedPreview();
  if (!els.wordEnglish.value.trim()) autoTranslationActive = true;
  lastTranslationQuery = "";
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
      filter.setAttribute("aria-pressed", String(filter === button));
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

document.querySelectorAll(".mode-button[data-mode]").forEach((button) => {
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
const library = document.querySelector("#libraryContent");
document.querySelector("#libraryToggle").addEventListener("click", () => {
  library.showModal();
  document.querySelector("#libraryToggle").setAttribute("aria-expanded", "true");
});
library.addEventListener("close", () => document.querySelector("#libraryToggle").setAttribute("aria-expanded", "false"));
document.querySelector("#createFirst").onclick = () => {
  document.querySelector("#libraryToggle").click();
  els.collectionName.focus();
};
document.querySelector(".brand").onclick = event => {
  event.preventDefault();
  setActiveTab("today");
};
document.querySelector("#openSyncDialog").insertAdjacentHTML("afterbegin", uiIcon("cloud"));
document.querySelector('#openSyncDialog').addEventListener('click', () => document.querySelector('#syncDialog').showModal());
document.querySelector("#addWordPanel").addEventListener("keydown", (event) => {
  if (event.key === "Escape") toggleWordPanel(false);
});
document.querySelector("#focusSearch").innerHTML = uiIcon("search");
document.querySelector("#focusSearch").addEventListener("click", () => {
  setActiveTab("words");
  els.wordSearch.focus();
});
document.addEventListener("keydown", event => {
  if (event.key !== "/" || event.ctrlKey || event.altKey || event.metaKey ||
      event.target.matches("input,textarea,select,[contenteditable]") || document.querySelector("dialog[open]")) return;
  event.preventDefault();
  document.querySelector("#focusSearch").click();
});
document.querySelector(".search-box").insertAdjacentHTML("afterbegin", uiIcon("search"));
els.wordEnglish.parentElement.insertAdjacentHTML("afterbegin", '<span class="field-symbol" aria-hidden="true">A</span>');
els.wordRussian.parentElement.insertAdjacentHTML("afterbegin", `<span class="field-symbol" aria-hidden="true">${uiIcon("spark")}</span>`);
els.wordExample.parentElement.insertAdjacentHTML("afterbegin", `<span class="field-symbol" aria-hidden="true">${uiIcon("write")}</span>`);
document.querySelector("#exportButton").insertAdjacentHTML("afterbegin", uiIcon("upload"));
document.querySelector("#importButton").insertAdjacentHTML("afterbegin", uiIcon("download"));
document.querySelector("#syncCloudButton").insertAdjacentHTML("afterbegin", uiIcon("cloud"));
const tabIcons = { today: "calendar", words: "book", cards: "cards", quiz: "chart" };
document.querySelectorAll(".tab").forEach((tab) => tab.insertAdjacentHTML("afterbegin", uiIcon(tabIcons[tab.dataset.tab])));

render();
renderGeneratedPreview();
registerPwa();
if (location.hash === "#add") {
  if (getActiveCollection() && !mixMode) toggleWordPanel(true);
  else document.querySelector("#libraryToggle").click();
}
initCloud();
window.setInterval(renderSyncStatus, 30000);

window.addEventListener("online", () => {
  // A request started before going offline may still be unwinding.
  if (syncEngine?.running) resumeAfterReconnect = true;
  else syncNow();
});
window.addEventListener("offline", () => {
  if (cloudConfig.enabled && !syncEngine?.conflict) { cloudConfig.status = "offline"; renderSyncStatus(); }
});
function syncWhenIdle() {
  if (document.visibilityState === "visible" && canRefreshDictionary()) syncNow();
}
document.addEventListener("bookwords:viewchange", () => {
  if (cloudConfig.status === "deferred") syncWhenIdle();
});
document.addEventListener("visibilitychange", syncWhenIdle);
window.setInterval(syncWhenIdle, 20000);
document.addEventListener("visibilitychange", refreshStudyDay);
document.addEventListener("bookwords:viewchange", refreshStudyDay);
window.setInterval(refreshStudyDay, 60000);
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
