// 4-Step VNOJ Problem Normalization, Editable Test Plan, In-Browser Pyodide Test Generation & Vault Problems

import {
  generateTestScriptWithAI,
  normalizeProblemToVnojWithAI,
  proposeTestPlanWithAI
} from './ai.js';
import { parseProblemSourceFile } from './docParser.js';
import {
  exportProblemToDocx,
  exportProblemToVnojMarkdown,
  printProblemToPdf
} from './exporter.js';
import {
  buildStandaloneLocalMakerScript,
  buildVnojStatementMd,
  generateTestSuiteInBrowser,
  verifySamplesInBrowser
} from './pyodideRunner.js';
import { deleteProblem, getAllProblems, getSettings, saveProblem } from './storage.js';
import {
  copyToClipboard,
  downloadBlob,
  downloadText,
  escapeHtml,
  formatDate,
  markdownToSafeHtml,
  openModal,
  renderMathAndCode,
  showToast,
  uid
} from './utils.js';

const CASE_TYPE_OPTIONS = [
  { value: 'sample', label: 'Ví dụ mẫu (Sample)' },
  { value: 'edge_min', label: 'Biên nhỏ nhất' },
  { value: 'edge_special', label: 'Đặc biệt / Tràn số' },
  { value: 'random', label: 'Ngẫu nhiên' },
  { value: 'anti_greedy', label: 'Chống tham lam / Bẫy' },
  { value: 'max_constraint', label: 'Giới hạn lớn (Max)' }
];

let currentStep = 1;
let currentProblem = null;
let lastGeneratedArtifacts = null; // In-memory ZIP blobs for instant download
let attachedMedia = null;
let cachedProblems = [];
let onLibraryUpdated = () => {};
let onSendProblemToAnalyzer = () => {};

export function initProblemWizard({ onChange, onSendToAnalyzer }) {
  onLibraryUpdated = onChange || (() => {});
  onSendProblemToAnalyzer = onSendToAnalyzer || (() => {});

  applyWizardDefaults();
  bindStepperAndStep1();
  bindStep2Editor();
  bindStep3TestPlan();
  bindStep4Execution();
}

export function applyWizardDefaults() {
  const s = getSettings();
  const scoreEl = document.getElementById('wizMaxScore');
  if (scoreEl && !currentProblem) scoreEl.value = s.defaultScore || 20;
}

export function startNewProblemWizard() {
  currentProblem = null;
  lastGeneratedArtifacts = null;
  attachedMedia = null;
  document.getElementById('wizRawInput').value = '';
  document.getElementById('wizExtraNotes').value = '';
  document.getElementById('attachedMediaBox').hidden = true;
  document.getElementById('step1Status').hidden = true;
  document.getElementById('generatedBundleCard').hidden = true;
  document.getElementById('sampleVerifyResults').innerHTML = '';
  applyWizardDefaults();
  goToStep(1);
}

export function loadProblemIntoWizard(problem, targetStep = 2) {
  currentProblem = JSON.parse(JSON.stringify(problem));
  lastGeneratedArtifacts = null;
  if (!Array.isArray(currentProblem.subtasks)) currentProblem.subtasks = [];
  if (!Array.isArray(currentProblem.samples)) currentProblem.samples = [];
  if (!Array.isArray(currentProblem.testPlan)) currentProblem.testPlan = [];

  populateStep2FromProblem();
  renderTestPlanTable();
  document.getElementById('edGeneratorScript').value = currentProblem.generatorScript || '';
  document.getElementById('sampleVerifyResults').innerHTML = '';
  document.getElementById('generatedBundleCard').hidden = true;

  goToStep(targetStep);
}

export async function refreshProblemLibrary(searchQuery = '') {
  cachedProblems = await getAllProblems();
  renderLibraryGrid(searchQuery);
  return cachedProblems;
}

export function renderLibraryGrid(searchQuery = '') {
  const grid = document.getElementById('libraryGrid');
  if (!grid) return;

  const q = (searchQuery || document.getElementById('vaultSearch')?.value || '').trim().toLowerCase();
  const filtered = cachedProblems.filter((p) => {
    if (!q) return true;
    const hay = [p.code, p.title, p.level, ...(p.topics || [])].join(' ').toLowerCase();
    return hay.includes(q);
  });

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="card empty-state" style="grid-column:1/-1;">
        <div class="empty-icon">📚</div>
        <h3>Chưa có bài tập nào trong kho</h3>
        <p>Tạo bài tập mới hoặc bấm <strong>⚡ Bài mẫu</strong> ở góc trên để trải nghiệm.</p>
      </div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const testCount = (p.testPlan || []).reduce((s, r) => s + (Number(r.count) || 0), 0);
      return `
        <div class="lib-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span class="pill pill-blue">${escapeHtml(p.code)}</span>
              <span class="lib-card-meta">${formatDate(p.updatedAt || p.createdAt)}</span>
            </div>
            <div class="lib-card-title">${escapeHtml(p.title)}</div>
            <div class="lib-card-meta">${escapeHtml(p.level || '')} • ${escapeHtml(p.maxScore || 20)}đ • ${(p.subtasks || []).length} Subtasks</div>
            <div class="lib-card-tags">
              ${testCount ? `<span class="pill pill-emerald">Kế hoạch ${testCount} test</span>` : ''}
              ${(p.topics || []).slice(0, 2).map((t) => `<span class="pill pill-slate">${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
          <div class="lib-card-actions">
            <button class="btn btn-primary btn-sm" data-lib-open="${p.id}">Mở / Sửa</button>
            <button class="btn btn-outline btn-sm" data-lib-grade="${p.id}">🧪 Chấm bài</button>
            <button class="btn btn-ghost btn-sm text-danger" data-lib-del="${p.id}">Xóa</button>
          </div>
        </div>`;
    })
    .join('');

  grid.querySelectorAll('[data-lib-open]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = cachedProblems.find((x) => x.id === b.dataset.libOpen);
      if (p) {
        loadProblemIntoWizard(p, 2);
        document.querySelector('.nav-item[data-view="wizard"]')?.click();
      }
    })
  );
  grid.querySelectorAll('[data-lib-grade]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = cachedProblems.find((x) => x.id === b.dataset.libGrade);
      if (p) onSendProblemToAnalyzer(p);
    })
  );
  grid.querySelectorAll('[data-lib-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm('Xóa bài tập này khỏi kho lưu trữ?')) return;
      await deleteProblem(b.dataset.libDel);
      if (currentProblem?.id === b.dataset.libDel) startNewProblemWizard();
      await refreshProblemLibrary();
      onLibraryUpdated();
      showToast('Đã xóa bài tập');
    })
  );
}

export function goToStep(stepNum) {
  if (stepNum > 1 && !currentProblem) {
    showToast('Hãy hoàn thành Bước 1 (hoặc bấm ⚡ Bài mẫu) trước.', 'warning');
    return;
  }
  if (currentStep === 2 && currentProblem) syncStep2ToProblem();
  if (currentStep === 3 && currentProblem) syncStep3ToProblem();
  if (currentStep === 4 && currentProblem) {
    currentProblem.generatorScript = document.getElementById('edGeneratorScript').value;
  }

  currentStep = stepNum;
  document.querySelectorAll('.wizard-pane').forEach((p) => {
    p.classList.toggle('active', p.id === `wizard-step-${stepNum}`);
  });
  document.querySelectorAll('#wizardStepper .step-pill').forEach((pill) => {
    const s = Number(pill.dataset.step);
    pill.classList.toggle('active', s === stepNum);
    pill.classList.toggle('completed', s < stepNum && Boolean(currentProblem));
  });

  if (stepNum === 2) populateStep2FromProblem();
  else if (stepNum === 3) renderTestPlanTable();
  else if (stepNum === 4) {
    document.getElementById('edGeneratorScript').value = currentProblem.generatorScript || '';
  }
}

// =========================================================================
// STEP 1: CLIENT-SIDE FILE PARSE + AI NORMALIZE TO VNOJ
// =========================================================================
function bindStepperAndStep1() {
  document.querySelectorAll('#wizardStepper .step-pill').forEach((pill) => {
    pill.addEventListener('click', () => goToStep(Number(pill.dataset.step)));
  });
  document.querySelectorAll('[data-goto-step]').forEach((btn) => {
    btn.addEventListener('click', () => goToStep(Number(btn.dataset.gotoStep)));
  });

  document.getElementById('btnClearStep1')?.addEventListener('click', () => {
    document.getElementById('wizRawInput').value = '';
    document.getElementById('wizExtraNotes').value = '';
    attachedMedia = null;
    document.getElementById('attachedMediaBox').hidden = true;
    document.getElementById('step1Status').hidden = true;
  });

  const drop = document.getElementById('problemFileDropzone');
  const fileInput = document.getElementById('problemSourceFileInput');

  fileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) await handleProblemSourceFile(file);
    e.target.value = '';
  });

  if (drop) {
    ['dragenter', 'dragover'].forEach((ev) =>
      drop.addEventListener(ev, (e) => {
        e.preventDefault();
        drop.style.borderColor = 'var(--primary)';
      })
    );
    ['dragleave', 'drop'].forEach((ev) =>
      drop.addEventListener(ev, (e) => {
        e.preventDefault();
        drop.style.borderColor = '';
      })
    );
    drop.addEventListener('drop', async (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) await handleProblemSourceFile(file);
    });
  }

  document.getElementById('btnRunStep1Normalize')?.addEventListener('click', async () => {
    const rawInput = document.getElementById('wizRawInput').value.trim();
    if (!rawInput && !attachedMedia) {
      showToast('Hãy nhập nội dung đề bài / ý tưởng hoặc đính kèm tệp (.docx, ảnh, PDF).', 'warning');
      return;
    }

    const params = {
      mode: document.getElementById('wizMode').value,
      level: document.getElementById('wizLevel').value,
      maxScore: Number(document.getElementById('wizMaxScore').value) || 20,
      rawInput,
      extraNotes: document.getElementById('wizExtraNotes').value.trim(),
      mediaAttachment: attachedMedia
    };

    const btn = document.getElementById('btnRunStep1Normalize');
    const st = document.getElementById('step1Status');
    btn.disabled = true;
    btn.textContent = '⏳ AI đang chuẩn hóa...';
    st.hidden = false;
    st.className = 'inline-status loading';
    st.textContent = attachedMedia
      ? `Đang đọc ${attachedMedia.filename} và chuẩn hóa sang định dạng VNOJ...`
      : 'AI đang chuẩn hóa bài tập sang chuẩn VNOJ kèm lời giải C++ & Python...';

    try {
      const normalized = await normalizeProblemToVnojWithAI(params, getSettings());
      currentProblem = {
        id: currentProblem?.id || uid('prob'),
        ...normalized,
        testPlan: [],
        testPlanNotes: '',
        generatorScript: ''
      };
      lastGeneratedArtifacts = null;
      await saveProblem(currentProblem);
      await refreshProblemLibrary();
      onLibraryUpdated();

      st.hidden = true;
      showToast('Đã chuẩn hóa bài tập sang chuẩn VNOJ!', 'success');
      goToStep(2);
    } catch (err) {
      st.className = 'inline-status error';
      st.textContent = `❌ ${err.message}`;
      showToast(err.message, 'error', 5000);
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ Chuẩn hóa sang chuẩn VNOJ →';
    }
  });
}

async function handleProblemSourceFile(file) {
  if (file.size > 15 * 1024 * 1024) {
    showToast('Tệp vượt quá 15MB.', 'error');
    return;
  }
  try {
    const parsed = await parseProblemSourceFile(file);
    if (parsed.kind === 'text') {
      document.getElementById('wizRawInput').value = parsed.extractedText || '';
      attachedMedia = null;
      document.getElementById('attachedMediaBox').hidden = true;
      showToast(`Đã đọc văn bản từ ${file.name}!`, 'success');
    } else if (parsed.kind === 'media') {
      attachedMedia = parsed;
      const box = document.getElementById('attachedMediaBox');
      const isImg = parsed.mimeType.startsWith('image/');
      box.hidden = false;
      box.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;">
          ${isImg ? `<img src="data:${parsed.mimeType};base64,${parsed.base64Data}" alt="Preview" />` : '<span style="font-size:24px;">📕</span>'}
          <div>
            <strong>${escapeHtml(parsed.filename)}</strong>
            <div class="muted">${(parsed.sizeBytes / 1024).toFixed(1)} KB • AI sẽ tự đọc nội dung &amp; công thức</div>
          </div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm text-danger" id="btnRemoveAttachedMedia">✕ Gỡ</button>`;
      document.getElementById('btnRemoveAttachedMedia')?.addEventListener('click', () => {
        attachedMedia = null;
        box.hidden = true;
      });
      showToast(`Đã đính kèm ${file.name}`, 'success');
    }
  } catch (err) {
    showToast(`Lỗi đọc tệp: ${err.message}`, 'error', 4500);
  }
}

// =========================================================================
// STEP 2: COMPACT 3-SUBTAB EDITOR + LIVE VNOJ PREVIEW + PYODIDE SAMPLE CHECK
// =========================================================================
function bindStep2Editor() {
  document.getElementById('step2EditorTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    const key = btn.dataset.s2tab;
    document.querySelectorAll('#step2EditorTabs .tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.s2-pane').forEach((p) => p.classList.toggle('active', p.id === `s2tab-${key}`));
  });

  [
    'edProbCode', 'edProbScore', 'edProbTime', 'edProbMem', 'edProbTitle',
    'edProbStatement', 'edProbInput', 'edProbOutput', 'edProbConstraints',
    'edProbSolIdea', 'edProbSolPy', 'edProbSolCpp'
  ].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
      syncStep2ToProblem();
      renderVnojLivePreview();
    });
  });

  document.getElementById('btnAddSubtaskRow')?.addEventListener('click', () => {
    if (!currentProblem) return;
    syncStep2ToProblem();
    currentProblem.subtasks.push({ name: `Subtask ${currentProblem.subtasks.length + 1}`, score: 5, constraint: '' });
    renderStep2Subtasks();
    renderVnojLivePreview();
  });

  document.getElementById('btnAddSampleRow')?.addEventListener('click', () => {
    if (!currentProblem) return;
    syncStep2ToProblem();
    currentProblem.samples.push({ input: '', output: '', explanation: '' });
    renderStep2Samples();
    renderVnojLivePreview();
  });

  document.getElementById('btnSaveCurrentProblem')?.addEventListener('click', async () => {
    if (!currentProblem) return;
    syncStep2ToProblem();
    await saveProblem(currentProblem);
    await refreshProblemLibrary();
    onLibraryUpdated();
    showToast('Đã lưu vào Kho lưu trữ', 'success');
  });

  document.getElementById('btnCopyVnojMd')?.addEventListener('click', () => {
    if (!currentProblem) return;
    syncStep2ToProblem();
    copyToClipboard(buildVnojStatementMd(currentProblem));
  });

  const dropBtn = document.getElementById('btnExportProblemDrop');
  const dropWrap = dropBtn?.closest('.dropdown');
  dropBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    dropWrap?.classList.toggle('open');
  });
  document.addEventListener('click', () => dropWrap?.classList.remove('open'));

  document.getElementById('exportProblemMenu')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-pexport]');
    if (!btn || !currentProblem) return;
    syncStep2ToProblem();
    dropWrap?.classList.remove('open');
    const mode = btn.dataset.pexport;
    const s = getSettings();
    const compatProblem = {
      ...currentProblem,
      solutionLanguage: currentProblem.solutionCodeCpp ? 'C++17' : 'Python 3',
      solutionCode: currentProblem.solutionCodeCpp || currentProblem.solutionCodePy || ''
    };
    if (mode === 'docx-exam') exportProblemToDocx(compatProblem, false, s);
    else if (mode === 'docx-full') exportProblemToDocx(compatProblem, true, s);
    else if (mode === 'pdf-exam') printProblemToPdf(compatProblem, false, s);
    else if (mode === 'pdf-full') printProblemToPdf(compatProblem, true, s);
    else if (mode === 'md') exportProblemToVnojMarkdown(compatProblem);
  });

  // In-browser Pyodide sample verification
  document.getElementById('btnVerifySamples')?.addEventListener('click', async () => {
    if (!currentProblem) return;
    syncStep2ToProblem();
    const btn = document.getElementById('btnVerifySamples');
    const box = document.getElementById('sampleVerifyResults');
    btn.disabled = true;
    btn.textContent = '⏳ Đang chạy...';
    box.innerHTML = '<div class="inline-status loading">Đang khởi động Python trên trình duyệt...</div>';

    try {
      const res = await verifySamplesInBrowser(
        currentProblem.solutionCodePy,
        currentProblem.samples,
        (msg) => {
          box.innerHTML = `<div class="inline-status loading">${escapeHtml(msg)}</div>`;
        }
      );

      box.innerHTML =
        `<div class="inline-status ${res.allPassed ? 'success' : 'error'}" style="margin-bottom:6px;">
          ${res.allPassed ? '✅ Lời giải Python khớp 100% Ví dụ mẫu!' : '⚠️ Có Ví dụ chưa khớp kết quả!'}
        </div>` +
        res.results
          .map(
            (r) => `
          <div class="verify-row ${r.passed ? 'pass' : 'fail'}">
            <div>
              <strong>Ví dụ ${r.index}: ${r.passed ? 'PASS' : 'FAIL'}</strong>
              ${r.error ? `<div class="text-danger" style="font-size:11.5px;">${escapeHtml(r.error)}</div>` : ''}
              ${!r.passed && !r.error ? `<div style="font-size:11.5px;">Mong đợi: <code>${escapeHtml(r.expected)}</code> | Thực tế: <code>${escapeHtml(r.actual)}</code></div>` : ''}
            </div>
            <span class="meta-chip">${r.timeMs} ms</span>
          </div>`
          )
          .join('');
    } catch (err) {
      box.innerHTML = `<div class="inline-status error">❌ ${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = '▶️ Chạy thử Ví dụ';
    }
  });

  document.getElementById('btnGoToStep3')?.addEventListener('click', async () => {
    if (!currentProblem) return;
    syncStep2ToProblem();
    await saveProblem(currentProblem);
    await refreshProblemLibrary();
    goToStep(3);
    if (!currentProblem.testPlan?.length) await runAiProposeTestPlan();
  });
}

function populateStep2FromProblem() {
  if (!currentProblem) return;
  document.getElementById('edProbCode').value = currentProblem.code || '';
  document.getElementById('edProbScore').value = currentProblem.maxScore || 20;
  document.getElementById('edProbTime').value = currentProblem.timeLimit || '1.0 giây';
  document.getElementById('edProbMem').value = currentProblem.memoryLimit || '256 MB';
  document.getElementById('edProbTitle').value = currentProblem.title || '';
  document.getElementById('edProbStatement').value = currentProblem.statement || '';
  document.getElementById('edProbInput').value = currentProblem.inputFormat || '';
  document.getElementById('edProbOutput').value = currentProblem.outputFormat || '';
  document.getElementById('edProbConstraints').value = currentProblem.constraints || '';
  document.getElementById('edProbSolIdea').value = currentProblem.solutionIdea || '';
  document.getElementById('edProbSolPy').value = currentProblem.solutionCodePy || '';
  document.getElementById('edProbSolCpp').value = currentProblem.solutionCodeCpp || '';

  renderStep2Subtasks();
  renderStep2Samples();
  renderVnojLivePreview();
}

function renderStep2Subtasks() {
  const wrap = document.getElementById('edSubtasksContainer');
  if (!wrap || !currentProblem) return;
  wrap.innerHTML = (currentProblem.subtasks || [])
    .map(
      (s, i) => `
      <div class="editable-mini-row" data-sub-idx="${i}">
        <input type="text" class="st-name" value="${escapeHtml(s.name)}" placeholder="Subtask" />
        <input type="number" class="st-score" value="${escapeHtml(s.score)}" min="0" max="100" />
        <input type="text" class="st-con" value="${escapeHtml(s.constraint)}" placeholder="Ràng buộc..." />
        <button type="button" class="btn btn-ghost btn-sm text-danger" data-del-st="${i}">✕</button>
      </div>`
    )
    .join('');

  wrap.querySelectorAll('input').forEach((inp) =>
    inp.addEventListener('input', () => {
      syncStep2ToProblem();
      renderVnojLivePreview();
    })
  );
  wrap.querySelectorAll('[data-del-st]').forEach((btn) =>
    btn.addEventListener('click', () => {
      syncStep2ToProblem();
      currentProblem.subtasks.splice(Number(btn.dataset.delSt), 1);
      renderStep2Subtasks();
      renderVnojLivePreview();
    })
  );
}

function renderStep2Samples() {
  const wrap = document.getElementById('edSamplesContainer');
  if (!wrap || !currentProblem) return;
  wrap.innerHTML = (currentProblem.samples || [])
    .map(
      (sp, i) => `
      <div class="editable-sample-card" data-sp-idx="${i}">
        <div class="section-subhead" style="margin-bottom:0;">
          <strong>Ví dụ ${i + 1}</strong>
          <button type="button" class="btn btn-ghost btn-sm text-danger" data-del-sp="${i}">✕</button>
        </div>
        <div class="form-row">
          <textarea rows="3" class="sp-in" placeholder="Input" style="font-family:var(--font-mono);font-size:12px;">${escapeHtml(sp.input)}</textarea>
          <textarea rows="3" class="sp-out" placeholder="Output" style="font-family:var(--font-mono);font-size:12px;">${escapeHtml(sp.output)}</textarea>
        </div>
        <input type="text" class="sp-exp" value="${escapeHtml(sp.explanation || '')}" placeholder="Giải thích ví dụ..." />
      </div>`
    )
    .join('');

  wrap.querySelectorAll('input, textarea').forEach((el) =>
    el.addEventListener('input', () => {
      syncStep2ToProblem();
      renderVnojLivePreview();
    })
  );
  wrap.querySelectorAll('[data-del-sp]').forEach((btn) =>
    btn.addEventListener('click', () => {
      syncStep2ToProblem();
      currentProblem.samples.splice(Number(btn.dataset.delSp), 1);
      renderStep2Samples();
      renderVnojLivePreview();
    })
  );
}

function syncStep2ToProblem() {
  if (!currentProblem) return;
  currentProblem.code = (document.getElementById('edProbCode').value.trim() || 'BAI1').toUpperCase().replace(/[^A-Z0-9_]/g, '');
  currentProblem.maxScore = Number(document.getElementById('edProbScore').value) || 20;
  currentProblem.timeLimit = document.getElementById('edProbTime').value.trim() || '1.0 giây';
  currentProblem.memoryLimit = document.getElementById('edProbMem').value.trim() || '256 MB';
  currentProblem.title = document.getElementById('edProbTitle').value.trim() || 'Bài tập';
  currentProblem.statement = document.getElementById('edProbStatement').value;
  currentProblem.inputFormat = document.getElementById('edProbInput').value;
  currentProblem.outputFormat = document.getElementById('edProbOutput').value;
  currentProblem.constraints = document.getElementById('edProbConstraints').value;
  currentProblem.solutionIdea = document.getElementById('edProbSolIdea').value;
  currentProblem.solutionCodePy = document.getElementById('edProbSolPy').value;
  currentProblem.solutionCodeCpp = document.getElementById('edProbSolCpp').value;

  const stRows = document.querySelectorAll('#edSubtasksContainer [data-sub-idx]');
  if (document.getElementById('edSubtasksContainer')) {
    currentProblem.subtasks = Array.from(stRows).map((r) => ({
      name: r.querySelector('.st-name').value.trim() || 'Subtask',
      score: Number(r.querySelector('.st-score').value) || 0,
      constraint: r.querySelector('.st-con').value.trim()
    }));
  }

  const spRows = document.querySelectorAll('#edSamplesContainer [data-sp-idx]');
  if (document.getElementById('edSamplesContainer')) {
    currentProblem.samples = Array.from(spRows).map((r) => ({
      input: r.querySelector('.sp-in').value,
      output: r.querySelector('.sp-out').value,
      explanation: r.querySelector('.sp-exp').value.trim()
    }));
  }
}

function renderVnojLivePreview() {
  const box = document.getElementById('vnojLivePreview');
  if (!box || !currentProblem) return;
  const p = currentProblem;

  const subtasksHtml = p.subtasks?.length
    ? `<div class="problem-section-title">Subtasks</div>
       <table class="subtask-table">
         <thead><tr><th style="width:105px;">Subtask</th><th style="width:70px;">Điểm</th><th>Giới hạn</th></tr></thead>
         <tbody>${p.subtasks.map((s) => `<tr><td><strong>${escapeHtml(s.name)}</strong></td><td>${escapeHtml(s.score)}đ</td><td>${markdownToSafeHtml(s.constraint)}</td></tr>`).join('')}</tbody>
       </table>`
    : '';

  const samplesHtml = (p.samples || [])
    .map(
      (sp, i) => `
      <div class="problem-section-title">Ví dụ ${i + 1}</div>
      <div class="sample-box-grid">
        <div class="sample-io-box"><div class="sample-io-head">Input</div><pre>${escapeHtml(sp.input)}</pre></div>
        <div class="sample-io-box"><div class="sample-io-head">Output</div><pre>${escapeHtml(sp.output)}</pre></div>
      </div>
      ${sp.explanation ? `<div class="muted" style="margin-bottom:8px;"><strong>Giải thích:</strong> ${markdownToSafeHtml(sp.explanation)}</div>` : ''}`
    )
    .join('');

  box.innerHTML = `
    <div class="vnoj-doc-header">
      <h2>${escapeHtml(p.title)}</h2>
      <div class="vnoj-meta-badges">
        <span class="meta-chip">${escapeHtml(p.code)}</span>
        <span class="meta-chip">⏱ ${escapeHtml(p.timeLimit)}</span>
        <span class="meta-chip">💾 ${escapeHtml(p.memoryLimit)}</span>
        <span class="pill pill-blue">${escapeHtml(p.maxScore || 20)}đ</span>
      </div>
    </div>
    <div>${markdownToSafeHtml(p.statement)}</div>
    <div class="problem-section-title">Dữ liệu vào</div>
    <div>${markdownToSafeHtml(p.inputFormat)}</div>
    <div class="problem-section-title">Dữ liệu ra</div>
    <div>${markdownToSafeHtml(p.outputFormat)}</div>
    ${p.constraints ? `<div class="problem-section-title">Giới hạn</div><div>${markdownToSafeHtml(p.constraints)}</div>` : ''}
    ${subtasksHtml}
    ${samplesHtml}
  `;
  renderMathAndCode(box);
}

// =========================================================================
// STEP 3: EDITABLE TEST PLAN TABLE & FORMAT SELECTOR
// =========================================================================
function bindStep3TestPlan() {
  document.getElementById('btnRegenerateTestPlan')?.addEventListener('click', runAiProposeTestPlan);

  document.getElementById('btnAddTestPlanRow')?.addEventListener('click', () => {
    if (!currentProblem) return;
    syncStep3ToProblem();
    const last = currentProblem.testPlan?.[currentProblem.testPlan.length - 1];
    currentProblem.testPlan.push({
      group: last?.group || 'Subtask 1',
      points: last?.points || 5,
      type: 'random',
      count: 2,
      params: '',
      description: ''
    });
    renderTestPlanTable();
  });

  document.getElementById('exportFormatSelector')?.addEventListener('change', (e) => {
    if (e.target.name !== 'testExportFormat') return;
    document.querySelectorAll('#exportFormatSelector .format-card').forEach((card) => {
      card.classList.toggle('selected', card.querySelector('input[type="radio"]').checked);
    });
  });

  document.getElementById('btnGoToStep4')?.addEventListener('click', async () => {
    if (!currentProblem) return;
    syncStep3ToProblem();
    if (!currentProblem.testPlan?.length) {
      showToast('Bảng Test Case đang trống.', 'warning');
      return;
    }
    await saveProblem(currentProblem);
    goToStep(4);
    if (!currentProblem.generatorScript?.trim()) await runAiWriteGeneratorScript();
  });
}

async function runAiProposeTestPlan() {
  if (!currentProblem) return;
  const btn = document.getElementById('btnRegenerateTestPlan');
  const st = document.getElementById('step3Status');
  btn.disabled = true;
  st.hidden = false;
  st.className = 'inline-status loading';
  st.textContent = '⏳ AI đang đề xuất bảng kế hoạch Test Case...';

  try {
    const res = await proposeTestPlanWithAI(currentProblem, getSettings());
    currentProblem.testPlan = res.testPlan;
    currentProblem.testPlanNotes = res.notes || '';
    currentProblem.generatorScript = '';
    await saveProblem(currentProblem);
    renderTestPlanTable();
    st.className = 'inline-status success';
    st.textContent = '✅ Đã lập bảng Test Case! Hãy chỉnh sửa trực tiếp nếu cần rồi bấm Tiếp tục.';
  } catch (err) {
    st.className = 'inline-status error';
    st.textContent = `❌ ${err.message}`;
    showToast(err.message, 'error', 5000);
  } finally {
    btn.disabled = false;
  }
}

function renderTestPlanTable() {
  const tbody = document.getElementById('testPlanTbody');
  if (!tbody || !currentProblem) return;
  const noteEl = document.getElementById('testPlanStrategyNote');
  if (noteEl && currentProblem.testPlanNotes) noteEl.textContent = currentProblem.testPlanNotes;

  const rows = currentProblem.testPlan || [];
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="muted" style="text-align:center;padding:20px;">Chưa có dòng test nào. Bấm <strong>✨ AI đề xuất lại</strong> hoặc <strong>+ Thêm dòng</strong>.</td></tr>';
    updateTestPlanTotals();
    return;
  }

  tbody.innerHTML = rows
    .map(
      (r, idx) => `
      <tr data-plan-idx="${idx}">
        <td><input type="text" class="tp-group" value="${escapeHtml(r.group)}" /></td>
        <td><input type="number" class="tp-points" value="${escapeHtml(r.points)}" min="0" max="100" step="0.5" /></td>
        <td>
          <select class="tp-type">
            ${CASE_TYPE_OPTIONS.map((o) => `<option value="${o.value}" ${r.type === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </td>
        <td><input type="number" class="tp-count" value="${escapeHtml(r.count)}" min="1" max="50" /></td>
        <td><input type="text" class="tp-params" value="${escapeHtml(r.params)}" /></td>
        <td><input type="text" class="tp-desc" value="${escapeHtml(r.description)}" /></td>
        <td><button type="button" class="btn btn-ghost btn-sm text-danger" data-del-plan="${idx}">✕</button></td>
      </tr>`
    )
    .join('');

  tbody.querySelectorAll('input, select').forEach((el) =>
    el.addEventListener('input', () => {
      syncStep3ToProblem();
      updateTestPlanTotals();
    })
  );
  tbody.querySelectorAll('[data-del-plan]').forEach((btn) =>
    btn.addEventListener('click', () => {
      syncStep3ToProblem();
      currentProblem.testPlan.splice(Number(btn.dataset.delPlan), 1);
      renderTestPlanTable();
    })
  );
  updateTestPlanTotals();
}

function syncStep3ToProblem() {
  if (!currentProblem) return;
  const trs = document.querySelectorAll('#testPlanTbody tr[data-plan-idx]');
  if (!document.getElementById('testPlanTbody')) return;
  currentProblem.testPlan = Array.from(trs).map((tr) => ({
    group: tr.querySelector('.tp-group').value.trim() || 'Subtask 1',
    points: Number(tr.querySelector('.tp-points').value) || 0,
    type: tr.querySelector('.tp-type').value,
    count: Math.max(1, Math.min(50, Number(tr.querySelector('.tp-count').value) || 1)),
    params: tr.querySelector('.tp-params').value.trim(),
    description: tr.querySelector('.tp-desc').value.trim()
  }));
}

function updateTestPlanTotals() {
  const plan = currentProblem?.testPlan || [];
  const totalCases = plan.reduce((s, r) => s + (Number(r.count) || 0), 0);
  const groupPts = new Map();
  plan.forEach((r) => {
    const g = r.group || 'Subtask 1';
    if (!groupPts.has(g) || (Number(r.points) > 0 && groupPts.get(g) === 0)) {
      groupPts.set(g, Number(r.points) || 0);
    }
  });
  let totalPts = 0;
  for (const v of groupPts.values()) totalPts += v;
  document.getElementById('testPlanTotalCount').textContent = `${totalCases} test`;
  document.getElementById('testPlanTotalPoints').textContent = `${totalPts}đ`;
}

// =========================================================================
// STEP 4: PYODIDE EXECUTION & THEMIS / VNOJ ZIP PACKAGING
// =========================================================================
function bindStep4Execution() {
  document.getElementById('btnAiWriteGenScript')?.addEventListener('click', runAiWriteGeneratorScript);
  document.getElementById('btnCopyGenScript')?.addEventListener('click', () => copyToClipboard(document.getElementById('edGeneratorScript').value));

  document.getElementById('btnDownloadLocalMaker')?.addEventListener('click', () => {
    if (!currentProblem) return;
    const genScript = document.getElementById('edGeneratorScript').value.trim();
    if (!genScript) {
      showToast('Chưa có script sinh Input để đóng gói.', 'warning');
      return;
    }
    const standalone = buildStandaloneLocalMakerScript(currentProblem, currentProblem.testPlan, genScript);
    const code = (currentProblem.code || 'bai1').toLowerCase();
    downloadText(standalone, `make_tests_${code}.py`, 'text/x-python;charset=utf-8');
    showToast(`Đã tải script make_tests_${code}.py để chạy trên máy!`, 'success');
  });

  document.getElementById('btnExecuteTestGeneration')?.addEventListener('click', async () => {
    if (!currentProblem) return;
    currentProblem.generatorScript = document.getElementById('edGeneratorScript').value;
    if (!currentProblem.generatorScript.trim()) {
      showToast('Chưa có script Python sinh Input.', 'warning');
      return;
    }

    const exportFormat = document.querySelector('input[name="testExportFormat"]:checked')?.value || 'both';
    const btn = document.getElementById('btnExecuteTestGeneration');
    const st = document.getElementById('step4Status');

    btn.disabled = true;
    btn.textContent = '⏳ Đang sinh bộ test...';
    st.hidden = false;
    st.className = 'inline-status loading';
    st.textContent = 'Đang chuẩn bị bộ chạy Python (Pyodide) trên trình duyệt...';

    try {
      const bundle = await generateTestSuiteInBrowser({
        problem: currentProblem,
        testPlan: currentProblem.testPlan,
        generatorScript: currentProblem.generatorScript,
        exportFormat,
        onStatus: (msg) => {
          st.textContent = `⏳ ${msg}`;
        }
      });

      lastGeneratedArtifacts = bundle;
      await saveProblem(currentProblem);
      await refreshProblemLibrary();

      renderGeneratedBundleResult(bundle);
      st.className = 'inline-status success';
      st.textContent = `✅ Đã sinh xong ${bundle.totalCases} bộ test thật ngay trên trình duyệt! Nhấn các nút bên dưới để tải gói .ZIP.`;
      showToast(`Sinh thành công ${bundle.totalCases} test thật!`, 'success');
    } catch (err) {
      st.className = 'inline-status error';
      st.style.whiteSpace = 'pre-wrap';
      st.textContent = `❌ ${err.message}`;
      showToast('Sinh bộ test gặp lỗi', 'error', 4500);
    } finally {
      btn.disabled = false;
      btn.textContent = '🚀 Sinh bộ Test thật trên trình duyệt';
    }
  });
}

async function runAiWriteGeneratorScript() {
  if (!currentProblem) return;
  const btn = document.getElementById('btnAiWriteGenScript');
  const st = document.getElementById('step4Status');
  btn.disabled = true;
  st.hidden = false;
  st.className = 'inline-status loading';
  st.textContent = '⏳ AI đang viết script Python sinh Input...';

  try {
    const script = await generateTestScriptWithAI(currentProblem, currentProblem.testPlan, getSettings());
    currentProblem.generatorScript = script;
    document.getElementById('edGeneratorScript').value = script;
    await saveProblem(currentProblem);
    st.className = 'inline-status success';
    st.textContent = '✅ Đã viết xong Script! Nhấn "🚀 Sinh bộ Test thật trên trình duyệt" để tạo gói Themis / VNOJ.';
  } catch (err) {
    st.className = 'inline-status error';
    st.textContent = `❌ ${err.message}`;
    showToast(err.message, 'error', 5000);
  } finally {
    btn.disabled = false;
  }
}

function renderGeneratedBundleResult(bundle) {
  const card = document.getElementById('generatedBundleCard');
  if (!card || !bundle) return;
  card.hidden = false;

  document.getElementById('bundleResultTitle').textContent = `✅ ${bundle.code}: ${bundle.totalCases} test sẵn sàng tải xuống`;
  document.getElementById('bundleResultMeta').textContent = `Thời gian chạy lớn nhất trên trình duyệt: ${bundle.maxTimeMs} ms`;

  const actions = document.getElementById('bundleDownloadActions');
  actions.innerHTML = `
    ${bundle.themisBlob ? '<button type="button" class="btn btn-primary btn-sm" id="btnDlThemisZip">⬇️ Tải Themis (.zip)</button>' : ''}
    ${bundle.vnojBlob ? '<button type="button" class="btn btn-success btn-sm" id="btnDlVnojZip">⬇️ Tải VNOJ (.zip)</button>' : ''}
    <button type="button" class="btn btn-outline btn-sm" id="btnDlStatementMd">⬇️ statement.md</button>
  `;

  document.getElementById('btnDlThemisZip')?.addEventListener('click', () => {
    downloadBlob(bundle.themisBlob, `${bundle.code}_Themis.zip`);
    showToast(`Đã tải ${bundle.code}_Themis.zip`, 'success');
  });
  document.getElementById('btnDlVnojZip')?.addEventListener('click', () => {
    downloadBlob(bundle.vnojBlob, `${bundle.code}_VNOJ.zip`);
    showToast(`Đã tải ${bundle.code}_VNOJ.zip`, 'success');
  });
  document.getElementById('btnDlStatementMd')?.addEventListener('click', () => {
    downloadText(bundle.statementMd, `${bundle.code}_statement.md`, 'text/markdown;charset=utf-8');
  });

  const ymlWrap = document.getElementById('bundleInitYmlWrap');
  if (bundle.initYmlText) {
    ymlWrap.hidden = false;
    document.getElementById('bundleInitYmlPre').textContent = bundle.initYmlText;
    document.getElementById('btnCopyInitYml').onclick = () => copyToClipboard(bundle.initYmlText);
  } else {
    ymlWrap.hidden = true;
  }

  const tbody = document.getElementById('generatedCasesTbody');
  const cases = bundle.cases || [];
  tbody.innerHTML = cases
    .map(
      (c, i) => `
      <tr>
        <td><strong>Test${String(c.index).padStart(2, '0')}</strong></td>
        <td><span class="pill pill-slate">${escapeHtml(c.group)}</span></td>
        <td><code>${escapeHtml(c.type)}</code></td>
        <td>${escapeHtml(c.description || '')}</td>
        <td style="font-size:11.5px;">In: ${formatBytes(c.inputBytes)}<br/>Out: ${formatBytes(c.outputBytes)}</td>
        <td><span class="meta-chip">${c.timeMs} ms</span></td>
        <td><button type="button" class="btn btn-ghost btn-sm" data-view-case="${i}">👁️</button></td>
      </tr>`
    )
    .join('');

  tbody.querySelectorAll('[data-view-case]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const c = cases[Number(btn.dataset.viewCase)];
      if (!c) return;
      openModal({
        title: `Test${String(c.index).padStart(2, '0')} — ${c.group} (${c.type})`,
        wide: true,
        bodyHtml: `
          <div class="sample-box-grid">
            <div class="sample-io-box"><div class="sample-io-head">Input (${formatBytes(c.inputBytes)})</div><pre>${escapeHtml(c.inputPreview)}</pre></div>
            <div class="sample-io-box"><div class="sample-io-head">Output (${formatBytes(c.outputBytes)} • ${c.timeMs} ms)</div><pre>${escapeHtml(c.outputPreview)}</pre></div>
          </div>`
      });
    })
  );
}

function formatBytes(b) {
  if (!b) return '0 B';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}
