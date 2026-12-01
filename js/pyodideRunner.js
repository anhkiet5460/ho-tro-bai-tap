// In-Browser Python Execution Engine (Pyodide WebAssembly) + Real Themis / VNOJ ZIP Packager
// Runs 100% statically on GitHub Pages without any backend server.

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
    s.onerror = () => reject(new Error('Không thể tải bộ chạy Python (Pyodide) từ CDN. Hãy kiểm tra kết nối mạng.'));
    document.head.appendChild(s);
  });
}

export async function ensurePyodide(onStatus = () => {}) {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoadingPromise) return pyodideLoadingPromise;

  pyodideLoadingPromise = (async () => {
    onStatus('Đang khởi tạo bộ chạy Python (Pyodide) trên trình duyệt lần đầu (~3–5 giây)...');
    await loadExternalScript(PYODIDE_SCRIPT_URL);
    if (typeof window.loadPyodide !== 'function') {
      throw new Error('Không khởi tạo được Pyodide trên trình duyệt này.');
    }
    pyodideInstance = await window.loadPyodide({ indexURL: PYODIDE_INDEX_URL });

    // Install lightweight runner helpers inside Python runtime once
    await pyodideInstance.runPythonAsync(`
import io, sys, random, traceback, time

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
    onStatus('Môi trường Python trên trình duyệt đã sẵn sàng!');
    return pyodideInstance;
  })();

  try {
    return await pyodideLoadingPromise;
  } catch (err) {
    pyodideLoadingPromise = null;
    throw err;
  }
}

function normalizeOutput(text) {
  const lines = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines.join('\n');
}

export async function verifySamplesInBrowser(pythonCode, samples, onStatus = () => {}) {
  if (!pythonCode || !pythonCode.trim()) {
    throw new Error('Chưa có lời giải Python mẫu để chạy kiểm thử trên trình duyệt.');
  }
  if (!samples || !samples.length) {
    throw new Error('Đề bài chưa có Ví dụ mẫu nào.');
  }

  const py = await ensurePyodide(onStatus);
  onStatus('Đang chạy thử lời giải Python với các Ví dụ mẫu...');

  const results = [];
  let allPassed = true;

  for (let i = 0; i < samples.length; i++) {
    const sp = samples[i];
    const inp = String(sp.input || '');
    const expected = normalizeOutput(sp.output || '');

    py.globals.set('_ct_sol_code', pythonCode);
    py.globals.set('_ct_inp_text', inp);

    try {
      const resProxy = await py.runPythonAsync('_ct_run_solution(_ct_sol_code, _ct_inp_text)');
      const [actualRaw, ms] = resProxy.toJs();
      resProxy.destroy();
      const actual = normalizeOutput(actualRaw);
      const passed = actual === expected;
      if (!passed) allPassed = false;
      results.push({ index: i + 1, passed, timeMs: ms, expected, actual, error: '' });
    } catch (err) {
      allPassed = false;
      results.push({
        index: i + 1,
        passed: false,
        timeMs: 0,
        expected,
        actual: '',
        error: String(err.message || err).slice(-500)
      });
    }
  }

  return { allPassed, results };
}

export function buildVnojStatementMd(problem) {
  const lines = [
    `# ${problem.title || 'Bài tập'}`,
    `- **Mã bài:** \`${problem.code || 'BAI1'}\``,
    `- **Giới hạn thời gian:** ${problem.timeLimit || '1.0 giây'}`,
    `- **Giới hạn bộ nhớ:** ${problem.memoryLimit || '256 MB'}`,
    '',
    (problem.statement || '').trim(),
    '',
    '## Dữ liệu vào',
    (problem.inputFormat || '').trim(),
    '',
    '## Dữ liệu ra',
    (problem.outputFormat || '').trim()
  ];
  if (problem.constraints) {
    lines.push('', '## Giới hạn', problem.constraints.trim());
  }
  if (problem.subtasks?.length) {
    lines.push('', '## Subtasks');
    problem.subtasks.forEach((s) => lines.push(`- **${s.name} (${s.score} điểm):** ${s.constraint}`));
  }
  (problem.samples || []).forEach((sp, i) => {
    lines.push('', `## Ví dụ ${i + 1}`, '### Input', '```text', String(sp.input || '').trim(), '```', '### Output', '```text', String(sp.output || '').trim(), '```');
    if (sp.explanation) lines.push(`**Giải thích:** ${sp.explanation.trim()}`);
  });
  return lines.join('\n').trim() + '\n';
}

export function buildStandaloneLocalMakerScript(problem, testPlan, generatorScript) {
  const code = String(problem.code || 'BAI1').toUpperCase().replace(/[^A-Z0-9_]/g, '') || 'BAI1';
  const payloadJson = JSON.stringify(
    {
      code,
      samples: problem.samples || [],
      testPlan: testPlan || [],
      statementMd: buildVnojStatementMd(problem)
    },
    null,
    2
  );

  const solPy = problem.solutionCodePy || '';

  return `#!/usr/bin/env python3
# ========================================================================
# Script độc lập tạo bộ Test thật chuẩn Themis & VNOJ (chạy trên máy tính)
# Cách dùng: python make_tests_${code.toLowerCase()}.py
# ========================================================================
import io, json, os, random, sys, zipfile

PAYLOAD = json.loads(r'''${payloadJson.replace(/'''/g, "\\'\\'\\'")}''')

SOLUTION_PY = r'''${solPy.replace(/'''/g, "\\'\\'\\'")}'''

# --- Hàm sinh Input (có thể chỉnh sửa thêm nếu cần) ---
${generatorScript}

def run_solution(inp_text: str) -> str:
    old_in, old_out = sys.stdin, sys.stdout
    sys.stdin = io.StringIO(inp_text)
    buf = io.StringIO()
    sys.stdout = buf
    ns = {"__name__": "__main__"}
    try:
        exec(compile(SOLUTION_PY, "<solution.py>", "exec"), ns)
    finally:
        sys.stdin, sys.stdout = old_in, old_out
    out = buf.getvalue()
    return out if out.endswith("\\n") or not out else out + "\\n"

def main():
    code = PAYLOAD["code"]
    code_l = code.lower()
    samples = PAYLOAD["samples"]
    plan = PAYLOAD["testPlan"]
    out_root = f"tests_{code}"
    os.makedirs(out_root, exist_ok=True)

    cases = []
    idx = 0
    for r_idx, row in enumerate(plan):
        cnt = max(1, int(row.get("count", 1)))
        ctype = str(row.get("type", "random"))
        params = str(row.get("params", ""))
        group = str(row.get("group", "Subtask 1"))
        pts = float(row.get("points", 0) or 0)
        for li in range(cnt):
            idx += 1
            rng = random.Random(202600 + idx * 997 + r_idx * 31)
            if ctype.lower() == "sample" and li < len(samples):
                inp = str(samples[li].get("input", "")).strip() + "\\n"
            else:
                inp = str(generate_input(ctype, params, li, rng))
                if not inp.endswith("\\n"): inp += "\\n"
            out = run_solution(inp)
            cases.append((idx, group, pts, inp, out))
            print(f"[OK] Test{idx:02d} ({group} - {ctype})")

    # 1. Themis
    themis_dir = os.path.join(out_root, "themis", code)
    for i, _, _, inp, out in cases:
        td = os.path.join(themis_dir, f"Test{i:02d}")
        os.makedirs(td, exist_ok=True)
        open(os.path.join(td, f"{code}.INP"), "w", encoding="utf-8", newline="\\n").write(inp)
        open(os.path.join(td, f"{code}.OUT"), "w", encoding="utf-8", newline="\\n").write(out)

    # 2. VNOJ (DMOJ)
    vnoj_dir = os.path.join(out_root, "vnoj")
    vnoj_t = os.path.join(vnoj_dir, "tests")
    os.makedirs(vnoj_t, exist_ok=True)
    groups, gmap = [], {}
    for i, g, pts, inp, out in cases:
        if g not in gmap:
            groups.append(g)
            gmap[g] = {"pts": pts, "items": []}
        gmap[g]["items"].append((inp, out))
    yml = [f"archive: {code_l}_tests.zip", "test_cases:"]
    for gi, g in enumerate(groups, 1):
        p = gmap[g]["pts"]
        p_s = int(p) if float(p).is_integer() else round(float(p), 2)
        yml.append(f"  # {g}")
        yml.append(f"  - points: {p_s}")
        yml.append("    batched:")
        for li, (inp, out) in enumerate(gmap[g]["items"], 1):
            in_fn, out_fn = f"{code_l}_s{gi}_{li:02d}.in", f"{code_l}_s{gi}_{li:02d}.out"
            open(os.path.join(vnoj_t, in_fn), "w", encoding="utf-8", newline="\\n").write(inp)
            open(os.path.join(vnoj_t, out_fn), "w", encoding="utf-8", newline="\\n").write(out)
            yml.append(f"      - {{in: {in_fn}, out: {out_fn}}}")
    open(os.path.join(vnoj_dir, "init.yml"), "w", encoding="utf-8", newline="\\n").write("\\n".join(yml) + "\\n")
    open(os.path.join(vnoj_dir, "statement.md"), "w", encoding="utf-8", newline="\\n").write(PAYLOAD["statementMd"])
    print(f"Hoàn tất! Bộ test đã lưu tại thư mục: {os.path.abspath(out_root)}")

if __name__ == "__main__":
    main()
`;
}

/**
 * Generates real Inputs & Outputs in browser using Pyodide, then packages real .zip blobs
 * for Themis, VNOJ (with init.yml + nested tests archive + statement.md), or Both.
 */
export async function generateTestSuiteInBrowser({
  problem,
  testPlan,
  generatorScript,
  exportFormat = 'both',
  onStatus = () => {}
}) {
  if (!window.JSZip) throw new Error('Thư viện JSZip chưa sẵn sàng để đóng gói .zip.');
  if (!testPlan?.length) throw new Error('Bảng kế hoạch Test Case đang trống.');
  if (!generatorScript?.trim()) throw new Error('Chưa có script Python sinh Input.');

  const solPy = (problem.solutionCodePy || '').trim();
  if (!solPy) {
    throw new Error('Cần có Lời giải mẫu Python 3 ở Bước 2 để tạo Output ngay trên trình duyệt.');
  }

  const py = await ensurePyodide(onStatus);
  const rawCode = String(problem.code || 'BAI1').toUpperCase().replace(/[^A-Z0-9_]/g, '') || 'BAI1';
  const codeLower = rawCode.toLowerCase();
  const samples = problem.samples || [];

  // Load user's generator script into an isolated Python module namespace
  onStatus('Đang nạp script sinh Input...');
  py.globals.set('_ct_gen_code', generatorScript);
  await py.runPythonAsync(`
_ct_gen_ns = {}
exec(compile(_ct_gen_code, "<generator.py>", "exec"), _ct_gen_ns)
if "generate_input" not in _ct_gen_ns:
    raise RuntimeError("Script sinh test phải định nghĩa hàm generate_input(case_type, params, index_in_row, rng) -> str")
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
      onStatus(`Đang sinh & chạy lời giải mẫu: Test ${globalIdx}/${totalExpected} (${group})...`);
      // Yield to browser UI thread so progress text paints smoothly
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
_res = _ct_gen_ns["generate_input"](_ct_arg_type, _ct_arg_params, _ct_arg_li, _rng)
_res = str(_res)
if not _res.endswith("\\n"):
    _res += "\\n"
_res
`);
        inputText = String(inpRes);
      }

      // Run Python solution to produce exact output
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
        inputPreview: inputText.slice(0, 380) + (inputText.length > 380 ? '...' : ''),
        outputPreview: outputText.slice(0, 240) + (outputText.length > 240 ? '...' : '')
      });
    }
  }

  onStatus('Đang đóng gói tệp .ZIP chuẩn Themis / VNOJ...');
  const padW = cases.length >= 100 ? 3 : 2;
  const statementMd = buildVnojStatementMd(problem);
  const localMakerScript = buildStandaloneLocalMakerScript(problem, testPlan, generatorScript);

  let themisBlob = null;
  let vnojBlob = null;
  let initYmlText = '';

  // 1. Package Themis ZIP
  if (exportFormat === 'themis' || exportFormat === 'both') {
    const zThemis = new window.JSZip();
    const rootFolder = zThemis.folder(rawCode);
    for (const c of cases) {
      const tFolder = rootFolder.folder(`Test${String(c.index).padStart(padW, '0')}`);
      tFolder.file(`${rawCode}.INP`, c.inputText);
      tFolder.file(`${rawCode}.OUT`, c.outputText);
    }
    themisBlob = await zThemis.generateAsync({ type: 'blob' });
  }

  // 2. Package VNOJ / DMOJ ZIP
  if (exportFormat === 'vnoj' || exportFormat === 'both') {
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
    const ymlLines = [`archive: ${codeLower}_tests.zip`, 'test_cases:'];

    groupOrder.forEach((gName, gi) => {
      const g = groupMap.get(gName);
      const pts = Number.isInteger(g.points) ? g.points : Number(g.points.toFixed(2));
      ymlLines.push(`  # ${gName}`);
      ymlLines.push(`  - points: ${pts}`);
      ymlLines.push('    batched:');
      g.items.forEach((c, li) => {
        const inFn = `${codeLower}_s${gi + 1}_${String(li + 1).padStart(2, '0')}.in`;
        const outFn = `${codeLower}_s${gi + 1}_${String(li + 1).padStart(2, '0')}.out`;
        zInner.file(inFn, c.inputText);
        zInner.file(outFn, c.outputText);
        testsFolder.file(inFn, c.inputText);
        testsFolder.file(outFn, c.outputText);
        ymlLines.push(`      - {in: ${inFn}, out: ${outFn}}`);
      });
    });

    initYmlText = ymlLines.join('\n') + '\n';
    const innerArchiveBytes = await zInner.generateAsync({ type: 'uint8array' });
    zVnoj.file('init.yml', initYmlText);
    zVnoj.file('statement.md', statementMd);
    zVnoj.file(`${codeLower}_tests.zip`, innerArchiveBytes);
    if (problem.solutionCodeCpp) zVnoj.file(`solution_${codeLower}.cpp`, problem.solutionCodeCpp);
    zVnoj.file(`solution_${codeLower}.py`, solPy);

    vnojBlob = await zVnoj.generateAsync({ type: 'blob' });
  }

  return {
    code: rawCode,
    exportFormat,
    totalCases: cases.length,
    maxTimeMs,
    initYmlText,
    statementMd,
    localMakerScript,
    themisBlob,
    vnojBlob,
    cases: cases.map(({ inputText, outputText, ...meta }) => meta)
  };
}
