// ============================================================================
// CHUYÊN TIN 8-BIT — UNIFIED SINGLE-FILE APPLICATION ENGINE (v5)
// Architecture: Zero sub-module imports -> Immune to GitHub Pages partial upload
//               or stale sub-module browser cache issues.
// ============================================================================

// ============================================================================
// SECTION 1: CORE UTILITIES & VNOJ (~...~ / $...$) MATH RENDERER
// ============================================================================
export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function slugifyFilename(str) {
  return (
    String(str || 'export')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'export'
  );
}

export function normalizeVnojCode(rawCode) {
  let clean = String(rawCode || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');

  if (clean.startsWith('thptdd_')) {
    const suffix = clean.slice(7).replace(/^_+|_+$/g, '') || 'bai1';
    return `thptdd_${suffix}`;
  }
  clean = clean.replace(/^_+|_+$/g, '') || 'bai1';
  return `thptdd_${clean}`;
}

export function toThemisCode(vnojCode) {
  const norm = normalizeVnojCode(vnojCode);
  return norm.replace(/^thptdd_/, '').toUpperCase() || 'BAI1';
}

export function extractSamplesFromVnojMarkdown(mdText) {
  const src = String(mdText || '').replace(/\r\n/g, '\n');
  const samples = [];
  const regex = /#{2,3}\s*Sample Input\s*\d*[^\n]*\n+\s*```[^\n]*\n([\s\S]*?)```\s*\n+#{2,3}\s*Sample Output\s*\d*[^\n]*\n+\s*```[^\n]*\n([\s\S]*?)```/gi;
  let m;
  while ((m = regex.exec(src)) !== null) {
    samples.push({
      input: m[1].replace(/^\n+|\n+$/g, ''),
      output: m[2].replace(/^\n+|\n+$/g, '')
    });
  }
  return samples;
}

export function detectLanguageFromFilename(filename) {
  const ext = (filename || '').split('.').pop().toLowerCase();
  const map = {
    cpp: { label: 'C++', hljs: 'cpp' },
    cc: { label: 'C++', hljs: 'cpp' },
    cxx: { label: 'C++', hljs: 'cpp' },
    c: { label: 'C', hljs: 'c' },
    h: { label: 'C/C++', hljs: 'cpp' },
    py: { label: 'Python', hljs: 'python' },
    pas: { label: 'Pascal', hljs: 'delphi' },
    pp: { label: 'Pascal', hljs: 'delphi' },
    java: { label: 'Java', hljs: 'java' },
    txt: { label: 'Text', hljs: 'plaintext' }
  };
  return map[ext] || { label: ext.toUpperCase() || 'Code', hljs: 'plaintext' };
}

export function markdownToSafeHtml(markdownText) {
  const src = String(markdownText || '');
  if (!src.trim()) return '';

  const codeBlocks = [];
  const mathTokens = [];

  let step1 = src
    .replace(/```[\s\S]*?```/g, (m) => {
      const idx = codeBlocks.push(m) - 1;
      return `@@CODEBLOCK_${idx}@@`;
    })
    .replace(/`[^`\n]+`/g, (m) => {
      const idx = codeBlocks.push(m) - 1;
      return `@@CODEBLOCK_${idx}@@`;
    });

  let step2 = step1
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, inner) => {
      const idx = mathTokens.push(`$$${inner}$$`) - 1;
      return `@@MATHTOKEN_${idx}@@`;
    })
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, inner) => {
      const idx = mathTokens.push(`\\[${inner}\\]`) - 1;
      return `@@MATHTOKEN_${idx}@@`;
    })
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, inner) => {
      const idx = mathTokens.push(`\\(${inner}\\)`) - 1;
      return `@@MATHTOKEN_${idx}@@`;
    })
    .replace(/(^|[^~\\])~(?!~)([^\n~]+?)~(?!~)/g, (_, pre, inner) => {
      const idx = mathTokens.push(`$${inner}$`) - 1;
      return `${pre}@@MATHTOKEN_${idx}@@`;
    })
    .replace(/(^|[^\\])\$(?!\$)([^\n$]+?)\$(?!\$)/g, (_, pre, inner) => {
      const idx = mathTokens.push(`$${inner}$`) - 1;
      return `${pre}@@MATHTOKEN_${idx}@@`;
    });

  let readyForMd = step2.replace(/@@CODEBLOCK_(\d+)@@/g, (_, idx) => codeBlocks[Number(idx)] || '');

  let html;
  if (window.marked && typeof window.marked.parse === 'function') {
    html = window.marked.parse(readyForMd, { breaks: true, gfm: true });
  } else {
    html = `<p>${escapeHtml(readyForMd).replace(/\n/g, '<br>')}</p>`;
  }

  html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  html = html.replace(/@@MATHTOKEN_(\d+)@@/g, (_, idx) => {
    const raw = mathTokens[Number(idx)] || '';
    return raw.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  });

  return html;
}

export function renderMathAndCode(containerEl) {
  if (!containerEl) return;
  if (typeof window.renderMathInElement === 'function') {
    try {
      window.renderMathInElement(containerEl, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false,
        ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
      });
    } catch (_) {}
  }
  if (window.hljs && typeof window.hljs.highlightElement === 'function') {
    containerEl.querySelectorAll('pre code').forEach((block) => {
      try {
        window.hljs.highlightElement(block);
      } catch (_) {}
    });
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 180);
}

export function downloadText(content, filename, mime = 'text/plain;charset=utf-8') {
  downloadBlob(new Blob([content], { type: mime }), filename);
}

export async function copyToClipboard(text, label = '') {
  const str = String(text ?? '');
  try {
    await navigator.clipboard.writeText(str);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = str;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  showToast(label ? `Đã sao chép ${label}` : 'Đã sao chép!');
}

export function showToast(message, duration = 2600) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s';
    setTimeout(() => el.remove(), 200);
  }, duration);
}

export function openModal({ title, bodyHtml, footerHtml = '', wide = false }) {
  const backdrop = document.getElementById('modalBackdrop');
  const dialog = document.getElementById('modalDialog');
  document.getElementById('modalTitle').textContent = title || 'CHI TIẾT';
  const bodyEl = document.getElementById('modalBody');
  const footerEl = document.getElementById('modalFooter');
  dialog.classList.toggle('modal-wide', Boolean(wide));
  bodyEl.innerHTML = bodyHtml || '';
  footerEl.innerHTML = footerHtml || '<button type="button" class="px-btn px-btn-white px-btn-sm" data-close-modal>ĐÓNG</button>';
  backdrop.hidden = false;
  renderMathAndCode(bodyEl);
}

export function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  if (backdrop) backdrop.hidden = true;
}

// ============================================================================
// SECTION 2: PERSISTENT BROWSER STORAGE (IndexedDB + localStorage Fallback)
// ============================================================================
const SETTINGS_KEY = 'chuyentin_ghp_settings_v2';
const DB_NAME = 'chuyentin_ghp_db_v2';
const STORE_PROBLEMS = 'problems';
const STORE_SESSIONS = 'sessions';

const DEFAULT_SETTINGS = {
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
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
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
    if (!window.indexedDB) return reject(new Error('No IndexedDB'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_PROBLEMS)) db.createObjectStore(STORE_PROBLEMS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function idbGetAll(store) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readonly').objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      return JSON.parse(localStorage.getItem(`fb_${store}`) || '[]');
    } catch {
      return [];
    }
  }
}

async function idbPut(store, item) {
  const now = new Date().toISOString();
  const payload = { ...item, createdAt: item.createdAt || now, updatedAt: now };
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readwrite').objectStore(store).put(payload);
      req.onsuccess = () => resolve(payload);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const list = await idbGetAll(store);
    const idx = list.findIndex((x) => x.id === payload.id);
    if (idx >= 0) list[idx] = payload;
    else list.unshift(payload);
    try {
      localStorage.setItem(`fb_${store}`, JSON.stringify(list));
    } catch {
      const slim = list.map((x) => (x?.problemMedia ? { ...x, problemMedia: [] } : x));
      try { localStorage.setItem(`fb_${store}`, JSON.stringify(slim)); } catch (_) {}
    }
    return payload;
  }
}

async function idbDelete(store, id) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readwrite').objectStore(store).delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const list = (await idbGetAll(store)).filter((x) => x.id !== id);
    localStorage.setItem(`fb_${store}`, JSON.stringify(list));
    return true;
  }
}

async function idbClear(store) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readwrite').objectStore(store).clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    localStorage.removeItem(`fb_${store}`);
    return true;
  }
}

async function getAllProblems() {
  const list = await idbGetAll(STORE_PROBLEMS);
  return list.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
}
async function saveProblem(p) { return idbPut(STORE_PROBLEMS, p); }
async function deleteProblem(id) { return idbDelete(STORE_PROBLEMS, id); }
async function getAllSessions() {
  const list = await idbGetAll(STORE_SESSIONS);
  return list.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
}
async function saveSession(s) { return idbPut(STORE_SESSIONS, s); }
async function deleteSession(id) { return idbDelete(STORE_SESSIONS, id); }

// ============================================================================
// SECTION 3: CLIENT-SIDE DOCUMENT & MEDIA PARSER (.DOCX / .TXT / IMAGE / .PDF)
// ============================================================================
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const comma = s.indexOf(',');
      resolve(comma >= 0 ? s.slice(comma + 1) : s);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp đã chọn.'));
    reader.readAsDataURL(file);
  });
}

function extractXmlParaText(pNode) {
  const parts = [];
  const walk = (node) => {
    if (!node) return;
    if (node.localName === 't') {
      if (node.textContent) parts.push(node.textContent);
      return;
    }
    if (node.localName === 'tab') { parts.push('\t'); return; }
    if (node.localName === 'br') { parts.push('\n'); return; }
    for (const c of node.childNodes || []) walk(c);
  };
  walk(pNode);
  return parts.join('').trim();
}

async function parseProblemSourceFile(file) {
  const filename = file.name || 'file';
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';

  if (ext === 'docx') {
    if (!window.JSZip) throw new Error('JSZip chưa sẵn sàng để đọc .docx.');
    const zip = await window.JSZip.loadAsync(file);
    const docEntry = zip.file('word/document.xml');
    if (!docEntry) throw new Error('Tệp .docx không hợp lệ.');
    const xmlText = await docEntry.async('string');
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const body = doc.getElementsByTagNameNS('*', 'body')[0] || doc.documentElement;
    const lines = [];
    for (const child of body.childNodes || []) {
      if (child.localName === 'p') {
        const t = extractXmlParaText(child);
        if (t) lines.push(t);
      } else if (child.localName === 'tbl') {
        const rows = [];
        for (const tr of child.childNodes || []) {
          if (tr.localName !== 'tr') continue;
          const cells = [];
          for (const tc of tr.childNodes || []) {
            if (tc.localName !== 'tc') continue;
            const ps = [];
            for (const p of tc.childNodes || []) {
              if (p.localName === 'p') {
                const pt = extractXmlParaText(p);
                if (pt) ps.push(pt);
              }
            }
            cells.push(ps.join(' / '));
          }
          if (cells.some(Boolean)) rows.push(cells.join(' | '));
        }
        if (rows.length) lines.push('[BẢNG TRONG ĐỀ]\n' + rows.join('\n'));
      }
    }
    return { kind: 'text', filename, extractedText: lines.join('\n\n').trim() };
  }

  if (['txt', 'md', 'tex', 'cpp', 'py', 'pas'].includes(ext)) {
    return { kind: 'text', filename, extractedText: await file.text() };
  }

  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    const base64Data = await fileToBase64(file);
    const mimeType = file.type || (ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`);
    return { kind: 'media', filename, mimeType, base64Data, sizeBytes: file.size };
  }

  if (ext === 'pdf') {
    const base64Data = await fileToBase64(file);
    return { kind: 'media', filename, mimeType: 'application/pdf', base64Data, sizeBytes: file.size };
  }

  throw new Error(`Định dạng .${ext} chưa được hỗ trợ.`);
}

// ============================================================================
// SECTION 4: PYTHON SOURCE NORMALIZER & PYODIDE VIRTUAL FILE + STDIN ENGINE
// ============================================================================
export function normalizePythonSource(rawCode) {
  let code = String(rawCode || '').replace(/\r\n/g, '\n');
  if (!code.includes('\\n') && !code.includes('\\t')) return code;

  let out = '';
  let quote = null;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < code.length) {
        out += code[i + 1];
        i++;
        continue;
      }
      if (quote.length === 3) {
        if (code.slice(i, i + 3) === quote) {
          out += quote.slice(1);
          i += 2;
          quote = null;
        }
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }

    if (ch === '#') {
      const rest = code.slice(i);
      const realNl = rest.indexOf('\n');
      const litNl = rest.indexOf('\\n');
      if (litNl !== -1 && (realNl === -1 || litNl < realNl)) {
        out += rest.slice(0, litNl) + '\n';
        i += litNl + 1;
        continue;
      }
    }

    if (code.slice(i, i + 3) === "'''" || code.slice(i, i + 3) === '"""') {
      quote = code.slice(i, i + 3);
      out += quote;
      i += 2;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      out += ch;
      continue;
    }

    if (ch === '\\') {
      const next = code[i + 1];
      if (next === 'n') { out += '\n'; i++; continue; }
      if (next === 't') { out += '\t'; i++; continue; }
      if (next === 'r') { i++; continue; }
    }
    out += ch;
  }
  return out;
}

function cleanPyodideError(err) {
  const msg = String(err?.message || err || 'Lỗi Python');
  const lines = msg.split('\n').map((l) => l.trimEnd());
  // Keep only frames from <solution.py> or <generator.py> and the final exception line
  const relevant = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('<solution.py>') || lines[i].includes('<generator.py>') || /^[A-Za-z0-9_]+Error:|Exception:/.test(lines[i].trim())) {
      relevant.push(lines[i]);
      if (lines[i + 1] && !lines[i + 1].includes('_pyodide')) relevant.push(lines[i + 1]);
    }
  }
  return relevant.length ? relevant.join('\n') : lines.slice(-3).join('\n');
}

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
let pyodideInstance = null;
let pyodideLoadingPromise = null;

function loadExternalScript(src) {
  return new Promise((resolve, reject) => {
    if (typeof window.loadPyodide === 'function') return resolve();
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Không thể tải Pyodide.')));
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Không tải được Pyodide từ CDN. Kiểm tra mạng Internet.'));
    document.head.appendChild(s);
  });
}

export async function ensurePyodide(onStatus = () => {}) {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoadingPromise) return pyodideLoadingPromise;

  pyodideLoadingPromise = (async () => {
    onStatus('Đang tải bộ chạy Python (Pyodide) lần đầu (~3–5 giây)...');
    await loadExternalScript(`${PYODIDE_INDEX_URL}pyodide.js`);
    pyodideInstance = await window.loadPyodide({ indexURL: PYODIDE_INDEX_URL });

    // Install universal runner supporting BOTH stdin/stdout AND .INP/.OUT virtual files!
    await pyodideInstance.runPythonAsync(String.raw`
import io, os, re, sys, random, math, string, itertools, collections, bisect, heapq, inspect, time

def _ct_run_solution(sol_code: str, inp_text: str, default_code: str = "BAI1"):
    # Pre-stage referenced .inp/.in files AND <THEMIS_CODE>.INP in MEMFS so file-based solutions never fail!
    inp_files = set(re.findall(r'[\x22\x27]([A-Za-z0-9_.-]+\.(?:inp|in))[\x22\x27]', sol_code, flags=re.IGNORECASE))
    out_files = list(dict.fromkeys(re.findall(r'[\x22\x27]([A-Za-z0-9_.-]+\.out)[\x22\x27]', sol_code, flags=re.IGNORECASE)))
    if default_code:
        inp_files.add(f"{default_code}.INP")
        if f"{default_code}.OUT" not in out_files:
            out_files.append(f"{default_code}.OUT")

    for fn in inp_files:
        for variant in {fn, fn.upper(), fn.lower()}:
            with open(variant, "w", encoding="utf-8") as f:
                f.write(inp_text)
    for fn in out_files:
        for variant in {fn, fn.upper(), fn.lower()}:
            if os.path.exists(variant):
                os.remove(variant)

    old_stdin, old_stdout = sys.stdin, sys.stdout
    in_buf = io.StringIO(inp_text)
    out_buf = io.StringIO()
    sys.stdin = in_buf
    sys.stdout = out_buf
    ns = {"__name__": "__main__"}
    t0 = time.perf_counter()
    try:
        exec(compile(sol_code, "<solution.py>", "exec"), ns)
    except SystemExit:
        pass
    finally:
        if sys.stdout is not out_buf and sys.stdout is not old_stdout:
            try:
                sys.stdout.flush()
                sys.stdout.close()
            except Exception:
                pass
        if sys.stdin is not in_buf and sys.stdin is not old_stdin:
            try:
                sys.stdin.close()
            except Exception:
                pass
        sys.stdin, sys.stdout = old_stdin, old_stdout
    elapsed = round((time.perf_counter() - t0) * 1000, 1)

    result_out = out_buf.getvalue()
    if not result_out.strip() and out_files:
        for fn in out_files:
            for variant in (fn, fn.upper(), fn.lower()):
                if os.path.exists(variant):
                    with open(variant, "r", encoding="utf-8") as f:
                        txt = f.read()
                    if txt.strip():
                        result_out = txt
                        break
            if result_out.strip():
                break
    return result_out, elapsed

def _ct_call_generator(gen_ns, ctype, params, local_idx, seed):
    fn = gen_ns["generate_input"]
    rng = random.Random(seed)
    random.seed(seed)
    sig = inspect.signature(fn)
    n_params = len(sig.parameters)
    has_varargs = any(p.kind == inspect.Parameter.VAR_POSITIONAL for p in sig.parameters.values())
    if has_varargs or n_params >= 4:
        res = fn(ctype, params, local_idx, rng)
    elif n_params == 3:
        res = fn(ctype, params, local_idx)
    elif n_params == 2:
        res = fn(ctype, params)
    elif n_params == 1:
        res = fn(ctype)
    else:
        res = fn()
    if isinstance(res, (list, tuple)):
        res = "\n".join(map(str, res))
    else:
        res = str(res)
    if not res.endswith("\n"):
        res += "\n"
    return res
`);
    return pyodideInstance;
  })();

  try {
    return await pyodideLoadingPromise;
  } catch (err) {
    pyodideLoadingPromise = null;
    throw err;
  }
}

export async function generateTestSuiteInBrowser({ problem, testPlan, generatorScript, onStatus = () => {} }) {
  if (!window.JSZip) throw new Error('Thư viện JSZip chưa sẵn sàng.');
  if (!testPlan?.length) throw new Error('Bảng mô tả Test Case đang trống.');
  if (!generatorScript?.trim()) throw new Error('Chưa có script Python sinh Input.');

  const solPy = normalizePythonSource(problem.solutionCodePy || '').trim();
  const cleanGenScript = normalizePythonSource(generatorScript);
  if (!solPy) {
    throw new Error('Bài toán chưa có lời giải Python 3 tham chiếu (hãy mở mục Lời giải tham chiếu ở Bước 1 để kiểm tra).');
  }

  const py = await ensurePyodide(onStatus);
  const vnojCode = normalizeVnojCode(problem.code || 'thptdd_bai1');
  const themisCode = toThemisCode(vnojCode);
  const samples = extractSamplesFromVnojMarkdown(problem.content || '');

  onStatus('Đang kiểm tra script sinh dữ liệu đầu vào...');
  py.globals.set('_ct_gen_code', cleanGenScript);
  try {
    await py.runPythonAsync(`
_ct_gen_ns = {
    "random": random, "math": math, "string": string,
    "itertools": itertools, "collections": collections,
    "bisect": bisect, "heapq": heapq
}
exec(compile(_ct_gen_code, "<generator.py>", "exec"), _ct_gen_ns)
if "generate_input" not in _ct_gen_ns:
    raise RuntimeError("Script sinh test thiếu hàm def generate_input(case_type, params, index_in_row, rng)")
`);
  } catch (err) {
    throw new Error(`Lỗi trong Script sinh test:\n${cleanPyodideError(err)}`);
  }

  const cases = [];
  let globalIdx = 0;
  let maxTimeMs = 0;
  const totalExpected = testPlan.reduce((s, r) => s + Math.max(1, Number(r.count) || 1), 0);

  for (let rowIdx = 0; rowIdx < testPlan.length; rowIdx++) {
    const row = testPlan[rowIdx];
    const count = Math.max(1, Math.min(50, Number(row.count) || 1));
    const ctype = String(row.type || 'random').trim();
    const params = String(row.params || row.description || '').trim();
    const group = String(row.group || 'Subtask 1').trim() || 'Subtask 1';
    const points = Number(row.points) || 0;
    const desc = String(row.description || '').trim();

    for (let li = 0; li < count; li++) {
      globalIdx++;
      onStatus(`Đang sinh & chạy Test ${globalIdx}/${totalExpected} (${group})...`);
      await new Promise((r) => setTimeout(r, 0));

      let inputText = '';
      if (ctype.toLowerCase() === 'sample' && li < samples.length) {
        inputText = String(samples[li].input || '').trim() + '\n';
      } else {
        py.globals.set('_ct_arg_type', ctype);
        py.globals.set('_ct_arg_params', params);
        py.globals.set('_ct_arg_li', li);
        py.globals.set('_ct_arg_seed', 202600 + globalIdx * 997 + rowIdx * 31);
        try {
          inputText = String(
            await py.runPythonAsync('_ct_call_generator(_ct_gen_ns, _ct_arg_type, _ct_arg_params, _ct_arg_li, _ct_arg_seed)')
          );
        } catch (err) {
          throw new Error(`Lỗi khi sinh Input Test ${globalIdx} (${group}):\n${cleanPyodideError(err)}`);
        }
      }

      py.globals.set('_ct_sol_code', solPy);
      py.globals.set('_ct_inp_text', inputText);
      py.globals.set('_ct_themis_code', themisCode);
      let outputText = '';
      let ms = 0;
      try {
        const outProxy = await py.runPythonAsync('_ct_run_solution(_ct_sol_code, _ct_inp_text, _ct_themis_code)');
        [outputText, ms] = outProxy.toJs();
        outProxy.destroy();
      } catch (err) {
        throw new Error(`Lỗi khi chạy lời giải Python ở Test ${globalIdx}:\n${cleanPyodideError(err)}`);
      }

      outputText = String(outputText || '');
      if (outputText && !outputText.endsWith('\n')) outputText += '\n';
      maxTimeMs = Math.max(maxTimeMs, ms);

      cases.push({
        index: globalIdx,
        group,
        groupPoints: points,
        type: ctype,
        description: desc,
        inputText,
        outputText,
        inputBytes: new Blob([inputText]).size,
        outputBytes: new Blob([outputText]).size,
        timeMs: ms,
        inputPreview: inputText.slice(0, 400) + (inputText.length > 400 ? '...' : ''),
        outputPreview: outputText.slice(0, 260) + (outputText.length > 260 ? '...' : '')
      });
    }
  }

  onStatus('Đang đóng gói tệp .ZIP chuẩn Themis và VNOJ...');
  const padW = cases.length >= 100 ? 3 : 2;
  const statementMd = (problem.content || '').trim() + '\n';

  // 1. Themis ZIP (strips thptdd_ prefix -> e.g. CHUVI/Test01/CHUVI.INP & CHUVI.OUT)
  const zThemis = new window.JSZip();
  const themisRoot = zThemis.folder(themisCode);
  for (const c of cases) {
    const tFolder = themisRoot.folder(`Test${String(c.index).padStart(padW, '0')}`);
    tFolder.file(`${themisCode}.INP`, c.inputText);
    tFolder.file(`${themisCode}.OUT`, c.outputText);
  }
  const themisBlob = await zThemis.generateAsync({ type: 'blob' });

  // 2. VNOJ ZIP (keeps thptdd_... -> init.yml + statement.md + thptdd_..._tests.zip + tests/*.in/*.out)
  const groupOrder = [];
  const groupMap = new Map();
  for (const c of cases) {
    if (!groupMap.has(c.group)) {
      groupOrder.push(c.group);
      groupMap.set(c.group, { points: c.groupPoints, items: [] });
    } else if (c.groupPoints > 0 && groupMap.get(c.group).points === 0) {
      groupMap.get(c.group).points = c.groupPoints;
    }
    groupMap.get(c.group).items.push(c);
  }

  const zInner = new window.JSZip();
  const zVnoj = new window.JSZip();
  const testsFolder = zVnoj.folder('tests');
  const ymlLines = [`archive: ${vnojCode}_tests.zip`, 'test_cases:'];

  groupOrder.forEach((gName, gi) => {
    const g = groupMap.get(gName);
    const pts = Number.isInteger(g.points) ? g.points : Number((g.points || 10).toFixed(2));
    ymlLines.push(`  # ${gName}`);
    ymlLines.push(`  - points: ${pts}`);
    ymlLines.push('    batched:');
    g.items.forEach((c, li) => {
      const inFn = `${vnojCode}_s${gi + 1}_${String(li + 1).padStart(2, '0')}.in`;
      const outFn = `${vnojCode}_s${gi + 1}_${String(li + 1).padStart(2, '0')}.out`;
      zInner.file(inFn, c.inputText);
      zInner.file(outFn, c.outputText);
      testsFolder.file(inFn, c.inputText);
      testsFolder.file(outFn, c.outputText);
      ymlLines.push(`      - {in: ${inFn}, out: ${outFn}}`);
    });
  });

  const initYmlText = ymlLines.join('\n') + '\n';
  const innerBytes = await zInner.generateAsync({ type: 'uint8array' });
  zVnoj.file('init.yml', initYmlText);
  zVnoj.file('statement.md', statementMd);
  zVnoj.file(`${vnojCode}_tests.zip`, innerBytes);
  const vnojBlob = await zVnoj.generateAsync({ type: 'blob' });

  return {
    vnojCode,
    themisCode,
    totalCases: cases.length,
    maxTimeMs,
    initYmlText,
    statementMd,
    themisBlob,
    vnojBlob,
    themisZipName: `${themisCode}_Themis.zip`,
    vnojZipName: `${vnojCode}_VNOJ.zip`,
    cases: cases.map(({ inputText, outputText, ...meta }) => meta)
  };
}

// ============================================================================
// SECTION 5: AI CLIENT WITH CONSTRAINED RESPONSE SCHEMA & QUOTE/LATEX REPAIR
// ============================================================================
export const MODEL_PRESETS = {
  gemini: [
    { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Nhanh, chuẩn nhất, đọc Ảnh/PDF)' },
    { value: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (Siêu nhanh)' },
    { value: 'gemini-2.0-flash', label: 'gemini-2.0-flash (Ổn định)' },
    { value: 'gemini-2.5-pro', label: 'gemini-2.5-pro (Suy luận sâu)' }
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini (Nhanh, tiết kiệm)' },
    { value: 'gpt-4o', label: 'gpt-4o (Chất lượng cao)' },
    { value: 'o3-mini', label: 'o3-mini (Thuật toán mạnh)' }
  ],
  custom: [
    { value: 'deepseek-chat', label: 'deepseek-chat' },
    { value: 'deepseek-reasoner', label: 'deepseek-reasoner' },
    { value: 'llama-3.3-70b-versatile', label: 'llama-3.3-70b-versatile (Groq)' }
  ]
};

// Official Gemini Constrained Decoding Schemas -> Eliminates malformed JSON at server level!
const SCHEMA_NORMALIZE_PROBLEM = {
  type: 'OBJECT',
  properties: {
    code: { type: 'STRING' },
    title: { type: 'STRING' },
    categories: { type: 'STRING' },
    content: { type: 'STRING' },
    solutionCodePy: { type: 'STRING' },
    solutionCodeCpp: { type: 'STRING' }
  },
  required: ['code', 'title', 'categories', 'content', 'solutionCodePy', 'solutionCodeCpp']
};

const SCHEMA_TEST_PLAN = {
  type: 'OBJECT',
  properties: {
    notes: { type: 'STRING' },
    testPlan: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          group: { type: 'STRING' },
          points: { type: 'NUMBER' },
          type: { type: 'STRING' },
          count: { type: 'INTEGER' },
          description: { type: 'STRING' }
        },
        required: ['group', 'points', 'type', 'count', 'description']
      }
    }
  },
  required: ['notes', 'testPlan']
};

const SCHEMA_SUBMISSION_REVIEW = {
  type: 'OBJECT',
  properties: {
    score: { type: 'NUMBER' },
    level: { type: 'STRING' },
    approach: { type: 'STRING' },
    estimatedSubtasks: { type: 'STRING' },
    timeComplexity: { type: 'STRING' },
    spaceComplexity: { type: 'STRING' },
    errors: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: { type: 'STRING' },
          detail: { type: 'STRING' }
        },
        required: ['type', 'detail']
      }
    },
    codeQuality: { type: 'STRING' },
    studentFeedback: { type: 'STRING' }
  },
  required: ['score', 'level', 'approach', 'estimatedSubtasks', 'timeComplexity', 'spaceComplexity', 'errors', 'codeQuality', 'studentFeedback']
};

const LATEX_T_CMDS = /^(times|text|textbf|textit|texttt|to\b|top\b|tau\b|theta\b|tilde|triangle|tan\b)/;
const LATEX_N_CMDS = /^(neq\b|ne\b|notin\b|nabla\b|nu\b|newline\b|neg\b)/;
const LATEX_R_CMDS = /^(rightarrow\b|Rightarrow\b|right\b|rho\b|rfloor\b|rceil\b|rangle\b)/;

/**
 * Repairs invalid JSON from non-schema models:
 * 1. Fixes unescaped inner quotes like "Sử dụng toán tử "+" để tính" via structural lookahead!
 * 2. Fixes unescaped LaTeX backslashes (\le, \ge, \cdot, \%, \frac, \times...).
 * 3. Fixes raw unescaped newlines/tabs and trailing commas.
 */
export function repairJsonString(input) {
  const s = String(input || '').trim();
  let out = '';
  let inString = false;
  const stack = []; // 'OBJ_KEY' | 'OBJ_VAL' | 'ARR_VAL'

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (!inString) {
      if (ch === '{') stack.push('OBJ_KEY');
      else if (ch === '}' || ch === ']') stack.pop();
      else if (ch === '[') stack.push('ARR_VAL');
      else if (ch === ':' && stack[stack.length - 1] === 'OBJ_KEY') stack[stack.length - 1] = 'OBJ_VAL';
      else if (ch === ',' && stack[stack.length - 1] === 'OBJ_VAL') stack[stack.length - 1] = 'OBJ_KEY';
      else if (ch === '"') inString = true;
      out += ch;
      continue;
    }

    // Inside string: context-aware check whether '"' closes the JSON string or is an unescaped inner quote
    if (ch === '"') {
      const restTrim = s.slice(i + 1).replace(/^[ \t\r\n]+/, '');
      const nextNonWs = restTrim[0];
      const ctx = stack[stack.length - 1];
      let isClosing = false;

      if (nextNonWs === undefined) {
        isClosing = true;
      } else if (ctx === 'OBJ_KEY') {
        isClosing = nextNonWs === ':';
      } else if (ctx === 'OBJ_VAL') {
        if (nextNonWs === '}') isClosing = /^\}\s*(?:[,}\]]|$)/.test(restTrim);
        else if (nextNonWs === ',') isClosing = /^,\s*(?:"[A-Za-z0-9_]{1,64}"\s*:|\})/.test(restTrim);
      } else if (ctx === 'ARR_VAL') {
        if (nextNonWs === ']') isClosing = /^\]\s*(?:[,}\]]|$)/.test(restTrim);
        else if (nextNonWs === ',') isClosing = /^,\s*(?:["{\[\-\d]|true\b|false\b|null\b|\])/.test(restTrim);
      }

      if (isClosing) {
        inString = false;
        out += '"';
      } else {
        out += '\\"';
      }
      continue;
    }

    if (ch === '\\') {
      const next = s[i + 1];
      if (next === undefined) { out += '\\\\'; continue; }
      if (next === '"' || next === '\\' || next === '/') { out += '\\' + next; i++; continue; }
      if (next === 'u') {
        const hex = s.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) { out += '\\u' + hex; i += 5; }
        else { out += '\\\\u'; i++; }
        continue;
      }
      const rest = s.slice(i + 1);
      if ((next === 'f' || next === 'b') && /^[fb][a-zA-Z]/.test(rest)) { out += '\\\\' + next; i++; continue; }
      if (next === 't' && LATEX_T_CMDS.test(rest)) { out += '\\\\t'; i++; continue; }
      if (next === 'n' && LATEX_N_CMDS.test(rest)) { out += '\\\\n'; i++; continue; }
      if (next === 'r' && LATEX_R_CMDS.test(rest)) { out += '\\\\r'; i++; continue; }
      if (next === 'n' || next === 'r' || next === 't' || next === 'b' || next === 'f') { out += '\\' + next; i++; continue; }

      out += '\\\\' + next;
      i++;
      continue;
    }

    const code = ch.charCodeAt(0);
    if (ch === '\n') out += '\\n';
    else if (ch === '\r') { if (s[i + 1] !== '\n') out += '\\r'; }
    else if (ch === '\t') out += '\\t';
    else if (code >= 0x20) out += ch;
  }

  // Strip trailing commas outside strings
  let clean = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (inStr) {
      clean += ch;
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; clean += ch; continue; }
    if (ch === ',') {
      let j = i + 1;
      while (j < out.length && /\s/.test(out[j])) j++;
      if (out[j] === '}' || out[j] === ']') continue;
    }
    clean += ch;
  }
  return clean;
}

export function extractJsonFromText(rawText) {
  if (!rawText || typeof rawText !== 'string') throw new Error('Phản hồi từ AI trống.');
  let cleaned = rawText.trim();

  // Only strip outer fence if response starts with ``` (NEVER match inner ``` of Sample Input!)
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?\s*```\s*$/i, '').trim();
  }

  try { return JSON.parse(cleaned); } catch (_) {}
  try { return JSON.parse(repairJsonString(cleaned)); } catch (_) {}

  const firstObj = cleaned.indexOf('{');
  const lastObj = cleaned.lastIndexOf('}');
  if (firstObj !== -1 && lastObj > firstObj) {
    const sliced = cleaned.slice(firstObj, lastObj + 1);
    try { return JSON.parse(sliced); } catch (_) {}
    try { return JSON.parse(repairJsonString(sliced)); } catch (e2) {
      throw new Error(`Lỗi phân tích JSON từ AI (${e2.message}). Hãy bấm thử lại.`);
    }
  }
  throw new Error('Phản hồi từ AI không chứa cấu trúc JSON hợp lệ. Hãy thử lại.');
}

function extractCodeFromMarkdown(rawText) {
  const text = String(rawText || '').trim();
  const pyMatch = text.match(/```(?:python|py)?\s*\n([\s\S]*?)```/i);
  if (pyMatch && pyMatch[1]) return pyMatch[1].trim();
  return text.replace(/^```[\w-]*\s*/, '').replace(/\s*```$/, '').trim();
}

function formatApiError(status, bodyText, provider) {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText);
    detail = parsed?.error?.message || parsed?.message || '';
  } catch {
    detail = (bodyText || '').slice(0, 200);
  }
  if (status === 401 || status === 403) return `API Key không hợp lệ (${status}). Vui lòng kiểm tra trong mục Cài đặt.`;
  if (status === 404) return `Không tìm thấy model (${status}). Kiểm tra tên Model trong Cài đặt.`;
  if (status === 429) return `Vượt giới hạn tốc độ API (429). Đợi vài giây hoặc chọn gemini-2.5-flash-lite.`;
  return `Lỗi kết nối ${provider.toUpperCase()} (${status}): ${detail || 'Không xác định'}`;
}

async function callAI({
  settings,
  systemPrompt,
  userPrompt,
  mediaAttachment = null,
  mediaAttachments = [],
  expectJson = true,
  responseSchema = null,
  temperature = 0.2,
  thinkingBudget = 0,
  maxOutputTokens = 8192,
  signal = null
}) {
  const provider = settings?.provider || 'gemini';
  const apiKey = (settings?.apiKey || '').trim();
  const model = (settings?.model || '').trim();

  if (!apiKey) throw new Error('Chưa có API Key. Hãy bấm nút "CÀI ĐẶT" ở góc trên để nhập API Key.');
  if (!model) throw new Error('Chưa chọn Model AI trong phần Cài đặt.');

  const mediaList = [
    ...(Array.isArray(mediaAttachments) ? mediaAttachments : []),
    ...(mediaAttachment ? [mediaAttachment] : [])
  ].filter((m) => m?.base64Data);

  const invokeGemini = async (useSchema = true, useThinking = true, tokenLimit = maxOutputTokens, extraUserSuffix = '', tempOverride = null) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const userParts = mediaList.map((m) => ({
      inlineData: { mimeType: m.mimeType, data: m.base64Data }
    }));
    userParts.push({ text: extraUserSuffix ? `${userPrompt}\n\n${extraUserSuffix}` : userPrompt });

    const generationConfig = {
      temperature: tempOverride !== null ? tempOverride : temperature,
      maxOutputTokens: tokenLimit,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      ...(expectJson && useSchema && responseSchema ? { responseSchema } : {})
    };
    if (useThinking && thinkingBudget !== null && /^gemini-2\.5-flash/i.test(model)) {
      generationConfig.thinkingConfig = { thinkingBudget };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: userParts }],
        generationConfig
      }),
      signal
    });

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 400 && useThinking && /thinking/i.test(errText)) {
        return invokeGemini(useSchema, false, tokenLimit, extraUserSuffix, tempOverride);
      }
      if (res.status === 400 && useSchema && responseSchema && /schema|response_schema/i.test(errText)) {
        return invokeGemini(false, useThinking, tokenLimit, extraUserSuffix, tempOverride);
      }
      const err = new Error(formatApiError(res.status, errText, 'gemini'));
      err.httpStatus = res.status;
      throw err;
    }

    const data = await res.json();
    const finishReason = data?.candidates?.[0]?.finishReason || '';
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
    if (!text) {
      const emptyErr = new Error(
        finishReason === 'MAX_TOKENS'
          ? 'AI thiếu token đầu ra (MAX_TOKENS). Hãy bấm nút "↻ Chấm lại" ở bài này.'
          : finishReason === 'RECITATION'
          ? 'AI kích hoạt bộ lọc chống sao chép nguyên văn (RECITATION). Hãy nhập thêm 1 dòng vào "Ghi chú thêm" (VD: "Viết lại đề theo ngữ cảnh mới") rồi thử lại.'
          : `AI không trả về nội dung (${finishReason || 'EMPTY'}).`
      );
      if (finishReason === 'MAX_TOKENS') emptyErr.isMaxTokens = true;
      if (finishReason === 'RECITATION') emptyErr.isRecitation = true;
      throw emptyErr;
    }
    if (!expectJson) return text;
    try {
      return extractJsonFromText(text);
    } catch (parseErr) {
      if (finishReason === 'MAX_TOKENS') {
        const tokErr = new Error('AI bị thiếu token làm cụt kết quả (MAX_TOKENS). Hãy bấm nút "↻ Chấm lại" ở bài này.');
        tokErr.isMaxTokens = true;
        throw tokErr;
      }
      throw parseErr;
    }
  };

  const invokeOpenAI = async () => {
    if (mediaList.some((m) => m.mimeType === 'application/pdf')) {
      throw new Error('Đọc trực tiếp tệp PDF chỉ hỗ trợ với Google Gemini API. Với OpenAI, hãy dùng ảnh hoặc .docx.');
    }
    const baseUrl = provider === 'custom' ? (settings.customBaseUrl || '').replace(/\/+$/, '') : 'https://api.openai.com/v1';
    if (!baseUrl) throw new Error('Vui lòng nhập Endpoint Base URL.');
    const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
    const isReasoning = /^o[134]/i.test(model);

    const userContent = mediaList.length
      ? [
          { type: 'text', text: userPrompt },
          ...mediaList.map((m) => ({ type: 'image_url', image_url: { url: `data:${m.mimeType};base64,${m.base64Data}` } }))
        ]
      : userPrompt;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent }
        ],
        ...(isReasoning ? {} : { temperature }),
        ...(expectJson && !isReasoning ? { response_format: { type: 'json_object' } } : {})
      }),
      signal
    });

    if (!res.ok) {
      const err = new Error(formatApiError(res.status, await res.text(), provider));
      err.httpStatus = res.status;
      throw err;
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    if (!text) throw new Error('API không trả về nội dung.');
    return expectJson ? extractJsonFromText(text) : text;
  };

  try {
    return provider === 'gemini' ? await invokeGemini(true, true, maxOutputTokens) : await invokeOpenAI();
  } catch (err) {
    if (err.name === 'AbortError' || [401, 403, 404].includes(err.httpStatus)) throw err;
    if (err.isRecitation && provider === 'gemini') {
      return await invokeGemini(
        true,
        false,
        maxOutputTokens,
        '[LƯU Ý BẮT BUỘC: Diễn đạt lại toàn bộ đề bài bằng lời văn tiếng Việt hoàn toàn mới, ngắn gọn theo phong cách VNOJ; KHÔNG sao chép nguyên văn câu chữ từ ảnh/tài liệu gốc. Giữ nguyên 100% yêu cầu toán học, giới hạn dữ liệu và bảng ví dụ Input/Output.]',
        0.65
      );
    }
    if (err.isMaxTokens && provider === 'gemini') {
      return await invokeGemini(true, false, Math.min(16384, maxOutputTokens * 2));
    }
    if (expectJson && /JSON/i.test(err.message)) {
      return provider === 'gemini' ? await invokeGemini(true, false, Math.min(16384, maxOutputTokens * 2)) : await invokeOpenAI();
    }
    throw err;
  }
}

async function testConnection(settings) {
  const text = await callAI({
    settings,
    systemPrompt: 'Trả lời ngắn gọn: OK.',
    userPrompt: 'Ping',
    expectJson: false,
    temperature: 0,
    thinkingBudget: 0,
    maxOutputTokens: 32
  });
  return { ok: true, reply: text.trim().slice(0, 60) };
}

async function normalizeProblemToVnojWithAI(params, settings) {
  const systemPrompt = `Bạn là chuyên gia biên tập đề bài chuẩn VNOJ / DMOJ.
Nhiệm vụ: Đọc hiểu đề gốc (văn bản / Word / ảnh / PDF) hoặc phát triển từ ý tưởng, DIỄN ĐẠT LẠI thành đề bài mới gọn gàng chuẩn VNOJ (KHÔNG chép nguyên văn câu chữ từ ảnh/tài liệu gốc để tránh lỗi bản quyền RECITATION, nhưng giữ đúng 100% yêu cầu toán học, giới hạn và ví dụ Input/Output) kèm lời giải tham chiếu.

QUY TẮC BẮT BUỘC:
1. "code": bắt đầu bằng "thptdd_" viết thường liền không dấu (VD: "thptdd_chuvi", "thptdd_tramsac").
2. "title": Tên bài toán tiếng Việt rõ ràng.
3. "categories": Dạng bài tập; nếu nhiều dạng thì ngăn cách bằng " | " (VD: "Cơ bản | Hình học").
4. "content": Toàn bộ nội dung bài toán nằm chung trong MỘT chuỗi Markdown duy nhất, dùng dấu ngã ~...~ bao quanh mọi con số, biến số và công thức LaTeX (KHÔNG dùng $...$, bỏ yêu cầu đọc file .INP/.OUT cũ của đề gốc để chuyển sang đọc chuẩn Input/Output của VNOJ), theo ĐÚNG cấu trúc mẫu sau:

Cho ~2~ số nguyên ~A~ và ~B~. Hãy tính ~A + B~.

## Input

Gồm ~1~ dòng chứa ~2~ số nguyên ~A~ và ~B~ ~(1 \\le A, B \\le 1000)~, cách bởi ~1~ dấu cách.

## Output

Ghi ra tổng ~A + B~.

## Sample Input 
\`\`\`
3 4
\`\`\`

## Sample Output 
\`\`\`
7
\`\`\`

## Subtask
- ~30\\%~ số test có ~A \\le 100~
- ~30\\%~ số test tiếp theo có ~A \\le 500~
- ~40\\%~ số test còn lại không có điều kiện gì thêm

## Note

Gợi ý: ...

5. "solutionCodePy": Code Python 3 đọc từ sys.stdin.read() và in ra print() (KHÔNG mở file .INP/.OUT), đúng 100% với mọi Sample.
6. "solutionCodeCpp": Code C++17 đọc cin ghi cout tương ứng.`;

  const userPrompt = `Nguồn đề bài / Ý tưởng:
${params.rawInput || '(Hãy đọc hiểu đề bài trong tệp ảnh / PDF đính kèm và biên tập, diễn đạt lại bằng lời văn mới chuẩn VNOJ — giữ chính xác mọi công thức, giới hạn và số liệu ví dụ Input/Output)'}
${params.extraNotes ? `\nGhi chú thêm: ${params.extraNotes}` : ''}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    mediaAttachment: params.mediaAttachment || null,
    expectJson: true,
    responseSchema: SCHEMA_NORMALIZE_PROBLEM,
    temperature: params.mediaAttachment ? 0.35 : 0.25,
    thinkingBudget: 512,
    maxOutputTokens: 8192
  });

  if (!result || !result.content) {
    throw new Error('AI chưa trả về đủ nội dung chuẩn hóa. Hãy thử lại.');
  }

  let cleanContent = String(result.content || '').replace(/\r\n/g, '\n').trim();
  if (!cleanContent.includes('\n') && cleanContent.includes('\\n')) {
    cleanContent = cleanContent.replace(/\\n(?!(?:eq\b|e\b|otin\b|abla\b|u\b|ewline\b|eg\b))/g, '\n');
  }

  return {
    code: normalizeVnojCode(result.code || 'thptdd_bai1'),
    title: String(result.title || 'Bài toán mới').trim(),
    categories: Array.isArray(result.categories) ? result.categories.join(' | ') : String(result.categories || 'Cơ bản').trim(),
    content: cleanContent,
    solutionCodePy: normalizePythonSource(String(result.solutionCodePy || '').trim()),
    solutionCodeCpp: normalizePythonSource(String(result.solutionCodeCpp || '').trim())
  };
}

async function proposeTestPlanWithAI(problem, settings) {
  const systemPrompt = `Bạn là chuyên gia thiết kế bộ test chấm thi VNOJ & Themis.
Dựa trên đề bài (mục ## Input, ## Sample Input và tỉ lệ % ở mục ## Subtask), hãy lập BẢNG MÔ TẢ CÁC TEST CASE gọn nhẹ có TỔNG SỐ TEST KHOẢNG 10 TEST (chia khớp tỉ lệ % các Subtask, tổng điểm = 100).
Trường "type" chỉ chọn 1 trong: "sample", "edge_min", "edge_special", "random", "anti_greedy", "max_constraint".`;

  const userPrompt = `Bài: ${problem.code} — ${problem.title}\nDạng: ${problem.categories}\n\nNội dung đề:\n${problem.content}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: true,
    responseSchema: SCHEMA_TEST_PLAN,
    temperature: 0.25,
    thinkingBudget: 0,
    maxOutputTokens: 3072
  });

  if (!result || !Array.isArray(result.testPlan) || !result.testPlan.length) {
    throw new Error('AI chưa trả về bảng mô tả test hợp lệ.');
  }

  return {
    notes: result.notes || '',
    testPlan: result.testPlan.map((row) => ({
      group: String(row.group || 'Subtask 1').trim(),
      points: Number(row.points) || 0,
      type: String(row.type || 'random').trim(),
      count: Math.max(1, Math.min(50, Number(row.count) || 1)),
      params: String(row.description || '').trim(),
      description: String(row.description || '').trim()
    }))
  };
}

async function generateTestScriptWithAI(problem, testPlan, settings) {
  const systemPrompt = `Bạn là kỹ sư viết Python Test Generator cho VNOJ & Themis.
Viết MỘT script Python 3 chuẩn (chỉ dùng stdlib: random, math, string...) định nghĩa ĐÚNG hàm:
def generate_input(case_type: str, params: str, index_in_row: int, rng) -> str:
- Bám sát định dạng mục ## Input và đảm bảo dữ liệu sinh ra thỏa mãn mọi điều kiện toán học/hình học của đề (ví dụ: 3 cạnh tam giác phải thỏa bất đẳng thức tam giác a + b > c!).
- Xử lý đúng giới hạn từng dòng trong testPlan (nếu đề có N lên tới 10^5..10^6 thì giới hạn N tối đa khoảng 25000 trên trình duyệt để nén ZIP nhanh).
- Chỉ trả về 1 khối \`\`\`python ... \`\`\`, kết quả hàm luôn kết thúc bằng '\\n'.`;

  const userPrompt = `Bài: ${problem.code} — ${problem.title}\n\nĐề bài:\n${problem.content}\n\nBảng Test Case:\n${JSON.stringify(testPlan, null, 2)}`;

  const rawText = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: false,
    temperature: 0.2,
    thinkingBudget: 512,
    maxOutputTokens: 6144
  });

  const code = normalizePythonSource(extractCodeFromMarkdown(rawText));
  if (!code || !code.includes('def generate_input')) {
    throw new Error('Script AI sinh ra thiếu hàm generate_input(...). Hãy bấm "AI VIẾT LẠI SCRIPT SINH".');
  }
  return code;
}

async function analyzeSubmissionWithAI(
  { problemText, problemMedia = [], referenceSolution, maxScore, feedbackStyle, submission },
  settings,
  signal = null
) {
  const styleDesc =
    feedbackStyle === 'strict'
      ? 'Khắt khe chuẩn thi HSG: soi kỹ mọi trường hợp biên, tràn số, bộ nhớ và hằng số thời gian.'
      : feedbackStyle === 'concise'
      ? 'Tối giản 2–3 gạch đầu dòng cực ngắn (≤ 60 từ).'
      : 'Chuẩn thi đấu (2–4 gạch đầu dòng, ≤ 95 từ): chỉ thẳng lỗi sai và cách tối ưu.';

  const systemPrompt = `Bạn là giám khảo chấm thi lập trình thi đấu (HSG Tin học / VNOJ). Chấm theo thang ${maxScore} điểm.
TUYỆT ĐỐI KHÔNG VIẾT VĂN VẺ, KHÔNG KHEN NGỢI SÁO RỖNG ("Bài làm tốt", "Em nắm vững...", "Hãy cố gắng..."). Đi thẳng vào kỹ thuật.
QUY TẮC BẮT BUỘC:
1. Nếu đề thi (văn bản hoặc ảnh/PDF đính kèm) có NHIỀU bài tập, tự đối chiếu tên tệp "${submission.fileName}" (mã bài: "${submission.problemKey || 'Tự nhận diện'}") để chấm ĐÚNG bài tương ứng.
2. "approach" & "estimatedSubtasks" & "codeQuality": mỗi mục chỉ 1 cụm từ / 1 câu kỹ thuật cực ngắn.
3. "errors": Mảng các lỗi còn sai (trống [] nếu hoàn toàn không có lỗi). Mỗi lỗi gồm:
   - "type": chỉ ghi nhãn ngắn ("Cú pháp", "Logic", "Thuật toán / TLE", "Tràn số / Kiểu dữ liệu", "Thiếu biên", "Đọc/Ghi file").
   - "detail": ghi thẳng "<Chỗ sai cụ thể ở biến/hàm/điều kiện nào> -> <Cách sửa trực tiếp>" (1 câu ngắn).
4. "studentFeedback": BẮT BUỘC viết bằng CÁC GẠCH ĐẦU DÒNG bắt đầu bằng "- " (ngăn cách bởi "\\n", tổng 2–4 dòng, tối đa ~95 từ), KHÔNG có câu dẫn:
   - Chỉ rõ cụ thể từng lỗi còn sai về cú pháp, logic, trường hợp biên hoặc thuật toán (bỏ qua dòng này nếu code đúng hoàn toàn).
   - Hướng dẫn trực tiếp cách sửa trong code (đổi biến nào sang long long, sửa điều kiện biên nào, đổi cấu trúc dữ liệu nào...).
   - Góp ý cụ thể để code & thuật toán chuẩn thi đấu hơn (tối ưu độ phức tạp, fast I/O ios::sync_with_stdio(false); cin.tie(nullptr);, kiểm soát kích thước mảng/bộ nhớ, tránh tràn số trung gian...).`;

  const userPrompt = `Đề bài / Đề thi:
${(problemText || '').slice(0, 12000) || '(Xem đề bài trong ảnh / tệp PDF đính kèm)'}
${referenceSolution ? `\nĐáp án / Lưu ý chấm:\n${referenceSolution.slice(0, 3000)}` : ''}
Học sinh: ${submission.studentName} | Tệp nộp: ${submission.fileName} (Mã bài: ${submission.problemKey || 'GENERAL'}, ${submission.language}) | Thang: ${maxScore} | Chế độ: ${styleDesc}

Mã nguồn:
\`\`\`
${(submission.code || '').slice(0, 14000)}
\`\`\``;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    mediaAttachments: problemMedia,
    expectJson: true,
    responseSchema: SCHEMA_SUBMISSION_REVIEW,
    temperature: 0.15,
    thinkingBudget: 0,
    maxOutputTokens: 4096,
    signal
  });

  const clampedScore = Math.max(0, Math.min(Number(maxScore) || 20, Number(result.score) || 0));
  return {
    score: Math.round(clampedScore * 10) / 10,
    level: result.level || 'Đúng một phần',
    approach: result.approach || '',
    estimatedSubtasks: result.estimatedSubtasks || '',
    timeComplexity: result.timeComplexity || '—',
    spaceComplexity: result.spaceComplexity || '—',
    errors: Array.isArray(result.errors) ? result.errors : [],
    codeQuality: result.codeQuality || '',
    studentFeedback: result.studentFeedback || ''
  };
}

async function generateClassSummaryWithAI({ sessionName, problemText, maxScore, results, similarityPairs }, settings) {
  const compactList = results
    .filter((r) => r.status === 'done' && r.analysis)
    .map((r) => ({
      hs: r.studentName,
      bai: r.fileName,
      diem: r.analysis.score,
      huong: r.analysis.approach,
      loi: (r.analysis.errors || []).map((e) => `${e.type}: ${e.detail}`)
    }));

  return callAI({
    settings,
    systemPrompt: 'Bạn là giám khảo chấm thi chuyên Tin. Viết hoàn toàn bằng các gạch đầu dòng kỹ thuật ngắn gọn, KHÔNG văn vẻ.',
    userPrompt: `Đợt chấm: ${sessionName} (Thang ${maxScore}) | Trùng lặp code: ${similarityPairs.length} cặp\nĐề: ${problemText.slice(0, 1500)}\nKết quả:\n${JSON.stringify(compactList).slice(0, 14000)}\n\nTổng hợp ngắn gọn bằng gạch đầu dòng 2 mục:\n1. **Các lỗi cú pháp, logic & thuật toán phổ biến nhất**\n2. **Hướng khắc phục & chuẩn hóa code thi đấu cần lưu ý cho lớp**`,
    expectJson: false,
    temperature: 0.25,
    thinkingBudget: 0,
    maxOutputTokens: 2048
  });
}

// ============================================================================
// SECTION 6: STRUCTURAL CODE SIMILARITY (PLAGIARISM DETECTION)
// ============================================================================
const KEYWORDS = new Set([
  'int', 'long', 'short', 'char', 'bool', 'void', 'double', 'float', 'auto', 'const', 'unsigned',
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'return',
  'struct', 'class', 'namespace', 'using', 'vector', 'string', 'pair', 'map', 'set', 'queue', 'stack',
  'cin', 'cout', 'scanf', 'printf', 'freopen', 'sort', 'max', 'min', 'true', 'false',
  'def', 'elif', 'in', 'not', 'and', 'or', 'import', 'from', 'range', 'len', 'sum', 'list', 'print', 'input', 'open',
  'program', 'var', 'begin', 'end', 'then', 'to', 'downto', 'of', 'array', 'div', 'mod', 'read', 'readln', 'write', 'writeln'
]);

function stripCommentsAndBoilerplate(code, language = '') {
  let src = String(code || '');
  if (/py/i.test(language)) {
    src = src.replace(/'''[\s\S]*?'''|"""[\s\S]*?"""/g, ' ').replace(/#[^\n]*/g, '').replace(/^\s*(import|from)\s+[^\n]+$/gm, '');
  } else if (/pas/i.test(language)) {
    src = src.replace(/\{[\s\S]*?\}|\(\*[\s\S]*?\*\)/g, ' ').replace(/\/\/[^\n]*/g, '');
  } else {
    src = src
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\/\/[^\n]*/g, '')
      .replace(/^\s*#\s*include\s*[<"][^>"]+[>"]/gm, '')
      .replace(/^\s*using\s+namespace\s+std\s*;/gm, '')
      .replace(/ios(?:_base)?::sync_with_stdio\s*\([^)]*\)\s*;/g, '')
      .replace(/cin\.tie\s*\([^)]*\)\s*;/g, '')
      .replace(/freopen\s*\([^)]*\)\s*;/g, '');
  }
  return src;
}

function tokenizeStructural(code, language = '') {
  const cleaned = stripCommentsAndBoilerplate(code, language);
  const regex = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|[A-Za-z_][A-Za-z0-9_]*|<=|>=|==|!=|\+=|-=|&&|\|\||<<|>>|[+\-*/%<>=!&|^~?:;,.()[\]{}]/g;
  return (cleaned.match(regex) || []).map((tok) => {
    if (tok[0] === '"' || tok[0] === "'") return 'STR';
    if (/^\d/.test(tok)) return 'NUM';
    if (/^[A-Za-z_]/.test(tok)) return KEYWORDS.has(tok.toLowerCase()) ? tok.toLowerCase() : 'ID';
    return tok;
  });
}

function detectSimilarSubmissions(submissions, threshold = 75) {
  const valid = (submissions || []).filter((s) => (s.code || '').trim().length > 20);
  const prep = valid.map((sub) => {
    const tokens = tokenizeStructural(sub.code, sub.language);
    const shingles = new Map();
    for (let i = 0; i <= tokens.length - 5; i++) {
      const g = tokens.slice(i, i + 5).join(' ');
      shingles.set(g, (shingles.get(g) || 0) + 1);
    }
    return { sub, tokens, shingles };
  });

  const pairs = [];
  for (let i = 0; i < prep.length; i++) {
    if (prep[i].tokens.length < 10) continue;
    for (let j = i + 1; j < prep.length; j++) {
      if (prep[j].tokens.length < 10) continue;
      const keyA = prep[i].sub.problemKey || 'GENERAL';
      const keyB = prep[j].sub.problemKey || 'GENERAL';
      if (keyA !== keyB && keyA !== 'GENERAL' && keyB !== 'GENERAL') continue;
      let totA = 0, totB = 0, inter = 0;
      for (const v of prep[i].shingles.values()) totA += v;
      for (const v of prep[j].shingles.values()) totB += v;
      if (!totA || !totB) continue;
      for (const [k, ca] of prep[i].shingles.entries()) {
        const cb = prep[j].shingles.get(k);
        if (cb) inter += Math.min(ca, cb);
      }
      const sim = Math.round(((2 * inter) / (totA + totB)) * 100);
      if (sim >= threshold) {
        pairs.push({
          idA: prep[i].sub.id,
          idB: prep[j].sub.id,
          studentA: prep[i].sub.studentName,
          studentB: prep[j].sub.studentName,
          fileA: prep[i].sub.fileName,
          fileB: prep[j].sub.fileName,
          similarity: sim
        });
      }
    }
  }
  return pairs.sort((a, b) => b.similarity - a.similarity);
}

function computeSharedLineIndices(codeA, codeB, langA = '', langB = '') {
  const norm = (line, lang) => {
    const t = tokenizeStructural(line, lang);
    return t.length >= 3 ? t.join(' ') : '';
  };
  const linesA = String(codeA || '').split('\n');
  const linesB = String(codeB || '').split('\n');
  const nA = linesA.map((l) => norm(l, langA));
  const nB = linesB.map((l) => norm(l, langB));
  const setA = new Set(nA.filter(Boolean));
  const setB = new Set(nB.filter(Boolean));
  const sharedA = new Set();
  const sharedB = new Set();
  nA.forEach((n, i) => { if (n && setB.has(n)) sharedA.add(i); });
  nB.forEach((n, i) => { if (n && setA.has(n)) sharedB.add(i); });
  return { linesA, linesB, sharedA, sharedB };
}

// ============================================================================
// SECTION 7: EXPORTERS (WORD .DOCX / ACADEMIC PDF A4 / EXCEL .XLSX / MD)
// ============================================================================
function latexToReadableText(text) {
  if (!text) return '';
  return String(text)
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/(^|[^~\\])~(?!~)([^\n~]+?)~(?!~)/g, '$1$2')
    .replace(/\$([^$\n]+?)\$/g, '$1')
    .replace(/\\%/g, '%')
    .replace(/\\le\b|\\leq\b/g, '≤')
    .replace(/\\ge\b|\\geq\b/g, '≥')
    .replace(/\\ne\b|\\neq\b/g, '≠')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\times\b/g, '×')
    .replace(/\\sum\b/g, '∑')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\dots\b|\\ldots\b/g, '…')
    .replace(/\\to\b|\\rightarrow\b/g, '→')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\{([^{}]+)\}/g, '$1')
    .trim();
}

function scoreTier(score, maxScore = 20) {
  const ratio = (Number(score) || 0) / (Number(maxScore) || 20);
  if (ratio >= 0.85) return { fill: 'ECFDF5', border: '059669', color: '065F46' };
  if (ratio >= 0.55) return { fill: 'EFF6FF', border: '2563EB', color: '1E40AF' };
  if (ratio >= 0.25) return { fill: 'FFFBEB', border: 'D97706', color: '92400E' };
  return { fill: 'FEF2F2', border: 'DC2626', color: '991B1B' };
}

function exportProblemToVnojMarkdown(p) {
  const header = `# ${p.title || 'Bài toán'}\n- Mã bài: \`${p.code || 'thptdd_'}\`\n- Dạng bài: ${p.categories || ''}\n\n`;
  downloadText(header + (p.content || '').trim() + '\n', `${slugifyFilename(p.code || p.title)}.md`, 'text/markdown;charset=utf-8');
  showToast('Đã tải tệp Markdown (.md)');
}

function printProblemToPdf(p, includeSolution = false, settings = {}) {
  const printRoot = document.getElementById('printRoot');
  if (!printRoot) return;
  const solCode = p.solutionCodeCpp || p.solutionCodePy || '';
  printRoot.innerHTML = `
    <div>
      <div class="src-header">
        <div>
          <div class="src-school">${escapeHtml(settings?.defaultSchool || 'ĐỀ BÀI TẬP TIN HỌC')}</div>
          <div class="src-doc-title">${escapeHtml(p.title || 'Bài toán')}</div>
          <div style="font-size:10pt;color:#475569;margin-top:2px;">Mã bài: <code>${escapeHtml(p.code || '')}</code>${p.categories ? `  •  Dạng: ${escapeHtml(p.categories)}` : ''}</div>
        </div>
      </div>
      <div>${markdownToSafeHtml(p.content || '')}</div>
      ${includeSolution && solCode ? `<div class="print-page-break"></div><div class="src-section-title">Lời giải tham chiếu</div><pre style="border:1px solid #cbd5e1;padding:10px;font-family:Consolas,monospace;font-size:9.5pt;white-space:pre-wrap;">${escapeHtml(solCode)}</pre>` : ''}
    </div>`;
  renderMathAndCode(printRoot);
  setTimeout(() => window.print(), 180);
}

async function exportProblemToDocx(p, includeSolution = false, settings = {}) {
  if (!window.docx) return showToast('Thư viện Word chưa sẵn sàng.');
  const fileName = `${slugifyFilename(p.code || p.title)}${includeSolution ? '_KemLoiGiai' : ''}.docx`;
  try {
    const { Document, Packer, Paragraph, TextRun, AlignmentType, PageBreak } = window.docx;
    const FONT = 'Times New Roman';
    const MONO = 'Consolas';
    const children = [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (settings?.defaultSchool || 'BÀI TẬP CHUYÊN TIN').toUpperCase(), font: FONT, size: 22, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 40 }, children: [new TextRun({ text: (p.title || 'BÀI TOÁN').toUpperCase(), font: FONT, size: 30, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 180 }, children: [new TextRun({ text: `Mã bài: ${p.code || ''}${p.categories ? `   |   Dạng bài: ${p.categories}` : ''}`, font: FONT, size: 21, italics: true })] })
    ];

    let inFence = false;
    for (const rawLine of String(p.content || '').split('\n')) {
      if (rawLine.trim().startsWith('```')) { inFence = !inFence; continue; }
      if (inFence) {
        children.push(new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: rawLine || ' ', font: MONO, size: 20 })] }));
        continue;
      }
      if (/^##+\s+/.test(rawLine)) {
        children.push(new Paragraph({ spacing: { before: 180, after: 70 }, children: [new TextRun({ text: latexToReadableText(rawLine.replace(/^##+\s+/, '')), font: FONT, size: 25, bold: true })] }));
        continue;
      }
      if (!rawLine.trim()) continue;
      children.push(new Paragraph({ spacing: { after: 80, line: 276 }, children: [new TextRun({ text: latexToReadableText(rawLine).replace(/^[-*]\s+/, '• '), font: FONT, size: 24 })] }));
    }

    const solCode = p.solutionCodeCpp || p.solutionCodePy || '';
    if (includeSolution && solCode) {
      children.push(
        new Paragraph({ children: [new PageBreak()] }),
        new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: 'LỜI GIẢI THAM CHIẾU', font: FONT, size: 26, bold: true })] })
      );
      solCode.split('\n').forEach((l) => children.push(new Paragraph({ spacing: { after: 12 }, children: [new TextRun({ text: l || ' ', font: MONO, size: 18 })] })));
    }

    const doc = new Document({ sections: [{ properties: {}, children }] });
    downloadBlob(await Packer.toBlob(doc), fileName);
    showToast(`Đã xuất Word: ${fileName}`);
  } catch (err) {
    showToast(`Lỗi xuất Word: ${err.message}`);
  }
}

function toFeedbackBullets(rawText) {
  const src = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!src) return [];
  const lines = src
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:[-*•+]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
  if (lines.length > 1) return lines;
  // Fallback if single paragraph: split on " - " or "; "
  return lines[0]
    .split(/\s+-\s+|;\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatBulletItemHtml(item) {
  const safe = escapeHtml(latexToReadableText(item)).replace(/`([^`]+)`/g, '<code>$1</code>');
  const colonIdx = safe.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 34) {
    return `<strong>${safe.slice(0, colonIdx + 1)}</strong>${safe.slice(colonIdx + 1)}`;
  }
  return safe;
}

function renderBulletFeedbackHtml(rawText) {
  const bullets = toFeedbackBullets(rawText);
  if (!bullets.length) return '<span class="muted">—</span>';
  return `<ul class="px-bullet-list">${bullets.map((b) => `<li>${formatBulletItemHtml(b)}</li>`).join('')}</ul>`;
}

function buildSingleStudentCardHtml(sub, session, settings) {
  const a = sub.analysis || {};
  const maxScore = session.maxScore || 20;
  const errors = a.errors || [];
  const errSection = errors.length
    ? `<ul class="src-error-list">${errors.map((e) => `<li><strong>[${escapeHtml(e.type)}]</strong> ${escapeHtml(latexToReadableText(e.detail))}</li>`).join('')}</ul>`
    : `<div style="color:#065f46;font-weight:600;">• Không phát hiện lỗi cú pháp hoặc sai sót logic trên các Subtask.</div>`;

  const feedbackBullets = toFeedbackBullets(a.studentFeedback || '');
  const feedbackHtml = feedbackBullets.length
    ? `<ul class="src-error-list" style="margin:0;">${feedbackBullets.map((b) => `<li>${formatBulletItemHtml(b)}</li>`).join('')}</ul>`
    : `<div>—</div>`;

  return `
    <div class="student-report-card">
      <div class="src-header">
        <div>
          <div class="src-school">${escapeHtml(settings?.defaultSchool || 'CHUYÊN TIN HỌC')}</div>
          <div class="src-doc-title">PHIẾU CHẤM &amp; HƯỚNG DẪN KHẮC PHỤC BÀI LÀM</div>
          <div style="font-size:10pt;color:#475569;margin-top:2px;">${escapeHtml(session.name || '')}</div>
        </div>
        <div class="src-score-badge">
          <div class="src-score-num">${a.score !== undefined ? escapeHtml(a.score) : '—'}/${maxScore}</div>
          <div class="src-score-lbl">${escapeHtml(a.level || 'Đánh giá')}</div>
        </div>
      </div>
      <div class="src-info-grid">
        <div><strong>Học sinh:</strong> ${escapeHtml(sub.studentName)}</div>
        <div><strong>Tệp bài nộp:</strong> <code>${escapeHtml(sub.fileName)}</code> (${escapeHtml(sub.language)})</div>
        <div><strong>Thuật toán:</strong> ${escapeHtml(latexToReadableText(a.approach || '—'))}</div>
        <div><strong>Độ phức tạp &amp; Subtask:</strong> <code>${escapeHtml(a.timeComplexity || '—')}</code> / <code>${escapeHtml(a.spaceComplexity || '—')}</code> • ${escapeHtml(latexToReadableText(a.estimatedSubtasks || '—'))}</div>
      </div>
      <div class="src-section">
        <div class="src-section-title">1. Các lỗi còn sai sót (Cú pháp / Logic / Thuật toán)</div>
        ${errSection}
      </div>
      <div class="src-section">
        <div class="src-section-title">2. Hướng dẫn khắc phục &amp; Góp ý chuẩn hóa thi đấu</div>
        <div class="src-feedback-callout">${feedbackHtml}</div>
      </div>
      <div class="src-footer">
        <span>Ngày chấm: ${formatDate(new Date().toISOString())}</span>
        <span>Giáo viên phụ trách: <strong>${escapeHtml(settings?.defaultTeacher || 'Tổ Chuyên Tin')}</strong></span>
      </div>
    </div>`;
}

function printStudentCardsToPdf(session, settings, singleSubId = null) {
  const printRoot = document.getElementById('printRoot');
  if (!printRoot) return;
  const targets = singleSubId
    ? (session.submissions || []).filter((s) => s.id === singleSubId)
    : (session.submissions || []).filter((s) => s.status === 'done' && s.analysis);
  if (!targets.length) return showToast('Chưa có bài làm đã chấm xong để in phiếu.');
  printRoot.innerHTML = targets.map((sub) => buildSingleStudentCardHtml(sub, session, settings)).join('');
  renderMathAndCode(printRoot);
  setTimeout(() => window.print(), 200);
}

function printClassReportToPdf(session, settings) {
  const printRoot = document.getElementById('printRoot');
  if (!printRoot) return;
  const subs = session.submissions || [];
  const doneSubs = subs.filter((s) => s.status === 'done' && s.analysis);
  const scores = doneSubs.map((s) => Number(s.analysis.score) || 0);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : '—';
  const maxScore = session.maxScore || 20;

  printRoot.innerHTML = `
    <div>
      <div class="src-header">
        <div>
          <div class="src-school">${escapeHtml(settings?.defaultSchool || 'BÁO CÁO CHUYÊN TIN')}</div>
          <div class="src-doc-title">BÁO CÁO TỔNG HỢP KẾT QUẢ BÀI LÀM</div>
          <div style="font-size:10.5pt;color:#475569;">${escapeHtml(session.name)} • Ngày xuất: ${formatDate(new Date().toISOString())}</div>
        </div>
        <div class="src-score-badge">
          <div class="src-score-num">${avg}/${maxScore}</div>
          <div class="src-score-lbl">Điểm TB (${doneSubs.length} HS)</div>
        </div>
      </div>
      ${session.classSummaryMarkdown ? `<div class="src-section"><div class="src-section-title">I. Nhận xét tổng hợp cả lớp</div><div class="src-feedback-callout">${markdownToSafeHtml(session.classSummaryMarkdown)}</div></div>` : ''}
      <div class="src-section">
        <div class="src-section-title">II. Bảng kết quả &amp; nhận xét học sinh</div>
        <table class="subtask-table">
          <thead><tr><th style="width:40px;">STT</th><th style="width:170px;">Học sinh / Bài</th><th style="width:72px;">Điểm</th><th style="width:115px;">Độ phức tạp</th><th>Lỗi sai sót &amp; Hướng khắc phục chuẩn thi đấu</th></tr></thead>
          <tbody>
            ${subs.map((s, idx) => {
              const a = s.analysis || {};
              return `<tr><td>${idx + 1}</td><td><strong>${escapeHtml(s.studentName)}</strong><div style="font-size:9pt;color:#475569;">${escapeHtml(s.fileName)}</div></td><td><strong>${a.score !== undefined ? `${a.score}/${maxScore}` : '—'}</strong></td><td><code>${escapeHtml(a.timeComplexity || '—')}</code></td><td>${a.studentFeedback ? renderBulletFeedbackHtml(a.studentFeedback) : 'Chưa chấm'}</td></tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
  renderMathAndCode(printRoot);
  setTimeout(() => window.print(), 200);
}

async function exportStudentCardsToDocx(session, settings, singleSubId = null) {
  if (!window.docx) return showToast('Thư viện Word chưa sẵn sàng.');
  const targets = singleSubId
    ? (session.submissions || []).filter((s) => s.id === singleSubId)
    : (session.submissions || []).filter((s) => s.status === 'done' && s.analysis);
  if (!targets.length) return showToast('Chưa có bài làm đã chấm xong để xuất Word.');

  const maxScore = session.maxScore || 20;
  const fileName = singleSubId
    ? `PhieuNhanXet_${slugifyFilename(targets[0].studentName)}.docx`
    : `PhieuNhanXet_TungHS_${slugifyFilename(session.name)}.docx`;

  try {
    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, PageBreak } = window.docx;
    const FONT = 'Times New Roman';
    const subtleBorder = {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' }
    };
    const headerBottom = {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.SINGLE, size: 12, color: '111827' }
    };

    const children = [];
    targets.forEach((sub, idx) => {
      if (idx > 0) children.push(new Paragraph({ children: [new PageBreak()] }));
      const a = sub.analysis || {};
      const tier = scoreTier(a.score, maxScore);

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 74, type: WidthType.PERCENTAGE },
                  borders: headerBottom,
                  children: [
                    new Paragraph({ children: [new TextRun({ text: (settings?.defaultSchool || 'CHUYÊN TIN HỌC').toUpperCase(), font: FONT, size: 22, bold: true, color: '334155' })] }),
                    new Paragraph({ spacing: { before: 40 }, children: [new TextRun({ text: 'PHIẾU CHẤM & HƯỚNG DẪN KHẮC PHỤC BÀI LÀM', font: FONT, size: 28, bold: true, color: '0F172A' })] }),
                    new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: session.name || '', font: FONT, size: 21, italics: true, color: '475569' })] })
                  ]
                }),
                new TableCell({
                  width: { size: 26, type: WidthType.PERCENTAGE },
                  shading: { fill: tier.fill },
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 8, color: tier.border },
                    bottom: { style: BorderStyle.SINGLE, size: 8, color: tier.border },
                    left: { style: BorderStyle.SINGLE, size: 8, color: tier.border },
                    right: { style: BorderStyle.SINGLE, size: 8, color: tier.border }
                  },
                  children: [
                    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60 }, children: [new TextRun({ text: `${a.score ?? '—'} / ${maxScore}`, font: FONT, size: 34, bold: true, color: tier.color })] }),
                    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: a.level || 'Đánh giá', font: FONT, size: 21, bold: true, color: tier.color })] })
                  ]
                })
              ]
            })
          ]
        }),
        new Paragraph({ spacing: { after: 120 } }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, shading: { fill: 'F8FAFC' }, borders: subtleBorder, children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Học sinh: ', font: FONT, size: 23, bold: true }), new TextRun({ text: sub.studentName, font: FONT, size: 23, bold: true })] })] }),
                new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, shading: { fill: 'F8FAFC' }, borders: subtleBorder, children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Tệp nộp: ', font: FONT, size: 23, bold: true }), new TextRun({ text: `${sub.fileName} (${sub.language})`, font: FONT, size: 23 })] })] })
              ]
            }),
            new TableRow({
              children: [
                new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, shading: { fill: 'F8FAFC' }, borders: subtleBorder, children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Độ phức tạp thời gian: ', font: FONT, size: 22, bold: true }), new TextRun({ text: a.timeComplexity || '—', font: 'Consolas', size: 21 })] })] }),
                new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, shading: { fill: 'F8FAFC' }, borders: subtleBorder, children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Độ phức tạp bộ nhớ: ', font: FONT, size: 22, bold: true }), new TextRun({ text: a.spaceComplexity || '—', font: 'Consolas', size: 21 })] })] })
              ]
            })
          ]
        })
      );

      const secHead = (t) => new Paragraph({ spacing: { before: 190, after: 80 }, children: [new TextRun({ text: t, font: FONT, size: 24, bold: true, color: '0F172A' })] });
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          children: [
            new TextRun({ text: '• Thuật toán: ', font: FONT, size: 23, bold: true }),
            new TextRun({ text: `${latexToReadableText(a.approach || '—')}   |   `, font: FONT, size: 23 }),
            new TextRun({ text: 'Mức đạt: ', font: FONT, size: 23, bold: true }),
            new TextRun({ text: latexToReadableText(a.estimatedSubtasks || '—'), font: FONT, size: 23 })
          ]
        }),
        secHead('1. Các lỗi còn sai sót (Cú pháp / Logic / Thuật toán)')
      );

      if (a.errors?.length) {
        a.errors.forEach((e) => {
          children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: `• [${e.type}] `, font: FONT, size: 23, bold: true, color: 'B91C1C' }), new TextRun({ text: latexToReadableText(e.detail), font: FONT, size: 23 })] }));
        });
      } else {
        children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: '• Không phát hiện lỗi cú pháp hoặc sai sót logic trên các Subtask.', font: FONT, size: 23, bold: true, color: '065F46' })] }));
      }

      const bulletParas = toFeedbackBullets(a.studentFeedback || '').map((b) => {
        const cleanB = latexToReadableText(b);
        const cIdx = cleanB.indexOf(':');
        const runs =
          cIdx > 0 && cIdx <= 34
            ? [
                new TextRun({ text: `• ${cleanB.slice(0, cIdx + 1)}`, font: FONT, size: 23, bold: true }),
                new TextRun({ text: cleanB.slice(cIdx + 1), font: FONT, size: 23 })
              ]
            : [new TextRun({ text: `• ${cleanB}`, font: FONT, size: 23 })];
        return new Paragraph({ spacing: { before: 50, after: 50, line: 280 }, children: runs });
      });

      children.push(
        secHead('2. Hướng dẫn khắc phục & Góp ý chuẩn hóa thi đấu'),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  shading: { fill: 'F8FAFC' },
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    left: { style: BorderStyle.SINGLE, size: 20, color: '111827' }
                  },
                  children: bulletParas.length ? bulletParas : [new Paragraph({ children: [new TextRun({ text: '—', font: FONT, size: 23 })] })]
                })
              ]
            })
          ]
        }),
        new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 220 }, children: [new TextRun({ text: `Ngày chấm: ${formatDate(new Date().toISOString())}  |  Giáo viên: ${settings?.defaultTeacher || 'Tổ Chuyên Tin'}`, font: FONT, size: 21, italics: true, color: '475569' })] })
      );
    });

    const doc = new Document({ sections: [{ properties: {}, children }] });
    downloadBlob(await Packer.toBlob(doc), fileName);
    showToast(`Đã xuất phiếu Word: ${fileName}`);
  } catch (err) {
    showToast(`Lỗi xuất phiếu Word: ${err.message}`);
  }
}

async function exportSessionToDocx(session, settings) {
  if (!window.docx) return;
  const subs = session.submissions || [];
  const doneSubs = subs.filter((s) => s.status === 'done' && s.analysis);
  const scores = doneSubs.map((s) => Number(s.analysis.score) || 0);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : '—';
  const fileName = `BaoCaoLop_${slugifyFilename(session.name)}.docx`;

  try {
    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle } = window.docx;
    const FONT = 'Times New Roman';
    const cellBorders = {
      top: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
      left: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
      right: { style: BorderStyle.SINGLE, size: 4, color: '64748B' }
    };

    const children = [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (settings?.defaultSchool || 'BÁO CÁO CHUYÊN TIN').toUpperCase(), font: FONT, size: 24, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 80 }, children: [new TextRun({ text: 'BÁO CÁO TỔNG HỢP KẾT QUẢ BÀI LÀM', font: FONT, size: 30, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 180 }, children: [new TextRun({ text: `${session.name}  |  Điểm TB: ${avg}/${session.maxScore || 20}`, font: FONT, size: 22, italics: true })] })
    ];

    if (session.classSummaryMarkdown) {
      latexToReadableText(session.classSummaryMarkdown).split(/\n+/).forEach((line) => {
        children.push(new Paragraph({ spacing: { after: 70 }, children: [new TextRun({ text: line.replace(/^#+\s*/, '').replace(/^[-*]\s+/, '• '), font: FONT, size: 23, bold: /^#/.test(line) })] }));
      });
    }

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ children: ['STT', 'Học sinh / Tệp', 'Điểm', 'Độ phức tạp', 'Lỗi sai sót & Hướng khắc phục'].map((h) => new TableCell({ borders: cellBorders, shading: { fill: 'F1F5F9' }, children: [new Paragraph({ children: [new TextRun({ text: h, font: FONT, size: 22, bold: true })] })] })) }),
          ...subs.map((s, idx) => {
            const a = s.analysis || {};
            const fbBullets = toFeedbackBullets(a.studentFeedback || '');
            const fbParas = fbBullets.length
              ? fbBullets.map((b) => new Paragraph({ spacing: { after: 30 }, children: [new TextRun({ text: `• ${latexToReadableText(b)}`, font: FONT, size: 21 })] }))
              : [new Paragraph({ children: [new TextRun({ text: 'Chưa chấm', font: FONT, size: 21 })] })];
            return new TableRow({
              children: [
                ...[String(idx + 1), `${s.studentName} (${s.fileName})`, a.score !== undefined ? `${a.score}/${session.maxScore || 20}` : '—', a.timeComplexity || '—'].map(
                  (val) => new TableCell({ borders: cellBorders, children: [new Paragraph({ children: [new TextRun({ text: val, font: FONT, size: 21 })] })] })
                ),
                new TableCell({ borders: cellBorders, children: fbParas })
              ]
            });
          })
        ]
      })
    );

    const doc = new Document({ sections: [{ properties: {}, children }] });
    downloadBlob(await Packer.toBlob(doc), fileName);
    showToast(`Đã xuất báo cáo lớp: ${fileName}`);
  } catch (err) {
    showToast(`Lỗi xuất Word: ${err.message}`);
  }
}

function exportSessionToExcel(session) {
  if (!window.XLSX) return;
  const subs = session.submissions || [];
  const simPairs = session.similarityPairs || [];
  const maxScore = session.maxScore || 20;

  const rows = subs.map((s, idx) => {
    const a = s.analysis || {};
    return {
      STT: idx + 1,
      'Học sinh': s.studentName,
      'Tệp nộp': s.fileName,
      'Ngôn ngữ': s.language,
      Điểm: a.score ?? '',
      'Thang điểm': maxScore,
      'Độ phức tạp': a.timeComplexity || '',
      'Lỗi chính': (a.errors || []).map((e) => `[${e.type}] ${latexToReadableText(e.detail)}`).join(' | '),
      'Nhận xét gửi học sinh': latexToReadableText(a.studentFeedback || '')
    };
  });

  const wb = window.XLSX.utils.book_new();
  const ws1 = window.XLSX.utils.json_to_sheet(rows);
  ws1['!cols'] = [{ wch: 6 }, { wch: 24 }, { wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 11 }, { wch: 18 }, { wch: 40 }, { wch: 48 }];
  window.XLSX.utils.book_append_sheet(wb, ws1, 'Ket_qua');
  const ws2 = window.XLSX.utils.json_to_sheet(
    simPairs.length ? simPairs.map((p, i) => ({ STT: i + 1, 'Học sinh 1': p.studentA, 'Học sinh 2': p.studentB, 'Tương đồng (%)': p.similarity })) : [{ 'Ghi chú': 'Không có cảnh báo trùng lặp' }]
  );
  window.XLSX.utils.book_append_sheet(wb, ws2, 'Trung_lap');
  const fileName = `BangDiem_${slugifyFilename(session.name)}.xlsx`;
  const out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  downloadBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName);
  showToast(`Đã xuất Excel: ${fileName}`);
}

// ============================================================================
// SECTION 8: DEMO DATASET (VNOJ ~...~ FORMAT + 10-TEST PLAN + 4 SUBMISSIONS)
// ============================================================================
function createDemoProblem() {
  return {
    id: 'demo_prob_tramsac',
    code: 'thptdd_tramsac',
    title: 'Chia chặng trạm sạc xe điện',
    categories: 'Tìm kiếm nhị phân | Tham lam',
    content: `Trên tuyến cao tốc gồm ~N~ đoạn đường liên tiếp đánh số từ ~1~ đến ~N~. Để đi hết đoạn đường thứ ~i~, một chiếc xe điện tiêu thụ ~a_i~ đơn vị năng lượng.

Ban quản lý muốn chia ~N~ đoạn đường thành không quá ~K~ chặng liên tiếp (mỗi chặng gồm ít nhất ~1~ đoạn đường). Hãy tìm dung lượng pin tối thiểu ~C~ để tồn tại cách chia sao cho tổng năng lượng tiêu thụ của mỗi chặng không vượt quá ~C~.

## Input

- Dòng đầu tiên chứa ~2~ số nguyên dương ~N~ và ~K~ ~(1 \\le K \\le N \\le 2 \\cdot 10^5)~, cách nhau bởi ~1~ dấu cách.
- Dòng thứ hai chứa ~N~ số nguyên dương ~a_1, a_2, \\dots, a_N~ ~(1 \\le a_i \\le 10^9)~.

## Output

Ghi ra một số nguyên duy nhất là dung lượng pin tối thiểu ~C~ tìm được.

## Sample Input 
\`\`\`
5 3
7 2 5 10 8
\`\`\`

## Sample Output 
\`\`\`
14
\`\`\`

## Subtask
- ~30\\%~ số test có ~N \\le 20, a_i \\le 1000~
- ~30\\%~ số test tiếp theo có ~N \\le 1000, a_i \\le 10^6~
- ~40\\%~ số test còn lại không có điều kiện gì thêm

## Note

Giải thích ví dụ: Chia thành ~3~ chặng ~[7, 2, 5]~ (tổng ~14~), ~[10]~ (tổng ~10~) và ~[8]~ (tổng ~8~). Giá trị lớn nhất là ~14~, nhỏ nhất có thể.`,
    solutionCodePy: `import sys

data = list(map(int, sys.stdin.read().split()))
if data:
    n, k = data[0], data[1]
    a = data[2:2 + n]
    lo, hi = max(a), sum(a)

    def ok(cap):
        seg = 1
        cur = 0
        for x in a:
            if cur + x <= cap:
                cur += x
            else:
                seg += 1
                cur = x
        return seg <= k

    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid
        else:
            lo = mid + 1
    print(lo)`,
    solutionCodeCpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> a(n);
    long long lo = 0, hi = 0;
    for (int i = 0; i < n; ++i) { cin >> a[i]; lo = max(lo, a[i]); hi += a[i]; }
    auto ok = [&](long long cap) {
        int seg = 1; long long cur = 0;
        for (long long x : a) {
            if (cur + x <= cap) cur += x;
            else { seg++; cur = x; }
        }
        return seg <= k;
    };
    while (lo < hi) {
        long long mid = lo + (hi - lo) / 2;
        if (ok(mid)) hi = mid;
        else lo = mid + 1;
    }
    cout << lo << '\\n';
    return 0;
}`,
    testPlanNotes: 'Gợi ý 10 test gọn nhẹ chia theo đúng tỉ lệ 30% - 30% - 40% của 3 Subtask.',
    testPlan: [
      { group: 'Subtask 1 (30%)', points: 30, type: 'sample', count: 1, params: 'Sample đề bài', description: 'Ví dụ mẫu trong đề bài' },
      { group: 'Subtask 1 (30%)', points: 30, type: 'edge_min', count: 2, params: 'N=1..20, a_i<=1000', description: 'Biên nhỏ N=1 và ngẫu nhiên Subtask 1' },
      { group: 'Subtask 2 (30%)', points: 30, type: 'anti_greedy', count: 1, params: 'N=500, K=25, có 1 phần tử 10^6', description: 'Bẫy chống chia đều trung bình' },
      { group: 'Subtask 2 (30%)', points: 30, type: 'random', count: 2, params: 'N=800..1000, a_i<=10^6', description: 'Ngẫu nhiên Subtask 2' },
      { group: 'Subtask 3 (40%)', points: 40, type: 'edge_special', count: 2, params: 'N=5000, K=1 và K=N, a_i=10^9', description: 'Kiểm tra tràn kiểu int 32-bit' },
      { group: 'Subtask 3 (40%)', points: 40, type: 'max_constraint', count: 2, params: 'N=10000, a_i<=10^9', description: 'Giới hạn lớn kiểm tra O(N log S)' }
    ],
    generatorScript: `def generate_input(case_type: str, params: str, index_in_row: int, rng) -> str:
    p = (params or "").lower()
    if case_type == "edge_min":
        if index_in_row == 0:
            return "1 1\\n42\\n"
        n, k = 18, rng.randint(2, 6)
        a = [rng.randint(1, 1000) for _ in range(n)]
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"
    if case_type == "anti_greedy":
        n, k = 500, 25
        a = [rng.randint(1, 50) for _ in range(n)]
        a[rng.randint(0, n - 1)] = 10**6
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"
    if case_type == "edge_special":
        n = 5000
        k = 1 if index_in_row % 2 == 0 else n
        a = [10**9] * n
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"
    if case_type == "max_constraint":
        n = 10000
        k = rng.randint(10, 500) if index_in_row == 0 else rng.randint(2, 5)
        a = [rng.randint(1, 10**9) for _ in range(n)]
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"
    n = rng.randint(800, 1000) if "1000" in p else rng.randint(10, 20)
    mx = 10**6 if "10^6" in p else 1000
    k = rng.randint(2, min(100, n))
    a = [rng.randint(1, mx) for _ in range(n)]
    return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"
`
  };
}

function createDemoProblem2() {
  return {
    id: 'demo_prob_chuvi',
    code: 'thptdd_chuvi',
    title: 'Chu vi tam giác',
    categories: 'Cơ bản | Hình học',
    content: `Cho độ dài ba cạnh của một tam giác lần lượt là ~a~, ~b~, ~c~. Hãy tính chu vi của tam giác đó.

## Input

Gồm ~1~ dòng chứa ~3~ số nguyên dương ~a~, ~b~, ~c~ ~(1 \\le a, b, c \\le 1000)~.

## Output

Ghi ra một số nguyên duy nhất là chu vi của tam giác đã cho.

## Sample Input 
\`\`\`
3 5 4
\`\`\`

## Sample Output 
\`\`\`
12
\`\`\`

## Subtask
- ~60\\%~ số test có ~a, b, c \\le 100~
- ~40\\%~ số test còn lại không có điều kiện gì thêm`,
    solutionCodePy: `import sys\na, b, c = map(int, sys.stdin.read().split()[:3])\nprint(a + b + c)\n`,
    solutionCodeCpp: `#include <bits/stdc++.h>\nusing namespace std;\nint main() { long long a, b, c; if (cin >> a >> b >> c) cout << a + b + c; return 0; }`,
    testPlanNotes: '10 test cơ bản kiểm tra tính tổng 3 cạnh tam giác.',
    testPlan: [
      { group: 'Subtask 1 (60%)', points: 60, type: 'sample', count: 1, params: 'Sample', description: 'Ví dụ mẫu 3 5 4' },
      { group: 'Subtask 1 (60%)', points: 60, type: 'random', count: 5, params: 'a,b,c<=100', description: 'Tam giác nhỏ a,b,c <= 100' },
      { group: 'Subtask 2 (40%)', points: 40, type: 'max_constraint', count: 4, params: 'a,b,c<=1000', description: 'Biên lớn a,b,c <= 1000' }
    ],
    generatorScript: `def generate_input(case_type, params, idx, rng):\n    mx = 100 if "100" in (params or "") and "1000" not in (params or "") else 1000\n    a = rng.randint(2, mx)\n    b = rng.randint(2, mx)\n    c = rng.randint(abs(a - b) + 1, min(mx, a + b - 1))\n    return f"{a} {b} {c}\\n"\n`
  };
}

function createDemoSession() {
  const p = createDemoProblem();
  const submissions = [
    {
      id: 'sub_demo_1',
      studentName: 'Nguyễn Minh Khôi',
      fileName: 'TRAMSAC.cpp',
      problemKey: 'TRAMSAC',
      language: 'C++',
      code: `#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n    ios::sync_with_stdio(false); cin.tie(nullptr);\n    freopen("TRAMSAC.INP", "r", stdin); freopen("TRAMSAC.OUT", "w", stdout);\n    int n, k; cin >> n >> k;\n    vector<long long> a(n); long long l = 0, r = 0;\n    for (int i = 0; i < n; i++) { cin >> a[i]; l = max(l, a[i]); r += a[i]; }\n    auto check = [&](long long lim) {\n        int cnt = 1; long long s = 0;\n        for (long long x : a) { if (s + x <= lim) s += x; else { cnt++; s = x; } }\n        return cnt <= k;\n    };\n    while (l < r) { long long mid = l + (r - l) / 2; if (check(mid)) r = mid; else l = mid + 1; }\n    cout << l << "\\n";\n    return 0;\n}`,
      status: 'done',
      analysis: {
        score: 20,
        level: 'Tối ưu',
        approach: 'Chặt nhị phân kết quả + Tham lam tuyến tính',
        estimatedSubtasks: 'Đạt 100% test (Subtask 1–3)',
        timeComplexity: 'O(N log S)',
        spaceComplexity: 'O(N)',
        errors: [],
        codeQuality: 'Chuẩn thi đấu, dùng long long & fast I/O.',
        studentFeedback: '- Logic & Thuật toán: Chặt nhị phân trên đoạn [max(a), sum(a)] kết hợp kiểm tra tham lam O(N) chính xác ở mọi biên K = 1 và K = N.\n- Góp ý chuẩn thi đấu: Nên kiểm tra điều kiện tồn tại tệp trước freopen hoặc bọc bằng #ifndef ONLINE_JUDGE để nộp trực tiếp được trên cả Themis lẫn VNOJ.'
      }
    },
    {
      id: 'sub_demo_2',
      studentName: 'Trần Gia Bảo',
      fileName: 'TRAMSAC.cpp',
      problemKey: 'TRAMSAC',
      language: 'C++',
      code: `#include <bits/stdc++.h>\nusing namespace std;\nint n, k, a[200005];\nbool check(int lim) {\n    int cnt = 1, s = 0;\n    for (int i = 1; i <= n; i++) { if (s + a[i] <= lim) s += a[i]; else { cnt++; s = a[i]; } }\n    return cnt <= k;\n}\nint main() {\n    freopen("TRAMSAC.INP", "r", stdin); freopen("TRAMSAC.OUT", "w", stdout);\n    cin >> n >> k; int l = 0, r = 0;\n    for (int i = 1; i <= n; i++) { cin >> a[i]; l = max(l, a[i]); r += a[i]; }\n    int ans = r;\n    while (l <= r) { int mid = (l + r) / 2; if (check(mid)) { ans = mid; r = mid - 1; } else l = mid + 1; }\n    cout << ans;\n}`,
      status: 'done',
      analysis: {
        score: 12,
        level: 'Sai Subtask 3',
        approach: 'Chặt nhị phân kết quả + Tham lam',
        estimatedSubtasks: 'Qua Subtask 1–2; WA Subtask 3',
        timeComplexity: 'O(N log S)',
        spaceComplexity: 'O(N)',
        errors: [
          { type: 'Tràn số / Kiểu dữ liệu', detail: 'Biến l, r, mid, s và tham số lim dùng int -> Đổi toàn bộ sang long long (tổng a[i] lên tới 2·10^14).' },
          { type: 'Logic', detail: 'Phép tính mid = (l + r) / 2 dễ tràn số khi cận lớn -> Sửa thành mid = l + (r - l) / 2.' },
          { type: 'Thuật toán / TLE', detail: 'Thiếu fast I/O khi đọc N = 2·10^5 -> Thêm ios::sync_with_stdio(false); cin.tie(nullptr); đầu hàm main.' }
        ],
        codeQuality: 'Sai kiểu dữ liệu số nguyên 64-bit.',
        studentFeedback: '- Lỗi tràn số: Các biến l, r, mid, ans, s và tham số check(int lim) khai báo kiểu int nên bị tràn số âm ở Subtask 3 khi tổng vượt 2·10^9.\n- Cách khắc phục: Đổi toàn bộ biến tổng, mảng a[] và cận nhị phân sang long long; sửa công thức chia đôi thành mid = l + (r - l) / 2.\n- Góp ý chuẩn thi đấu: Bổ sung ios::sync_with_stdio(false); cin.tie(nullptr); ở đầu main() để tránh TLE khi đọc 2·10^5 số.'
      }
    },
    {
      id: 'sub_demo_3',
      studentName: 'Lê Hoàng Nam',
      fileName: 'TRAMSAC.cpp',
      problemKey: 'TRAMSAC',
      language: 'C++',
      code: `#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n    ios::sync_with_stdio(false); cin.tie(nullptr);\n    freopen("TRAMSAC.INP", "r", stdin); freopen("TRAMSAC.OUT", "w", stdout);\n    int n, k; cin >> n >> k;\n    vector<long long> arr(n); long long lv = 0, rv = 0;\n    for (int i = 0; i < n; i++) { cin >> arr[i]; lv = max(lv, arr[i]); rv += arr[i]; }\n    auto kt = [&](long long cap) {\n        int dem = 1; long long tong = 0;\n        for (long long v : arr) { if (tong + v <= cap) tong += v; else { dem++; tong = v; } }\n        return dem <= k;\n    };\n    while (lv < rv) { long long giua = lv + (rv - lv) / 2; if (kt(giua)) rv = giua; else lv = giua + 1; }\n    cout << lv << "\\n";\n    return 0;\n}`,
      status: 'done',
      analysis: {
        score: 20,
        level: 'Tối ưu',
        approach: 'Chặt nhị phân kết quả + Tham lam',
        estimatedSubtasks: 'Đạt 100% test (Subtask 1–3)',
        timeComplexity: 'O(N log S)',
        spaceComplexity: 'O(N)',
        errors: [],
        codeQuality: 'Trùng cấu trúc 100% với bài Nguyễn Minh Khôi.',
        studentFeedback: '- Thuật toán: Cài đặt đúng chặt nhị phân O(N log S), xử lý chuẩn kiểu long long và cận dưới max(arr).\n- Cảnh báo & Góp ý thi đấu: Cấu trúc token trùng 100% với bài khác trong lớp; khi đi thi cần tự viết hàm check độc lập và kiểm tra kỹ trường hợp N = 0 hoặc dữ liệu rỗng.'
      }
    }
  ];

  return {
    id: 'demo_session_tramsac',
    name: 'Lớp 11 Chuyên Tin — Bài TRAMSAC (Mẫu)',
    problemId: p.id,
    maxScore: 20,
    problemText: `${p.title} (${p.code})\nDạng: ${p.categories}\n\n${p.content}`,
    problemMedia: [],
    referenceSolution: 'Chặt nhị phân theo đáp án O(N log S), dùng kiểu long long.',
    simThreshold: 75,
    submissions,
    similarityPairs: [],
    classSummaryMarkdown: '- **Lỗi sai phổ biến**: Khai báo `int` cho tổng năng lượng và cận nhị phân gây tràn số ở Subtask 3 (`2·10^14`); tính `(l + r) / 2` dễ tràn số trung gian.\n- **Chuẩn hóa thi đấu cần rèn**: Luôn ước lượng giới hạn tổng trước khi chọn `int` hay `long long`, viết `l + (r - l) / 2` và bật `ios::sync_with_stdio(false); cin.tie(nullptr);`.'
  };
}

// ============================================================================
// SECTION 9: APPLICATION CONTROLLERS (WIZARD, ANALYZER, VAULT, SETTINGS)
// ============================================================================
const CASE_TYPE_OPTIONS = [
  { value: 'sample', label: 'Ví dụ mẫu (Sample)' },
  { value: 'edge_min', label: 'Biên nhỏ' },
  { value: 'edge_special', label: 'Đặc biệt / Tràn số' },
  { value: 'random', label: 'Ngẫu nhiên' },
  { value: 'anti_greedy', label: 'Bẫy chống tham lam' },
  { value: 'max_constraint', label: 'Giới hạn tối đa' }
];
const SUPPORTED_EXTS = new Set(['cpp', 'c', 'cc', 'cxx', 'h', 'py', 'pas', 'pp', 'java', 'txt']);
const GENERIC_FOLDER_NAMES = new Set(['src', 'code', 'submissions', 'bainop', 'bai_nop', 'tests', 'source', 'files']);

let currentStep = 1;
let currentProblem = createBlankProblem();
let lastGeneratedBundle = null;
let attachedMedia = null;
let analyzerMediaList = [];
let selectedLibProblemIds = new Set();
let cachedProblems = [];
let cachedSessions = [];
let currentSession = null;
let stagingSubmissions = [];
let isRunning = false;
let currentAbortController = null;

function createBlankProblem() {
  return {
    id: uid('prob'),
    code: 'thptdd_',
    title: '',
    categories: '',
    content: '',
    solutionCodePy: '',
    solutionCodeCpp: '',
    testPlanNotes: '',
    testPlan: [],
    generatorScript: ''
  };
}

function switchView(viewName) {
  document.querySelectorAll('.view-section').forEach((sec) => sec.classList.toggle('active', sec.id === `view-${viewName}`));
  document.querySelectorAll('.px-nav-btn[data-view]').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewName));
  if (viewName === 'analyzer') syncProblemsChecklist();
}

function updateBadgesAndStatus() {
  document.getElementById('vaultProbCount').textContent = cachedProblems.length;
  document.getElementById('vaultSessCount').textContent = cachedSessions.length;
  document.getElementById('badgeVaultCount').textContent = cachedProblems.length + cachedSessions.length;

  const cfg = getSettings();
  const hasKey = Boolean((cfg.apiKey || '').trim());
  document.getElementById('apiStatusDot').className = `px-led ${hasKey ? 'led-on' : 'led-off'}`;
  document.getElementById('apiStatusText').textContent = hasKey ? 'CÀI ĐẶT' : 'NHẬP API KEY';
}

// --- 3-STEP WIZARD ---
function goToStep(stepNum) {
  if (currentStep === 1) syncStep1Fields();
  if (currentStep === 2) syncStep2Table();
  if (currentStep === 3) currentProblem.generatorScript = document.getElementById('edGeneratorScript').value;

  if (stepNum > 1 && !currentProblem.content.trim() && !currentProblem.title.trim()) {
    return showToast('Hãy chuẩn hóa hoặc nhập nội dung bài toán ở Bước 1 trước.');
  }

  currentStep = stepNum;
  document.querySelectorAll('.wizard-pane').forEach((p) => p.classList.toggle('active', p.id === `wizard-step-${stepNum}`));
  document.querySelectorAll('#wizardStepper .px-step').forEach((t) => t.classList.toggle('active', Number(t.dataset.step) === stepNum));

  if (stepNum === 1) renderVnojPreview();
  else if (stepNum === 2) renderTestPlanTable();
  else if (stepNum === 3) {
    updateStep3NamingHints();
    document.getElementById('edGeneratorScript').value = currentProblem.generatorScript || '';
  }
}

function populateStep1Fields() {
  document.getElementById('edProbCode').value = currentProblem.code || 'thptdd_';
  document.getElementById('edProbTitle').value = currentProblem.title || '';
  document.getElementById('edProbCategories').value = currentProblem.categories || '';
  document.getElementById('edProbContent').value = currentProblem.content || '';
  document.getElementById('edProbSolPy').value = currentProblem.solutionCodePy || '';
  document.getElementById('edProbSolCpp').value = currentProblem.solutionCodeCpp || '';
  renderVnojPreview();
}

function syncStep1Fields() {
  const rawCode = document.getElementById('edProbCode').value.trim();
  currentProblem.code = rawCode && rawCode !== 'thptdd_' ? normalizeVnojCode(rawCode) : 'thptdd_';
  currentProblem.title = document.getElementById('edProbTitle').value.trim();
  currentProblem.categories = document.getElementById('edProbCategories').value.trim();
  currentProblem.content = document.getElementById('edProbContent').value;
  currentProblem.solutionCodePy = document.getElementById('edProbSolPy').value;
  currentProblem.solutionCodeCpp = document.getElementById('edProbSolCpp').value;
}

function renderVnojPreview() {
  const pane = document.getElementById('vnojLivePreview');
  if (!pane) return;
  if (!currentProblem.content.trim()) {
    pane.innerHTML = '<span class="muted">Bản xem trước công thức LaTeX (~...~) hiển thị tại đây.</span>';
    return;
  }
  pane.innerHTML = markdownToSafeHtml(currentProblem.content);
  renderMathAndCode(pane);
}

async function handleProblemSourceFile(file) {
  if (file.size > 15 * 1024 * 1024) return showToast('Tệp vượt quá 15MB.');
  try {
    const parsed = await parseProblemSourceFile(file);
    if (parsed.kind === 'text') {
      document.getElementById('wizRawInput').value = parsed.extractedText || '';
      attachedMedia = null;
      document.getElementById('attachedMediaBox').hidden = true;
      showToast(`Đã đọc văn bản từ ${file.name}`);
    } else if (parsed.kind === 'media') {
      attachedMedia = parsed;
      const box = document.getElementById('attachedMediaBox');
      const isImg = parsed.mimeType.startsWith('image/');
      box.hidden = false;
      box.innerHTML = `
        <div class="inline-actions">
          ${isImg ? `<img src="data:${parsed.mimeType};base64,${parsed.base64Data}" alt="Preview" style="max-height:54px;width:auto;" />` : ''}
          <span>Đã đính kèm: <strong>${escapeHtml(parsed.filename)}</strong> (${(parsed.sizeBytes / 1024).toFixed(1)} KB)</span>
        </div>
        <button type="button" class="px-btn px-btn-red px-btn-sm" id="btnRemoveAttachedMedia">✕ GỠ</button>`;
      document.getElementById('btnRemoveAttachedMedia')?.addEventListener('click', () => {
        attachedMedia = null;
        box.hidden = true;
      });
      showToast(`Đã đính kèm ${file.name}`);
    }
  } catch (err) {
    showToast(err.message);
  }
}

function renderTestPlanTable() {
  const tbody = document.getElementById('testPlanTbody');
  if (!tbody) return;
  const noteEl = document.getElementById('testPlanStrategyNote');
  if (noteEl && currentProblem.testPlanNotes) noteEl.textContent = currentProblem.testPlanNotes;

  const rows = currentProblem.testPlan || [];
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px;">Chưa có dòng mô tả test nào. Bấm "+ THÊM DÒNG TEST" hoặc "AI GỢI Ý LẠI".</td></tr>';
    updateTestPlanCount();
    return;
  }

  tbody.innerHTML = rows
    .map((r, idx) => `
      <tr data-plan-idx="${idx}">
        <td><input type="text" class="tp-group" value="${escapeHtml(r.group)}" /></td>
        <td><input type="number" class="tp-points" value="${escapeHtml(r.points)}" min="0" max="100" /></td>
        <td>
          <select class="tp-type">
            ${CASE_TYPE_OPTIONS.map((o) => `<option value="${o.value}" ${r.type === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </td>
        <td><input type="text" class="tp-desc" value="${escapeHtml(r.description || r.params || '')}" placeholder="Điều kiện dữ liệu, giới hạn biến..." /></td>
        <td><input type="number" class="tp-count" value="${escapeHtml(r.count)}" min="1" max="50" /></td>
        <td><button type="button" class="px-btn px-btn-red px-btn-sm" data-del-plan="${idx}">✕</button></td>
      </tr>`)
    .join('');

  tbody.querySelectorAll('input, select').forEach((el) =>
    el.addEventListener('input', () => {
      syncStep2Table();
      updateTestPlanCount();
      lastGeneratedBundle = null;
    })
  );
  tbody.querySelectorAll('[data-del-plan]').forEach((btn) =>
    btn.addEventListener('click', () => {
      syncStep2Table();
      currentProblem.testPlan.splice(Number(btn.dataset.delPlan), 1);
      renderTestPlanTable();
    })
  );
  updateTestPlanCount();
}

function syncStep2Table() {
  const trs = document.querySelectorAll('#testPlanTbody tr[data-plan-idx]');
  if (!document.getElementById('testPlanTbody')) return;
  currentProblem.testPlan = Array.from(trs).map((tr) => {
    const descVal = tr.querySelector('.tp-desc').value.trim();
    return {
      group: tr.querySelector('.tp-group').value.trim() || 'Subtask 1',
      points: Number(tr.querySelector('.tp-points').value) || 0,
      type: tr.querySelector('.tp-type').value,
      count: Math.max(1, Math.min(50, Number(tr.querySelector('.tp-count').value) || 1)),
      params: descVal,
      description: descVal
    };
  });
}

function updateTestPlanCount() {
  const total = (currentProblem.testPlan || []).reduce((s, r) => s + (Number(r.count) || 0), 0);
  document.getElementById('testPlanTotalCount').textContent = `TỔNG: ${total} TEST`;
}

function updateStep3NamingHints() {
  const vCode = normalizeVnojCode(currentProblem.code === 'thptdd_' ? currentProblem.title || 'bai1' : currentProblem.code);
  const tCode = toThemisCode(vCode);
  document.getElementById('step3CodeHint').innerHTML =
    `Mã VNOJ: <code>${escapeHtml(vCode)}</code>  ·  Tệp Themis: <code>${escapeHtml(tCode)}.INP / ${escapeHtml(tCode)}.OUT</code>`;
  document.getElementById('themisDescText').innerHTML =
    `Tệp nén <code>${escapeHtml(tCode)}_Themis.zip</code> gồm thư mục <code>${escapeHtml(tCode)}/Test01/${escapeHtml(tCode)}.INP &amp; .OUT</code>`;
  document.getElementById('vnojDescText').innerHTML =
    `Tệp nén <code>${escapeHtml(vCode)}_VNOJ.zip</code> gồm <code>init.yml</code>, <code>statement.md</code> và các tệp <code>.in/.out</code>`;
}

async function runAiProposeTestPlan() {
  const btn = document.getElementById('btnRegenerateTestPlan');
  const st = document.getElementById('step2Status');
  btn.disabled = true;
  st.hidden = false;
  st.className = 'px-alert';
  st.textContent = '⏳ AI đang xây dựng bảng mô tả Test Case (~10 test)...';

  try {
    const res = await proposeTestPlanWithAI(currentProblem, getSettings());
    currentProblem.testPlan = res.testPlan;
    currentProblem.testPlanNotes = res.notes || '';
    currentProblem.generatorScript = '';
    lastGeneratedBundle = null;
    await saveProblem(currentProblem);
    await refreshVaultData();
    renderTestPlanTable();
    st.hidden = true;
  } catch (err) {
    st.className = 'px-alert error';
    st.textContent = err.message;
    showToast(err.message);
  } finally {
    btn.disabled = false;
  }
}

async function runAiWriteGeneratorScript() {
  const btn = document.getElementById('btnAiWriteGenScript');
  const st = document.getElementById('step3Status');
  btn.disabled = true;
  st.hidden = false;
  st.className = 'px-alert';
  st.textContent = '⏳ AI đang viết script Python sinh dữ liệu đầu vào...';

  try {
    const script = await generateTestScriptWithAI(currentProblem, currentProblem.testPlan, getSettings());
    currentProblem.generatorScript = script;
    document.getElementById('edGeneratorScript').value = script;
    await saveProblem(currentProblem);
    st.hidden = true;
    return true;
  } catch (err) {
    st.className = 'px-alert error';
    st.textContent = err.message;
    showToast(err.message);
    return false;
  } finally {
    btn.disabled = false;
  }
}

async function executeBrowserTestBuild() {
  const btn = document.getElementById('btnExecuteTestGeneration');
  const st = document.getElementById('step3Status');
  btn.disabled = true;
  btn.textContent = '⏳ ĐANG SINH TEST...';
  st.hidden = false;
  st.className = 'px-alert';
  st.textContent = 'Đang khởi chạy môi trường Python trên trình duyệt...';

  try {
    const codeToUse = currentProblem.code === 'thptdd_' ? normalizeVnojCode(currentProblem.title || 'bai1') : currentProblem.code;
    const bundle = await generateTestSuiteInBrowser({
      problem: { ...currentProblem, code: codeToUse },
      testPlan: currentProblem.testPlan,
      generatorScript: currentProblem.generatorScript,
      onStatus: (msg) => { st.textContent = msg; }
    });

    lastGeneratedBundle = bundle;
    await saveProblem(currentProblem);
    renderGeneratedBundle(bundle);

    st.className = 'px-alert success';
    st.textContent = `✓ Đã tạo xong ${bundle.totalCases} bộ test (chạy tối đa ${bundle.maxTimeMs} ms)! Nhấn nút bên dưới để tải gói .ZIP.`;
  } catch (err) {
    st.className = 'px-alert error';
    st.style.whiteSpace = 'pre-wrap';
    st.textContent = err.message;
    showToast('Tạo bộ test gặp lỗi — xem thông báo chi tiết.');
  } finally {
    btn.disabled = false;
    btn.textContent = '▶ CHẠY SINH BỘ TEST';
  }
}

function formatBytes(b) {
  if (!b) return '0 B';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function renderGeneratedBundle(bundle) {
  const card = document.getElementById('generatedBundleCard');
  if (!card) return;
  card.hidden = false;
  updateStep3NamingHints();

  document.getElementById('bundleInitYmlPre').textContent = bundle.initYmlText || '';
  document.getElementById('btnCopyInitYml').onclick = () => copyToClipboard(bundle.initYmlText, 'init.yml');

  const tbody = document.getElementById('generatedCasesTbody');
  const cases = bundle.cases || [];
  tbody.innerHTML = cases
    .map((c, i) => `
      <tr>
        <td><strong>Test ${String(c.index).padStart(2, '0')}</strong></td>
        <td>${escapeHtml(c.group)}</td>
        <td>${escapeHtml(c.description || c.type)}</td>
        <td class="muted">${formatBytes(c.inputBytes)} / ${formatBytes(c.outputBytes)}</td>
        <td><code>${c.timeMs} ms</code></td>
        <td><button type="button" class="px-copy-btn" data-view-case="${i}">XEM</button></td>
      </tr>`)
    .join('');

  tbody.querySelectorAll('[data-view-case]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const c = cases[Number(btn.dataset.viewCase)];
      if (!c) return;
      openModal({
        title: `TEST ${String(c.index).padStart(2, '0')} — ${c.group}`,
        wide: true,
        bodyHtml: `
          <div class="form-row">
            <div><label style="display:block;margin-bottom:6px;">Input (${formatBytes(c.inputBytes)})</label><pre class="clean-pre">${escapeHtml(c.inputPreview)}</pre></div>
            <div><label style="display:block;margin-bottom:6px;">Output (${formatBytes(c.outputBytes)} · ${c.timeMs} ms)</label><pre class="clean-pre">${escapeHtml(c.outputPreview)}</pre></div>
          </div>`
      });
    })
  );
}

// --- VAULT & ARCHIVE ---
async function refreshVaultData() {
  [cachedProblems, cachedSessions] = await Promise.all([getAllProblems(), getAllSessions()]);
  const q = document.getElementById('vaultSearch')?.value || '';
  renderLibraryGrid(q);
  renderHistoryList(q);
  syncProblemsChecklist();
  updateBadgesAndStatus();
}

function renderLibraryGrid(searchQuery = '') {
  const listEl = document.getElementById('libraryGrid');
  if (!listEl) return;
  const q = searchQuery.trim().toLowerCase();
  const filtered = cachedProblems.filter((p) => !q || [p.code, p.title, p.categories].join(' ').toLowerCase().includes(q));

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-box">CHƯA CÓ BÀI TẬP NÀO TRONG KHO</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((p) => {
      const testCount = (p.testPlan || []).reduce((s, r) => s + (Number(r.count) || 0), 0);
      return `
        <div class="archive-row">
          <div>
            <div class="archive-title"><code>${escapeHtml(p.code)}</code> — ${escapeHtml(p.title || 'Chưa đặt tên')}</div>
            <div class="archive-sub">${escapeHtml(p.categories || 'Chưa phân dạng')}${testCount ? ` · ${testCount} test` : ''} · ${formatDate(p.updatedAt || p.createdAt)}</div>
          </div>
          <div class="inline-actions">
            <button type="button" class="px-btn px-btn-white px-btn-sm" data-lib-open="${p.id}">SỬA ĐỀ</button>
            <button type="button" class="px-btn px-btn-amber px-btn-sm" data-lib-test="${p.id}">TEST CASE</button>
            <button type="button" class="px-btn px-btn-blue px-btn-sm" data-lib-grade="${p.id}">CHẤM BÀI</button>
            <button type="button" class="px-btn px-btn-red px-btn-sm" data-lib-del="${p.id}">XÓA</button>
          </div>
        </div>`;
    })
    .join('');

  listEl.querySelectorAll('[data-lib-open]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = cachedProblems.find((x) => x.id === b.dataset.libOpen);
      if (p) { loadProblemIntoWizard(p, 1); switchView('wizard'); }
    })
  );
  listEl.querySelectorAll('[data-lib-test]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = cachedProblems.find((x) => x.id === b.dataset.libTest);
      if (p) { loadProblemIntoWizard(p, 2); switchView('wizard'); }
    })
  );
  listEl.querySelectorAll('[data-lib-grade]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = cachedProblems.find((x) => x.id === b.dataset.libGrade);
      if (p) { preloadProblemInAnalyzer(p); switchView('analyzer'); }
    })
  );
  listEl.querySelectorAll('[data-lib-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm('Xóa bài tập này khỏi kho?')) return;
      await deleteProblem(b.dataset.libDel);
      await refreshVaultData();
      showToast('Đã xóa bài tập');
    })
  );
}

function renderHistoryList(searchQuery = '') {
  const listEl = document.getElementById('historyList');
  if (!listEl) return;
  const q = searchQuery.trim().toLowerCase();
  const filtered = cachedSessions.filter((s) => !q || (s.name || '').toLowerCase().includes(q));

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-box">CHƯA CÓ LỊCH SỬ CHẤM BÀI</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((s) => {
      const done = (s.submissions || []).filter((x) => x.status === 'done' && x.analysis);
      const avg = done.length ? (done.reduce((acc, x) => acc + (Number(x.analysis.score) || 0), 0) / done.length).toFixed(1) : '—';
      return `
        <div class="archive-row">
          <div>
            <div class="archive-title">${escapeHtml(s.name)}</div>
            <div class="archive-sub">${(s.submissions || []).length} học sinh · Điểm TB ${avg}/${s.maxScore || 20} · ${formatDate(s.updatedAt || s.createdAt)}</div>
          </div>
          <div class="inline-actions">
            <button type="button" class="px-btn px-btn-blue px-btn-sm" data-hist-open="${s.id}">MỞ</button>
            <button type="button" class="px-btn px-btn-white px-btn-sm" data-hist-pdf="${s.id}">PHIẾU PDF</button>
            <button type="button" class="px-btn px-btn-white px-btn-sm" data-hist-docx="${s.id}">PHIẾU WORD</button>
            <button type="button" class="px-btn px-btn-red px-btn-sm" data-hist-del="${s.id}">XÓA</button>
          </div>
        </div>`;
    })
    .join('');

  listEl.querySelectorAll('[data-hist-open]').forEach((b) =>
    b.addEventListener('click', () => {
      const s = cachedSessions.find((x) => x.id === b.dataset.histOpen);
      if (s) { openSessionInAnalyzer(s); switchView('analyzer'); }
    })
  );
  listEl.querySelectorAll('[data-hist-pdf]').forEach((b) =>
    b.addEventListener('click', () => {
      const s = cachedSessions.find((x) => x.id === b.dataset.histPdf);
      if (s) printStudentCardsToPdf(s, getSettings());
    })
  );
  listEl.querySelectorAll('[data-hist-docx]').forEach((b) =>
    b.addEventListener('click', () => {
      const s = cachedSessions.find((x) => x.id === b.dataset.histDocx);
      if (s) exportStudentCardsToDocx(s, getSettings());
    })
  );
  listEl.querySelectorAll('[data-hist-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm('Xóa đợt chấm này?')) return;
      await deleteSession(b.dataset.histDel);
      if (currentSession?.id === b.dataset.histDel) {
        currentSession = null;
        document.getElementById('analyzerResultsContainer').hidden = true;
      }
      await refreshVaultData();
      showToast('Đã xóa đợt chấm');
    })
  );
}

function loadProblemIntoWizard(problem, targetStep = 1) {
  currentProblem = { ...createBlankProblem(), ...JSON.parse(JSON.stringify(problem)) };
  if (!Array.isArray(currentProblem.testPlan)) currentProblem.testPlan = [];
  lastGeneratedBundle = null;
  populateStep1Fields();
  renderTestPlanTable();
  document.getElementById('edGeneratorScript').value = currentProblem.generatorScript || '';
  document.getElementById('generatedBundleCard').hidden = true;
  document.getElementById('sourceBoxDetails').open = false;
  goToStep(targetStep);
}

// --- BATCH ANALYZER (MULTI-PROBLEM / IMAGE / PDF / PER-ROW DELETE & REGRADE) ---
function syncProblemsChecklist() {
  const wrap = document.getElementById('anLibProblemChecklist');
  const countEl = document.getElementById('anSelectedLibCount');
  if (!wrap) return;

  // Prune deleted IDs
  for (const id of Array.from(selectedLibProblemIds)) {
    if (!cachedProblems.some((p) => p.id === id)) selectedLibProblemIds.delete(id);
  }
  if (countEl) countEl.textContent = selectedLibProblemIds.size;

  if (!cachedProblems.length) {
    wrap.innerHTML = '<div class="muted">Chưa có bài tập nào trong Kho lưu trữ.</div>';
    return;
  }

  wrap.innerHTML = cachedProblems
    .map(
      (p) => `
      <label class="lib-check-item">
        <input type="checkbox" data-an-lib-chk="${escapeHtml(p.id)}" ${selectedLibProblemIds.has(p.id) ? 'checked' : ''} />
        <span><code>${escapeHtml(p.code)}</code> — ${escapeHtml(p.title || 'Chưa đặt tên')}</span>
      </label>`
    )
    .join('');

  wrap.querySelectorAll('[data-an-lib-chk]').forEach((chk) =>
    chk.addEventListener('change', () => {
      if (chk.checked) selectedLibProblemIds.add(chk.dataset.anLibChk);
      else selectedLibProblemIds.delete(chk.dataset.anLibChk);
      if (countEl) countEl.textContent = selectedLibProblemIds.size;
    })
  );
}

function applyProblemsToAnalyzer(problems) {
  if (!problems.length) return showToast('Hãy tích chọn ít nhất 1 bài tập trong danh sách.');
  if (problems.length === 1) {
    const p = problems[0];
    document.getElementById('anProblemText').value = `${p.title} (${p.code} / ${toThemisCode(p.code)})\nDạng: ${p.categories || ''}\n\n${p.content || ''}`;
    const nameEl = document.getElementById('anSessionName');
    if (!nameEl.value.trim()) nameEl.value = `Chấm bài ${toThemisCode(p.code)} — ${p.title}`;
  } else {
    document.getElementById('anProblemText').value = problems
      .map(
        (p, idx) =>
          `=== BÀI ${idx + 1}: ${toThemisCode(p.code)} (${p.code}) — ${p.title} ===\nDạng: ${p.categories || ''}\n\n${p.content || ''}`
      )
      .join('\n\n' + '='.repeat(48) + '\n\n');
    const nameEl = document.getElementById('anSessionName');
    if (!nameEl.value.trim()) {
      nameEl.value = `Đề thi (${problems.length} bài): ${problems.map((p) => toThemisCode(p.code)).join(', ')}`;
    }
  }
  const refEl = document.getElementById('anReferenceSolution');
  if (refEl && !refEl.value.trim()) {
    const refs = problems
      .filter((p) => p.solutionCodeCpp || p.solutionCodePy)
      .map((p) => `[${toThemisCode(p.code)}]: ${(p.solutionCodeCpp || p.solutionCodePy).slice(0, 900)}`);
    if (refs.length) refEl.value = refs.join('\n\n');
  }
  showToast(`Đã đưa ${problems.length} bài tập vào đề chấm!`);
}

function preloadProblemInAnalyzer(p) {
  selectedLibProblemIds = new Set([p.id]);
  syncProblemsChecklist();
  applyProblemsToAnalyzer([p]);
}

function renderAnalyzerMediaList() {
  const box = document.getElementById('anAttachedMediaList');
  if (!box) return;
  if (!analyzerMediaList.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML = analyzerMediaList
    .map((m) => {
      const isImg = (m.mimeType || '').startsWith('image/');
      return `
        <div class="an-media-chip">
          ${isImg ? `<img src="data:${m.mimeType};base64,${m.base64Data}" alt="Đề" />` : '<span>📄 PDF</span>'}
          <span><strong>${escapeHtml(m.filename)}</strong> (${((m.sizeBytes || 0) / 1024).toFixed(0)} KB)</span>
          <button type="button" class="px-btn px-btn-red px-btn-sm" style="padding:1px 6px;" data-del-an-media="${m.id}" title="Gỡ tệp này">✕</button>
        </div>`;
    })
    .join('');

  box.querySelectorAll('[data-del-an-media]').forEach((btn) =>
    btn.addEventListener('click', () => {
      analyzerMediaList = analyzerMediaList.filter((x) => x.id !== btn.dataset.delAnMedia);
      renderAnalyzerMediaList();
    })
  );
}

async function handleAnalyzerProblemFiles(files) {
  let textCount = 0;
  let mediaCount = 0;
  const probArea = document.getElementById('anProblemText');

  for (const file of files) {
    if (file.size > 15 * 1024 * 1024) {
      showToast(`Tệp ${file.name} vượt quá 15MB.`);
      continue;
    }
    try {
      const parsed = await parseProblemSourceFile(file);
      if (parsed.kind === 'text' && parsed.extractedText) {
        const cur = probArea.value.trim();
        const header = files.length > 1 || cur ? `=== ĐỀ TỪ TỆP: ${file.name} ===\n` : '';
        probArea.value = (cur ? `${cur}\n\n` : '') + header + parsed.extractedText;
        textCount++;
      } else if (parsed.kind === 'media') {
        analyzerMediaList.push({ id: uid('pmed'), ...parsed });
        mediaCount++;
      }
    } catch (err) {
      showToast(`${file.name}: ${err.message}`);
    }
  }
  renderAnalyzerMediaList();
  if (textCount || mediaCount) {
    showToast(`Đã nạp ${textCount ? `${textCount} tệp văn bản` : ''}${textCount && mediaCount ? ' & ' : ''}${mediaCount ? `${mediaCount} ảnh/PDF đề` : ''}!`);
  }
}

function openSessionInAnalyzer(session) {
  currentSession = JSON.parse(JSON.stringify(session));
  const threshold = Number(currentSession.simThreshold) || 75;
  if (!currentSession.similarityPairs?.length && (currentSession.submissions || []).length >= 2) {
    currentSession.similarityPairs = detectSimilarSubmissions(currentSession.submissions, threshold);
  }
  document.getElementById('anSessionName').value = currentSession.name || '';
  document.getElementById('anMaxScore').value = currentSession.maxScore || 20;
  document.getElementById('anProblemText').value = currentSession.problemText || '';
  document.getElementById('anReferenceSolution').value = currentSession.referenceSolution || '';
  document.getElementById('anSimThreshold').value = threshold;

  analyzerMediaList = Array.isArray(currentSession.problemMedia) ? [...currentSession.problemMedia] : [];
  renderAnalyzerMediaList();

  stagingSubmissions = (currentSession.submissions || []).map((s) => ({ ...s, selected: true }));
  populateProblemFilterDropdown();
  renderLoadedFilesTable();
  renderAnalysisResults();
}

function extractStudentAndProblem(relativePath) {
  const clean = String(relativePath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = clean.split('/').filter(Boolean);
  const fileName = parts[parts.length - 1] || 'unknown.cpp';
  const baseName = fileName.replace(/\.[^.]+$/, '');
  if (parts.length >= 2) {
    const parentDir = parts[parts.length - 2];
    if (parentDir && !GENERIC_FOLDER_NAMES.has(parentDir.toLowerCase())) {
      return { studentName: parentDir.replace(/[_]+/g, ' ').trim(), problemKey: baseName.toUpperCase(), fileName };
    }
  }
  const flatMatch = baseName.match(/^(.+?)[_-]([A-Za-z][A-Za-z0-9]{1,12})$/);
  if (flatMatch && flatMatch[1].length >= 2) {
    return { studentName: flatMatch[1].replace(/[_]+/g, ' ').trim(), problemKey: flatMatch[2].toUpperCase(), fileName };
  }
  return { studentName: baseName.replace(/[_]+/g, ' ').trim(), problemKey: 'GENERAL', fileName };
}

async function handleIncomingFiles(files) {
  let added = 0;
  for (const file of files) {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.zip')) {
      if (!window.JSZip) continue;
      try {
        const zip = await window.JSZip.loadAsync(file);
        for (const entry of Object.values(zip.files)) {
          if (entry.dir) continue;
          const p = entry.name;
          if (p.includes('__MACOSX/') || p.split('/').pop().startsWith('.')) continue;
          const ext = p.split('.').pop().toLowerCase();
          if (!SUPPORTED_EXTS.has(ext)) continue;
          const content = await entry.async('string');
          if (content.length > 350000) continue;
          const meta = extractStudentAndProblem(p);
          stagingSubmissions.push({ id: uid('sub'), ...meta, language: detectLanguageFromFilename(meta.fileName).label, code: content, selected: true, status: 'pending', analysis: null });
          added++;
        }
      } catch (err) {
        showToast(`Lỗi giải nén ${file.name}: ${err.message}`);
      }
    } else {
      const ext = lowerName.split('.').pop();
      if (!SUPPORTED_EXTS.has(ext) || file.size > 350000) continue;
      const content = await file.text();
      const meta = extractStudentAndProblem(file.webkitRelativePath || file.name);
      stagingSubmissions.push({ id: uid('sub'), ...meta, language: detectLanguageFromFilename(meta.fileName).label, code: content, selected: true, status: 'pending', analysis: null });
      added++;
    }
  }
  populateProblemFilterDropdown();
  renderLoadedFilesTable();
  showToast(added > 0 ? `Đã nạp ${added} bài nộp!` : 'Không tìm thấy tệp mã nguồn hợp lệ.');
}

function populateProblemFilterDropdown() {
  const sel = document.getElementById('anFilterProblem');
  if (!sel) return;
  const counts = new Map();
  stagingSubmissions.forEach((s) => counts.set(s.problemKey || 'GENERAL', (counts.get(s.problemKey || 'GENERAL') || 0) + 1));
  sel.innerHTML =
    `<option value="__ALL__">Tất cả tệp đã nạp (${stagingSubmissions.length})</option>` +
    Array.from(counts.keys()).filter((k) => k !== 'GENERAL').sort().map((k) => `<option value="${escapeHtml(k)}">Bài ${escapeHtml(k)} (${counts.get(k)})</option>`).join('');
}

function getFilteredStaging() {
  const k = document.getElementById('anFilterProblem')?.value || '__ALL__';
  return k === '__ALL__' ? stagingSubmissions : stagingSubmissions.filter((s) => s.problemKey === k);
}

function renderLoadedFilesTable() {
  const section = document.getElementById('loadedFilesSection');
  const tbody = document.getElementById('loadedFilesTbody');
  const summary = document.getElementById('loadedFilesSummary');
  if (!section || !tbody) return;
  if (!stagingSubmissions.length) { section.hidden = true; return; }
  section.hidden = false;
  const list = getFilteredStaging();
  summary.textContent = `${list.filter((s) => s.selected).length} / ${list.length} bài được chọn`;

  tbody.innerHTML = list
    .map((s) => {
      const pBadge = s.problemKey && s.problemKey !== 'GENERAL' ? ` <span class="prob-badge">${escapeHtml(s.problemKey)}</span>` : '';
      return `
      <tr>
        <td><input type="checkbox" data-sub-chk="${s.id}" ${s.selected ? 'checked' : ''} /></td>
        <td><input type="text" class="input-compact" style="width:100% !important;min-width:140px;" data-sub-name="${s.id}" value="${escapeHtml(s.studentName)}" /></td>
        <td><code>${escapeHtml(s.fileName)}</code>${pBadge}</td>
        <td>${escapeHtml(s.language)}</td>
        <td>${(s.code || '').split('\n').length}</td>
        <td>
          <div class="inline-actions" style="flex-wrap:nowrap;">
            <button type="button" class="px-copy-btn" data-sub-preview="${s.id}">XEM</button>
            <button type="button" class="px-btn px-btn-red px-btn-sm" style="padding:3px 8px;" data-sub-del="${s.id}" title="Xóa bài này khỏi phiên chấm">✕</button>
          </div>
        </td>
      </tr>`;
    })
    .join('');

  tbody.querySelectorAll('[data-sub-chk]').forEach((c) =>
    c.addEventListener('change', () => {
      const item = stagingSubmissions.find((x) => x.id === c.dataset.subChk);
      if (item) item.selected = c.checked;
      summary.textContent = `${getFilteredStaging().filter((s) => s.selected).length} / ${getFilteredStaging().length} bài được chọn`;
    })
  );
  tbody.querySelectorAll('[data-sub-name]').forEach((inp) =>
    inp.addEventListener('change', () => {
      const item = stagingSubmissions.find((x) => x.id === inp.dataset.subName);
      if (item) item.studentName = inp.value.trim() || item.studentName;
    })
  );
  tbody.querySelectorAll('[data-sub-preview]').forEach((b) =>
    b.addEventListener('click', () => {
      const item = stagingSubmissions.find((x) => x.id === b.dataset.subPreview);
      if (item) openModal({ title: `${item.studentName} — ${item.fileName}`, bodyHtml: `<pre class="clean-pre">${escapeHtml(item.code)}</pre>` });
    })
  );
  tbody.querySelectorAll('[data-sub-del]').forEach((b) =>
    b.addEventListener('click', () => {
      const subId = b.dataset.subDel;
      const target = stagingSubmissions.find((x) => x.id === subId);
      stagingSubmissions = stagingSubmissions.filter((x) => x.id !== subId);
      if (currentSession && !isRunning) {
        currentSession.submissions = (currentSession.submissions || []).filter((x) => x.id !== subId);
        currentSession.similarityPairs = detectSimilarSubmissions(currentSession.submissions, currentSession.simThreshold || 75);
        renderAnalysisResults();
      }
      populateProblemFilterDropdown();
      renderLoadedFilesTable();
      showToast(target ? `Đã xóa bài ${target.fileName} của ${target.studentName}` : 'Đã xóa bài nộp');
    })
  );
}

function ensureSessionInitialized(selectedSubs) {
  const name = document.getElementById('anSessionName').value.trim() || `Đợt chấm ${formatDate(new Date().toISOString())}`;
  const maxScore = Number(document.getElementById('anMaxScore').value) || 20;
  const problemText = document.getElementById('anProblemText').value.trim();
  const referenceSolution = document.getElementById('anReferenceSolution').value.trim();
  const simThreshold = Number(document.getElementById('anSimThreshold').value) || 75;

  if (!currentSession) {
    currentSession = {
      id: uid('sess'),
      name,
      maxScore,
      problemText,
      problemMedia: [...analyzerMediaList],
      referenceSolution,
      simThreshold,
      submissions: selectedSubs.map((s) => ({
        id: s.id, studentName: s.studentName, fileName: s.fileName, problemKey: s.problemKey,
        language: s.language, code: s.code, status: s.status || 'pending', analysis: s.analysis || null, errorMessage: ''
      })),
      similarityPairs: [],
      classSummaryMarkdown: ''
    };
  } else {
    currentSession.name = name;
    currentSession.maxScore = maxScore;
    currentSession.problemText = problemText;
    currentSession.problemMedia = [...analyzerMediaList];
    currentSession.referenceSolution = referenceSolution;
    currentSession.simThreshold = simThreshold;
    const prevMap = new Map((currentSession.submissions || []).map((s) => [s.id, s]));
    currentSession.submissions = selectedSubs.map((s) => {
      const prev = prevMap.get(s.id);
      return prev ? { ...prev, studentName: s.studentName } : { id: s.id, studentName: s.studentName, fileName: s.fileName, problemKey: s.problemKey, language: s.language, code: s.code, status: 'pending', analysis: null, errorMessage: '' };
    });
  }
}

async function gradeSubmissionWithRetry(sub, session, settings, feedbackStyle, signal = null) {
  const payload = {
    problemText: session.problemText,
    problemMedia: session.problemMedia || [],
    referenceSolution: session.referenceSolution,
    maxScore: session.maxScore,
    feedbackStyle,
    submission: sub
  };
  try {
    return await analyzeSubmissionWithAI(payload, settings, signal);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    if (err.httpStatus === 429 || err.isMaxTokens || /429|JSON|MAX_TOKENS|Failed to fetch/i.test(err.message || '')) {
      await new Promise((r) => setTimeout(r, err.httpStatus === 429 ? 2500 : 600));
      if (signal?.aborted) throw err;
      return await analyzeSubmissionWithAI(payload, settings, signal);
    }
    throw err;
  }
}

async function regradeSingleSubmission(subId) {
  if (isRunning) return showToast('Đang chạy chấm hàng loạt, vui lòng đợi hoặc bấm Dừng trước.');
  if (!currentSession) return;
  const sub = currentSession.submissions.find((x) => x.id === subId);
  if (!sub) return;

  const settings = getSettings();
  if (!settings.apiKey) return showToast('Chưa có API Key! Hãy bấm nút CÀI ĐẶT ở góc trên.');

  // Sync latest problem text / media / maxScore from form before regrading
  const formText = document.getElementById('anProblemText')?.value.trim() || '';
  if (formText) currentSession.problemText = formText;
  if (analyzerMediaList.length) currentSession.problemMedia = [...analyzerMediaList];
  currentSession.referenceSolution = document.getElementById('anReferenceSolution')?.value.trim() || currentSession.referenceSolution || '';
  currentSession.maxScore = Number(document.getElementById('anMaxScore')?.value) || currentSession.maxScore || 20;

  if (!currentSession.problemText && !(currentSession.problemMedia || []).length) {
    return showToast('Chưa có đề bài (văn bản hoặc ảnh/PDF).');
  }

  const feedbackStyle = document.getElementById('anFeedbackStyle')?.value || 'balanced';
  sub.status = 'running';
  sub.errorMessage = '';
  renderStudentsResultTable();

  try {
    sub.analysis = await gradeSubmissionWithRetry(sub, currentSession, settings, feedbackStyle, null);
    sub.status = 'done';
    sub.errorMessage = '';
    await saveSession(currentSession);
    await refreshVaultData();
    renderAnalysisResults();
    showToast(`✓ Đã chấm lại bài ${sub.fileName} của ${sub.studentName}!`);
  } catch (err) {
    sub.status = 'error';
    sub.errorMessage = err.message || 'Lỗi khi chấm lại';
    await saveSession(currentSession);
    renderAnalysisResults();
    showToast(`Chấm lại thất bại: ${sub.errorMessage}`);
  }
}

async function runBatchAnalysis(options = {}) {
  if (isRunning) return;
  const onlyIncomplete = Boolean(options?.onlyIncomplete);
  const problemText = document.getElementById('anProblemText').value.trim();
  if (!problemText && !analyzerMediaList.length) {
    return showToast('Vui lòng nhập đề bài hoặc tải tệp đề / ảnh / PDF trước.');
  }
  const selected = getFilteredStaging().filter((s) => s.selected);
  if (!selected.length && !currentSession?.submissions?.length) return showToast('Chưa chọn bài nộp nào.');
  const settings = getSettings();
  if (!settings.apiKey) return showToast('Chưa có API Key! Hãy bấm nút CÀI ĐẶT ở góc trên.');

  if (!onlyIncomplete || !currentSession) {
    ensureSessionInitialized(selected);
  } else {
    currentSession.problemText = problemText || currentSession.problemText;
    if (analyzerMediaList.length) currentSession.problemMedia = [...analyzerMediaList];
    currentSession.referenceSolution = document.getElementById('anReferenceSolution').value.trim();
    currentSession.maxScore = Number(document.getElementById('anMaxScore').value) || 20;
  }
  currentSession.similarityPairs = detectSimilarSubmissions(currentSession.submissions, currentSession.simThreshold);

  if (currentSession.submissions.every((s) => s.status === 'done')) {
    if (onlyIncomplete) return showToast('Không có bài lỗi hoặc chưa chấm nào cần chạy lại.');
    if (!confirm('Tất cả bài đã chấm xong. Chấm lại toàn bộ từ đầu?')) return renderAnalysisResults();
    currentSession.submissions.forEach((s) => { s.status = 'pending'; s.analysis = null; s.errorMessage = ''; });
  }

  const queue = currentSession.submissions.filter((s) => s.status !== 'done');
  const total = currentSession.submissions.length;
  const concurrency = Math.max(1, Math.min(4, Number(document.getElementById('anConcurrency').value) || 3));
  const feedbackStyle = document.getElementById('anFeedbackStyle').value || 'balanced';

  isRunning = true;
  currentAbortController = new AbortController();

  const btnStart = document.getElementById('btnStartBatchAnalysis');
  const btnStop = document.getElementById('btnStopAnalysis');
  const btnRetry = document.getElementById('btnRetryFailed');
  const progWrap = document.getElementById('analysisProgressWrap');
  const progLabel = document.getElementById('analysisProgressLabel');
  const progCount = document.getElementById('analysisProgressCount');
  const progFill = document.getElementById('analysisProgressFill');

  btnStart.disabled = true;
  btnStop.hidden = false;
  btnRetry.hidden = true;
  progWrap.hidden = false;
  renderAnalysisResults();

  let cursor = 0;
  const startTime = Date.now();
  const updateProgress = (currentName = '') => {
    const done = currentSession.submissions.filter((s) => s.status === 'done' || s.status === 'error').length;
    const sec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    progCount.textContent = `${done}/${total} (${sec}s)`;
    progFill.style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
    progLabel.textContent = currentName ? `Đang chấm: ${currentName}...` : `Hoàn tất ${done}/${total}`;
  };
  updateProgress(queue[0] ? `${queue[0].studentName} (${queue[0].fileName})` : '');

  const worker = async () => {
    while (isRunning && cursor < queue.length) {
      const sub = queue[cursor++];
      sub.status = 'running';
      updateProgress(`${sub.studentName} (${sub.fileName})`);
      renderStudentsResultTable();
      try {
        sub.analysis = await gradeSubmissionWithRetry(sub, currentSession, settings, feedbackStyle, currentAbortController.signal);
        sub.status = 'done';
        sub.errorMessage = '';
      } catch (err) {
        if (err.name === 'AbortError') { sub.status = 'pending'; break; }
        sub.status = 'error';
        sub.errorMessage = err.message || 'Lỗi';
      }
      updateProgress();
      renderAnalysisResults();
      if (isRunning && cursor < queue.length) await new Promise((r) => setTimeout(r, 100));
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));
  isRunning = false;
  btnStart.disabled = false;
  btnStop.hidden = true;
  const failed = currentSession.submissions.filter((s) => s.status !== 'done').length;
  btnRetry.hidden = failed === 0;

  await saveSession(currentSession);
  await refreshVaultData();
  renderAnalysisResults();
  showToast(failed ? `Hoàn tất — còn ${failed} bài lỗi/chưa xong (bấm ↻ Chấm lại).` : 'Đã chấm xong toàn bộ bài làm!');
}

function getMaxSimForStudent(studentId) {
  let maxSim = 0, partner = '';
  (currentSession?.similarityPairs || []).forEach((p) => {
    if (p.idA === studentId && p.similarity > maxSim) { maxSim = p.similarity; partner = p.studentB; }
    else if (p.idB === studentId && p.similarity > maxSim) { maxSim = p.similarity; partner = p.studentA; }
  });
  return { maxSim, partner };
}

function renderAnalysisResults() {
  const container = document.getElementById('analyzerResultsContainer');
  if (!container || !currentSession) return;
  container.hidden = false;

  const subs = currentSession.submissions || [];
  const doneSubs = subs.filter((s) => s.status === 'done' && s.analysis);
  const incompleteCount = subs.filter((s) => s.status !== 'done' && s.status !== 'running').length;
  const simPairs = currentSession.similarityPairs || [];
  const maxScore = currentSession.maxScore || 20;

  const btnRetryRes = document.getElementById('btnRetryFailedInResults');
  const failedBadge = document.getElementById('failedCountBadge');
  if (btnRetryRes) btnRetryRes.hidden = isRunning || incompleteCount === 0;
  if (failedBadge) failedBadge.textContent = incompleteCount;

  document.getElementById('resultSessionTitle').textContent = `▣ ${currentSession.name || 'KẾT QUẢ NHẬN XÉT'}`;
  document.getElementById('resultSessionMeta').textContent = `${subs.length} BÀI · THANG ${maxScore}`;
  document.getElementById('tabStudentCount').textContent = subs.length;
  document.getElementById('tabSimCount').textContent = simPairs.length;

  const scores = doneSubs.map((s) => Number(s.analysis.score) || 0);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '—';

  document.getElementById('resultStatsRow').innerHTML = `
    <div class="stat-cell"><div class="stat-cell-val">${doneSubs.length}/${subs.length}</div><div class="stat-cell-lbl">Đã chấm</div></div>
    <div class="stat-cell"><div class="stat-cell-val">${avg}/${maxScore}</div><div class="stat-cell-lbl">Điểm TB</div></div>
    <div class="stat-cell"><div class="stat-cell-val">${scores.length ? Math.max(...scores) : '—'} / ${scores.length ? Math.min(...scores) : '—'}</div><div class="stat-cell-lbl">Cao / Thấp</div></div>
    <div class="stat-cell"><div class="stat-cell-val">${simPairs.length}</div><div class="stat-cell-lbl">Giống nhau</div></div>
  `;

  const box = document.getElementById('aiClassSummaryBox');
  if (currentSession.classSummaryMarkdown) {
    box.hidden = false;
    box.innerHTML = `<div class="row-between" style="margin-bottom:6px;"><strong>TỔNG HỢP NHẬN XÉT CẢ LỚP</strong><button type="button" class="px-copy-btn" id="btnCopyClassSummary">SAO CHÉP</button></div><div>${markdownToSafeHtml(currentSession.classSummaryMarkdown)}</div>`;
    renderMathAndCode(box);
    document.getElementById('btnCopyClassSummary')?.addEventListener('click', () => copyToClipboard(currentSession.classSummaryMarkdown));
  } else {
    box.hidden = true;
  }

  renderStudentsResultTable();
  renderSimilarityTab();
}

function renderStudentsResultTable() {
  const tbody = document.getElementById('resultsTbody');
  if (!tbody || !currentSession) return;
  const q = (document.getElementById('resultSearchInput')?.value || '').trim().toLowerCase();
  const sortMode = document.getElementById('resultSortSelect')?.value || 'name';
  const maxScore = currentSession.maxScore || 20;

  let list = [...(currentSession.submissions || [])];
  if (q) list = list.filter((s) => s.studentName.toLowerCase().includes(q) || s.fileName.toLowerCase().includes(q));
  list.sort((a, b) => {
    if (sortMode === 'score-desc') return (b.analysis?.score ?? -1) - (a.analysis?.score ?? -1);
    if (sortMode === 'score-asc') return (a.analysis?.score ?? 999) - (b.analysis?.score ?? 999);
    if (sortMode === 'sim-desc') return getMaxSimForStudent(b.id).maxSim - getMaxSimForStudent(a.id).maxSim;
    return a.studentName.localeCompare(b.studentName, 'vi');
  });

  tbody.innerHTML = list
    .map((s) => {
      const simInfo = getMaxSimForStudent(s.id);
      const simHtml = simInfo.maxSim ? `<div class="sim-note">⚠ Giống ${escapeHtml(simInfo.partner)} (${simInfo.maxSim}%)</div>` : '';
      const pBadge = s.problemKey && s.problemKey !== 'GENERAL' ? ` <span class="prob-badge">${escapeHtml(s.problemKey)}</span>` : '';
      const stuCell = `<strong>${escapeHtml(s.studentName)}</strong><div class="muted"><code>${escapeHtml(s.fileName)}</code>${pBadge}</div>${simHtml}`;

      if (s.status === 'running') {
        return `<tr><td>${stuCell}</td><td colspan="4" class="muted">⏳ Đang phân tích bài làm...</td></tr>`;
      }
      if (s.status === 'error') {
        return `
          <tr>
            <td>${stuCell}</td>
            <td colspan="3" style="color:#991b1b;font-weight:600;">⚠ ${escapeHtml(s.errorMessage || 'Lỗi hoặc thiếu token')}</td>
            <td>
              <div style="display:flex;flex-direction:column;gap:5px;">
                <button type="button" class="px-btn px-btn-amber px-btn-sm" data-res-regrade="${s.id}">↻ CHẤM LẠI</button>
                <button type="button" class="px-copy-btn" data-res-detail="${s.id}">XEM CODE</button>
              </div>
            </td>
          </tr>`;
      }
      if (s.status !== 'done' || !s.analysis) {
        return `
          <tr>
            <td>${stuCell}</td>
            <td colspan="3" class="muted">Chưa phân tích</td>
            <td>
              <div style="display:flex;flex-direction:column;gap:5px;">
                <button type="button" class="px-btn px-btn-amber px-btn-sm" data-res-regrade="${s.id}">↻ CHẤM NGAY</button>
                <button type="button" class="px-copy-btn" data-res-detail="${s.id}">XEM CODE</button>
              </div>
            </td>
          </tr>`;
      }

      const a = s.analysis;
      const errTags = (a.errors || []).map((e) => `<span class="err-tag">${escapeHtml(e.type)}</span>`).join('');
      return `
        <tr>
          <td>${stuCell}</td>
          <td><span class="score-text">${escapeHtml(a.score)}/${maxScore}</span></td>
          <td><code>${escapeHtml(a.timeComplexity || '—')}</code></td>
          <td>${errTags ? `<div style="margin-bottom:4px;">${errTags}</div>` : ''}${renderBulletFeedbackHtml(a.studentFeedback)}</td>
          <td>
            <div style="display:flex;flex-direction:column;gap:5px;">
              <div style="display:flex;gap:4px;">
                <button type="button" class="px-copy-btn" style="flex:1;background:#fef3c7;" data-res-regrade="${s.id}" title="Chấm lại riêng bài này bằng AI">↻ CHẤM LẠI</button>
                <button type="button" class="px-copy-btn" style="flex:1;" data-res-detail="${s.id}">SỬA</button>
              </div>
              <div style="display:flex;gap:4px;">
                <button type="button" class="px-copy-btn" style="flex:1;" data-res-pdf="${s.id}">PDF</button>
                <button type="button" class="px-copy-btn" style="flex:1;" data-res-docx="${s.id}">WORD</button>
              </div>
            </div>
          </td>
        </tr>`;
    })
    .join('');

  tbody.querySelectorAll('[data-res-regrade]').forEach((b) => b.addEventListener('click', () => regradeSingleSubmission(b.dataset.resRegrade)));
  tbody.querySelectorAll('[data-res-detail]').forEach((b) => b.addEventListener('click', () => openStudentDetailModal(b.dataset.resDetail)));
  tbody.querySelectorAll('[data-res-pdf]').forEach((b) => b.addEventListener('click', () => printStudentCardsToPdf(currentSession, getSettings(), b.dataset.resPdf)));
  tbody.querySelectorAll('[data-res-docx]').forEach((b) => b.addEventListener('click', () => exportStudentCardsToDocx(currentSession, getSettings(), b.dataset.resDocx)));
}

function openStudentDetailModal(subId) {
  const sub = currentSession?.submissions?.find((x) => x.id === subId);
  if (!sub) return;
  const a = sub.analysis;
  const analysisHtml = a
    ? `<div class="form-stack" style="margin-bottom:16px;">
        <div class="form-row">
          <div class="field-block"><label>Điểm (/ ${currentSession.maxScore})</label><input type="number" step="0.5" min="0" max="${currentSession.maxScore}" id="modalEditScore" value="${escapeHtml(a.score)}" /></div>
          <div class="field-block"><label>Mức độ</label><input type="text" id="modalEditLevel" value="${escapeHtml(a.level)}" /></div>
        </div>
        <div class="field-block"><label>Nhận xét gửi học sinh (~100 từ)</label><textarea rows="3" id="modalEditFeedback">${escapeHtml(a.studentFeedback || '')}</textarea></div>
      </div>`
    : '';

  openModal({
    title: `${sub.studentName} — ${sub.fileName}`,
    wide: true,
    bodyHtml: `${analysisHtml}<pre class="clean-pre">${escapeHtml(sub.code)}</pre>`,
    footerHtml: a
      ? `<button type="button" class="px-btn px-btn-amber px-btn-sm" id="btnModalRegradeOne">↻ CHẤM LẠI BÀI NÀY</button>
         <button type="button" class="px-btn px-btn-white px-btn-sm" id="btnModalPrintOnePdf">IN PHIẾU PDF</button>
         <button type="button" class="px-btn px-btn-white px-btn-sm" id="btnModalExportOneDocx">XUẤT PHIẾU WORD</button>
         <button type="button" class="px-btn px-btn-blue px-btn-sm" id="btnSaveStudentEdit">LƯU THAY ĐỔI</button>`
      : `<button type="button" class="px-btn px-btn-amber px-btn-sm" id="btnModalRegradeOne">↻ CHẤM BÀI NÀY</button>
         <button type="button" class="px-btn px-btn-white px-btn-sm" data-close-modal>ĐÓNG</button>`
  });

  document.getElementById('btnModalRegradeOne')?.addEventListener('click', () => {
    closeModal();
    regradeSingleSubmission(sub.id);
  });
  document.getElementById('btnModalPrintOnePdf')?.addEventListener('click', () => printStudentCardsToPdf(currentSession, getSettings(), sub.id));
  document.getElementById('btnModalExportOneDocx')?.addEventListener('click', () => exportStudentCardsToDocx(currentSession, getSettings(), sub.id));
  document.getElementById('btnSaveStudentEdit')?.addEventListener('click', async () => {
    sub.analysis.score = Math.max(0, Math.min(currentSession.maxScore, Number(document.getElementById('modalEditScore').value) || 0));
    sub.analysis.level = document.getElementById('modalEditLevel').value.trim() || sub.analysis.level;
    sub.analysis.studentFeedback = document.getElementById('modalEditFeedback').value.trim();
    await saveSession(currentSession);
    renderAnalysisResults();
    closeModal();
    showToast('Đã lưu chỉnh sửa');
  });
}

function renderSimilarityTab() {
  const container = document.getElementById('similarityPairsContainer');
  if (!container || !currentSession) return;
  const pairs = currentSession.similarityPairs || [];
  if (!pairs.length) {
    container.innerHTML = `<div class="empty-box">KHÔNG CÓ CẶP BÀI GIỐNG NHAU ≥ ${currentSession.simThreshold || 75}%</div>`;
    return;
  }
  container.innerHTML = pairs
    .map((p, idx) => `
      <div class="sim-pair-row">
        <div><strong>${escapeHtml(p.studentA)}</strong> (${escapeHtml(p.fileA)}) ↔ <strong>${escapeHtml(p.studentB)}</strong> (${escapeHtml(p.fileB)})</div>
        <div class="inline-actions">
          <span class="score-text">${p.similarity}%</span>
          <button type="button" class="px-btn px-btn-white px-btn-sm" data-compare-pair="${idx}">ĐỐI CHIẾU</button>
        </div>
      </div>`)
    .join('');

  container.querySelectorAll('[data-compare-pair]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const pair = pairs[Number(btn.dataset.comparePair)];
      const subA = currentSession.submissions.find((s) => s.id === pair.idA);
      const subB = currentSession.submissions.find((s) => s.id === pair.idB);
      if (!subA || !subB) return;
      const { linesA, linesB, sharedA, sharedB } = computeSharedLineIndices(subA.code, subB.code, subA.language, subB.language);
      const renderLines = (lines, sharedSet) =>
        lines.map((l, i) => `<span class="code-line ${sharedSet.has(i) ? 'shared-line' : ''}"><span style="color:#9ca3af;user-select:none;display:inline-block;width:28px;">${i + 1}</span>${escapeHtml(l || ' ')}</span>`).join('');
      openModal({
        title: `ĐỐI CHIẾU (${pair.similarity}%): ${pair.studentA} ↔ ${pair.studentB}`,
        wide: true,
        bodyHtml: `<div class="compare-grid"><div class="compare-pane"><div class="compare-pane-head">${escapeHtml(subA.studentName)}</div><pre class="compare-code">${renderLines(linesA, sharedA)}</pre></div><div class="compare-pane"><div class="compare-pane-head">${escapeHtml(subB.studentName)}</div><pre class="compare-code">${renderLines(linesB, sharedB)}</pre></div></div>`
      });
    })
  );
}

// ============================================================================
// SECTION 10: EVENT BINDING & BOOTSTRAP
// ============================================================================
function initAllEvents() {
  // Top nav & modals
  document.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  document.getElementById('btnCloseModal')?.addEventListener('click', closeModal);
  document.getElementById('modalBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop' || e.target.closest('[data-close-modal]')) closeModal();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  document.getElementById('btnNewProblemWizard')?.addEventListener('click', () => {
    currentProblem = createBlankProblem();
    lastGeneratedBundle = null;
    attachedMedia = null;
    document.getElementById('wizRawInput').value = '';
    document.getElementById('wizExtraNotes').value = '';
    document.getElementById('attachedMediaBox').hidden = true;
    document.getElementById('step1Status').hidden = true;
    document.getElementById('sourceBoxDetails').open = true;
    document.getElementById('generatedBundleCard').hidden = true;
    populateStep1Fields();
    goToStep(1);
    switchView('wizard');
  });

  document.getElementById('btnQuickDemo')?.addEventListener('click', async () => {
    const demoProb = createDemoProblem();
    const demoProb2 = createDemoProblem2();
    const demoSess = createDemoSession();
    demoSess.similarityPairs = detectSimilarSubmissions(demoSess.submissions, 75);
    await saveProblem(demoProb2);
    await saveProblem(demoProb);
    await saveSession(demoSess);
    await refreshVaultData();
    loadProblemIntoWizard(demoProb, 1);
    openSessionInAnalyzer(demoSess);
    switchView('wizard');
    showToast('Đã nạp 2 bài mẫu (TRAMSAC, CHUVI) & đợt chấm mẫu!');
  });

  // Stepper & copy buttons
  document.querySelectorAll('#wizardStepper .px-step').forEach((t) => t.addEventListener('click', () => goToStep(Number(t.dataset.step))));
  document.querySelectorAll('[data-goto-step]').forEach((b) => b.addEventListener('click', () => goToStep(Number(b.dataset.gotoStep))));
  document.querySelectorAll('[data-copy-target]').forEach((b) =>
    b.addEventListener('click', () => {
      const el = document.getElementById(b.dataset.copyTarget);
      if (el) copyToClipboard(el.value, b.dataset.copyLabel || '');
    })
  );

  // Step 1 events
  document.getElementById('btnClearStep1')?.addEventListener('click', () => {
    document.getElementById('wizRawInput').value = '';
    document.getElementById('wizExtraNotes').value = '';
    attachedMedia = null;
    document.getElementById('attachedMediaBox').hidden = true;
    document.getElementById('step1Status').hidden = true;
  });

  document.getElementById('problemSourceFileInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) await handleProblemSourceFile(file);
    e.target.value = '';
  });
  const pDrop = document.getElementById('problemFileDropzone');
  if (pDrop) {
    ['dragenter', 'dragover'].forEach((ev) => pDrop.addEventListener(ev, (e) => e.preventDefault()));
    pDrop.addEventListener('drop', async (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file) await handleProblemSourceFile(file);
    });
  }

  document.getElementById('btnRunStep1Normalize')?.addEventListener('click', async () => {
    const rawInput = document.getElementById('wizRawInput').value.trim();
    if (!rawInput && !attachedMedia) return showToast('Hãy dán đề gốc hoặc đính kèm tệp (.docx, ảnh, PDF).');

    const btn = document.getElementById('btnRunStep1Normalize');
    const st = document.getElementById('step1Status');
    btn.disabled = true;
    btn.textContent = '⏳ ĐANG CHUẨN HÓA...';
    st.hidden = false;
    st.className = 'px-alert';
    st.textContent = attachedMedia ? `Đang đọc tệp ${attachedMedia.filename} và chuẩn hóa sang mẫu VNOJ...` : 'AI đang chuẩn hóa nội dung bài toán sang mẫu VNOJ...';

    try {
      const normalized = await normalizeProblemToVnojWithAI(
        { rawInput, extraNotes: document.getElementById('wizExtraNotes').value.trim(), mediaAttachment: attachedMedia },
        getSettings()
      );
      currentProblem = { id: currentProblem?.id || uid('prob'), ...normalized, testPlan: [], testPlanNotes: '', generatorScript: '' };
      lastGeneratedBundle = null;
      populateStep1Fields();
      await saveProblem(currentProblem);
      await refreshVaultData();
      st.hidden = true;
      document.getElementById('sourceBoxDetails').open = false;
      showToast('Đã chuẩn hóa đề bài thành công!');
    } catch (err) {
      st.className = 'px-alert error';
      st.textContent = err.message;
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = '⚡ CHUẨN HÓA ĐỀ BẰNG AI';
    }
  });

  const codeEl = document.getElementById('edProbCode');
  codeEl?.addEventListener('blur', () => {
    const v = codeEl.value.trim();
    codeEl.value = v && v !== 'thptdd_' ? normalizeVnojCode(v) : 'thptdd_';
    syncStep1Fields();
  });

  ['edProbCode', 'edProbTitle', 'edProbCategories', 'edProbContent', 'edProbSolPy', 'edProbSolCpp'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
      syncStep1Fields();
      if (id === 'edProbContent') renderVnojPreview();
    });
  });

  document.getElementById('contentModeSwitch')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.px-mode-btn');
    if (!btn) return;
    const mode = btn.dataset.cmode;
    document.querySelectorAll('#contentModeSwitch .px-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.getElementById('editorWorkspace').className = `editor-workspace mode-${mode}`;
    if (mode !== 'edit') renderVnojPreview();
  });

  document.getElementById('btnSaveCurrentProblem')?.addEventListener('click', async () => {
    syncStep1Fields();
    if (currentProblem.code === 'thptdd_' && currentProblem.title) {
      currentProblem.code = normalizeVnojCode(currentProblem.title);
      document.getElementById('edProbCode').value = currentProblem.code;
    }
    await saveProblem(currentProblem);
    await refreshVaultData();
    showToast('Đã lưu bài tập vào Kho lưu trữ');
  });

  const dropBtn = document.getElementById('btnExportProblemDrop');
  const dropWrap = dropBtn?.closest('.dropdown');
  dropBtn?.addEventListener('click', (e) => { e.stopPropagation(); dropWrap?.classList.toggle('open'); });
  document.addEventListener('click', () => document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open')));

  document.getElementById('exportProblemMenu')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-pexport]');
    if (!btn) return;
    syncStep1Fields();
    dropWrap?.classList.remove('open');
    const mode = btn.dataset.pexport;
    const s = getSettings();
    if (mode === 'md') exportProblemToVnojMarkdown(currentProblem);
    else if (mode === 'docx-exam') exportProblemToDocx(currentProblem, false, s);
    else if (mode === 'docx-full') exportProblemToDocx(currentProblem, true, s);
    else if (mode === 'pdf-exam') printProblemToPdf(currentProblem, false, s);
  });

  document.getElementById('btnGoToStep2')?.addEventListener('click', async () => {
    syncStep1Fields();
    if (!currentProblem.content.trim()) return showToast('Nội dung bài toán đang trống.');
    if (currentProblem.code === 'thptdd_' && currentProblem.title) {
      currentProblem.code = normalizeVnojCode(currentProblem.title);
      document.getElementById('edProbCode').value = currentProblem.code;
    }
    await saveProblem(currentProblem);
    await refreshVaultData();
    goToStep(2);

    if (!currentProblem.testPlan?.length) {
      if (getSettings().apiKey) {
        await runAiProposeTestPlan();
      } else {
        currentProblem.testPlan = [
          { group: 'Subtask 1 (30%)', points: 30, type: 'sample', count: 1, params: 'Sample đề bài', description: 'Ví dụ mẫu' },
          { group: 'Subtask 1 (30%)', points: 30, type: 'random', count: 2, params: '', description: 'Test nhỏ Subtask 1' },
          { group: 'Subtask 2 (30%)', points: 30, type: 'random', count: 3, params: '', description: 'Test Subtask 2' },
          { group: 'Subtask 3 (40%)', points: 40, type: 'max_constraint', count: 4, params: '', description: 'Test giới hạn tối đa' }
        ];
        renderTestPlanTable();
      }
    }
  });

  // Step 2 & Step 3 events
  document.getElementById('btnRegenerateTestPlan')?.addEventListener('click', runAiProposeTestPlan);
  document.getElementById('btnAddTestPlanRow')?.addEventListener('click', () => {
    syncStep2Table();
    const last = currentProblem.testPlan?.[currentProblem.testPlan.length - 1];
    currentProblem.testPlan.push({ group: last?.group || 'Subtask 1', points: last?.points || 20, type: 'random', count: 2, params: '', description: '' });
    renderTestPlanTable();
  });

  document.getElementById('btnGoToStep3')?.addEventListener('click', async () => {
    syncStep2Table();
    if (!currentProblem.testPlan?.length) return showToast('Bảng mô tả Test Case đang trống.');
    await saveProblem(currentProblem);
    goToStep(3);
    if (!currentProblem.generatorScript?.trim() && getSettings().apiKey) {
      const ok = await runAiWriteGeneratorScript();
      if (ok && currentProblem.solutionCodePy?.trim()) await executeBrowserTestBuild();
    } else if (currentProblem.generatorScript?.trim() && currentProblem.solutionCodePy?.trim() && !lastGeneratedBundle) {
      await executeBrowserTestBuild();
    }
  });

  document.getElementById('btnAiWriteGenScript')?.addEventListener('click', runAiWriteGeneratorScript);
  document.getElementById('btnExecuteTestGeneration')?.addEventListener('click', async () => {
    currentProblem.generatorScript = document.getElementById('edGeneratorScript').value;
    if (!currentProblem.generatorScript.trim()) {
      if (getSettings().apiKey) {
        const ok = await runAiWriteGeneratorScript();
        if (!ok) return;
      } else {
        return showToast('Chưa có Script Python sinh Input.');
      }
    }
    await executeBrowserTestBuild();
  });

  document.getElementById('btnDlThemisZip')?.addEventListener('click', () => {
    if (lastGeneratedBundle?.themisBlob) {
      downloadBlob(lastGeneratedBundle.themisBlob, lastGeneratedBundle.themisZipName);
      showToast(`Đã tải ${lastGeneratedBundle.themisZipName}`);
    }
  });
  document.getElementById('btnDlVnojZip')?.addEventListener('click', () => {
    if (lastGeneratedBundle?.vnojBlob) {
      downloadBlob(lastGeneratedBundle.vnojBlob, lastGeneratedBundle.vnojZipName);
      showToast(`Đã tải ${lastGeneratedBundle.vnojZipName}`);
    }
  });

  // Batch Analyzer events (Multi-problem checklist, Multi-file/image/PDF problem upload, Delete & Regrade)
  document.getElementById('btnAnSelectAllLib')?.addEventListener('click', () => {
    selectedLibProblemIds = new Set(cachedProblems.map((p) => p.id));
    syncProblemsChecklist();
  });
  document.getElementById('btnAnClearLib')?.addEventListener('click', () => {
    selectedLibProblemIds.clear();
    syncProblemsChecklist();
  });
  document.getElementById('btnAnInsertSelectedLib')?.addEventListener('click', () => {
    const chosen = cachedProblems.filter((p) => selectedLibProblemIds.has(p.id));
    applyProblemsToAnalyzer(chosen);
  });

  document.getElementById('anProblemFilesInput')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length) await handleAnalyzerProblemFiles(files);
    e.target.value = '';
  });
  const anProbDrop = document.getElementById('anProblemDropzone');
  if (anProbDrop) {
    ['dragenter', 'dragover'].forEach((ev) => anProbDrop.addEventListener(ev, (e) => e.preventDefault()));
    anProbDrop.addEventListener('drop', async (e) => {
      e.preventDefault();
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) await handleAnalyzerProblemFiles(files);
    });
  }

  document.getElementById('submissionFilesInput')?.addEventListener('change', async (e) => {
    await handleIncomingFiles(Array.from(e.target.files || []));
    e.target.value = '';
  });
  document.getElementById('submissionFolderInput')?.addEventListener('change', async (e) => {
    await handleIncomingFiles(Array.from(e.target.files || []));
    e.target.value = '';
  });

  const cDrop = document.getElementById('codeDropzone');
  if (cDrop) {
    ['dragenter', 'dragover'].forEach((ev) => cDrop.addEventListener(ev, (e) => { e.preventDefault(); cDrop.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach((ev) => cDrop.addEventListener(ev, (e) => { e.preventDefault(); cDrop.classList.remove('dragover'); }));
    cDrop.addEventListener('drop', async (e) => {
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) await handleIncomingFiles(files);
    });
  }

  document.getElementById('anFilterProblem')?.addEventListener('change', renderLoadedFilesTable);
  document.getElementById('chkAllSubmissions')?.addEventListener('change', (e) => {
    getFilteredStaging().forEach((s) => { s.selected = e.target.checked; });
    renderLoadedFilesTable();
  });
  document.getElementById('btnClearSubmissions')?.addEventListener('click', () => {
    stagingSubmissions = [];
    renderLoadedFilesTable();
  });
  document.getElementById('btnNewAnalysisSession')?.addEventListener('click', () => {
    if (isRunning) return;
    currentSession = null;
    stagingSubmissions = [];
    analyzerMediaList = [];
    selectedLibProblemIds.clear();
    document.getElementById('anSessionName').value = '';
    document.getElementById('anProblemText').value = '';
    document.getElementById('anReferenceSolution').value = '';
    document.getElementById('anMaxScore').value = getSettings().defaultScore || 20;
    syncProblemsChecklist();
    renderAnalyzerMediaList();
    renderLoadedFilesTable();
    document.getElementById('analyzerResultsContainer').hidden = true;
    showToast('Đã làm mới phiên chấm');
  });

  document.getElementById('btnRunSimilarityOnly')?.addEventListener('click', () => {
    const selected = getFilteredStaging().filter((s) => s.selected);
    if (selected.length < 2) return showToast('Cần ít nhất 2 bài nộp để kiểm tra trùng lặp.');
    const threshold = Number(document.getElementById('anSimThreshold')?.value) || 75;
    ensureSessionInitialized(selected);
    currentSession.simThreshold = threshold;
    currentSession.similarityPairs = detectSimilarSubmissions(currentSession.submissions, threshold);
    renderAnalysisResults();
    document.querySelector('#resultViewTabs [data-rtab="similarity"]')?.click();
    showToast(currentSession.similarityPairs.length ? `Phát hiện ${currentSession.similarityPairs.length} cặp giống nhau!` : 'Không có cặp bài giống nhau vượt ngưỡng.');
  });

  document.getElementById('btnStartBatchAnalysis')?.addEventListener('click', () => runBatchAnalysis());
  document.getElementById('btnRetryFailed')?.addEventListener('click', () => runBatchAnalysis({ onlyIncomplete: true }));
  document.getElementById('btnRetryFailedInResults')?.addEventListener('click', () => runBatchAnalysis({ onlyIncomplete: true }));
  document.getElementById('btnStopAnalysis')?.addEventListener('click', () => {
    if (currentAbortController) currentAbortController.abort();
    isRunning = false;
    showToast('Đã dừng phân tích');
  });

  document.getElementById('resultViewTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.px-mode-btn');
    if (!btn) return;
    const key = btn.dataset.rtab;
    document.querySelectorAll('#resultViewTabs .px-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.rtab-pane').forEach((p) => p.classList.toggle('active', p.id === `rtab-${key}`));
  });
  document.getElementById('resultSearchInput')?.addEventListener('input', renderStudentsResultTable);
  document.getElementById('resultSortSelect')?.addEventListener('change', renderStudentsResultTable);
  document.getElementById('btnSaveSessionNow')?.addEventListener('click', async () => {
    if (!currentSession) return;
    await saveSession(currentSession);
    await refreshVaultData();
    showToast('Đã lưu kết quả chấm');
  });

  const repBtn = document.getElementById('btnExportStudentReportDrop');
  const repWrap = repBtn?.closest('.dropdown');
  repBtn?.addEventListener('click', (e) => { e.stopPropagation(); repWrap?.classList.toggle('open'); });
  document.getElementById('exportStudentReportMenu')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-rexport]');
    if (!btn || !currentSession) return;
    repWrap?.classList.remove('open');
    const mode = btn.dataset.rexport;
    const s = getSettings();
    if (mode === 'pdf-cards') printStudentCardsToPdf(currentSession, s);
    else if (mode === 'docx-cards') exportStudentCardsToDocx(currentSession, s);
    else if (mode === 'pdf-class') printClassReportToPdf(currentSession, s);
    else if (mode === 'docx-class') exportSessionToDocx(currentSession, s);
    else if (mode === 'xlsx') exportSessionToExcel(currentSession);
  });

  document.getElementById('btnGenerateClassSummary')?.addEventListener('click', async () => {
    if (!currentSession) return;
    const done = (currentSession.submissions || []).filter((s) => s.status === 'done' && s.analysis).length;
    if (!done) return showToast('Chưa có bài chấm xong để tổng hợp.');
    const btn = document.getElementById('btnGenerateClassSummary');
    btn.disabled = true;
    btn.textContent = '⏳ ĐANG TỔNG HỢP...';
    try {
      currentSession.classSummaryMarkdown = await generateClassSummaryWithAI(
        { sessionName: currentSession.name, problemText: currentSession.problemText, maxScore: currentSession.maxScore, results: currentSession.submissions, similarityPairs: currentSession.similarityPairs || [] },
        getSettings()
      );
      await saveSession(currentSession);
      await refreshVaultData();
      renderAnalysisResults();
      showToast('Đã tổng hợp nhận xét cả lớp!');
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = '⚡ TỔNG HỢP LỚP';
    }
  });

  // Vault tabs & search
  document.getElementById('vaultTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.px-mode-btn');
    if (!btn) return;
    const key = btn.dataset.vtab;
    document.querySelectorAll('#vaultTabs .px-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.vtab-pane').forEach((p) => p.classList.toggle('active', p.id === `vtab-${key}`));
  });
  document.getElementById('vaultSearch')?.addEventListener('input', (e) => {
    renderLibraryGrid(e.target.value);
    renderHistoryList(e.target.value);
  });

  // Settings UI
  const providerEl = document.getElementById('setProvider');
  const presetEl = document.getElementById('setModelPreset');
  const modelEl = document.getElementById('setModel');
  const customUrlGroup = document.getElementById('customBaseUrlGroup');
  const customUrlEl = document.getElementById('setCustomBaseUrl');
  const apiKeyEl = document.getElementById('setApiKey');
  const hintEl = document.getElementById('apiKeyHint');
  const schoolEl = document.getElementById('setDefaultSchool');
  const teacherEl = document.getElementById('setDefaultTeacher');
  const scoreEl = document.getElementById('setDefaultScore');

  const renderPresets = (provider, curModel = '') => {
    const list = MODEL_PRESETS[provider] || [];
    presetEl.innerHTML = list.map((m) => `<option value="${m.value}">${m.label}</option>`).join('') + '<option value="__custom">-- Khác --</option>';
    if (list.some((m) => m.value === curModel)) presetEl.value = curModel;
    else if (curModel) presetEl.value = '__custom';
    else if (list[0]) { presetEl.value = list[0].value; modelEl.value = list[0].value; }
    customUrlGroup.hidden = provider !== 'custom';
    hintEl.innerHTML = provider === 'gemini'
      ? 'Lấy miễn phí Gemini API Key tại <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.'
      : provider === 'openai'
      ? 'Lấy OpenAI API Key tại <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">OpenAI Platform</a>.'
      : 'Nhập API Key và Endpoint Base URL tương thích OpenAI.';
  };

  const loadSettingsForm = () => {
    const s = getSettings();
    providerEl.value = s.provider || 'gemini';
    apiKeyEl.value = s.apiKey || '';
    customUrlEl.value = s.customBaseUrl || '';
    modelEl.value = s.model || 'gemini-2.5-flash';
    schoolEl.value = s.defaultSchool || '';
    teacherEl.value = s.defaultTeacher || '';
    scoreEl.value = s.defaultScore || 20;
    document.getElementById('anMaxScore').value = s.defaultScore || 20;
    renderPresets(providerEl.value, modelEl.value);
  };
  loadSettingsForm();

  providerEl.addEventListener('change', () => {
    const first = MODEL_PRESETS[providerEl.value]?.[0]?.value || '';
    modelEl.value = first;
    renderPresets(providerEl.value, first);
  });
  presetEl.addEventListener('change', () => { if (presetEl.value !== '__custom') modelEl.value = presetEl.value; });
  document.getElementById('btnToggleApiKey')?.addEventListener('click', (e) => {
    const isPwd = apiKeyEl.type === 'password';
    apiKeyEl.type = isPwd ? 'text' : 'password';
    e.target.textContent = isPwd ? 'ẨN' : 'HIỆN';
  });

  const readSettingsForm = () => ({
    provider: providerEl.value,
    apiKey: apiKeyEl.value.trim(),
    model: modelEl.value.trim(),
    customBaseUrl: customUrlEl.value.trim(),
    defaultSchool: schoolEl.value.trim(),
    defaultTeacher: teacherEl.value.trim(),
    defaultScore: Number(scoreEl.value) || 20
  });

  document.getElementById('settingsForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings(readSettingsForm());
    updateBadgesAndStatus();
    const st = document.getElementById('settingsStatus');
    st.hidden = false;
    st.className = 'px-alert success';
    st.textContent = '✓ Đã lưu cài đặt thành công!';
    showToast('Đã lưu cài đặt');
  });

  document.getElementById('btnTestApi')?.addEventListener('click', async () => {
    const s = readSettingsForm();
    saveSettings(s);
    updateBadgesAndStatus();
    const st = document.getElementById('settingsStatus');
    st.hidden = false;
    st.className = 'px-alert';
    st.textContent = `⏳ Đang kiểm tra kết nối ${s.provider.toUpperCase()}...`;
    try {
      const res = await testConnection(s);
      st.className = 'px-alert success';
      st.textContent = `✓ Kết nối thành công (${res.reply})!`;
      showToast('Kết nối AI thành công!');
    } catch (err) {
      st.className = 'px-alert error';
      st.textContent = err.message;
      showToast('Kiểm tra API thất bại');
    }
  });

  document.getElementById('btnExportBackup')?.addEventListener('click', async () => {
    const [problems, sessions] = await Promise.all([getAllProblems(), getAllSessions()]);
    const data = { app: 'ChuyenTinPixel', version: 5, exportedAt: new Date().toISOString(), settings: { ...getSettings(), apiKey: '' }, problems, sessions };
    downloadText(JSON.stringify(data, null, 2), `ChuyenTin_Backup_${new Date().toISOString().slice(0, 10)}.json`, 'application/json;charset=utf-8');
    showToast('Đã xuất tệp sao lưu .json');
  });

  document.getElementById('importBackupInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      let pc = 0, sc = 0;
      for (const p of data.problems || []) { if (p?.id) { await saveProblem(p); pc++; } }
      for (const s of data.sessions || []) { if (s?.id) { await saveSession(s); sc++; } }
      await refreshVaultData();
      loadSettingsForm();
      showToast(`Đã nhập ${pc} bài tập & ${sc} đợt chấm!`);
    } catch (err) {
      showToast(`Lỗi nhập sao lưu: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('btnWipeAllData')?.addEventListener('click', async () => {
    if (!confirm('Xóa toàn bộ bài tập và lịch sử chấm trên trình duyệt này?')) return;
    await Promise.all([idbClear(STORE_PROBLEMS), idbClear(STORE_SESSIONS)]);
    await refreshVaultData();
    showToast('Đã xóa toàn bộ dữ liệu');
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!document.getElementById('edProbCode')) return;
  initAllEvents();
  populateStep1Fields();
  await refreshVaultData();
});
