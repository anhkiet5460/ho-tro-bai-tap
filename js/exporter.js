// Exporters for VNOJ ~...~ Standardized Problems (MD / PDF / DOCX)
// and Beautiful Student Feedback Reports (PDF A4 & Word .docx & Excel .xlsx)

import {
  downloadBlob,
  downloadText,
  escapeHtml,
  formatDate,
  markdownToSafeHtml,
  renderMathAndCode,
  slugifyFilename,
  showToast
} from './utils.js';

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
    .replace(/\\prod\b/g, '∏')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\dots\b|\\ldots\b|\\cdots\b/g, '…')
    .replace(/\\to\b|\\rightarrow\b/g, '→')
    .replace(/\\Rightarrow\b/g, '⇒')
    .replace(/\\in\b/g, '∈')
    .replace(/\\log\b/g, 'log')
    .replace(/\\max\b/g, 'max')
    .replace(/\\min\b/g, 'min')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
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

// =========================================================================
// PART 1: VNOJ 4-FIELD PROBLEM EXPORTERS
// =========================================================================
export function exportProblemToVnojMarkdown(p) {
  const header = `# ${p.title || 'Bài toán'}\n- Mã bài: \`${p.code || 'thptdd_'}\`\n- Dạng bài: ${p.categories || ''}\n\n`;
  downloadText(header + (p.content || '').trim() + '\n', `${slugifyFilename(p.code || p.title)}.md`, 'text/markdown;charset=utf-8');
  showToast('Đã tải tệp Markdown (.md)');
}

export function printProblemToPdf(p, includeSolution = false, settings = {}) {
  const printRoot = document.getElementById('printRoot');
  if (!printRoot) return;
  const solCode = p.solutionCodeCpp || p.solutionCodePy || '';
  const solLang = p.solutionCodeCpp ? 'C++17' : 'Python 3';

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
      ${
        includeSolution && solCode
          ? `<div class="print-page-break"></div>
             <div class="src-section-title">Lời giải tham chiếu (${solLang})</div>
             <pre style="border:1px solid #cbd5e1;padding:10px;font-family:Consolas,monospace;font-size:9.5pt;white-space:pre-wrap;">${escapeHtml(solCode)}</pre>`
          : ''
      }
    </div>`;
  renderMathAndCode(printRoot);
  setTimeout(() => window.print(), 180);
}

export async function exportProblemToDocx(p, includeSolution = false, settings = {}) {
  const fileName = `${slugifyFilename(p.code || p.title)}${includeSolution ? '_KemLoiGiai' : ''}.docx`;
  if (!window.docx) {
    showToast('Thư viện Word chưa sẵn sàng.', 'error');
    return;
  }

  try {
    const { Document, Packer, Paragraph, TextRun, AlignmentType, PageBreak } = window.docx;
    const FONT = 'Times New Roman';
    const MONO = 'Consolas';

    const children = [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (settings?.defaultSchool || 'BÀI TẬP CHUYÊN TIN').toUpperCase(), font: FONT, size: 22, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 40 }, children: [new TextRun({ text: (p.title || 'BÀI TOÁN').toUpperCase(), font: FONT, size: 30, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 180 }, children: [new TextRun({ text: `Mã bài: ${p.code || ''}${p.categories ? `   |   Dạng bài: ${p.categories}` : ''}`, font: FONT, size: 21, italics: true })] })
    ];

    const lines = String(p.content || '').split('\n');
    let inFence = false;
    for (const rawLine of lines) {
      if (rawLine.trim().startsWith('```')) {
        inFence = !inFence;
        continue;
      }
      if (inFence) {
        children.push(new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: rawLine || ' ', font: MONO, size: 20 })] }));
        continue;
      }
      if (/^##+\s+/.test(rawLine)) {
        const headingText = latexToReadableText(rawLine.replace(/^##+\s+/, ''));
        children.push(new Paragraph({ spacing: { before: 180, after: 70 }, children: [new TextRun({ text: headingText, font: FONT, size: 25, bold: true })] }));
        continue;
      }
      if (!rawLine.trim()) continue;
      const cleaned = latexToReadableText(rawLine).replace(/^[-*]\s+/, '• ');
      children.push(new Paragraph({ spacing: { after: 80, line: 276 }, children: [new TextRun({ text: cleaned, font: FONT, size: 24 })] }));
    }

    const solCode = p.solutionCodeCpp || p.solutionCodePy || '';
    if (includeSolution && solCode) {
      children.push(
        new Paragraph({ children: [new PageBreak()] }),
        new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: `LỜI GIẢI THAM CHIẾU (${p.solutionCodeCpp ? 'C++17' : 'Python 3'})`, font: FONT, size: 26, bold: true })] })
      );
      solCode.split('\n').forEach((l) => children.push(new Paragraph({ spacing: { after: 12 }, children: [new TextRun({ text: l || ' ', font: MONO, size: 18 })] })));
    }

    const doc = new Document({ sections: [{ properties: {}, children }] });
    downloadBlob(await Packer.toBlob(doc), fileName);
    showToast(`Đã xuất Word: ${fileName}`);
  } catch (err) {
    showToast(`Lỗi xuất Word: ${err.message}`, 'error');
  }
}

// =========================================================================
// PART 2: BEAUTIFUL STUDENT FEEDBACK CARDS (PDF A4 & WORD .DOCX & EXCEL)
// =========================================================================
function buildSingleStudentCardHtml(sub, session, settings) {
  const a = sub.analysis || {};
  const maxScore = session.maxScore || 20;
  const errors = a.errors || [];

  const errSection = errors.length
    ? `<ul class="src-error-list">
         ${errors.map((e) => `<li><strong>[${escapeHtml(e.type)}]</strong> ${markdownToSafeHtml(e.detail)}</li>`).join('')}
       </ul>`
    : `<div style="color:#065f46;font-weight:600;">Bài làm tốt, không phát hiện lỗi thuật toán hay lỗi cài đặt nghiêm trọng.</div>`;

  return `
    <div class="student-report-card">
      <div class="src-header">
        <div>
          <div class="src-school">${escapeHtml(settings?.defaultSchool || 'PHIẾU ĐÁNH GIÁ BÀI TẬP TIN HỌC')}</div>
          <div class="src-doc-title">PHIẾU NHẬN XÉT BÀI LÀM LẬP TRÌNH</div>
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
        <div><strong>Độ phức tạp thời gian:</strong> <code>${escapeHtml(a.timeComplexity || '—')}</code></div>
        <div><strong>Độ phức tạp bộ nhớ:</strong> <code>${escapeHtml(a.spaceComplexity || '—')}</code></div>
      </div>

      <div class="src-section">
        <div class="src-section-title">1. Hướng giải &amp; Mức độ hoàn thành</div>
        <div style="margin-bottom:5px;"><strong>Thuật toán sử dụng:</strong> ${markdownToSafeHtml(a.approach || '—')}</div>
        <div><strong>Ước lượng Subtask:</strong> ${markdownToSafeHtml(a.estimatedSubtasks || '—')}</div>
      </div>

      <div class="src-section">
        <div class="src-section-title">2. Điểm cần lưu ý &amp; khắc phục</div>
        ${errSection}
        ${a.codeQuality ? `<div style="margin-top:8px;font-size:10pt;color:#334155;"><strong>Phong cách lập trình:</strong> ${markdownToSafeHtml(a.codeQuality)}</div>` : ''}
      </div>

      <div class="src-section">
        <div class="src-section-title">3. Nhận xét của Giáo viên</div>
        <div class="src-feedback-callout">${markdownToSafeHtml(a.studentFeedback || '')}</div>
      </div>

      <div class="src-footer">
        <span>Ngày nhận xét: ${formatDate(new Date().toISOString())}</span>
        <span>Giáo viên phụ trách: <strong>${escapeHtml(settings?.defaultTeacher || 'Tổ Chuyên Tin')}</strong></span>
      </div>
    </div>`;
}

export function printStudentCardsToPdf(session, settings, singleSubId = null) {
  const printRoot = document.getElementById('printRoot');
  if (!printRoot) return;
  const targets = singleSubId
    ? (session.submissions || []).filter((s) => s.id === singleSubId)
    : (session.submissions || []).filter((s) => s.status === 'done' && s.analysis);

  if (!targets.length) {
    showToast('Chưa có bài làm đã chấm xong để in phiếu.', 'warning');
    return;
  }
  printRoot.innerHTML = targets.map((sub) => buildSingleStudentCardHtml(sub, session, settings)).join('');
  renderMathAndCode(printRoot);
  setTimeout(() => window.print(), 200);
}

export function printClassReportToPdf(session, settings) {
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
          <thead>
            <tr>
              <th style="width:40px;">STT</th>
              <th style="width:155px;">Học sinh</th>
              <th style="width:72px;">Điểm</th>
              <th style="width:115px;">Độ phức tạp</th>
              <th>Nhận xét gửi học sinh</th>
            </tr>
          </thead>
          <tbody>
            ${subs
              .map((s, idx) => {
                const a = s.analysis || {};
                return `<tr>
                  <td>${idx + 1}</td>
                  <td><strong>${escapeHtml(s.studentName)}</strong><div style="font-size:9pt;color:#64748b;">${escapeHtml(s.fileName)}</div></td>
                  <td><strong>${a.score !== undefined ? `${a.score}/${maxScore}` : '—'}</strong></td>
                  <td><code>${escapeHtml(a.timeComplexity || '—')}</code></td>
                  <td>${markdownToSafeHtml(a.studentFeedback || 'Chưa chấm')}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>`;
  renderMathAndCode(printRoot);
  setTimeout(() => window.print(), 200);
}

export async function exportStudentCardsToDocx(session, settings, singleSubId = null) {
  if (!window.docx) {
    showToast('Thư viện Word chưa sẵn sàng.', 'error');
    return;
  }
  const targets = singleSubId
    ? (session.submissions || []).filter((s) => s.id === singleSubId)
    : (session.submissions || []).filter((s) => s.status === 'done' && s.analysis);

  if (!targets.length) {
    showToast('Chưa có bài làm đã chấm xong để xuất Word.', 'warning');
    return;
  }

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
                    new Paragraph({ spacing: { before: 40 }, children: [new TextRun({ text: 'PHIẾU NHẬN XÉT BÀI LÀM LẬP TRÌNH', font: FONT, size: 30, bold: true, color: '0F172A' })] }),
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
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  shading: { fill: 'F8FAFC' },
                  borders: subtleBorder,
                  children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Học sinh: ', font: FONT, size: 23, bold: true }), new TextRun({ text: sub.studentName, font: FONT, size: 23, bold: true })] })]
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  shading: { fill: 'F8FAFC' },
                  borders: subtleBorder,
                  children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Tệp nộp: ', font: FONT, size: 23, bold: true }), new TextRun({ text: `${sub.fileName} (${sub.language})`, font: FONT, size: 23 })] })]
                })
              ]
            }),
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  shading: { fill: 'F8FAFC' },
                  borders: subtleBorder,
                  children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Độ phức tạp thời gian: ', font: FONT, size: 22, bold: true }), new TextRun({ text: a.timeComplexity || '—', font: 'Consolas', size: 21 })] })]
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  shading: { fill: 'F8FAFC' },
                  borders: subtleBorder,
                  children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Độ phức tạp bộ nhớ: ', font: FONT, size: 22, bold: true }), new TextRun({ text: a.spaceComplexity || '—', font: 'Consolas', size: 21 })] })]
                })
              ]
            })
          ]
        })
      );

      const secHead = (t) => new Paragraph({ spacing: { before: 200, after: 80 }, children: [new TextRun({ text: t, font: FONT, size: 25, bold: true, color: '0F172A' })] });

      children.push(
        secHead('1. Đánh giá hướng giải & Mức độ hoàn thành'),
        new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: '• Thuật toán sử dụng: ', font: FONT, size: 23, bold: true }), new TextRun({ text: latexToReadableText(a.approach || '—'), font: FONT, size: 23 })] }),
        new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: '• Ước lượng Subtask: ', font: FONT, size: 23, bold: true }), new TextRun({ text: latexToReadableText(a.estimatedSubtasks || '—'), font: FONT, size: 23 })] }),
        secHead('2. Các điểm cần lưu ý & khắc phục')
      );

      if (a.errors?.length) {
        a.errors.forEach((e) => {
          children.push(
            new Paragraph({
              spacing: { after: 60 },
              children: [new TextRun({ text: `• [${e.type}] `, font: FONT, size: 23, bold: true, color: 'B91C1C' }), new TextRun({ text: latexToReadableText(e.detail), font: FONT, size: 23 })]
            })
          );
        });
      } else {
        children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: '✓ Bài làm chính xác, không phát hiện lỗi nghiêm trọng.', font: FONT, size: 23, bold: true, color: '065F46' })] }));
      }

      children.push(
        secHead('3. Nhận xét của Giáo viên'),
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
                  children: [new Paragraph({ spacing: { before: 100, after: 100, line: 300 }, children: [new TextRun({ text: latexToReadableText(a.studentFeedback || ''), font: FONT, size: 24 })] })]
                })
              ]
            })
          ]
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 240 },
          children: [new TextRun({ text: `Ngày nhận xét: ${formatDate(new Date().toISOString())}  |  Giáo viên: ${settings?.defaultTeacher || 'Tổ Chuyên Tin'}`, font: FONT, size: 21, italics: true, color: '475569' })]
        })
      );
    });

    const doc = new Document({ sections: [{ properties: {}, children }] });
    downloadBlob(await Packer.toBlob(doc), fileName);
    showToast(`Đã xuất phiếu Word: ${fileName}`);
  } catch (err) {
    showToast(`Lỗi xuất phiếu Word: ${err.message}`, 'error');
  }
}

export async function exportSessionToDocx(session, settings) {
  const fileName = `BaoCaoLop_${slugifyFilename(session.name)}.docx`;
  const subs = session.submissions || [];
  const doneSubs = subs.filter((s) => s.status === 'done' && s.analysis);
  const scores = doneSubs.map((s) => Number(s.analysis.score) || 0);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : '—';

  if (!window.docx) return;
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
      latexToReadableText(session.classSummaryMarkdown)
        .split(/\n+/)
        .forEach((line) => {
          children.push(new Paragraph({ spacing: { after: 70 }, children: [new TextRun({ text: line.replace(/^#+\s*/, '').replace(/^[-*]\s+/, '• '), font: FONT, size: 23, bold: /^#/.test(line) })] }));
        });
    }

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: ['STT', 'Học sinh', 'Điểm', 'Độ phức tạp', 'Nhận xét gửi học sinh'].map((h) => new TableCell({ borders: cellBorders, shading: { fill: 'F1F5F9' }, children: [new Paragraph({ children: [new TextRun({ text: h, font: FONT, size: 22, bold: true })] })] }))
          }),
          ...subs.map((s, idx) => {
            const a = s.analysis || {};
            return new TableRow({
              children: [String(idx + 1), s.studentName, a.score !== undefined ? `${a.score}/${session.maxScore || 20}` : '—', a.timeComplexity || '—', latexToReadableText(a.studentFeedback || 'Chưa chấm')].map(
                (val) => new TableCell({ borders: cellBorders, children: [new Paragraph({ children: [new TextRun({ text: val, font: FONT, size: 21 })] })] })
              )
            });
          })
        ]
      })
    );

    const doc = new Document({ sections: [{ properties: {}, children }] });
    downloadBlob(await Packer.toBlob(doc), fileName);
    showToast(`Đã xuất báo cáo lớp: ${fileName}`);
  } catch (err) {
    showToast(`Lỗi xuất Word: ${err.message}`, 'error');
  }
}

export function exportSessionToExcel(session) {
  const subs = session.submissions || [];
  const simPairs = session.similarityPairs || [];
  const maxScore = session.maxScore || 20;
  if (!window.XLSX) return;

  const summaryRows = subs.map((s, idx) => {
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
  const ws1 = window.XLSX.utils.json_to_sheet(summaryRows);
  ws1['!cols'] = [{ wch: 6 }, { wch: 24 }, { wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 11 }, { wch: 18 }, { wch: 40 }, { wch: 48 }];
  window.XLSX.utils.book_append_sheet(wb, ws1, 'Ket_qua');

  const ws2 = window.XLSX.utils.json_to_sheet(
    simPairs.length
      ? simPairs.map((p, i) => ({ STT: i + 1, 'Học sinh 1': p.studentA, 'Học sinh 2': p.studentB, 'Tương đồng (%)': p.similarity }))
      : [{ 'Ghi chú': 'Không có cảnh báo trùng lặp' }]
  );
  window.XLSX.utils.book_append_sheet(wb, ws2, 'Trung_lap');

  const fileName = `BangDiem_${slugifyFilename(session.name)}.xlsx`;
  const out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  downloadBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName);
  showToast(`Đã xuất Excel: ${fileName}`);
}
