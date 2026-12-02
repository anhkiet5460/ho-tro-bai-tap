// In-Browser Python Execution Engine (Pyodide WebAssembly) + Exact Naming Packager:
// - VNOJ ZIP keeps "thptdd_..." lowercase code + init.yml + statement.md
// - Themis ZIP strips "thptdd_" prefix and uppercases (e.g., TRAMSAC/Test01/TRAMSAC.INP & .OUT)

import { extractSamplesFromVnojMarkdown, normalizeVnojCode, toThemisCode } from './utils.js';

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
const PYODIDE_SCRIPT_URL = `${PYODIDE_INDEX_URL}pyodide.js`;

let pyodideInstance = null;
let pyodideLoadingPromise = null;

function loadExternalScript(src) {
  return new Promise((resolve, reject) => {
    if (typeof window.loadPyodide === 'function') {
      resolve();
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Không thể tải Pyodide từ CDN.')));
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Không thể tải bộ chạy Python (Pyodide). Hãy kiểm tra kết nối mạng.'));
    document.head.appendChild(s);
  });
}

export async function ensurePyodide(onStatus = () => {}) {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoadingPromise) return pyodideLoadingPromise;

  pyodideLoadingPromise = (async () => {
    onStatus('Đang khởi tạo Python (Pyodide) lần đầu (~3–5 giây)...');
    await loadExternalScript(PYODIDE_SCRIPT_URL);
    pyodideInstance = await window.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
    await pyodideInstance.runPythonAsync(`
import io, sys, random, time

def _ct_run_solution(sol_code: str, inp_text: str):
    old_stdin, old_stdout = sys.stdin, sys.stdout
    sys.stdin = io.StringIO(inp_text)
    out_buf = io.StringIO()
    sys.stdout = out_buf
    ns = {"__name__": "__main__"}
    t0 = time.perf_counter()
    try:
        exec(compile(sol_code, "<solution.py>", "exec"), ns)
    finally:
        sys.stdin, sys.stdout = old_stdin, old_stdout
    elapsed = round((time.perf_counter() - t0) * 1000, 1)
    return out_buf.getvalue(), elapsed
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

/**
 * Repairs Python source code if AI over-escaped newlines into literal "\n" or "\t" outside string literals.
 */
export function normalizePythonSource(rawCode) {
  let code = String(rawCode || '').replace(/\r\n/g, '\n');
  if (!code.includes('\\n') && !code.includes('\\t')) return code;

  // Scan tracking string literals so we only unescape \n / \t that appear OUTSIDE strings
  let out = '';
  let quote = null; // "'", '"', "'''", '"""'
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

    // Outside string literal
    if (ch === '#') {
      // Comment until real newline (or literal \n if whole file is single-line)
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
      if (next === 'n') {
        out += '\n';
        i++;
        continue;
      }
      if (next === 't') {
        out += '\t';
        i++;
        continue;
      }
      if (next === 'r') {
        i++;
        continue;
      }
    }

    out += ch;
  }

  return out;
}

export async function generateTestSuiteInBrowser({
  problem,
  testPlan,
  generatorScript,
  onStatus = () => {}
}) {
  if (!window.JSZip) throw new Error('Thư viện JSZip chưa sẵn sàng.');
  if (!testPlan?.length) throw new Error('Bảng mô tả Test Case đang trống.');
  if (!generatorScript?.trim()) throw new Error('Chưa có script Python sinh Input.');

  const solPy = normalizePythonSource(problem.solutionCodePy || '').trim();
  const cleanGenScript = normalizePythonSource(generatorScript);
  if (!solPy) {
    throw new Error('Bài toán chưa có lời giải Python tham chiếu (mở mục Lời giải tham chiếu ở Bước 1 để kiểm tra).');
  }

  const py = await ensurePyodide(onStatus);
  const vnojCode = normalizeVnojCode(problem.code || 'thptdd_bai1');
  const themisCode = toThemisCode(vnojCode);
  const samples = extractSamplesFromVnojMarkdown(problem.content || '');

  onStatus('Đang nạp script sinh dữ liệu đầu vào...');
  py.globals.set('_ct_gen_code', cleanGenScript);
  await py.runPythonAsync(`
_ct_gen_ns = {}
exec(compile(_ct_gen_code, "<generator.py>", "exec"), _ct_gen_ns)
if "generate_input" not in _ct_gen_ns:
    raise RuntimeError("Script thiếu hàm generate_input(case_type, params, index_in_row, rng)")
`);

  const cases = [];
  let globalIdx = 0;
  let maxTimeMs = 0;
  const totalExpected = testPlan.reduce((s, r) => s + Math.max(1, Number(r.count) || 1), 0);

  for (let rowIdx = 0; rowIdx < testPlan.length; rowIdx++) {
    const row = testPlan[rowIdx];
    const count = Math.max(1, Math.min(50, Number(row.count) || 1));
    const ctype = String(row.type || 'random').trim();
    const params = String(row.params || '').trim();
    const group = String(row.group || 'Subtask 1').trim() || 'Subtask 1';
    const points = Number(row.points) || 0;
    const desc = String(row.description || '').trim();

    for (let li = 0; li < count; li++) {
      globalIdx++;
      onStatus(`Đang tạo Test ${globalIdx}/${totalExpected} (${group})...`);
      await new Promise((r) => setTimeout(r, 0));

      let inputText = '';
      if (ctype.toLowerCase() === 'sample' && li < samples.length) {
        inputText = String(samples[li].input || '').trim() + '\n';
      } else {
        py.globals.set('_ct_arg_type', ctype);
        py.globals.set('_ct_arg_params', params);
        py.globals.set('_ct_arg_li', li);
        py.globals.set('_ct_arg_seed', 202600 + globalIdx * 997 + rowIdx * 31);
        const inpRes = await py.runPythonAsync(`
_rng = random.Random(_ct_arg_seed)
_res = str(_ct_gen_ns["generate_input"](_ct_arg_type, _ct_arg_params, _ct_arg_li, _rng))
if not _res.endswith("\\n"):
    _res += "\\n"
_res
`);
        inputText = String(inpRes);
      }

      py.globals.set('_ct_sol_code', solPy);
      py.globals.set('_ct_inp_text', inputText);
      const outProxy = await py.runPythonAsync('_ct_run_solution(_ct_sol_code, _ct_inp_text)');
      let [outputText, ms] = outProxy.toJs();
      outProxy.destroy();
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

  onStatus('Đang nén tệp .ZIP chuẩn Themis và VNOJ...');
  const padW = cases.length >= 100 ? 3 : 2;
  const statementMd = (problem.content || '').trim() + '\n';

  // 1. Build Themis ZIP (strips thptdd_ prefix -> e.g. TRAMSAC/Test01/TRAMSAC.INP & TRAMSAC.OUT)
  const zThemis = new window.JSZip();
  const themisRoot = zThemis.folder(themisCode);
  for (const c of cases) {
    const tFolder = themisRoot.folder(`Test${String(c.index).padStart(padW, '0')}`);
    tFolder.file(`${themisCode}.INP`, c.inputText);
    tFolder.file(`${themisCode}.OUT`, c.outputText);
  }
  const themisBlob = await zThemis.generateAsync({ type: 'blob' });

  // 2. Build VNOJ ZIP (keeps thptdd_... -> init.yml + statement.md + thptdd_..._tests.zip + tests/*.in/*.out)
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
