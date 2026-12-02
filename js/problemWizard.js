// 3-Step Minimalist VNOJ Problem & Test Case Workflow:
// Step 1: 4 Standardized Fields (Code "thptdd_...", Title, Categories "|", Content "~...~") with 1-click copy
// Step 2: Editable Test Case Description Table (~10 tests default)
// Step 3: Export Themis (.zip without thptdd_) & VNOJ (.zip with thptdd_ + init.yml)

import {
  generateTestScriptWithAI,
  normalizeProblemToVnojWithAI,
  proposeTestPlanWithAI
} from './ai.js?v=4';
import { parseProblemSourceFile } from './docParser.js';
import {
  exportProblemToDocx,
  exportProblemToVnojMarkdown,
  printProblemToPdf
} from './exporter.js';
import { generateTestSuiteInBrowser } from './pyodideRunner.js';
import { deleteProblem, getAllProblems, getSettings, saveProblem } from './storage.js';
import {
  copyToClipboard,
  downloadBlob,
  escapeHtml,
  formatDate,
  markdownToSafeHtml,
  normalizeVnojCode,
  openModal,
  renderMathAndCode,
  showToast,
  toThemisCode,
  uid
} from './utils.js';

const CASE_TYPE_OPTIONS = [
  { value: 'sample', label: 'Ví dụ mẫu (Sample)' },
  { value: 'edge_min', label: 'Biên nhỏ' },
  { value: 'edge_special', label: 'Đặc biệt / Tràn số' },
  { value: 'random', label: 'Ngẫu nhiên' },
  { value: 'anti_greedy', label: 'Bẫy chống tham lam' },
  { value: 'max_constraint', label: 'Giới hạn tối đa' }
];

let currentStep = 1;
let currentProblem = createBlankProblem();
let lastGeneratedBundle = null;
let attachedMedia = null;
let cachedProblems = [];
let onLibraryUpdated = () => {};
let onSendProblemToAnalyzer = () => {};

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

export function initProblemWizard({ onChange, onSendToAnalyzer }) {
  onLibraryUpdated = onChange || (() => {});
  onSendProblemToAnalyzer = onSendToAnalyzer || (() => {});

  bindStepNavigation();
  bindStep1NormalizationAndEditor();
  bindStep2TestPlan();
  bindStep3Export();
  populateStep1Fields();
}

export function startNewProblemWizard() {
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
}

export function loadProblemIntoWizard(problem, targetStep = 1) {
  currentProblem = {
    ...createBlankProblem(),
    ...JSON.parse(JSON.stringify(problem))
  };
  if (!Array.isArray(currentProblem.testPlan)) currentProblem.testPlan = [];
  lastGeneratedBundle = null;

  populateStep1Fields();
  renderTestPlanTable();
  document.getElementById('edGeneratorScript').value = currentProblem.generatorScript || '';
  document.getElementById('generatedBundleCard').hidden = true;
  document.getElementById('sourceBoxDetails').open = false;

  goToStep(targetStep);
}

export async function refreshProblemLibrary(searchQuery = '') {
  cachedProblems = await getAllProblems();
  renderLibraryGrid(searchQuery);
  return cachedProblems;
}

export function renderLibraryGrid(searchQuery = '') {
  const listEl = document.getElementById('libraryGrid');
  if (!listEl) return;

  const q = (searchQuery || document.getElementById('vaultSearch')?.value || '').trim().toLowerCase();
  const filtered = cachedProblems.filter((p) => {
    if (!q) return true;
    return [p.code, p.title, p.categories].join(' ').toLowerCase().includes(q);
  });

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-box">Chưa có bài tập nào được lưu.</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((p) => {
      const testCount = (p.testPlan || []).reduce((s, r) => s + (Number(r.count) || 0), 0);
      return `
        <div class="archive-row">
          <div>
            <div class="archive-title"><code>${escapeHtml(p.code)}</code> — ${escapeHtml(p.title || 'Chưa đặt tên')}</div>
            <div class="archive-sub">
              ${escapeHtml(p.categories || 'Chưa phân dạng')}
              ${testCount ? ` · ${testCount} test` : ''}
              · Cập nhật ${formatDate(p.updatedAt || p.createdAt)}
            </div>
          </div>
          <div class="inline-actions">
            <button type="button" class="btn btn-outline btn-sm" data-lib-open="${p.id}">Chỉnh sửa</button>
            <button type="button" class="btn btn-outline btn-sm" data-lib-test="${p.id}">Test Case</button>
            <button type="button" class="btn btn-outline btn-sm" data-lib-grade="${p.id}">Chấm bài</button>
            <button type="button" class="btn btn-ghost btn-sm" data-lib-del="${p.id}">Xóa</button>
          </div>
        </div>`;
    })
    .join('');

  listEl.querySelectorAll('[data-lib-open]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = cachedProblems.find((x) => x.id === b.dataset.libOpen);
      if (p) {
        loadProblemIntoWizard(p, 1);
        document.querySelector('.nav-link[data-view="wizard"]')?.click();
      }
    })
  );
  listEl.querySelectorAll('[data-lib-test]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = cachedProblems.find((x) => x.id === b.dataset.libTest);
      if (p) {
        loadProblemIntoWizard(p, 2);
        document.querySelector('.nav-link[data-view="wizard"]')?.click();
      }
    })
  );
  listEl.querySelectorAll('[data-lib-grade]').forEach((b) =>
    b.addEventListener('click', () => {
      const p = cachedProblems.find((x) => x.id === b.dataset.libGrade);
      if (p) onSendProblemToAnalyzer(p);
    })
  );
  listEl.querySelectorAll('[data-lib-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm('Xóa bài tập này khỏi kho lưu trữ?')) return;
      await deleteProblem(b.dataset.libDel);
      await refreshProblemLibrary();
      onLibraryUpdated();
      showToast('Đã xóa bài tập');
    })
  );
}

export function goToStep(stepNum) {
  if (currentStep === 1) syncStep1Fields();
  if (currentStep === 2) syncStep2Table();
  if (currentStep === 3) {
    currentProblem.generatorScript = document.getElementById('edGeneratorScript').value;
  }

  if (stepNum > 1 && !currentProblem.content.trim() && !currentProblem.title.trim()) {
    showToast('Vui lòng chuẩn hóa hoặc nhập nội dung bài toán ở Bước 1 trước.', 'warning');
    return;
  }

  currentStep = stepNum;
  document.querySelectorAll('.wizard-pane').forEach((p) => p.classList.toggle('active', p.id === `wizard-step-${stepNum}`));
  document.querySelectorAll('#wizardStepper .step-tab').forEach((t) => t.classList.toggle('active', Number(t.dataset.step) === stepNum));

  if (stepNum === 1) {
    renderVnojPreview();
  } else if (stepNum === 2) {
    renderTestPlanTable();
  } else if (stepNum === 3) {
    updateStep3NamingHints();
    document.getElementById('edGeneratorScript').value = currentProblem.generatorScript || '';
  }
}

function bindStepNavigation() {
  document.querySelectorAll('#wizardStepper .step-tab').forEach((tab) => {
    tab.addEventListener('click', () => goToStep(Number(tab.dataset.step)));
  });
  document.querySelectorAll('[data-goto-step]').forEach((btn) => {
    btn.addEventListener('click', () => goToStep(Number(btn.dataset.gotoStep)));
  });

  // Universal 1-click field copy buttons
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = document.getElementById(btn.dataset.copyTarget);
      if (!el) return;
      copyToClipboard(el.value, btn.dataset.copyLabel || '');
    });
  });
}

// =========================================================================
// STEP 1: SOURCE INGESTION & 4 STANDARDIZED VNOJ FIELDS
// =========================================================================
function bindStep1NormalizationAndEditor() {
  document.getElementById('btnClearStep1')?.addEventListener('click', () => {
    document.getElementById('wizRawInput').value = '';
    document.getElementById('wizExtraNotes').value = '';
    attachedMedia = null;
    document.getElementById('attachedMediaBox').hidden = true;
    document.getElementById('step1Status').hidden = true;
  });

  // File attachment (.docx, .txt, .md, image, .pdf)
  const drop = document.getElementById('problemFileDropzone');
  const fileInput = document.getElementById('problemSourceFileInput');

  fileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) await handleProblemSourceFile(file);
    e.target.value = '';
  });

  if (drop) {
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => e.preventDefault()));
    drop.addEventListener('drop', async (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file) await handleProblemSourceFile(file);
    });
  }

  // AI Normalize -> Fill 4 fields
  document.getElementById('btnRunStep1Normalize')?.addEventListener('click', async () => {
    const rawInput = document.getElementById('wizRawInput').value.trim();
    if (!rawInput && !attachedMedia) {
      showToast('Hãy dán đề gốc / ý tưởng hoặc đính kèm tệp (.docx, ảnh, PDF).', 'warning');
      return;
    }

    const btn = document.getElementById('btnRunStep1Normalize');
    const st = document.getElementById('step1Status');
    btn.disabled = true;
    btn.textContent = 'Đang chuẩn hóa...';
    st.hidden = false;
    st.className = 'status-line';
    st.textContent = attachedMedia
      ? `Đang đọc tệp ${attachedMedia.filename} và chuẩn hóa sang mẫu VNOJ...`
      : 'AI đang chuẩn hóa nội dung bài toán sang mẫu VNOJ...';

    try {
      const normalized = await normalizeProblemToVnojWithAI(
        {
          rawInput,
          extraNotes: document.getElementById('wizExtraNotes').value.trim(),
          mediaAttachment: attachedMedia
        },
        getSettings()
      );

      currentProblem = {
        id: currentProblem?.id || uid('prob'),
        ...normalized,
        testPlan: [],
        testPlanNotes: '',
        generatorScript: ''
      };
      lastGeneratedBundle = null;

      populateStep1Fields();
      await saveProblem(currentProblem);
      await refreshProblemLibrary();
      onLibraryUpdated();

      st.hidden = true;
      document.getElementById('sourceBoxDetails').open = false;
      showToast('Đã chuẩn hóa đề bài! Bạn có thể chỉnh sửa hoặc sao chép trực tiếp.');
    } catch (err) {
      st.className = 'status-line error';
      st.textContent = err.message;
      showToast(err.message, 'error', 4500);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Chuẩn hóa bằng AI';
    }
  });

  // Enforce "thptdd_" prefix on blur
  const codeEl = document.getElementById('edProbCode');
  codeEl?.addEventListener('blur', () => {
    const v = codeEl.value.trim();
    if (v && v !== 'thptdd_') {
      codeEl.value = normalizeVnojCode(v);
      syncStep1Fields();
    } else if (!v) {
      codeEl.value = 'thptdd_';
    }
  });

  // Live preview update
  ['edProbCode', 'edProbTitle', 'edProbCategories', 'edProbContent', 'edProbSolPy', 'edProbSolCpp'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
      syncStep1Fields();
      if (id === 'edProbContent') renderVnojPreview();
    });
  });

  // Editor / Split / Preview mode switch
  document.getElementById('contentModeSwitch')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-btn');
    if (!btn) return;
    const mode = btn.dataset.cmode;
    document.querySelectorAll('#contentModeSwitch .mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
    const ws = document.getElementById('editorWorkspace');
    ws.className = `editor-workspace mode-${mode}`;
    if (mode !== 'edit') renderVnojPreview();
  });

  // Save & Export
  document.getElementById('btnSaveCurrentProblem')?.addEventListener('click', async () => {
    syncStep1Fields();
    if (currentProblem.code === 'thptdd_' && currentProblem.title) {
      currentProblem.code = normalizeVnojCode(currentProblem.title);
      document.getElementById('edProbCode').value = currentProblem.code;
    }
    await saveProblem(currentProblem);
    await refreshProblemLibrary();
    onLibraryUpdated();
    showToast('Đã lưu bài tập');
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

  // Proceed to Step 2
  document.getElementById('btnGoToStep2')?.addEventListener('click', async () => {
    syncStep1Fields();
    if (!currentProblem.content.trim()) {
      showToast('Nội dung bài toán đang trống.', 'warning');
      return;
    }
    if (currentProblem.code === 'thptdd_' && currentProblem.title) {
      currentProblem.code = normalizeVnojCode(currentProblem.title);
      document.getElementById('edProbCode').value = currentProblem.code;
    }
    await saveProblem(currentProblem);
    await refreshProblemLibrary();
    onLibraryUpdated();

    goToStep(2);
    if (!currentProblem.testPlan?.length) {
      if (getSettings().apiKey) {
        await runAiProposeTestPlan();
      } else {
        // Seed sensible manual starter rows if no API key yet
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
      showToast(`Đã đọc văn bản từ ${file.name}`);
    } else if (parsed.kind === 'media') {
      attachedMedia = parsed;
      const box = document.getElementById('attachedMediaBox');
      const isImg = parsed.mimeType.startsWith('image/');
      box.hidden = false;
      box.innerHTML = `
        <div class="inline-actions">
          ${isImg ? `<img src="data:${parsed.mimeType};base64,${parsed.base64Data}" alt="Preview" />` : ''}
          <span>Đã đính kèm: <strong>${escapeHtml(parsed.filename)}</strong> (${(parsed.sizeBytes / 1024).toFixed(1)} KB)</span>
        </div>
        <button type="button" class="text-btn" id="btnRemoveAttachedMedia">Gỡ tệp ✕</button>`;
      document.getElementById('btnRemoveAttachedMedia')?.addEventListener('click', () => {
        attachedMedia = null;
        box.hidden = true;
      });
      showToast(`Đã đính kèm ${file.name}`);
    }
  } catch (err) {
    showToast(err.message, 'error');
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
    pane.innerHTML = '<span class="muted">Bản xem trước công thức LaTeX (~...~) sẽ hiển thị tại đây.</span>';
    return;
  }
  pane.innerHTML = markdownToSafeHtml(currentProblem.content);
  renderMathAndCode(pane);
}

// =========================================================================
// STEP 2: TEST CASE DESCRIPTION TABLE (~10 TESTS DEFAULT, EDITABLE)
// =========================================================================
function bindStep2TestPlan() {
  document.getElementById('btnRegenerateTestPlan')?.addEventListener('click', runAiProposeTestPlan);

  document.getElementById('btnAddTestPlanRow')?.addEventListener('click', () => {
    syncStep2Table();
    const last = currentProblem.testPlan?.[currentProblem.testPlan.length - 1];
    currentProblem.testPlan.push({
      group: last?.group || 'Subtask 1',
      points: last?.points || 20,
      type: 'random',
      count: 2,
      params: '',
      description: ''
    });
    renderTestPlanTable();
  });

  document.getElementById('btnGoToStep3')?.addEventListener('click', async () => {
    syncStep2Table();
    if (!currentProblem.testPlan?.length) {
      showToast('Bảng mô tả Test Case đang trống.', 'warning');
      return;
    }
    await saveProblem(currentProblem);
    goToStep(3);

    // Automatically write generator script if empty, then build ZIPs if ready
    if (!currentProblem.generatorScript?.trim() && getSettings().apiKey) {
      const ok = await runAiWriteGeneratorScript();
      if (ok && currentProblem.solutionCodePy?.trim()) {
        await executeBrowserTestBuild();
      }
    } else if (currentProblem.generatorScript?.trim() && currentProblem.solutionCodePy?.trim() && !lastGeneratedBundle) {
      await executeBrowserTestBuild();
    }
  });
}

async function runAiProposeTestPlan() {
  const btn = document.getElementById('btnRegenerateTestPlan');
  const st = document.getElementById('step2Status');
  btn.disabled = true;
  st.hidden = false;
  st.className = 'status-line';
  st.textContent = 'AI đang xây dựng bảng mô tả Test Case (~10 test)...';

  try {
    const res = await proposeTestPlanWithAI(currentProblem, getSettings());
    currentProblem.testPlan = res.testPlan;
    currentProblem.testPlanNotes = res.notes || '';
    currentProblem.generatorScript = '';
    lastGeneratedBundle = null;
    await saveProblem(currentProblem);
    renderTestPlanTable();
    st.hidden = true;
  } catch (err) {
    st.className = 'status-line error';
    st.textContent = err.message;
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

function renderTestPlanTable() {
  const tbody = document.getElementById('testPlanTbody');
  if (!tbody) return;
  const noteEl = document.getElementById('testPlanStrategyNote');
  if (noteEl && currentProblem.testPlanNotes) noteEl.textContent = currentProblem.testPlanNotes;

  const rows = currentProblem.testPlan || [];
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px;">Chưa có dòng mô tả test nào. Nhấn "+ Thêm dòng test" hoặc "Gợi ý lại bằng AI".</td></tr>';
    updateTestPlanCount();
    return;
  }

  tbody.innerHTML = rows
    .map((r, idx) => {
      const combinedDesc = [r.description, r.params].filter(Boolean).join(' — ');
      return `
        <tr data-plan-idx="${idx}">
          <td><input type="text" class="tp-group" value="${escapeHtml(r.group)}" /></td>
          <td><input type="number" class="tp-points" value="${escapeHtml(r.points)}" min="0" max="100" step="1" /></td>
          <td>
            <select class="tp-type">
              ${CASE_TYPE_OPTIONS.map((o) => `<option value="${o.value}" ${r.type === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
            </select>
          </td>
          <td><input type="text" class="tp-desc" value="${escapeHtml(r.params ? combinedDesc : r.description)}" placeholder="Điều kiện dữ liệu, giới hạn biến..." /></td>
          <td><input type="number" class="tp-count" value="${escapeHtml(r.count)}" min="1" max="50" /></td>
          <td><button type="button" class="text-btn" data-del-plan="${idx}" title="Xóa dòng">✕</button></td>
        </tr>`;
    })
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
  document.getElementById('testPlanTotalCount').textContent = `Tổng: ${total} test`;
}

// =========================================================================
// STEP 3: GENERATE & EXPORT ZIP (THEMIS WITHOUT thptdd_ / VNOJ WITH thptdd_)
// =========================================================================
function updateStep3NamingHints() {
  const vCode = normalizeVnojCode(currentProblem.code === 'thptdd_' ? currentProblem.title || 'bai1' : currentProblem.code);
  const tCode = toThemisCode(vCode);
  document.getElementById('step3CodeHint').innerHTML =
    `Mã VNOJ: <code>${escapeHtml(vCode)}</code>  ·  Mã tệp Themis: <code>${escapeHtml(tCode)}.INP / ${escapeHtml(tCode)}.OUT</code>`;
  document.getElementById('themisDescText').innerHTML =
    `Tệp nén <code>${escapeHtml(tCode)}_Themis.zip</code> gồm thư mục <code>${escapeHtml(tCode)}/Test01/${escapeHtml(tCode)}.INP &amp; .OUT</code>`;
  document.getElementById('vnojDescText').innerHTML =
    `Tệp nén <code>${escapeHtml(vCode)}_VNOJ.zip</code> gồm <code>init.yml</code>, <code>statement.md</code> và các tệp <code>.in/.out</code>`;
}

function bindStep3Export() {
  document.getElementById('btnAiWriteGenScript')?.addEventListener('click', async () => {
    await runAiWriteGeneratorScript();
  });

  document.getElementById('btnExecuteTestGeneration')?.addEventListener('click', async () => {
    currentProblem.generatorScript = document.getElementById('edGeneratorScript').value;
    if (!currentProblem.generatorScript.trim()) {
      if (getSettings().apiKey) {
        const ok = await runAiWriteGeneratorScript();
        if (!ok) return;
      } else {
        showToast('Chưa có Script Python sinh Input (nhập API Key hoặc tự viết hàm generate_input).', 'warning');
        return;
      }
    }
    await executeBrowserTestBuild();
  });

  document.getElementById('btnDlThemisZip')?.addEventListener('click', () => {
    if (!lastGeneratedBundle?.themisBlob) return;
    downloadBlob(lastGeneratedBundle.themisBlob, lastGeneratedBundle.themisZipName);
    showToast(`Đã tải ${lastGeneratedBundle.themisZipName}`);
  });

  document.getElementById('btnDlVnojZip')?.addEventListener('click', () => {
    if (!lastGeneratedBundle?.vnojBlob) return;
    downloadBlob(lastGeneratedBundle.vnojBlob, lastGeneratedBundle.vnojZipName);
    showToast(`Đã tải ${lastGeneratedBundle.vnojZipName}`);
  });
}

async function runAiWriteGeneratorScript() {
  const btn = document.getElementById('btnAiWriteGenScript');
  const st = document.getElementById('step3Status');
  btn.disabled = true;
  st.hidden = false;
  st.className = 'status-line';
  st.textContent = 'AI đang viết script Python sinh dữ liệu đầu vào...';

  try {
    const script = await generateTestScriptWithAI(currentProblem, currentProblem.testPlan, getSettings());
    currentProblem.generatorScript = script;
    document.getElementById('edGeneratorScript').value = script;
    await saveProblem(currentProblem);
    st.hidden = true;
    return true;
  } catch (err) {
    st.className = 'status-line error';
    st.textContent = err.message;
    showToast(err.message, 'error');
    return false;
  } finally {
    btn.disabled = false;
  }
}

async function executeBrowserTestBuild() {
  const btn = document.getElementById('btnExecuteTestGeneration');
  const st = document.getElementById('step3Status');
  btn.disabled = true;
  btn.textContent = 'Đang tạo bộ Test...';
  st.hidden = false;
  st.className = 'status-line';
  st.textContent = 'Đang khởi chạy môi trường Python trên trình duyệt...';

  try {
    const codeToUse = currentProblem.code === 'thptdd_' ? normalizeVnojCode(currentProblem.title || 'bai1') : currentProblem.code;
    const bundle = await generateTestSuiteInBrowser({
      problem: { ...currentProblem, code: codeToUse },
      testPlan: currentProblem.testPlan,
      generatorScript: currentProblem.generatorScript,
      onStatus: (msg) => {
        st.textContent = msg;
      }
    });

    lastGeneratedBundle = bundle;
    await saveProblem(currentProblem);
    renderGeneratedBundle(bundle);

    st.className = 'status-line success';
    st.textContent = `Đã tạo xong ${bundle.totalCases} bộ test (thời gian chạy lớn nhất ${bundle.maxTimeMs} ms). Chọn định dạng bên dưới để tải tệp .zip.`;
  } catch (err) {
    st.className = 'status-line error';
    st.style.whiteSpace = 'pre-wrap';
    st.textContent = err.message;
    showToast('Tạo bộ test gặp lỗi', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Sinh dữ liệu Test';
  }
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
    .map(
      (c, i) => `
      <tr>
        <td><strong>Test ${String(c.index).padStart(2, '0')}</strong></td>
        <td>${escapeHtml(c.group)}</td>
        <td>${escapeHtml(c.description || c.type)}</td>
        <td class="muted">${formatBytes(c.inputBytes)} / ${formatBytes(c.outputBytes)}</td>
        <td><code>${c.timeMs} ms</code></td>
        <td><button type="button" class="text-btn" data-view-case="${i}">Xem</button></td>
      </tr>`
    )
    .join('');

  tbody.querySelectorAll('[data-view-case]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const c = cases[Number(btn.dataset.viewCase)];
      if (!c) return;
      openModal({
        title: `Test ${String(c.index).padStart(2, '0')} — ${c.group}`,
        wide: true,
        bodyHtml: `
          <div class="form-row">
            <div>
              <label style="display:block;margin-bottom:6px;">Input (${formatBytes(c.inputBytes)})</label>
              <pre class="clean-pre">${escapeHtml(c.inputPreview)}</pre>
            </div>
            <div>
              <label style="display:block;margin-bottom:6px;">Output (${formatBytes(c.outputBytes)} · ${c.timeMs} ms)</label>
              <pre class="clean-pre">${escapeHtml(c.outputPreview)}</pre>
            </div>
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
