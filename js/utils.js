// Common UI, formatting, safe Markdown + KaTeX rendering, and download utilities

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
  return String(str || 'export')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'export';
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
    js: { label: 'JavaScript', hljs: 'javascript' },
    txt: { label: 'Text', hljs: 'plaintext' }
  };
  return map[ext] || { label: ext.toUpperCase() || 'Code', hljs: 'plaintext' };
}

/**
 * Safely converts Markdown with LaTeX math ($...$, $$...$$, \(...\), \[...\]) into HTML,
 * protecting math delimiters from Markdown parser (e.g. underscores inside $a_i$).
 */
export function markdownToSafeHtml(markdownText) {
  const src = String(markdownText || '');
  if (!src.trim()) return '';

  const mathTokens = [];
  const protectMath = (text) => {
    // Protect display math first, then inline math
    return text
      .replace(/\$\$([\s\S]+?)\$\$/g, (m) => {
        const idx = mathTokens.push(m) - 1;
        return `@@MATHTOKEN_${idx}@@`;
      })
      .replace(/\\\[([\s\S]+?)\\\]/g, (m) => {
        const idx = mathTokens.push(m) - 1;
        return `@@MATHTOKEN_${idx}@@`;
      })
      .replace(/\\\(([\s\S]+?)\\\)/g, (m) => {
        const idx = mathTokens.push(m) - 1;
        return `@@MATHTOKEN_${idx}@@`;
      })
      .replace(/(^|[^\\])\$(?!\$)([^\n$]+?)\$(?!\$)/g, (m, pre, inner) => {
        const idx = mathTokens.push(`$${inner}$`) - 1;
        return `${pre}@@MATHTOKEN_${idx}@@`;
      });
  };

  let protectedText = protectMath(src);
  let html;
  if (window.marked && typeof window.marked.parse === 'function') {
    html = window.marked.parse(protectedText, { breaks: true, gfm: true });
  } else {
    html = `<p>${escapeHtml(protectedText).replace(/\n/g, '<br>')}</p>`;
  }

  // Basic script tag sanitization
  html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // Restore protected math tokens (escaped safely for HTML text nodes)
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
    } catch (e) {
      console.warn('KaTeX render warning:', e);
    }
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
  }, 150);
}

export function downloadText(content, filename, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  downloadBlob(blob, filename);
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Đã sao chép vào bộ nhớ tạm', 'success');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('Đã sao chép vào bộ nhớ tạm', 'success');
  }
}

export function showToast(message, type = 'info', duration = 3200) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type !== 'info' ? `toast-${type}` : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, duration);
}

export function openModal({ title, bodyHtml, footerHtml = '', wide = false }) {
  const backdrop = document.getElementById('modalBackdrop');
  const dialog = document.getElementById('modalDialog');
  const titleEl = document.getElementById('modalTitle');
  const bodyEl = document.getElementById('modalBody');
  const footerEl = document.getElementById('modalFooter');

  dialog.classList.toggle('modal-wide', Boolean(wide));
  titleEl.textContent = title || 'Chi tiết';
  bodyEl.innerHTML = bodyHtml || '';
  footerEl.innerHTML = footerHtml || '<button type="button" class="btn btn-outline" data-close-modal>Đóng</button>';
  backdrop.hidden = false;

  renderMathAndCode(bodyEl);
  return { bodyEl, footerEl };
}

export function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  if (backdrop) backdrop.hidden = true;
}

export function getScoreClass(score, maxScore = 20) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) return 'score-mid';
  const ratio = Number(score) / (Number(maxScore) || 20);
  if (ratio >= 0.85) return 'score-high';
  if (ratio >= 0.55) return 'score-mid';
  if (ratio >= 0.25) return 'score-low';
  return 'score-bad';
}
