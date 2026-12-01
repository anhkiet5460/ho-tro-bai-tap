// 100% Client-Side Problem File Parser (.docx, .txt, .md, images, .pdf) for GitHub Pages

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      const comma = str.indexOf(',');
      resolve(comma >= 0 ? str.slice(comma + 1) : str);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp đã chọn.'));
    reader.readAsDataURL(file);
  });
}

function extractParagraphText(pNode) {
  const parts = [];
  const walk = (node) => {
    if (!node) return;
    const local = node.localName;
    if (local === 't') {
      if (node.textContent) parts.push(node.textContent);
      return;
    }
    if (local === 'tab') {
      parts.push('\t');
      return;
    }
    if (local === 'br') {
      parts.push('\n');
      return;
    }
    for (const child of node.childNodes || []) {
      walk(child);
    }
  };
  walk(pNode);
  return parts.join('').trim();
}

export async function extractTextFromDocxFile(file) {
  if (!window.JSZip) {
    throw new Error('Thư viện JSZip chưa sẵn sàng để đọc tệp .docx.');
  }
  const zip = await window.JSZip.loadAsync(file);
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error('Tệp .docx không hợp lệ (thiếu word/document.xml).');
  }
  const xmlText = await docEntry.async('string');
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const body = doc.getElementsByTagNameNS('*', 'body')[0] || doc.documentElement;

  const lines = [];
  for (const child of body.childNodes || []) {
    if (child.localName === 'p') {
      const txt = extractParagraphText(child);
      if (txt) lines.push(txt);
    } else if (child.localName === 'tbl') {
      const rows = [];
      for (const tr of child.childNodes || []) {
        if (tr.localName !== 'tr') continue;
        const cells = [];
        for (const tc of tr.childNodes || []) {
          if (tc.localName !== 'tc') continue;
          const paras = [];
          for (const p of tc.childNodes || []) {
            if (p.localName === 'p') {
              const t = extractParagraphText(p);
              if (t) paras.push(t);
            }
          }
          cells.push(paras.join(' / '));
        }
        if (cells.some(Boolean)) rows.push(cells.join(' | '));
      }
      if (rows.length) {
        lines.push('[BẢNG TRONG ĐỀ]\n' + rows.join('\n'));
      }
    }
  }
  return lines.join('\n\n').trim();
}

export async function parseProblemSourceFile(file) {
  const filename = file.name || 'file';
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';

  if (ext === 'docx') {
    const extractedText = await extractTextFromDocxFile(file);
    return { kind: 'text', filename, extractedText };
  }

  if (['txt', 'md', 'tex', 'cpp', 'py', 'pas'].includes(ext)) {
    const extractedText = await file.text();
    return { kind: 'text', filename, extractedText };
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

  throw new Error(`Định dạng .${ext} chưa được hỗ trợ. Hãy chọn .docx, .txt, .md, ảnh (.png, .jpg) hoặc .pdf.`);
}
