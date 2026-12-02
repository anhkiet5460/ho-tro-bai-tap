// Minimalist Batch Student Code Analyzer & Beautiful PDF/Word Feedback Card Exporter

import { analyzeSubmissionWithAI, generateClassSummaryWithAI } from './ai.js?v=4';
import {
  exportSessionToDocx,
  exportSessionToExcel,
  exportStudentCardsToDocx,
  printClassReportToPdf,
  printStudentCardsToPdf
} from './exporter.js';
import { computeSharedLineIndices, detectSimilarSubmissions } from './similarity.js';
import { deleteSession, getAllProblems, getAllSessions, getSettings, saveSession } from './storage.js';
import {
  closeModal,
  copyToClipboard,
  detectLanguageFromFilename,
  escapeHtml,
  formatDate,
  markdownToSafeHtml,
  openModal,
  renderMathAndCode,
  showToast,
  uid
} from './utils.js';

const SUPPORTED_EXTS = new Set(['cpp', 'c', 'cc', 'cxx', 'h', 'py', 'pas', 'pp', 'java', 'txt']);
const GENERIC_FOLDER_NAMES = new Set(['src', 'code', 'submissions', 'bainop', 'bai_nop', 'tests', 'source', 'files']);

let loadedProblems = [];
let cachedSessions = [];
let currentSession = null;
let stagingSubmissions = [];
let isRunning = false;
let currentAbortController = null;
let onSessionChangeCallback = () => {};

export function initAnalyzerModule({ onSessionChange }) {
  onSessionChangeCallback = onSessionChange || (() => {});
  applyAnalyzerDefaults();
  bindAnalyzerEvents();
}

export function applyAnalyzerDefaults() {
  const s = getSettings();
  const maxScoreEl = document.getElementById('anMaxScore');
  if (maxScoreEl && !currentSession) maxScoreEl.value = s.defaultScore || 20;
}

export async function syncProblemsIntoAnalyzerDropdown() {
  loadedProblems = await getAllProblems();
  const sel = document.getElementById('anLibraryProblemSelect');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML =
    '<option value="">-- Nhập đề thủ công --</option>' +
    loadedProblems.map((p) => `<option value="${p.id}">${escapeHtml(p.code)} — ${escapeHtml(p.title)}</option>`).join('');
  if (loadedProblems.some((x) => x.id === prev)) sel.value = prev;
}

export function preloadProblemInAnalyzer(problem) {
  syncProblemsIntoAnalyzerDropdown().then(() => {
    const sel = document.getElementById('anLibraryProblemSelect');
    if (sel) sel.value = problem.id;
    fillProblemFields(problem);
  });
}

function fillProblemFields(p) {
  if (!p) return;
  document.getElementById('anProblemText').value = [
    `${p.title} (${p.code})`,
    p.categories ? `Dạng bài: ${p.categories}` : '',
    '',
    p.content || ''
  ]
    .filter(Boolean)
    .join('\n');

  const nameEl = document.getElementById('anSessionName');
  if (!nameEl.value.trim()) nameEl.value = `Chấm bài ${p.code} — ${p.title}`;
}

export function openSessionInAnalyzer(session) {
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

  stagingSubmissions = (currentSession.submissions || []).map((s) => ({ ...s, selected: true }));
  populateProblemFilterDropdown();
  renderLoadedFilesTable();
  renderAnalysisResults();
}

export async function refreshHistory(searchQuery = '') {
  cachedSessions = await getAllSessions();
  renderHistoryList(searchQuery);
  return cachedSessions;
}

export function renderHistoryList(searchQuery = '') {
  const listEl = document.getElementById('historyList');
  if (!listEl) return;
  const q = (searchQuery || document.getElementById('vaultSearch')?.value || '').trim().toLowerCase();
  const filtered = cachedSessions.filter((s) => !q || (s.name || '').toLowerCase().includes(q));

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-box">Chưa có lịch sử chấm bài nào.</div>`;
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
            <button type="button" class="btn btn-outline btn-sm" data-hist-open="${s.id}">Mở kết quả</button>
            <button type="button" class="btn btn-outline btn-sm" data-hist-pdf="${s.id}">Phiếu PDF</button>
            <button type="button" class="btn btn-outline btn-sm" data-hist-docx="${s.id}">Phiếu Word</button>
            <button type="button" class="btn btn-ghost btn-sm" data-hist-del="${s.id}">Xóa</button>
          </div>
        </div>`;
    })
    .join('');

  listEl.querySelectorAll('[data-hist-open]').forEach((b) =>
    b.addEventListener('click', () => {
      const sess = cachedSessions.find((x) => x.id === b.dataset.histOpen);
      if (sess) {
        openSessionInAnalyzer(sess);
        document.querySelector('.nav-link[data-view="analyzer"]')?.click();
      }
    })
  );
  listEl.querySelectorAll('[data-hist-pdf]').forEach((b) =>
    b.addEventListener('click', () => {
      const sess = cachedSessions.find((x) => x.id === b.dataset.histPdf);
      if (sess) printStudentCardsToPdf(sess, getSettings());
    })
  );
  listEl.querySelectorAll('[data-hist-docx]').forEach((b) =>
    b.addEventListener('click', () => {
      const sess = cachedSessions.find((x) => x.id === b.dataset.histDocx);
      if (sess) exportStudentCardsToDocx(sess, getSettings());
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
      await refreshHistory();
      onSessionChangeCallback();
      showToast('Đã xóa đợt chấm');
    })
  );
}

function bindAnalyzerEvents() {
  document.getElementById('anLibraryProblemSelect')?.addEventListener('change', (e) => {
    const p = loadedProblems.find((x) => x.id === e.target.value);
    if (p) fillProblemFields(p);
  });

  const dropzone = document.getElementById('codeDropzone');
  document.getElementById('submissionFilesInput')?.addEventListener('change', async (e) => {
    await handleIncomingFiles(Array.from(e.target.files || []));
    e.target.value = '';
  });
  document.getElementById('submissionFolderInput')?.addEventListener('change', async (e) => {
    await handleIncomingFiles(Array.from(e.target.files || []));
    e.target.value = '';
  });

  if (dropzone) {
    ['dragenter', 'dragover'].forEach((ev) =>
      dropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      })
    );
    ['dragleave', 'drop'].forEach((ev) =>
      dropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
      })
    );
    dropzone.addEventListener('drop', async (e) => {
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) await handleIncomingFiles(files);
    });
  }

  document.getElementById('anFilterProblem')?.addEventListener('change', renderLoadedFilesTable);
  document.getElementById('chkAllSubmissions')?.addEventListener('change', (e) => {
    getFilteredStaging().forEach((s) => {
      s.selected = e.target.checked;
    });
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
    document.getElementById('anSessionName').value = '';
    document.getElementById('anProblemText').value = '';
    document.getElementById('anReferenceSolution').value = '';
    document.getElementById('anLibraryProblemSelect').value = '';
    applyAnalyzerDefaults();
    renderLoadedFilesTable();
    document.getElementById('analyzerResultsContainer').hidden = true;
    showToast('Đã làm mới phiên chấm');
  });

  document.getElementById('btnRunSimilarityOnly')?.addEventListener('click', () => {
    const selected = getFilteredStaging().filter((s) => s.selected);
    if (selected.length < 2) {
      showToast('Cần ít nhất 2 bài nộp để kiểm tra trùng lặp.', 'warning');
      return;
    }
    const threshold = Number(document.getElementById('anSimThreshold')?.value) || 75;
    ensureSessionInitialized(selected);
    currentSession.simThreshold = threshold;
    currentSession.similarityPairs = detectSimilarSubmissions(currentSession.submissions, threshold);
    renderAnalysisResults();
    switchResultTab('similarity');
    showToast(
      currentSession.similarityPairs.length
        ? `Phát hiện ${currentSession.similarityPairs.length} cặp giống nhau ≥ ${threshold}%`
        : `Không có cặp bài giống nhau ≥ ${threshold}%`
    );
  });

  document.getElementById('btnStartBatchAnalysis')?.addEventListener('click', () => runBatchAnalysis());
  document.getElementById('btnRetryFailed')?.addEventListener('click', () => runBatchAnalysis());
  document.getElementById('btnStopAnalysis')?.addEventListener('click', () => {
    if (currentAbortController) currentAbortController.abort();
    isRunning = false;
    showToast('Đã dừng phân tích');
  });

  document.getElementById('resultViewTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.subnav-btn');
    if (btn) switchResultTab(btn.dataset.rtab);
  });

  document.getElementById('resultSearchInput')?.addEventListener('input', renderStudentsResultTable);
  document.getElementById('resultSortSelect')?.addEventListener('change', renderStudentsResultTable);

  document.getElementById('btnSaveSessionNow')?.addEventListener('click', async () => {
    if (!currentSession) return;
    await saveSession(currentSession);
    await refreshHistory();
    onSessionChangeCallback();
    showToast('Đã lưu kết quả');
  });

  const repBtn = document.getElementById('btnExportStudentReportDrop');
  const repWrap = repBtn?.closest('.dropdown');
  repBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    repWrap?.classList.toggle('open');
  });
  document.addEventListener('click', () => repWrap?.classList.remove('open'));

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
    if (!done) {
      showToast('Chưa có bài chấm xong để tổng hợp.', 'warning');
      return;
    }
    const btn = document.getElementById('btnGenerateClassSummary');
    btn.disabled = true;
    btn.textContent = 'Đang tổng hợp...';
    try {
      currentSession.classSummaryMarkdown = await generateClassSummaryWithAI(
        {
          sessionName: currentSession.name,
          problemText: currentSession.problemText,
          maxScore: currentSession.maxScore,
          results: currentSession.submissions,
          similarityPairs: currentSession.similarityPairs || []
        },
        getSettings()
      );
      await saveSession(currentSession);
      await refreshHistory();
      renderClassSummaryBox();
      showToast('Đã tổng hợp nhận xét cả lớp');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Tổng hợp cả lớp';
    }
  });
}

function switchResultTab(tabName) {
  document.querySelectorAll('#resultViewTabs .subnav-btn').forEach((b) => b.classList.toggle('active', b.dataset.rtab === tabName));
  document.querySelectorAll('.rtab-pane').forEach((p) => p.classList.toggle('active', p.id === `rtab-${tabName}`));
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
          stagingSubmissions.push({
            id: uid('sub'),
            ...meta,
            language: detectLanguageFromFilename(meta.fileName).label,
            code: content,
            selected: true,
            status: 'pending',
            analysis: null
          });
          added++;
        }
      } catch (err) {
        showToast(`Lỗi giải nén ${file.name}: ${err.message}`, 'error');
      }
    } else {
      const ext = lowerName.split('.').pop();
      if (!SUPPORTED_EXTS.has(ext) || file.size > 350000) continue;
      const content = await file.text();
      const meta = extractStudentAndProblem(file.webkitRelativePath || file.name);
      stagingSubmissions.push({
        id: uid('sub'),
        ...meta,
        language: detectLanguageFromFilename(meta.fileName).label,
        code: content,
        selected: true,
        status: 'pending',
        analysis: null
      });
      added++;
    }
  }
  populateProblemFilterDropdown();
  renderLoadedFilesTable();
  if (added > 0) showToast(`Đã nạp ${added} bài nộp`);
  else showToast('Không tìm thấy tệp mã nguồn hợp lệ.', 'warning');
}

function populateProblemFilterDropdown() {
  const sel = document.getElementById('anFilterProblem');
  if (!sel) return;
  const counts = new Map();
  stagingSubmissions.forEach((s) => counts.set(s.problemKey || 'GENERAL', (counts.get(s.problemKey || 'GENERAL') || 0) + 1));
  sel.innerHTML =
    `<option value="__ALL__">Tất cả tệp đã nạp (${stagingSubmissions.length})</option>` +
    Array.from(counts.keys())
      .filter((k) => k !== 'GENERAL')
      .sort()
      .map((k) => `<option value="${escapeHtml(k)}">Bài ${escapeHtml(k)} (${counts.get(k)})</option>`)
      .join('');
}

function getFilteredStaging() {
  const filterKey = document.getElementById('anFilterProblem')?.value || '__ALL__';
  return filterKey === '__ALL__' ? stagingSubmissions : stagingSubmissions.filter((s) => s.problemKey === filterKey);
}

function renderLoadedFilesTable() {
  const section = document.getElementById('loadedFilesSection');
  const tbody = document.getElementById('loadedFilesTbody');
  const summary = document.getElementById('loadedFilesSummary');
  if (!section || !tbody) return;
  if (!stagingSubmissions.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  const list = getFilteredStaging();
  summary.textContent = `${list.filter((s) => s.selected).length} / ${list.length} bài được chọn`;

  tbody.innerHTML = list
    .map(
      (s) => `
      <tr>
        <td><input type="checkbox" data-sub-chk="${s.id}" ${s.selected ? 'checked' : ''} /></td>
        <td><input type="text" class="input-compact" style="width:100% !important;min-width:140px;" data-sub-name="${s.id}" value="${escapeHtml(s.studentName)}" /></td>
        <td><code>${escapeHtml(s.fileName)}</code></td>
        <td>${escapeHtml(s.language)}</td>
        <td>${(s.code || '').split('\n').length}</td>
        <td><button type="button" class="text-btn" data-sub-preview="${s.id}">Xem</button></td>
      </tr>`
    )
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
      if (!item) return;
      openModal({
        title: `${item.studentName} — ${item.fileName}`,
        bodyHtml: `<pre class="clean-pre">${escapeHtml(item.code)}</pre>`
      });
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
      referenceSolution,
      simThreshold,
      submissions: selectedSubs.map((s) => ({
        id: s.id,
        studentName: s.studentName,
        fileName: s.fileName,
        problemKey: s.problemKey,
        language: s.language,
        code: s.code,
        status: s.status || 'pending',
        analysis: s.analysis || null,
        errorMessage: ''
      })),
      similarityPairs: [],
      classSummaryMarkdown: ''
    };
  } else {
    currentSession.name = name;
    currentSession.maxScore = maxScore;
    currentSession.problemText = problemText;
    currentSession.referenceSolution = referenceSolution;
    currentSession.simThreshold = simThreshold;
    const prevMap = new Map((currentSession.submissions || []).map((s) => [s.id, s]));
    currentSession.submissions = selectedSubs.map((s) => {
      const prev = prevMap.get(s.id);
      return prev
        ? { ...prev, studentName: s.studentName }
        : { id: s.id, studentName: s.studentName, fileName: s.fileName, problemKey: s.problemKey, language: s.language, code: s.code, status: 'pending', analysis: null, errorMessage: '' };
    });
  }
}

async function runBatchAnalysis() {
  if (isRunning) return;
  const problemText = document.getElementById('anProblemText').value.trim();
  if (!problemText) {
    showToast('Vui lòng nhập nội dung đề bài trước.', 'warning');
    return;
  }
  const selected = getFilteredStaging().filter((s) => s.selected);
  if (!selected.length) {
    showToast('Chưa chọn bài nộp nào.', 'warning');
    return;
  }
  const settings = getSettings();
  if (!settings.apiKey) {
    showToast('Chưa cấu hình API Key trong mục Cài đặt.', 'error');
    return;
  }

  ensureSessionInitialized(selected);
  currentSession.similarityPairs = detectSimilarSubmissions(currentSession.submissions, currentSession.simThreshold);

  if (currentSession.submissions.every((s) => s.status === 'done')) {
    if (!confirm('Tất cả bài đã chấm xong. Chấm lại từ đầu?')) {
      renderAnalysisResults();
      return;
    }
    currentSession.submissions.forEach((s) => {
      s.status = 'pending';
      s.analysis = null;
      s.errorMessage = '';
    });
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
    progLabel.textContent = currentName ? `Đang phân tích: ${currentName}...` : `Hoàn tất ${done}/${total}`;
  };
  updateProgress(queue[0]?.studentName || '');

  const gradeWithRetry = async (sub) => {
    try {
      return await analyzeSubmissionWithAI(
        {
          problemText: currentSession.problemText,
          referenceSolution: currentSession.referenceSolution,
          maxScore: currentSession.maxScore,
          feedbackStyle,
          submission: sub
        },
        settings,
        currentAbortController.signal
      );
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      if (err.httpStatus === 429 || /429|JSON|Failed to fetch/i.test(err.message || '')) {
        await new Promise((r) => setTimeout(r, err.httpStatus === 429 ? 2500 : 600));
        if (!isRunning) throw err;
        return await analyzeSubmissionWithAI(
          {
            problemText: currentSession.problemText,
            referenceSolution: currentSession.referenceSolution,
            maxScore: currentSession.maxScore,
            feedbackStyle,
            submission: sub
          },
          settings,
          currentAbortController.signal
        );
      }
      throw err;
    }
  };

  const worker = async () => {
    while (isRunning && cursor < queue.length) {
      const sub = queue[cursor++];
      sub.status = 'running';
      updateProgress(sub.studentName);
      renderStudentsResultTable();
      try {
        sub.analysis = await gradeWithRetry(sub);
        sub.status = 'done';
        sub.errorMessage = '';
      } catch (err) {
        if (err.name === 'AbortError') {
          sub.status = 'pending';
          break;
        }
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
  const failed = currentSession.submissions.filter((s) => s.status === 'error').length;
  btnRetry.hidden = failed === 0;

  await saveSession(currentSession);
  await refreshHistory();
  onSessionChangeCallback();
  showToast(failed ? `Hoàn tất với ${failed} bài lỗi.` : 'Đã phân tích xong toàn bộ bài làm');
}

function renderAnalysisResults() {
  const container = document.getElementById('analyzerResultsContainer');
  if (!container || !currentSession) return;
  container.hidden = false;

  const subs = currentSession.submissions || [];
  const doneSubs = subs.filter((s) => s.status === 'done' && s.analysis);
  const simPairs = currentSession.similarityPairs || [];
  const maxScore = currentSession.maxScore || 20;

  document.getElementById('resultSessionTitle').textContent = currentSession.name || 'Kết quả nhận xét';
  document.getElementById('resultSessionMeta').textContent = `${subs.length} học sinh · Thang điểm ${maxScore}`;
  document.getElementById('tabStudentCount').textContent = subs.length;
  document.getElementById('tabSimCount').textContent = simPairs.length;

  const scores = doneSubs.map((s) => Number(s.analysis.score) || 0);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '—';

  document.getElementById('resultStatsRow').innerHTML = `
    <div class="stat-cell"><div class="stat-cell-val">${doneSubs.length}/${subs.length}</div><div class="stat-cell-lbl">Đã chấm</div></div>
    <div class="stat-cell"><div class="stat-cell-val">${avg}/${maxScore}</div><div class="stat-cell-lbl">Điểm trung bình</div></div>
    <div class="stat-cell"><div class="stat-cell-val">${scores.length ? Math.max(...scores) : '—'} / ${scores.length ? Math.min(...scores) : '—'}</div><div class="stat-cell-lbl">Cao nhất / Thấp nhất</div></div>
    <div class="stat-cell"><div class="stat-cell-val">${simPairs.length}</div><div class="stat-cell-lbl">Cặp giống nhau</div></div>
  `;

  renderClassSummaryBox();
  renderStudentsResultTable();
  renderSimilarityTab();
}

function renderClassSummaryBox() {
  const box = document.getElementById('aiClassSummaryBox');
  if (!box) return;
  if (!currentSession?.classSummaryMarkdown) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.innerHTML = `
    <div class="row-between" style="margin-bottom:8px;">
      <strong>Tổng hợp nhận xét cả lớp</strong>
      <button type="button" class="copy-link" id="btnCopyClassSummary">Sao chép</button>
    </div>
    <div>${markdownToSafeHtml(currentSession.classSummaryMarkdown)}</div>`;
  renderMathAndCode(box);
  document.getElementById('btnCopyClassSummary')?.addEventListener('click', () => copyToClipboard(currentSession.classSummaryMarkdown));
}

function getMaxSimForStudent(studentId) {
  let maxSim = 0;
  let partner = '';
  (currentSession?.similarityPairs || []).forEach((p) => {
    if (p.idA === studentId && p.similarity > maxSim) {
      maxSim = p.similarity;
      partner = p.studentB;
    } else if (p.idB === studentId && p.similarity > maxSim) {
      maxSim = p.similarity;
      partner = p.studentA;
    }
  });
  return { maxSim, partner };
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
      const simHtml = simInfo.maxSim ? `<div class="sim-note">Giống ${escapeHtml(simInfo.partner)} (${simInfo.maxSim}%)</div>` : '';

      if (s.status === 'running') {
        return `<tr><td><strong>${escapeHtml(s.studentName)}</strong>${simHtml}</td><td colspan="4" class="muted">Đang phân tích...</td></tr>`;
      }
      if (s.status === 'error') {
        return `<tr><td><strong>${escapeHtml(s.studentName)}</strong>${simHtml}</td><td colspan="3" style="color:var(--danger);">${escapeHtml(s.errorMessage)}</td><td><button class="text-btn" data-res-detail="${s.id}">Mã nguồn</button></td></tr>`;
      }
      if (s.status !== 'done' || !s.analysis) {
        return `<tr><td><strong>${escapeHtml(s.studentName)}</strong>${simHtml}</td><td colspan="3" class="muted">Chưa phân tích</td><td><button class="text-btn" data-res-detail="${s.id}">Mã nguồn</button></td></tr>`;
      }

      const a = s.analysis;
      const errTags = (a.errors || []).map((e) => `<span class="err-tag">${escapeHtml(e.type)}</span>`).join('');
      return `
        <tr>
          <td>
            <strong>${escapeHtml(s.studentName)}</strong>
            <div class="muted">${escapeHtml(s.fileName)}</div>
            ${simHtml}
          </td>
          <td><span class="score-text">${escapeHtml(a.score)}/${maxScore}</span></td>
          <td><code>${escapeHtml(a.timeComplexity || '—')}</code></td>
          <td>
            ${errTags ? `<div style="margin-bottom:4px;">${errTags}</div>` : ''}
            <div>${escapeHtml(a.studentFeedback || '')}</div>
          </td>
          <td>
            <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start;">
              <button type="button" class="text-btn" data-res-detail="${s.id}">Chi tiết / Sửa</button>
              <div class="inline-actions" style="gap:8px;">
                <button type="button" class="copy-link" data-res-pdf="${s.id}">PDF</button>
                <button type="button" class="copy-link" data-res-docx="${s.id}">Word</button>
              </div>
            </div>
          </td>
        </tr>`;
    })
    .join('');

  tbody.querySelectorAll('[data-res-detail]').forEach((b) => b.addEventListener('click', () => openStudentDetailModal(b.dataset.resDetail)));
  tbody.querySelectorAll('[data-res-pdf]').forEach((b) => b.addEventListener('click', () => printStudentCardsToPdf(currentSession, getSettings(), b.dataset.resPdf)));
  tbody.querySelectorAll('[data-res-docx]').forEach((b) => b.addEventListener('click', () => exportStudentCardsToDocx(currentSession, getSettings(), b.dataset.resDocx)));
}

function openStudentDetailModal(subId) {
  const sub = currentSession?.submissions?.find((x) => x.id === subId);
  if (!sub) return;
  const a = sub.analysis;

  const analysisHtml = a
    ? `
      <div class="form-stack" style="margin-bottom:18px;">
        <div class="form-row">
          <div class="field-block">
            <label>Điểm (/ ${currentSession.maxScore})</label>
            <input type="number" step="0.5" min="0" max="${currentSession.maxScore}" id="modalEditScore" value="${escapeHtml(a.score)}" />
          </div>
          <div class="field-block">
            <label>Mức độ</label>
            <input type="text" id="modalEditLevel" value="${escapeHtml(a.level)}" />
          </div>
        </div>
        <div class="field-block">
          <label>Nhận xét gửi học sinh</label>
          <textarea rows="3" id="modalEditFeedback">${escapeHtml(a.studentFeedback || '')}</textarea>
        </div>
        <div class="muted">
          <strong>Hướng giải:</strong> ${escapeHtml(a.approach)} · <strong>Subtask:</strong> ${escapeHtml(a.estimatedSubtasks)} · <strong>Độ phức tạp:</strong> ${escapeHtml(a.timeComplexity)}
        </div>
      </div>`
    : '';

  openModal({
    title: `${sub.studentName} — ${sub.fileName}`,
    wide: true,
    bodyHtml: `${analysisHtml}<pre class="clean-pre">${escapeHtml(sub.code)}</pre>`,
    footerHtml: a
      ? `<button type="button" class="btn btn-outline btn-sm" id="btnModalPrintOnePdf">In phiếu PDF</button>
         <button type="button" class="btn btn-outline btn-sm" id="btnModalExportOneDocx">Xuất phiếu Word</button>
         <button type="button" class="btn btn-primary btn-sm" id="btnSaveStudentEdit">Lưu thay đổi</button>`
      : `<button type="button" class="btn btn-outline btn-sm" data-close-modal>Đóng</button>`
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
    showToast('Đã lưu thay đổi');
  });
}

function renderSimilarityTab() {
  const container = document.getElementById('similarityPairsContainer');
  if (!container || !currentSession) return;
  const pairs = currentSession.similarityPairs || [];
  if (!pairs.length) {
    container.innerHTML = `<div class="empty-box">Không phát hiện cặp bài giống nhau ≥ ${currentSession.simThreshold || 75}%.</div>`;
    return;
  }

  container.innerHTML = pairs
    .map(
      (p, idx) => `
      <div class="sim-pair-row">
        <div>
          <strong>${escapeHtml(p.studentA)}</strong> (${escapeHtml(p.fileA)}) ↔ <strong>${escapeHtml(p.studentB)}</strong> (${escapeHtml(p.fileB)})
        </div>
        <div class="inline-actions">
          <strong class="mono-input" style="font-size:14px;">${p.similarity}%</strong>
          <button type="button" class="btn btn-outline btn-sm" data-compare-pair="${idx}">Đối chiếu mã nguồn</button>
        </div>
      </div>`
    )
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
        title: `Đối chiếu (${pair.similarity}%): ${pair.studentA} ↔ ${pair.studentB}`,
        wide: true,
        bodyHtml: `
          <div class="compare-grid">
            <div class="compare-pane"><div class="compare-pane-head">${escapeHtml(subA.studentName)} — ${escapeHtml(subA.fileName)}</div><pre class="compare-code">${renderLines(linesA, sharedA)}</pre></div>
            <div class="compare-pane"><div class="compare-pane-head">${escapeHtml(subB.studentName)} — ${escapeHtml(subB.fileName)}</div><pre class="compare-code">${renderLines(linesB, sharedB)}</pre></div>
          </div>`
      });
    })
  );
}
