// Unified AI Client (Google Gemini with multimodal Image/PDF & thinkingBudget speed tuning, OpenAI, Custom)
// Includes robust state-machine JSON repair for LaTeX backslashes (\le, \cdot, \sum...) & C++/Python code escapes.

export const MODEL_PRESETS = {
  gemini: [
    { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Nhanh, cân bằng tốt nhất, đọc Ảnh/PDF)' },
    { value: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (Siêu nhanh, tối ưu chấm hàng loạt)' },
    { value: 'gemini-2.0-flash', label: 'gemini-2.0-flash (Ổn định, nhanh)' },
    { value: 'gemini-2.5-pro', label: 'gemini-2.5-pro (Suy luận thuật toán chuyên sâu)' }
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini (Nhanh, tiết kiệm)' },
    { value: 'gpt-4o', label: 'gpt-4o (Chất lượng cao, đọc ảnh)' },
    { value: 'o3-mini', label: 'o3-mini (Suy luận thuật toán mạnh)' }
  ],
  custom: [
    { value: 'deepseek-chat', label: 'deepseek-chat' },
    { value: 'deepseek-reasoner', label: 'deepseek-reasoner' },
    { value: 'llama-3.3-70b-versatile', label: 'llama-3.3-70b-versatile (Groq)' }
  ]
};

const LATEX_T_CMDS = /^(times|text|textbf|textit|texttt|to\b|top\b|tau\b|theta\b|tilde|triangle|tan\b)/;
const LATEX_N_CMDS = /^(neq\b|ne\b|notin\b|nabla\b|nu\b|newline\b|neg\b)/;
const LATEX_R_CMDS = /^(rightarrow\b|Rightarrow\b|right\b|rho\b|rfloor\b|rceil\b|rangle\b)/;

/**
 * State-machine JSON sanitizer that fixes the #1 cause of AI JSON failures in Informatics:
 * unescaped LaTeX backslashes (\le, \ge, \cdot, \sum, \frac, \times, \neq...) and raw newlines/tabs in strings.
 */
export function repairJsonString(input) {
  let s = String(input || '').trim();
  let out = '';
  let inString = false;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];

    if (!inString) {
      if (ch === '"') inString = true;
      out += ch;
      continue;
    }

    // Inside JSON string
    if (ch === '"') {
      inString = false;
      out += ch;
      continue;
    }

    if (ch === '\\') {
      const next = s[i + 1];
      if (next === undefined) {
        out += '\\\\';
        continue;
      }

      // Already-valid structural escapes: \" \\ \/
      if (next === '"' || next === '\\' || next === '/') {
        out += '\\' + next;
        i++;
        continue;
      }

      // Unicode escape \uXXXX — keep only if followed by 4 hex digits
      if (next === 'u') {
        const hex = s.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += '\\u' + hex;
          i += 5;
        } else {
          out += '\\\\u';
          i++;
        }
        continue;
      }

      // Ambiguous escapes (\b, \f, \t, \n, \r) that might actually be unescaped LaTeX commands
      const rest = s.slice(i + 1);
      if ((next === 'f' || next === 'b') && /^[fb][a-zA-Z]/.test(rest)) {
        // e.g. \frac, \forall, \beta, \bmod, \binom, \begin
        out += '\\\\' + next;
        i++;
        continue;
      }
      if (next === 't' && LATEX_T_CMDS.test(rest)) {
        out += '\\\\t';
        i++;
        continue;
      }
      if (next === 'n' && LATEX_N_CMDS.test(rest)) {
        out += '\\\\n';
        i++;
        continue;
      }
      if (next === 'r' && LATEX_R_CMDS.test(rest)) {
        out += '\\\\r';
        i++;
        continue;
      }

      // Valid JSON control escapes
      if (next === 'n' || next === 'r' || next === 't' || next === 'b' || next === 'f') {
        out += '\\' + next;
        i++;
        continue;
      }

      // ANY OTHER ESCAPE (\le, \ge, \cdot, \sum, \log, \dots, \_, \{, \}, \(, \), \', ...)
      // Invalid in JSON -> double-escape it so JSON.parse succeeds AND LaTeX stays intact!
      out += '\\\\' + next;
      i++;
      continue;
    }

    // Raw unescaped control characters inside strings
    const code = ch.charCodeAt(0);
    if (ch === '\n') {
      out += '\\n';
    } else if (ch === '\r') {
      if (s[i + 1] !== '\n') out += '\\r';
    } else if (ch === '\t') {
      out += '\\t';
    } else if (code < 0x20) {
      // Strip stray control char
    } else {
      out += ch;
    }
  }

  // Strip trailing commas outside strings safely
  return stripTrailingCommasOutsideStrings(out);
}

function stripTrailingCommasOutsideStrings(str) {
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inStr) {
      out += ch;
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      // Look ahead past whitespace for } or ]
      let j = i + 1;
      while (j < str.length && /\s/.test(str[j])) j++;
      if (str[j] === '}' || str[j] === ']') {
        continue; // drop trailing comma
      }
    }
    out += ch;
  }
  return out;
}

function sliceOutermostJson(text) {
  const firstObj = text.indexOf('{');
  const lastObj = text.lastIndexOf('}');
  const firstArr = text.indexOf('[');
  const lastArr = text.lastIndexOf(']');

  if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr) && lastObj > firstObj) {
    return text.slice(firstObj, lastObj + 1);
  }
  if (firstArr !== -1 && lastArr > firstArr) {
    return text.slice(firstArr, lastArr + 1);
  }
  return text;
}

export function extractJsonFromText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Phản hồi từ AI trống.');
  }
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();

  // Attempt 1: fast path native parse
  try {
    return JSON.parse(cleaned);
  } catch (_) {}

  // Attempt 2: repair LaTeX/code escapes & control chars directly
  const repairedFull = repairJsonString(cleaned);
  try {
    return JSON.parse(repairedFull);
  } catch (_) {}

  // Attempt 3: extract outermost { ... } or [ ... ] then repair
  const sliced = sliceOutermostJson(cleaned);
  const repairedSliced = repairJsonString(sliced);
  try {
    return JSON.parse(repairedSliced);
  } catch (finalErr) {
    throw new Error(`Không thể phân tích JSON từ AI (${finalErr.message}). Hãy thử chạy lại.`);
  }
}

export function extractCodeFromMarkdown(rawText, langHint = 'python') {
  const text = String(rawText || '').trim();
  const re = new RegExp('```(?:' + langHint + '|py)?\\s*([\\s\\S]*?)\\s*```', 'i');
  const m = text.match(re);
  if (m && m[1]) return m[1].trim();
  const generic = text.match(/```[\w-]*\s*([\s\S]*?)\s*```/);
  if (generic && generic[1]) return generic[1].trim();
  return text;
}

function formatApiError(status, bodyText, provider) {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText);
    detail = parsed?.error?.message || parsed?.message || '';
  } catch {
    detail = (bodyText || '').slice(0, 220);
  }

  if (status === 401 || status === 403) {
    return `API Key không hợp lệ hoặc không có quyền truy cập (${status}). Kiểm tra lại trong Cài đặt. ${detail}`;
  }
  if (status === 404) {
    return `Không tìm thấy model đã chọn (${status}). Hãy kiểm tra tên Model trong Cài đặt. ${detail}`;
  }
  if (status === 429) {
    return `Vượt giới hạn tốc độ API (429). Đợi vài giây hoặc chuyển sang gemini-2.5-flash-lite. ${detail}`;
  }
  return `Lỗi kết nối ${provider.toUpperCase()} (${status}): ${detail || 'Không xác định'}`;
}

function buildGeminiGenerationConfig({ model, temperature, expectJson, thinkingBudget, maxOutputTokens }) {
  const cfg = {
    temperature,
    maxOutputTokens: maxOutputTokens || 8192,
    ...(expectJson ? { responseMimeType: 'application/json' } : {})
  };

  // Apply thinkingBudget ONLY on Gemini 2.5 Flash family to dramatically cut latency (25s -> 2-4s)
  if (thinkingBudget !== null && thinkingBudget !== undefined && /^gemini-2\.5-flash/i.test(model)) {
    cfg.thinkingConfig = { thinkingBudget };
  }
  return cfg;
}

/**
 * Unified AI invocation with automatic retry on transient JSON parse glitches or unsupported thinkingConfig.
 */
export async function callAI({
  settings,
  systemPrompt,
  userPrompt,
  mediaAttachment = null,
  expectJson = true,
  temperature = 0.3,
  thinkingBudget = 0,
  maxOutputTokens = 8192,
  signal = null
}) {
  const provider = settings?.provider || 'gemini';
  const apiKey = (settings?.apiKey || '').trim();
  const model = (settings?.model || '').trim();

  if (!apiKey) {
    throw new Error('Chưa cấu hình API Key. Hãy vào mục "Cài đặt" để nhập API Key của bạn.');
  }
  if (!model) {
    throw new Error('Chưa chọn tên Model AI trong phần Cài đặt.');
  }

  const invokeOnce = async (allowThinkingCfg = true) => {
    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const userParts = [];
      if (mediaAttachment?.base64Data) {
        userParts.push({
          inlineData: { mimeType: mediaAttachment.mimeType, data: mediaAttachment.base64Data }
        });
      }
      userParts.push({ text: userPrompt });

      const body = {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: userParts }],
        generationConfig: buildGeminiGenerationConfig({
          model,
          temperature,
          expectJson,
          thinkingBudget: allowThinkingCfg ? thinkingBudget : null,
          maxOutputTokens
        })
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal
      });

      if (!res.ok) {
        const errText = await res.text();
        // Auto-fallback if a specific model rejects thinkingConfig
        if (allowThinkingCfg && res.status === 400 && /thinking/i.test(errText)) {
          return invokeOnce(false);
        }
        const err = new Error(formatApiError(res.status, errText, 'gemini'));
        err.httpStatus = res.status;
        throw err;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      // Filter out internal thought parts if present
      const text = parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('');
      if (!text) {
        throw new Error(`Gemini không trả về nội dung (lý do: ${data?.candidates?.[0]?.finishReason || 'EMPTY'}).`);
      }
      return expectJson ? extractJsonFromText(text) : text;
    }

    // OpenAI or OpenAI-compatible
    if (mediaAttachment?.mimeType === 'application/pdf') {
      throw new Error('Đọc trực tiếp tệp PDF hỗ trợ tốt nhất với Google Gemini API. Với OpenAI, hãy chụp ảnh hoặc dùng .docx/.txt.');
    }

    const baseUrl =
      provider === 'custom'
        ? (settings.customBaseUrl || '').replace(/\/+$/, '')
        : 'https://api.openai.com/v1';

    if (!baseUrl) throw new Error('Vui lòng nhập Endpoint Base URL cho nhà cung cấp tùy chỉnh.');
    const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
    const isReasoningModel = /^o[134]/i.test(model);

    const userContent = mediaAttachment?.base64Data
      ? [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: `data:${mediaAttachment.mimeType};base64,${mediaAttachment.base64Data}` } }
        ]
      : userPrompt;

    const body = {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      ...(isReasoningModel ? {} : { temperature }),
      ...(expectJson && !isReasoningModel ? { response_format: { type: 'json_object' } } : {})
    };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body),
      signal
    });

    if (!res.ok) {
      const err = new Error(formatApiError(res.status, await res.text(), provider));
      err.httpStatus = res.status;
      throw err;
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    if (!text) throw new Error('API không trả về nội dung.');
    return expectJson ? extractJsonFromText(text) : text;
  };

  // Execute with 1 smart retry if JSON parse fails unexpectedly
  try {
    return await invokeOnce(true);
  } catch (err) {
    if (err.name === 'AbortError' || err.httpStatus === 401 || err.httpStatus === 403 || err.httpStatus === 404) {
      throw err;
    }
    if (expectJson && /JSON/i.test(err.message)) {
      return await invokeOnce(true);
    }
    throw err;
  }
}

export async function testConnection(settings) {
  const text = await callAI({
    settings,
    systemPrompt: 'Chỉ trả lời ngắn gọn: OK.',
    userPrompt: 'Ping',
    expectJson: false,
    temperature: 0,
    thinkingBudget: 0,
    maxOutputTokens: 32
  });
  return { ok: true, reply: text.trim().slice(0, 60) };
}

// =========================================================================
// STEP 1 -> STEP 2: Recognize & Standardize Problem into VNOJ Format
// =========================================================================
export async function normalizeProblemToVnojWithAI(params, settings) {
  const isCreateNew = params.mode === 'create';
  const systemPrompt = `Bạn là chuyên gia biên tập đề thi VNOJ (DMOJ Việt Nam) & bồi dưỡng HSG Tin học.
Nhiệm vụ: ${
    isCreateNew
      ? 'sáng tác bài tập thuật toán chất lượng cao từ ý tưởng của giáo viên'
      : 'nhận diện đầy đủ nội dung đề gốc (văn bản/Word/ảnh/PDF) và chuẩn hóa sang định dạng chuẩn VNOJ'
  }.

QUY TẮC:
1. Trả về DUY NHẤT 1 JSON hợp lệ. Mọi dấu \\ trong LaTeX và code PHẢI viết thành \\\\ trong chuỗi JSON.
2. Công thức toán viết bằng LaTeX $...$ (VD: $1 \\\\le N \\\\le 10^5$, $a_i$).
3. Subtasks có tổng điểm đúng bằng ${params.maxScore}. Ví dụ mẫu chính xác 100% kèm giải thích ngắn gọn.
4. Viết ngắn gọn, chính xác 2 lời giải chuẩn stdin/stdout: "solutionCodeCpp" (C++17) và "solutionCodePy" (Python 3 nhanh, đúng 100% ví dụ).`;

  const userPrompt = `Chế độ: ${isCreateNew ? 'Tạo mới từ ý tưởng' : 'Chuẩn hóa đề gốc → VNOJ'}
Cấp độ: ${params.level} | Thang điểm: ${params.maxScore}
Ghi chú: ${params.extraNotes || 'Không có'}

=== NGUỒN ĐỀ ===
${params.rawInput || '(Đọc trực tiếp nội dung và công thức trong tệp đính kèm)'}

Trả về JSON schema:
{
  "code": "MABAI",
  "title": "Tên bài tiếng Việt",
  "level": "${params.level}",
  "topics": ["Chuyên đề"],
  "timeLimit": "1.0 giây",
  "memoryLimit": "256 MB",
  "maxScore": ${params.maxScore},
  "statement": "Mô tả bài toán chuẩn VNOJ (Markdown + $LaTeX$)",
  "inputFormat": "Mô tả dữ liệu vào",
  "outputFormat": "Mô tả dữ liệu ra",
  "constraints": "Giới hạn chung",
  "subtasks": [{ "name": "Subtask 1", "score": 6, "constraint": "..." }],
  "samples": [{ "input": "...", "output": "...", "explanation": "..." }],
  "solutionIdea": "Ý tưởng thuật toán ngắn gọn theo từng subtask",
  "timeComplexity": "$O(...)$",
  "spaceComplexity": "$O(...)$",
  "solutionCodeCpp": "Code C++17 (stdin/stdout)",
  "solutionCodePy": "Code Python 3 (stdin/stdout)"
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    mediaAttachment: params.mediaAttachment || null,
    expectJson: true,
    temperature: isCreateNew ? 0.4 : 0.15,
    thinkingBudget: 512,
    maxOutputTokens: 8192
  });

  if (!result || !result.title || !result.statement) {
    throw new Error('AI trả về dữ liệu bài tập chưa đầy đủ. Vui lòng thử lại.');
  }

  return {
    code: String(result.code || 'BAI1').toUpperCase().replace(/[^A-Z0-9_]/g, '') || 'BAI1',
    title: result.title || 'Bài tập chuyên Tin',
    level: result.level || params.level,
    topics: Array.isArray(result.topics) ? result.topics : [],
    timeLimit: result.timeLimit || '1.0 giây',
    memoryLimit: result.memoryLimit || '256 MB',
    maxScore: Number(result.maxScore) || Number(params.maxScore) || 20,
    statement: result.statement || '',
    inputFormat: result.inputFormat || '',
    outputFormat: result.outputFormat || '',
    constraints: result.constraints || '',
    subtasks: Array.isArray(result.subtasks) ? result.subtasks : [],
    samples: Array.isArray(result.samples) ? result.samples : [],
    solutionIdea: result.solutionIdea || '',
    timeComplexity: result.timeComplexity || '',
    spaceComplexity: result.spaceComplexity || '',
    solutionCodeCpp: result.solutionCodeCpp || result.solutionCode || '',
    solutionCodePy: result.solutionCodePy || ''
  };
}

// =========================================================================
// STEP 2 -> STEP 3: Propose Editable Test Case Plan Table (Fast, thinking=0)
// =========================================================================
export async function proposeTestPlanWithAI(problem, settings) {
  const systemPrompt = `Bạn là chuyên gia thiết kế bộ test VNOJ & Themis.
Thiết kế BẢNG KẾ HOẠCH TEST CASE ngắn gọn, khoa học (tổng 12–24 test), phủ hết mọi Subtask của bài, có sample, biên nhỏ, đặc biệt/tràn số, chống tham lam, ngẫu nhiên và giới hạn lớn.
Trả về DUY NHẤT JSON hợp lệ (dùng ký hiệu Unicode ≤, ≥ thay cho LaTeX trong bảng này).
"type" chỉ dùng: "sample", "edge_min", "edge_special", "random", "anti_greedy", "max_constraint".`;

  const userPrompt = `Bài: ${problem.code} — ${problem.title} (${problem.maxScore}đ)
Input: ${problem.inputFormat}
Constraints: ${problem.constraints}
Subtasks: ${JSON.stringify(problem.subtasks || [])}
Số ví dụ mẫu: ${(problem.samples || []).length}

JSON schema:
{
  "notes": "Chiến lược thiết kế test (1-2 câu)",
  "testPlan": [
    { "group": "Subtask 1", "points": 6, "type": "sample", "count": 2, "params": "Lấy từ ví dụ mẫu", "description": "Kiểm tra cơ bản" }
  ]
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.25,
    thinkingBudget: 0,
    maxOutputTokens: 4096
  });

  if (!result || !Array.isArray(result.testPlan) || !result.testPlan.length) {
    throw new Error('AI chưa trả về bảng kế hoạch test hợp lệ. Hãy thử lại.');
  }

  return {
    notes: result.notes || '',
    testPlan: result.testPlan.map((row) => ({
      group: String(row.group || 'Subtask 1').trim(),
      points: Number(row.points) || 0,
      type: String(row.type || 'random').trim(),
      count: Math.max(1, Math.min(50, Number(row.count) || 1)),
      params: String(row.params || '').trim(),
      description: String(row.description || '').trim()
    }))
  };
}

// =========================================================================
// STEP 3 -> STEP 4: Generate Python Input Generator (Raw Code Block — Zero JSON Escape Issues!)
// =========================================================================
export async function generateTestScriptWithAI(problem, testPlan, settings) {
  const systemPrompt = `Bạn là kỹ sư viết Python Test Generator cho VNOJ & Themis.
Viết MỘT script Python 3 chuẩn (chỉ dùng stdlib: random, math, string...) định nghĩa ĐÚNG hàm:
def generate_input(case_type: str, params: str, index_in_row: int, rng) -> str:
Trả về duy nhất 1 khối mã \`\`\`python ... \`\`\` hoàn chỉnh, chạy cực nhanh (dùng list comprehension & ' '.join), bám sát từng dòng trong bảng kế hoạch test, luôn trả về chuỗi kết thúc bằng '\\n'.`;

  const userPrompt = `Bài: ${problem.code} — ${problem.title}
Định dạng Input:
${problem.inputFormat}
Ràng buộc:
${problem.constraints}
Ví dụ Input mẫu:
${(problem.samples || []).map((s, i) => `# Sample ${i + 1}\n${s.input}`).join('\n')}

Bảng kế hoạch test đã duyệt:
${JSON.stringify(testPlan, null, 2)}`;

  const rawText = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: false,
    temperature: 0.2,
    thinkingBudget: 512,
    maxOutputTokens: 6144
  });

  const code = extractCodeFromMarkdown(rawText, 'python');
  if (!code || !code.includes('def generate_input')) {
    throw new Error('Script AI sinh ra thiếu hàm generate_input(...). Hãy bấm "AI viết lại Script".');
  }
  return code;
}

// =========================================================================
// FEATURE 2: Fast Batch Student Analysis (thinkingBudget = 0 -> ~2-4s/student!)
// =========================================================================
export async function analyzeSubmissionWithAI(
  { problemText, referenceSolution, maxScore, feedbackStyle, submission },
  settings,
  signal = null
) {
  const styleDesc =
    feedbackStyle === 'strict'
      ? 'Nghiêm khắc, đi thẳng vào lỗi kỹ thuật.'
      : feedbackStyle === 'concise'
      ? 'Rất ngắn gọn (1–2 câu).'
      : 'Khích lệ điểm làm được và chỉ rõ 1–2 điểm cần sửa.';

  const systemPrompt = `Bạn là giáo viên đội tuyển HSG Tin học. Phân tích chính xác bài làm học sinh theo thang ${maxScore} điểm.
QUY TẮC:
1. Trả về DUY NHẤT JSON hợp lệ, súc tích.
2. Trong văn bản nhận xét, dùng ký hiệu toán Unicode (≤, ≥, ×, ·, O(N log N), 10^9) thay vì backslash LaTeX để hiển thị sạch.
3. Soi kỹ bẫy chuyên Tin: tràn kiểu int (32-bit), thiếu kích thước mảng, edge cases, sai tên file INP/OUT, TLE.`;

  const codeTrimmed = (submission.code || '').slice(0, 14000);
  const probTrimmed = (problemText || '').slice(0, 3500);
  const refTrimmed = (referenceSolution || '').slice(0, 1500);

  const userPrompt = `Đề bài:\n${probTrimmed}
${refTrimmed ? `\nLưu ý chấm:\n${refTrimmed}` : ''}

Học sinh: ${submission.studentName} | File: ${submission.fileName} (${submission.language}) | Thang: ${maxScore}
Phong cách nhận xét: ${styleDesc}

Mã nguồn:
\`\`\`
${codeTrimmed}
\`\`\`

JSON schema:
{
  "score": 16,
  "level": "Tối ưu | Khá tốt | Đúng một phần | Sai thuật toán | Lỗi nghiêm trọng",
  "approach": "Hướng giải (1 câu)",
  "estimatedSubtasks": "Ước lượng subtask qua được (1 câu)",
  "timeComplexity": "O(...)",
  "spaceComplexity": "O(...)",
  "errors": [{ "type": "Tràn số | Lỗi thuật toán | Thiếu Edge Case | Quá thời gian (TLE) | Tràn mảng / MLE | Sai I/O | Lỗi cú pháp | Phong cách code", "detail": "Mô tả ngắn & cách sửa" }],
  "codeQuality": "Nhận xét ngắn phong cách code",
  "studentFeedback": "Lời nhận xét gửi học sinh",
  "teacherNotes": ""
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.2,
    thinkingBudget: 0,
    maxOutputTokens: 2048,
    signal
  });

  const clampedScore = Math.max(0, Math.min(Number(maxScore) || 20, Number(result.score) || 0));

  return {
    score: Math.round(clampedScore * 10) / 10,
    level: result.level || 'Đúng một phần',
    approach: result.approach || '',
    estimatedSubtasks: result.estimatedSubtasks || '',
    timeComplexity: result.timeComplexity || '—',
    spaceComplexity: result.spaceComplexity || '—',
    errors: Array.isArray(result.errors) ? result.errors : [],
    codeQuality: result.codeQuality || '',
    studentFeedback: result.studentFeedback || '',
    teacherNotes: result.teacherNotes || ''
  };
}

export async function generateClassSummaryWithAI({ sessionName, problemText, maxScore, results, similarityPairs }, settings) {
  const compactList = results
    .filter((r) => r.status === 'done' && r.analysis)
    .map((r) => ({
      hs: r.studentName,
      diem: r.analysis.score,
      muc: r.analysis.level,
      huong: r.analysis.approach,
      loi: (r.analysis.errors || []).map((e) => `${e.type}: ${e.detail}`)
    }));

  const systemPrompt = `Bạn là giáo viên chuyên Tin. Tổng hợp ngắn gọn, thực tế kết quả cả lớp và gợi ý chữa bài bằng Markdown tiếng Việt.`;

  const userPrompt = `Đợt chấm: ${sessionName} (Thang ${maxScore}) | Cảnh báo trùng lặp: ${similarityPairs.length} cặp
Đề tóm tắt: ${problemText.slice(0, 1200)}
Kết quả lớp:
${JSON.stringify(compactList).slice(0, 14000)}

Viết 3 mục ngắn:
1. **Tổng quan kết quả lớp**
2. **Top lỗi sai trọng tâm cần chữa**
3. **Gợi ý kế hoạch chữa bài trên lớp**`;

  return callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: false,
    temperature: 0.35,
    thinkingBudget: 0,
    maxOutputTokens: 2048
  });
}
