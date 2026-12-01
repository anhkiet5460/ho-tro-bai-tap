// Beautiful Exporters for VNOJ Problems and Student-Facing Feedback Cards (PDF A4 & Word .docx & Excel .xlsx)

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
    .replace(/\$([^$\n]+?)\$/g, '$1')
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
  if (ratio >= 0.85) return { cls: 'high', fill: 'ECFDF5', border: '059669', color: '065F46' };
  if (ratio >= 0.55) return { cls: 'mid', fill: 'EFF6FF', border: '2563EB', color: '1E40AF' };
  if (ratio >= 0.25) return { cls: 'low', fill: 'FFFBEB', border: 'D97706', color: '92400E' };
  return { cls: 'bad', fill: 'FEF2F2', border: 'DC2626', color: '991B1B' };
}

// =========================================================================
// PART 1: SINGLE VNOJ PROBLEM EXPORTERS (MD / PDF / DOCX)
// =========================================================================
export function exportProblemToVnojMarkdown(p) {
  const lines = [
    `# ${p.title}`,
    `- **Mã bài:** \`${p.code}\``,
    `- **Giới hạn thời gian:** ${p.timeLimit || '1.0 giây'}`,
    `- **Giới hạn bộ nhớ:** ${p.memoryLimit || '256 MB'}`,
    '',
    p.statement || '',
    '',
    '## Dữ liệu vào',
    p.inputFormat || '',
    '',
    '## Dữ liệu ra',
    p.outputFormat || ''
  ];
  if (p.constraints) lines.push('', '## Giới hạn', p.constraints);
  if (p.subtasks?.length) {
    lines.push('', '## Subtasks');
    p.subtasks.forEach((s) => lines.push(`- **${s.name} (${s.score} điểm):** ${s.constraint}`));
  }
  (p.samples || []).forEach((sp, i) => {
    lines.push('', `## Ví dụ ${i + 1}`, '### Input', '```text', sp.input, '```', '### Output', '```text', sp.output, '```');
    if (sp.explanation) lines.push(`**Giải thích:** ${sp.explanation}`);
  });
  downloadText(lines.join('\n').trim() + '\n', `${slugifyFilename(p.code || p.title)}_statement.md`, 'text/markdown;charset=utf-8');
  showToast('Đã tải tệp statement.md chuẩn VNOJ', 'success');
}

function buildProblemPrintHtml(p, includeSolution, settings) {
  const subtasksHtml = p.subtasks?.length
    ? `<div class="problem-section-title">Subtasks</div>
       <table class="subtask-table">
         <thead><tr><th style="width:120px;">Subtask</th><th style="width:90px;">Điểm</th><th>Giới hạn / Ràng buộc</th></tr></thead>
         <tbody>${p.subtasks.map((s) => `<tr><td><strong>${escapeHtml(s.name)}</strong></td><td>${escapeHtml(s.score)} điểm</td><td>${markdownToSafeHtml(s.constraint)}</td></tr>`).join('')}</tbody>
       </table>`
    : '';

  const samplesHtml = p.samples?.length
    ? `<div class="problem-section-title">Ví dụ minh họa</div>
       <table class="sample-table">
         <thead><tr><th style="width:50%;">Input</th><th style="width:50%;">Output</th></tr></thead>
         <tbody>
           ${p.samples
             .map(
               (sp) =>
                 `<tr><td><pre>${escapeHtml(sp.input)}</pre></td><td><pre>${escapeHtml(sp.output)}</pre></td></tr>` +
                 (sp.explanation ? `<tr><td colspan="2"><strong>Giải thích:</strong> ${markdownToSafeHtml(sp.explanation)}</td></tr>` : '')
             )
             .join('')}
         </tbody>
       </table>`
    : '';

  const solHtml = includeSolution
    ? `<div class="print-page-break"></div>
       <div class="problem-heading"><h2>HƯỚNG DẪN GIẢI &amp; MÃ NGUỒN MẪU (${escapeHtml(p.code)})</h2></div>
       <div>${markdownToSafeHtml(p.solutionIdea || '')}</div>
       <div class="problem-section-title">Mã nguồn tham khảo (${escapeHtml(p.solutionLanguage || 'C++17')})</div>
       <div class="code-card"><pre><code>${escapeHtml(p.solutionCode || '')}</code></pre></div>`
    : '';

  return `
    <div class="exam-doc">
      <div class="exam-doc-header">
        <div>
          <div class="exam-doc-school">${escapeHtml(settings?.defaultSchool || 'BÀI TẬP CHUYÊN TIN')}</div>
          <div class="exam-doc-meta">${escapeHtml(p.level || '')}</div>
        </div>
        <div>
          <div class="exam-doc-title">${escapeHtml(p.title)} (${escapeHtml(p.code)})</div>
          <div class="exam-doc-meta" style="text-align:right;">Thời gian: ${escapeHtml(p.timeLimit)} • Bộ nhớ: ${escapeHtml(p.memoryLimit)} • ${escapeHtml(p.maxScore || 20)} điểm</div>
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
      ${solHtml}
    </div>`;
}

export function printProblemToPdf(p, includeSolution = false, settings = {}) {
  const printRoot = document.getElementById('printRoot');
  if (!printRoot) return;
  printRoot.innerHTML = buildProblemPrintHtml(p, includeSolution, settings);
  renderMathAndCode(printRoot);
  setTimeout(() => window.print(), 180);
}

export async function exportProblemToDocx(p, includeSolution = false, settings = {}) {
  const fileName = `${slugifyFilename(p.code || p.title)}${includeSolution ? '_De_va_LoiGiai' : '_DeBai'}.docx`;
  if (!window.docx) {
    showToast('Thư viện Word chưa sẵn sàng.', 'error');
    return;
  }
  try {
    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, PageBreak } = window.docx;
    const FONT = 'Times New Roman';
    const MONO = 'Consolas';
    const cellBorders = {
      top: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
      left: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
      right: { style: BorderStyle.SINGLE, size: 4, color: '64748B' }
    };

    const makeParas = (txt, opts = {}) =>
      latexToReadableText(txt)
        .split(/\n+/)
        .filter(Boolean)
        .map(
          (l) =>
            new Paragraph({
              spacing: { after: 90, line: 276 },
              children: [new TextRun({ text: l.replace(/^[-*]\s+/, '• '), font: opts.mono ? MONO : FONT, size: opts.size || 24, bold: !!opts.bold, italics: !!opts.italics })]
            })
        );

    const makeH = (t) => new Paragraph({ spacing: { before: 180, after: 80 }, children: [new TextRun({ text: t, font: FONT, size: 25, bold: true, color: '1E3A8A' })] });

    const children = [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (settings?.defaultSchool || 'BÀI TẬP CHUYÊN TIN').toUpperCase(), font: FONT, size: 23, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 60 }, children: [new TextRun({ text: `${p.title.toUpperCase()} (${p.code})`, font: FONT, size: 30, bold: true, color: '0F172A' })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 180 }, children: [new TextRun({ text: `Thời gian: ${p.timeLimit}  |  Bộ nhớ: ${p.memoryLimit}  |  Điểm tối đa: ${p.maxScore || 20}`, font: FONT, size: 21, italics: true })] }),
      ...makeParas(p.statement),
      makeH('Dữ liệu vào:'),
      ...makeParas(p.inputFormat),
      makeH('Dữ liệu ra:'),
      ...makeParas(p.outputFormat)
    ];

    if (p.constraints) {
      children.push(makeH('Giới hạn:'), ...makeParas(p.constraints));
    }
    if (p.subtasks?.length) {
      children.push(
        makeH('Phân bố Subtasks:'),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: ['Subtask', 'Điểm', 'Ràng buộc'].map((h) => new TableCell({ borders: cellBorders, shading: { fill: 'F1F5F9' }, children: [new Paragraph({ children: [new TextRun({ text: h, font: FONT, size: 22, bold: true })] })] }))
            }),
            ...p.subtasks.map(
              (s) =>
                new TableRow({
                  children: [s.name, `${s.score} điểm`, latexToReadableText(s.constraint)].map((v) => new TableCell({ borders: cellBorders, children: [new Paragraph({ children: [new TextRun({ text: String(v), font: FONT, size: 22 })] })] }))
                })
            )
          ]
        })
      );
    }
    if (p.samples?.length) {
      children.push(
        makeH('Ví dụ:'),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: ['Input', 'Output'].map((h) => new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, borders: cellBorders, shading: { fill: 'F1F5F9' }, children: [new Paragraph({ children: [new TextRun({ text: h, font: MONO, size: 21, bold: true })] })] }))
            }),
            ...p.samples.map(
              (sp) =>
                new TableRow({
                  children: [sp.input || '', sp.output || ''].map(
                    (code) =>
                      new TableCell({
                        width: { size: 50, type: WidthType.PERCENTAGE },
                        borders: cellBorders,
                        children: String(code).split('\n').map((l) => new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: l, font: MONO, size: 20 })] }))
                      })
                  )
                })
            )
          ]
        })
      );
      p.samples.forEach((sp, i) => {
        if (sp.explanation) children.push(...makeParas(`Giải thích Ví dụ ${i + 1}: ${sp.explanation}`, { italics: true, size: 22 }));
      });
    }

    if (includeSolution) {
      children.push(new Paragraph({ children: [new PageBreak()] }), makeH(`HƯỚNG DẪN GIẢI & CODE MẪU (${p.solutionLanguage || 'C++17'})`), ...makeParas(p.solutionIdea));
      if (p.solutionCode) {
        p.solutionCode.split('\n').forEach((l) => children.push(new Paragraph({ spacing: { after: 10 }, children: [new TextRun({ text: l || ' ', font: MONO, size: 18 })] })));
      }
    }

    const doc = new Document({ sections: [{ properties: {}, children }] });
    downloadBlob(await Packer.toBlob(doc), fileName);
    showToast(`Đã xuất tệp Word: ${fileName}`, 'success');
  } catch (err) {
    showToast(`Lỗi xuất Word: ${err.message}`, 'error');
  }
}

// =========================================================================
// PART 2: BEAUTIFUL STUDENT FEEDBACK CARDS (PDF A4 & WORD .DOCX)
// =========================================================================
function buildSingleStudentCardHtml(sub, session, settings) {
  const a = sub.analysis || {};
  const maxScore = session.maxScore || 20;
  const tier = scoreTier(a.score, maxScore);
  const errors = a.errors || [];

  const errSection = errors.length
    ? `<ul class="src-error-list">
         ${errors.map((e) => `<li><strong>[${escapeHtml(e.type)}]</strong> ${markdownToSafeHtml(e.detail)}</li>`).join('')}
       </ul>`
    : `<div style="color:#065f46;font-weight:600;">✓ Bài làm tốt, không phát hiện lỗi thuật toán hay lỗi cài đặt nghiêm trọng!</div>`;

  return `
    <div class="student-report-card">
      <div class="src-header">
        <div>
          <div class="src-school">${escapeHtml(settings?.defaultSchool || 'PHIẾU ĐÁNH GIÁ BÀI TẬP CHUYÊN TIN')}</div>
          <div class="src-doc-title">PHIẾU NHẬN XÉT BÀI LÀM LẬP TRÌNH</div>
          <div style="font-size:10pt;color:#475569;margin-top:2px;">${escapeHtml(session.name || '')}</div>
        </div>
        <div class="src-score-badge ${tier.cls}">
          <div class="src-score-num">${a.score !== undefined ? escapeHtml(a.score) : '—'}/${maxScore}</div>
          <div class="src-score-lbl">${escapeHtml(a.level || 'Chưa chấm')}</div>
        </div>
      </div>

      <div class="src-info-grid">
        <div><strong>Học sinh:</strong> ${escapeHtml(sub.studentName)}</div>
        <div><strong>Tệp bài nộp:</strong> <code>${escapeHtml(sub.fileName)}</code> (${escapeHtml(sub.language)})</div>
        <div><strong>Độ phức tạp thời gian:</strong> <code>${escapeHtml(a.timeComplexity || '—')}</code></div>
        <div><strong>Độ phức tạp bộ nhớ:</strong> <code>${escapeHtml(a.spaceComplexity || '—')}</code></div>
      </div>

      <div class="src-section">
        <div class="src-section-title">1. Nhận xét hướng giải &amp; Mức độ hoàn thành</div>
        <div style="margin-bottom:5px;"><strong>Thuật toán em đã sử dụng:</strong> ${markdownToSafeHtml(a.approach || '—')}</div>
        <div><strong>Ước lượng mức độ vượt qua Subtask:</strong> ${markdownToSafeHtml(a.estimatedSubtasks || '—')}</div>
      </div>

      <div class="src-section">
        <div class="src-section-title">2. Điểm cần lưu ý &amp; Lỗi cần khắc phục</div>
        ${errSection}
        ${a.codeQuality ? `<div style="margin-top:8px;font-size:10pt;color:#334155;"><strong>Phong cách lập trình:</strong> ${markdownToSafeHtml(a.codeQuality)}</div>` : ''}
      </div>

      <div class="src-section">
        <div class="src-section-title">3. Lời nhận xét của Thầy / Cô</div>
        <div class="src-feedback-callout">${markdownToSafeHtml(a.studentFeedback || 'Em tiếp tục phát huy và ôn tập kỹ thuật toán nhé!')}</div>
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
    showToast('Chưa có bài làm nào đã chấm xong để in phiếu.', 'warning');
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
    <div class="exam-doc">
      <div class="src-header">
        <div>
          <div class="src-school">${escapeHtml(settings?.defaultSchool || 'BÁO CÁO CHUYÊN TIN')}</div>
          <div class="src-doc-title">BÁO CÁO TỔNG HỢP KẾT QUẢ BÀI LÀM</div>
          <div style="font-size:10.5pt;color:#475569;">${escapeHtml(session.name)} • Ngày xuất: ${formatDate(new Date().toISOString())}</div>
        </div>
        <div class="src-score-badge mid">
          <div class="src-score-num">${avg}/${maxScore}</div>
          <div class="src-score-lbl">Điểm TB (${doneSubs.length} HS)</div>
        </div>
      </div>

      ${session.classSummaryMarkdown ? `<div class="src-section"><div class="src-section-title">I. Tổng hợp nhận xét chung cả lớp</div><div class="src-feedback-callout">${markdownToSafeHtml(session.classSummaryMarkdown)}</div></div>` : ''}

      <div class="src-section">
        <div class="src-section-title">II. Bảng kết quả &amp; Nhận xét học sinh</div>
        <table class="subtask-table">
          <thead>
            <tr>
              <th style="width:40px;">STT</th>
              <th style="width:150px;">Học sinh</th>
              <th style="width:72px;">Điểm</th>
              <th style="width:110px;">Độ phức tạp</th>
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
                  <td>${markdownToSafeHtml(a.studentFeedback || 'Chưa phân tích')}</td>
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
      bottom: { style: BorderStyle.SINGLE, size: 14, color: '1D4ED8' }
    };

    const children = [];

    targets.forEach((sub, idx) => {
      if (idx > 0) children.push(new Paragraph({ children: [new PageBreak()] }));
      const a = sub.analysis || {};
      const tier = scoreTier(a.score, maxScore);

      // Header Table (School & Title left, Colored Score Card right)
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
                    new Paragraph({ children: [new TextRun({ text: (settings?.defaultSchool || 'CHUYÊN TIN HỌC').toUpperCase(), font: FONT, size: 22, bold: true, color: '1E3A8A' })] }),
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
        })
      );

      children.push(new Paragraph({ spacing: { after: 120 } }));

      // Info Box Table
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  shading: { fill: 'F8FAFC' },
                  borders: subtleBorder,
                  children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: 'Học sinh: ', font: FONT, size: 23, bold: true }), new TextRun({ text: sub.studentName, font: FONT, size: 23, bold: true, color: '1D4ED8' })] })]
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

      const secHead = (t) =>
        new Paragraph({
          spacing: { before: 200, after: 80 },
          children: [new TextRun({ text: t, font: FONT, size: 25, bold: true, color: '1E3A8A' })]
        });

      children.push(
        secHead('1. Đánh giá hướng giải & Mức độ hoàn thành'),
        new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: '• Thuật toán sử dụng: ', font: FONT, size: 23, bold: true }), new TextRun({ text: latexToReadableText(a.approach || '—'), font: FONT, size: 23 })] }),
        new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: '• Ước lượng Subtask: ', font: FONT, size: 23, bold: true }), new TextRun({ text: latexToReadableText(a.estimatedSubtasks || '—'), font: FONT, size: 23 })] })
      );

      children.push(secHead('2. Các điểm cần lưu ý & Lỗi cần khắc phục'));
      if (a.errors?.length) {
        a.errors.forEach((e) => {
          children.push(
            new Paragraph({
              spacing: { after: 60 },
              children: [
                new TextRun({ text: `• [${e.type}] `, font: FONT, size: 23, bold: true, color: 'B91C1C' }),
                new TextRun({ text: latexToReadableText(e.detail), font: FONT, size: 23 })
              ]
            })
          );
        });
      } else {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [new TextRun({ text: '✓ Bài làm chính xác, không phát hiện lỗi thuật toán hay lỗi cài đặt nghiêm trọng.', font: FONT, size: 23, bold: true, color: '065F46' })]
          })
        );
      }
      if (a.codeQuality) {
        children.push(
          new Paragraph({
            spacing: { before: 60, after: 80 },
            children: [new TextRun({ text: '• Phong cách lập trình: ', font: FONT, size: 22, bold: true }), new TextRun({ text: latexToReadableText(a.codeQuality), font: FONT, size: 22, italics: true })]
          })
        );
      }

      // Highlighted Teacher Feedback Callout Box
      children.push(
        secHead('3. Lời nhận xét của Thầy / Cô'),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  shading: { fill: 'EFF6FF' },
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: 'BFDBFE' },
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'BFDBFE' },
                    right: { style: BorderStyle.SINGLE, size: 4, color: 'BFDBFE' },
                    left: { style: BorderStyle.SINGLE, size: 24, color: '2563EB' }
                  },
                  children: [
                    new Paragraph({
                      spacing: { before: 100, after: 100, line: 300 },
                      children: [new TextRun({ text: latexToReadableText(a.studentFeedback || ''), font: FONT, size: 24, color: '0F172A' })]
                    })
                  ]
                })
              ]
            })
          ]
        })
      );

      children.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 240 },
          children: [
            new TextRun({
              text: `Ngày nhận xét: ${formatDate(new Date().toISOString())}  |  Giáo viên: ${settings?.defaultTeacher || 'Tổ Chuyên Tin'}`,
              font: FONT,
              size: 21,
              italics: true,
              color: '475569'
            })
          ]
        })
      );
    });

    const doc = new Document({ sections: [{ properties: {}, children }] });
    downloadBlob(await Packer.toBlob(doc), fileName);
    showToast(`Đã xuất phiếu nhận xét Word đẹp: ${fileName}`, 'success');
  } catch (err) {
    console.error('DOCX cards export error:', err);
    showToast(`Lỗi xuất phiếu Word: ${err.message}`, 'error');
  }
}

export async function exportSessionToDocx(session, settings) {
  const fileName = `BaoCaoLop_${slugifyFilename(session.name)}.docx`;
  const subs = session.submissions || [];
  const doneSubs = subs.filter((s) => s.status === 'done' && s.analysis);
  const scores = doneSubs.map((s) => Number(s.analysis.score) || 0);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : '—';
  const maxVal = scores.length ? Math.max(...scores) : '—';
  const minVal = scores.length ? Math.min(...scores) : '—';

  if (!window.docx) {
    showToast('Thư viện Word chưa sẵn sàng.', 'error');
    return;
  }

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
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (settings?.defaultSchool || 'BÁO CÁO CHUYÊN TIN').toUpperCase(), font: FONT, size: 24, bold: true, color: '1E3A8A' })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 80 }, children: [new TextRun({ text: 'BÁO CÁO TỔNG HỢP PHÂN TÍCH & NHẬN XÉT CẢ LỚP', font: FONT, size: 30, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 180 }, children: [new TextRun({ text: `${session.name}  |  Ngày xuất: ${formatDate(new Date().toISOString())}${settings?.defaultTeacher ? `  |  GV: ${settings.defaultTeacher}` : ''}`, font: FONT, size: 21, italics: true })] }),
      new Paragraph({ spacing: { after: 140 }, children: [new TextRun({ text: `Tổng số bài: ${subs.length}  •  Điểm TB: ${avg}/${session.maxScore || 20}  •  Cao nhất: ${maxVal}  •  Thấp nhất: ${minVal}  •  Cảnh báo giống nhau: ${(session.similarityPairs || []).length} cặp`, font: FONT, size: 23, bold: true })] })
    ];

    if (session.classSummaryMarkdown) {
      children.push(new Paragraph({ spacing: { before: 140, after: 80 }, children: [new TextRun({ text: 'I. TỔNG HỢP NHẬN XÉT CHUNG CẢ LỚP', font: FONT, size: 26, bold: true, color: '1E3A8A' })] }));
      latexToReadableText(session.classSummaryMarkdown)
        .split(/\n+/)
        .forEach((line) => {
          const clean = line.replace(/^#+\s*/, '').replace(/^[-*]\s+/, '• ');
          children.push(new Paragraph({ spacing: { after: 70 }, children: [new TextRun({ text: clean, font: FONT, size: 23, bold: /^#/.test(line) })] }));
        });
    }

    children.push(
      new Paragraph({ spacing: { before: 180, after: 100 }, children: [new TextRun({ text: 'II. BẢNG ĐIỂM & NHẬN XÉT TOÀN LỚP', font: FONT, size: 26, bold: true, color: '1E3A8A' })] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: ['STT', 'Học sinh', 'Điểm', 'Độ phức tạp', 'Nhận xét gửi học sinh'].map((h) => new TableCell({ borders: cellBorders, shading: { fill: 'EFF6FF' }, children: [new Paragraph({ children: [new TextRun({ text: h, font: FONT, size: 22, bold: true, color: '1E3A8A' })] })] }))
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
    showToast(`Đã xuất báo cáo tổng hợp Word: ${fileName}`, 'success');
  } catch (err) {
    showToast(`Lỗi xuất báo cáo Word: ${err.message}`, 'error');
  }
}

export function exportSessionToExcel(session) {
  const subs = session.submissions || [];
  const simPairs = session.similarityPairs || [];
  const maxScore = session.maxScore || 20;

  const simWarningMap = new Map();
  simPairs.forEach((p) => {
    const msgA = `Giống ${p.studentB} (${p.similarity}%)`;
    const msgB = `Giống ${p.studentA} (${p.similarity}%)`;
    simWarningMap.set(p.idA, simWarningMap.has(p.idA) ? `${simWarningMap.get(p.idA)}; ${msgA}` : msgA);
    simWarningMap.set(p.idB, simWarningMap.has(p.idB) ? `${simWarningMap.get(p.idB)}; ${msgB}` : msgB);
  });

  const summaryRows = subs.map((s, idx) => {
    const a = s.analysis || {};
    const errSummary = (a.errors || []).map((e) => `[${e.type}] ${latexToReadableText(e.detail)}`).join(' | ');
    return {
      STT: idx + 1,
      'Học sinh': s.studentName,
      'Tệp nộp': s.fileName,
      'Ngôn ngữ': s.language,
      'Điểm gợi ý': a.score !== undefined ? a.score : '',
      'Thang điểm': maxScore,
      'Mức độ': a.level || '',
      'Độ phức tạp thời gian': a.timeComplexity || '',
      'Tóm tắt lỗi chính': errSummary || 'Không lỗi nghiêm trọng',
      'Nhận xét gửi học sinh': latexToReadableText(a.studentFeedback || ''),
      'Cảnh báo giống nhau': simWarningMap.get(s.id) || ''
    };
  });

  const fileName = `BangDiem_${slugifyFilename(session.name)}.xlsx`;
  if (!window.XLSX) {
    showToast('Thư viện Excel chưa sẵn sàng.', 'error');
    return;
  }

  const wb = window.XLSX.utils.book_new();
  const ws1 = window.XLSX.utils.json_to_sheet(summaryRows);
  ws1['!cols'] = [{ wch: 6 }, { wch: 24 }, { wch: 18 }, { wch: 10 }, { wch: 12 }, { wch: 11 }, { wch: 16 }, { wch: 20 }, { wch: 42 }, { wch: 48 }, { wch: 28 }];
  window.XLSX.utils.book_append_sheet(wb, ws1, 'Tong_hop_ket_qua');

  const simRows = simPairs.map((p, idx) => ({
    STT: idx + 1,
    'Học sinh 1': p.studentA,
    'Học sinh 2': p.studentB,
    'Độ tương đồng (%)': p.similarity
  }));
  const ws2 = window.XLSX.utils.json_to_sheet(simRows.length ? simRows : [{ 'Thông báo': 'Không có cảnh báo trùng lặp' }]);
  window.XLSX.utils.book_append_sheet(wb, ws2, 'Canh_bao_trung_lap');

  const out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  downloadBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName);
  showToast(`Đã xuất bảng điểm Excel: ${fileName}`, 'success');
}
