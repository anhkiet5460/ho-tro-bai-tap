// Client-side persistent storage for GitHub Pages (IndexedDB + localStorage)
// Zero server dependency. Supports JSON backup/restore across devices.

const SETTINGS_KEY = 'chuyentin_ghp_settings_v2';
const DB_NAME = 'chuyentin_ghp_db_v2';
const DB_VERSION = 1;
const STORE_PROBLEMS = 'problems';
const STORE_SESSIONS = 'sessions';

export const DEFAULT_SETTINGS = {
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-2.5-flash',
  customBaseUrl: '',
  defaultSchool: 'TRƯỜNG THPT CHUYÊN TIN HỌC',
  defaultTeacher: '',
  defaultScore: 20
};

export function getSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(newSettings) {
  const merged = { ...DEFAULT_SETTINGS, ...getSettings(), ...newSettings };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  return merged;
}

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_PROBLEMS)) {
        db.createObjectStore(STORE_PROBLEMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function idbGetAll(storeName) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      return JSON.parse(localStorage.getItem(`fb_${storeName}`) || '[]');
    } catch {
      return [];
    }
  }
}

async function idbPut(storeName, item) {
  const now = new Date().toISOString();
  const payload = { ...item, createdAt: item.createdAt || now, updatedAt: now };
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).put(payload);
      req.onsuccess = () => resolve(payload);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const list = await idbGetAll(storeName);
    const idx = list.findIndex((x) => x.id === payload.id);
    if (idx >= 0) list[idx] = payload;
    else list.unshift(payload);
    localStorage.setItem(`fb_${storeName}`, JSON.stringify(list));
    return payload;
  }
}

async function idbDelete(storeName, id) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const list = (await idbGetAll(storeName)).filter((x) => x.id !== id);
    localStorage.setItem(`fb_${storeName}`, JSON.stringify(list));
    return true;
  }
}

async function idbClear(storeName) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    localStorage.removeItem(`fb_${storeName}`);
    return true;
  }
}

export async function getAllProblems() {
  const list = await idbGetAll(STORE_PROBLEMS);
  return list.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
}

export async function saveProblem(problem) {
  return idbPut(STORE_PROBLEMS, problem);
}

export async function deleteProblem(id) {
  return idbDelete(STORE_PROBLEMS, id);
}

export async function getAllSessions() {
  const list = await idbGetAll(STORE_SESSIONS);
  return list.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
}

export async function saveSession(session) {
  return idbPut(STORE_SESSIONS, session);
}

export async function deleteSession(id) {
  return idbDelete(STORE_SESSIONS, id);
}

export async function exportFullBackup() {
  const [problems, sessions] = await Promise.all([getAllProblems(), getAllSessions()]);
  const settings = { ...getSettings(), apiKey: '' };
  return {
    app: 'ChuyenTinAI-GHP',
    version: 2,
    exportedAt: new Date().toISOString(),
    settings,
    problems,
    sessions
  };
}

export async function importFullBackup(data) {
  if (!data || typeof data !== 'object') throw new Error('Tệp sao lưu không hợp lệ.');
  let pCount = 0;
  let sCount = 0;
  if (Array.isArray(data.problems)) {
    for (const p of data.problems) {
      if (p?.id) {
        await saveProblem(p);
        pCount++;
      }
    }
  }
  if (Array.isArray(data.sessions)) {
    for (const s of data.sessions) {
      if (s?.id) {
        await saveSession(s);
        sCount++;
      }
    }
  }
  if (data.settings) {
    const cur = getSettings();
    saveSettings({
      ...cur,
      defaultSchool: data.settings.defaultSchool || cur.defaultSchool,
      defaultTeacher: data.settings.defaultTeacher || cur.defaultTeacher,
      defaultScore: data.settings.defaultScore || cur.defaultScore
    });
  }
  return { pCount, sCount };
}

export async function clearAllData() {
  await Promise.all([idbClear(STORE_PROBLEMS), idbClear(STORE_SESSIONS)]);
}
