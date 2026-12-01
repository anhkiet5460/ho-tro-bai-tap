// GitHub Pages Static App Entry Point — Minimalist 4-Item Sidebar & Unified Vault

import { MODEL_PRESETS, testConnection } from './ai.js';
import {
  applyAnalyzerDefaults,
  initAnalyzerModule,
  openSessionInAnalyzer,
  preloadProblemInAnalyzer,
  refreshHistory,
  renderHistoryList,
  syncProblemsIntoAnalyzerDropdown
} from './batchAnalyzer.js';
import { createDemoProblem, createDemoSession } from './demoData.js';
import {
  applyWizardDefaults,
  initProblemWizard,
  loadProblemIntoWizard,
  refreshProblemLibrary,
  renderLibraryGrid,
  startNewProblemWizard
} from './problemWizard.js';
import { detectSimilarSubmissions } from './similarity.js';
import {
  clearAllData,
  exportFullBackup,
  getSettings,
  importFullBackup,
  saveProblem,
  saveSession,
  saveSettings
} from './storage.js';
import { closeModal, downloadText, showToast } from './utils.js';

const VIEW_TITLES = {
  wizard: 'Tạo bài tập chuẩn VNOJ',
  analyzer: 'Chấm bài hàng loạt',
  vault: 'Kho lưu trữ',
  settings: 'Cài đặt'
};

function switchView(viewName) {
  if (!VIEW_TITLES[viewName]) return;
  document.querySelectorAll('.view-section').forEach((sec) => sec.classList.toggle('active', sec.id === `view-${viewName}`));
  document.querySelectorAll('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewName));
  document.getElementById('pageTitle').textContent = VIEW_TITLES[viewName];

  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarOverlay')?.classList.remove('open');

  if (viewName === 'analyzer') syncProblemsIntoAnalyzerDropdown();
}

function updateBadgesAndStatus(probCount, sessCount) {
  if (typeof probCount === 'number') document.getElementById('vaultProbCount').textContent = probCount;
  if (typeof sessCount === 'number') document.getElementById('vaultSessCount').textContent = sessCount;
  const p = Number(document.getElementById('vaultProbCount')?.textContent || 0);
  const s = Number(document.getElementById('vaultSessCount')?.textContent || 0);
  document.getElementById('badgeVaultCount').textContent = p + s;

  const cfg = getSettings();
  const hasKey = Boolean((cfg.apiKey || '').trim());
  const prov = cfg.provider === 'gemini' ? 'Gemini' : cfg.provider === 'openai' ? 'OpenAI' : 'API';
  document.getElementById('apiStatusDot').className = `status-dot ${hasKey ? 'dot-ok' : 'dot-warn'}`;
  document.getElementById('apiStatusText').textContent = hasKey ? `${prov}: ${cfg.model}` : 'Chưa có API Key';
}

function initVaultTabs() {
  document.getElementById('vaultTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    const key = btn.dataset.vtab;
    document.querySelectorAll('#vaultTabs .tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.vtab-pane').forEach((p) => p.classList.toggle('active', p.id === `vtab-${key}`));
  });

  document.getElementById('vaultSearch')?.addEventListener('input', (e) => {
    const q = e.target.value;
    renderLibraryGrid(q);
    renderHistoryList(q);
  });
}

function initSettingsUI() {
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

  const renderPresets = (provider, currentModel = '') => {
    const list = MODEL_PRESETS[provider] || [];
    presetEl.innerHTML =
      list.map((m) => `<option value="${m.value}">${m.label}</option>`).join('') +
      '<option value="__custom">-- Khác --</option>';

    if (list.some((m) => m.value === currentModel)) presetEl.value = currentModel;
    else if (currentModel) presetEl.value = '__custom';
    else if (list[0]) {
      presetEl.value = list[0].value;
      modelEl.value = list[0].value;
    }

    customUrlGroup.hidden = provider !== 'custom';
    if (provider === 'gemini') {
      hintEl.innerHTML = 'Lấy Gemini API Key miễn phí tại <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.';
    } else if (provider === 'openai') {
      hintEl.innerHTML = 'Lấy OpenAI API Key tại <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">OpenAI Platform</a>.';
    } else {
      hintEl.textContent = 'Nhập API Key và Endpoint Base URL tương thích OpenAI.';
    }
  };

  const loadForm = () => {
    const s = getSettings();
    providerEl.value = s.provider || 'gemini';
    apiKeyEl.value = s.apiKey || '';
    customUrlEl.value = s.customBaseUrl || '';
    modelEl.value = s.model || 'gemini-2.5-flash';
    schoolEl.value = s.defaultSchool || '';
    teacherEl.value = s.defaultTeacher || '';
    scoreEl.value = s.defaultScore || 20;
    renderPresets(providerEl.value, modelEl.value);
  };

  loadForm();

  providerEl.addEventListener('change', () => {
    const first = MODEL_PRESETS[providerEl.value]?.[0]?.value || '';
    modelEl.value = first;
    renderPresets(providerEl.value, first);
  });
  presetEl.addEventListener('change', () => {
    if (presetEl.value !== '__custom') modelEl.value = presetEl.value;
  });
  document.getElementById('btnToggleApiKey')?.addEventListener('click', (e) => {
    const isPwd = apiKeyEl.type === 'password';
    apiKeyEl.type = isPwd ? 'text' : 'password';
    e.target.textContent = isPwd ? 'Ẩn' : 'Hiện';
  });

  const readForm = () => ({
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
    saveSettings(readForm());
    applyWizardDefaults();
    applyAnalyzerDefaults();
    updateBadgesAndStatus();
    const st = document.getElementById('settingsStatus');
    st.hidden = false;
    st.className = 'inline-status success';
    st.textContent = '✅ Đã lưu cài đặt trên trình duyệt này.';
    showToast('Đã lưu cài đặt', 'success');
  });

  document.getElementById('btnTestApi')?.addEventListener('click', async () => {
    const s = readForm();
    saveSettings(s);
    updateBadgesAndStatus();
    const st = document.getElementById('settingsStatus');
    st.hidden = false;
    st.className = 'inline-status loading';
    st.textContent = `⏳ Đang kiểm tra kết nối ${s.provider.toUpperCase()}...`;
    try {
      const res = await testConnection(s);
      st.className = 'inline-status success';
      st.textContent = `✅ Kết nối thành công! ("${res.reply}")`;
      showToast('Kết nối AI thành công!', 'success');
    } catch (err) {
      st.className = 'inline-status error';
      st.textContent = `❌ ${err.message}`;
      showToast('Kiểm tra API thất bại', 'error');
    }
  });

  document.getElementById('btnExportBackup')?.addEventListener('click', async () => {
    const data = await exportFullBackup();
    downloadText(JSON.stringify(data, null, 2), `ChuyenTinAI_Backup_${new Date().toISOString().slice(0, 10)}.json`, 'application/json;charset=utf-8');
    showToast('Đã xuất tệp sao lưu .json', 'success');
  });

  document.getElementById('importBackupInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await importFullBackup(JSON.parse(await file.text()));
      const [probs, sess] = await Promise.all([refreshProblemLibrary(), refreshHistory(), syncProblemsIntoAnalyzerDropdown()]);
      updateBadgesAndStatus(probs.length, sess.length);
      loadForm();
      showToast(`Đã nhập ${res.pCount} bài tập và ${res.sCount} đợt chấm!`, 'success');
    } catch (err) {
      showToast(`Lỗi nhập sao lưu: ${err.message}`, 'error');
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('btnWipeAllData')?.addEventListener('click', async () => {
    if (!confirm('Xóa toàn bộ bài tập và lịch sử chấm trên trình duyệt này?')) return;
    await clearAllData();
    const [probs, sess] = await Promise.all([refreshProblemLibrary(), refreshHistory(), syncProblemsIntoAnalyzerDropdown()]);
    updateBadgesAndStatus(probs.length, sess.length);
    showToast('Đã xóa dữ liệu');
  });
}

async function seedDemoData() {
  const demoProb = createDemoProblem();
  const demoSess = createDemoSession();
  demoSess.similarityPairs = detectSimilarSubmissions(demoSess.submissions, demoSess.simThreshold || 75);

  await saveProblem(demoProb);
  await saveSession(demoSess);

  const [probs, sess] = await Promise.all([refreshProblemLibrary(), refreshHistory(), syncProblemsIntoAnalyzerDropdown()]);
  updateBadgesAndStatus(probs.length, sess.length);

  loadProblemIntoWizard(demoProb, 2);
  openSessionInAnalyzer(demoSess);
  switchView('wizard');
  showToast('Đã nạp bài mẫu TRAMSAC & 6 bài học sinh! Bạn có thể bấm Chạy thử Ví dụ hoặc sang Bước 4 sinh bộ Test ngay.', 'success', 4500);
}

function bindGlobalNav() {
  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  document.getElementById('sidebarApiStatus')?.addEventListener('click', () => switchView('settings'));
  document.getElementById('btnNewProblemWizard')?.addEventListener('click', () => {
    startNewProblemWizard();
    switchView('wizard');
  });
  document.getElementById('btnQuickDemo')?.addEventListener('click', seedDemoData);

  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  document.getElementById('btnOpenSidebar')?.addEventListener('click', () => {
    sidebar?.classList.add('open');
    overlay?.classList.add('open');
  });
  const closeSide = () => {
    sidebar?.classList.remove('open');
    overlay?.classList.remove('open');
  };
  document.getElementById('btnCloseSidebar')?.addEventListener('click', closeSide);
  overlay?.addEventListener('click', closeSide);

  document.getElementById('btnCloseModal')?.addEventListener('click', closeModal);
  document.getElementById('modalBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop' || e.target.closest('[data-close-modal]')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

async function bootstrap() {
  bindGlobalNav();
  initVaultTabs();
  initSettingsUI();

  initProblemWizard({
    onChange: async () => {
      const probs = await refreshProblemLibrary();
      await syncProblemsIntoAnalyzerDropdown();
      updateBadgesAndStatus(probs.length, undefined);
    },
    onSendToAnalyzer: (prob) => {
      preloadProblemInAnalyzer(prob);
      switchView('analyzer');
    }
  });

  initAnalyzerModule({
    onSessionChange: async () => {
      const sess = await refreshHistory();
      updateBadgesAndStatus(undefined, sess.length);
    }
  });

  const [probs, sess] = await Promise.all([refreshProblemLibrary(), refreshHistory(), syncProblemsIntoAnalyzerDropdown()]);
  updateBadgesAndStatus(probs.length, sess.length);
}

document.addEventListener('DOMContentLoaded', bootstrap);
