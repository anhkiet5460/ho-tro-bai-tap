// Unified AI Client with JSON LaTeX repair, Gemini 2.5 latency optimization,
// and exact VNOJ ~...~ 4-field problem normalization + ~10-test default plan.

import { normalizePythonSource } from './pyodideRunner.js';
import { normalizeVnojCode } from './utils.js';

export const MODEL_PRESETS = {
  gemini: [
    { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Nhanh, cân bằng, đọc Ảnh/PDF)' },
    { value: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (Siêu nhanh)' },
    { value: 'gemini-2.0-flash', label: 'gemini-2.0-flash (Ổn định)' },
    { value: 'gemini-2.5-pro', label: 'gemini-2.5-pro (Suy luận sâu)' }
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini (Nhanh, tiết kiệm)' },
    { value: 'gpt-4o', label: 'gpt-4o (Chất lượng cao)' },
    { value: 'o3-mini', label: 'o3-mini (Thuật toán mạnh)' }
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
      if (next === '"' || next === '\\' || next === '/') {
        out += '\\' + next;
        i++;
        continue;
      }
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

      const rest = s.slice(i + 1);
      if ((next === 'f' || next === 'b') && /^[fb][a-zA-Z]/.test(rest)) {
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
      if (next === 'n' || next === 'r' || next === 't' || next === 'b' || next === 'f') {
        out += '\\' + next;
        i++;
        continue;
      }

      // Invalid escape (e.g. \le, \ge, \cdot, \%, \sum, \_, \{, \', ...)
      out += '\\\\' + next;
      i++;
      continue;
    }

    const code = ch.charCodeAt(0);
    if (ch === '\n') out += '\\n';
    else if (ch === '\r') {
      if (s[i + 1] !== '\n') out += '\\r';
    } else if (ch === '\t') out += '\\t';
    else if (code >= 0x20) out += ch;
  }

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
      let j = i + 1;
      while (j < str.length && /\s/.test(str[j])) j++;
      if (str[j] === '}' || str[j] === ']') continue;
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
  // Only strip outer markdown code fence when the response ITSELF is wrapped in ```...```
  // (Otherwise inner ``` blocks inside "content" Sample Input/Output would be wrongly extracted!)
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?\s*```\s*$/i, '').trim();
  } else if (!cleaned.startsWith('{') && !cleaned.startsWith('[')) {
    const outerJsonFence = cleaned.match(/```json\s*\n([\s\S]*?)\n```\s*$/i);
    if (outerJsonFence) cleaned = outerJsonFence[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch (_) {}

  try {
    return JSON.parse(repairJsonString(cleaned));
  } catch (_) {}

  try {
    return JSON.parse(repairJsonString(sliceOutermostJson(cleaned)));
  } catch (finalErr) {
    throw new Error(`Không thể phân tích JSON từ AI (${finalErr.message}). Hãy thử lại.`);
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
  if (status === 401 || status === 403) return `API Key không hợp lệ (${status}). Kiểm tra lại trong Cài đặt. ${detail}`;
  if (status === 404) return `Không tìm thấy model (${status}). Kiểm tra tên Model trong Cài đặt. ${detail}`;
  if (status === 429) return `Vượt giới hạn tốc độ API (429). Đợi vài giây hoặc dùng gemini-2.5-flash-lite. ${detail}`;
  return `Lỗi kết nối ${provider.toUpperCase()} (${status}): ${detail || 'Không xác định'}`;
}

function buildGeminiGenerationConfig({ model, temperature, expectJson, thinkingBudget, maxOutputTokens }) {
  const cfg = {
    temperature,
    maxOutputTokens: maxOutputTokens || 8192,
    ...(expectJson ? { responseMimeType: 'application/json' } : {})
  };
  if (thinkingBudget !== null && thinkingBudget !== undefined && /^gemini-2\.5-flash/i.test(model)) {
    cfg.thinkingConfig = { thinkingBudget };
  }
  return cfg;
}

export async function callAI({
  settings,
  systemPrompt,
  userPrompt,
  mediaAttachment = null,
  expectJson = true,
  temperature = 0.25,
  thinkingBudget = 0,
  maxOutputTokens = 8192,
  signal = null
}) {
  const provider = settings?.provider || 'gemini';
  const apiKey = (settings?.apiKey || '').trim();
  const model = (settings?.model || '').trim();

  if (!apiKey) throw new Error('Chưa có API Key. Hãy mở mục "Cài đặt" để nhập API Key của bạn.');
  if (!model) throw new Error('Chưa chọn Model AI trong phần Cài đặt.');

  const invokeOnce = async (allowThinkingCfg = true) => {
    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const userParts = [];
      if (mediaAttachment?.base64Data) {
        userParts.push({ inlineData: { mimeType: mediaAttachment.mimeType, data: mediaAttachment.base64Data } });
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
        if (allowThinkingCfg && res.status === 400 && /thinking/i.test(errText)) {
          return invokeOnce(false);
        }
        const err = new Error(formatApiError(res.status, errText, 'gemini'));
        err.httpStatus = res.status;
        throw err;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
      if (!text) {
        throw new Error(`Gemini không trả về nội dung (${data?.candidates?.[0]?.finishReason || 'EMPTY'}).`);
      }
      return expectJson ? extractJsonFromText(text) : text;
    }

    if (mediaAttachment?.mimeType === 'application/pdf') {
      throw new Error('Đọc trực tiếp PDF hỗ trợ tốt nhất với Google Gemini API. Với OpenAI, hãy dùng ảnh hoặc .docx/.txt.');
    }

    const baseUrl = provider === 'custom' ? (settings.customBaseUrl || '').replace(/\/+$/, '') : 'https://api.openai.com/v1';
    if (!baseUrl) throw new Error('Vui lòng nhập Endpoint Base URL.');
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
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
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
    systemPrompt: 'Chỉ trả lời: OK.',
    userPrompt: 'Ping',
    expectJson: false,
    temperature: 0,
    thinkingBudget: 0,
    maxOutputTokens: 32
  });
  return { ok: true, reply: text.trim().slice(0, 60) };
}

// =========================================================================
// STEP 1: Normalize Problem into Exact 4 VNOJ Fields (thptdd_ + ~...~ Math)
// =========================================================================
export async function normalizeProblemToVnojWithAI(params, settings) {
  const systemPrompt = `Bạn là chuyên gia biên tập đề bài trên hệ thống VNOJ / DMOJ.
Nhiệm vụ: Nhận diện đề bài hoặc phát triển từ ý tưởng của giáo viên, chuẩn hóa thành ĐÚNG 4 nội dung chuẩn VNOJ kèm lời giải Python 3 tham chiếu.

QUY TẮC FORMAT BẮT BUỘC:
1. "code": bắt đầu bằng "thptdd_" viết thường liền không dấu (ví dụ: "thptdd_tongab", "thptdd_tramsac").
2. "title": Tên bài toán tiếng Việt ngắn gọn, rõ ràng.
3. "categories": Dạng bài tập; nếu thuộc nhiều dạng thì cách nhau bởi dấu " | " (ví dụ: "Tìm kiếm nhị phân | Tham lam").
4. "content": Toàn bộ nội dung bài toán viết trong 1 chuỗi Markdown duy nhất, dùng dấu ngã ~...~ bao quanh mọi số liệu, biến số và công thức LaTeX (KHÔNG dùng $...$), tuân thủ CHÍNH XÁC mẫu cấu trúc sau:

Cho ~2~ số nguyên ~A~ và ~B~. Hãy tính ~A + B~.

## Input

Gồm ~1~ dòng chứa ~2~ số nguyên ~A~ và ~B~ ~(1 \\\\le A, B \\\\le 1000)~, cách bởi ~1~ dấu cách.

## Output

Ghi ra tổng ~A + B~.

## Sample Input 
\`\`\`
3 4
\`\`\`

## Sample Output 
\`\`\`
7
\`\`\`

## Subtask
- ~30\\\\%~ số test có ~A \\\\le 100~
- ~30\\\\%~ số test tiếp theo có ~A \\\\le 500~
- ~40\\\\%~ số test còn lại không có điều kiện gì thêm

## Note

Gợi ý / Giải thích ví dụ...

5. Kèm "solutionCodePy" (Python 3 chuẩn đọc sys.stdin, ghi print stdout, chạy nhanh và khớp 100% Sample) và "solutionCodeCpp" (C++17 chuẩn stdin/stdout).
6. Trong chuỗi JSON, mọi ký tự \\ phải nhân đôi thành \\\\.`;

  const userPrompt = `Nguồn đề bài / Ý tưởng:
${params.rawInput || '(Đọc trực tiếp toàn bộ nội dung và công thức toán trong tệp ảnh / PDF đính kèm)'}
${params.extraNotes ? `\nGhi chú thêm: ${params.extraNotes}` : ''}

Trả về JSON duy nhất đúng schema:
{
  "code": "thptdd_tenbai",
  "title": "Tên bài toán",
  "categories": "Dạng 1 | Dạng 2",
  "content": "Nội dung bài toán chuẩn mẫu VNOJ dùng ~...~ cho công thức toán",
  "solutionCodePy": "Mã nguồn Python 3 đọc stdin ghi stdout",
  "solutionCodeCpp": "Mã nguồn C++17 đọc stdin ghi stdout"
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    mediaAttachment: params.mediaAttachment || null,
    expectJson: true,
    temperature: 0.2,
    thinkingBudget: 512,
    maxOutputTokens: 8192
  });

  if (!result || !result.content) {
    throw new Error('AI chưa trả về đầy đủ nội dung chuẩn hóa. Vui lòng thử lại.');
  }

  return {
    code: normalizeVnojCode(result.code || 'thptdd_bai1'),
    title: String(result.title || 'Bài toán mới').trim(),
    categories: Array.isArray(result.categories)
      ? result.categories.join(' | ')
      : String(result.categories || 'Cơ bản').trim(),
    content: String(result.content || '').trim(),
    solutionCodePy: normalizePythonSource(String(result.solutionCodePy || '').trim()),
    solutionCodeCpp: normalizePythonSource(String(result.solutionCodeCpp || '').trim())
  };
}

// =========================================================================
// STEP 2: Propose Compact ~10-Test Plan Matching Subtasks in Content
// =========================================================================
export async function proposeTestPlanWithAI(problem, settings) {
  const systemPrompt = `Bạn là chuyên gia thiết kế bộ test chấm thi lập trình VNOJ & Themis.
Dựa trên đề bài (đặc biệt là mục ## Input, ## Sample Input và tỉ lệ % ở mục ## Subtask), hãy lập BẢNG MÔ TẢ CÁC TEST CASE gọn nhẹ với TỔNG SỐ LƯỢNG KHOẢNG 10 TEST (chia khớp tỉ lệ % các Subtask trong đề, tổng điểm toàn bài = 100 hoặc 20 tùy chuẩn, mặc định thang 100 theo % Subtask).
- Trả về DUY NHẤT JSON hợp lệ (dùng ký hiệu Unicode ≤, ≥ thay cho backslash LaTeX trong bảng).
- "type" chỉ chọn trong: "sample", "edge_min", "edge_special", "random", "anti_greedy", "max_constraint".`;

  const userPrompt = `Mã bài: ${problem.code} — ${problem.title}
Dạng bài: ${problem.categories}

Nội dung đề bài:
${problem.content}

Trả về JSON với tổng số lượng các dòng "count" cộng lại khoảng 10 test:
{
  "notes": "Tóm tắt ngắn phân bổ bộ test",
  "testPlan": [
    {
      "group": "Subtask 1 (30%)",
      "points": 30,
      "type": "sample",
      "count": 1,
      "params": "Lấy từ Sample Input",
      "description": "Test ví dụ mẫu đề bài"
    },
    {
      "group": "Subtask 1 (30%)",
      "points": 30,
      "type": "random",
      "count": 2,
      "params": "A, B <= 100",
      "description": "Test biên nhỏ và ngẫu nhiên Subtask 1"
    }
  ]
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.25,
    thinkingBudget: 0,
    maxOutputTokens: 3072
  });

  if (!result || !Array.isArray(result.testPlan) || !result.testPlan.length) {
    throw new Error('AI chưa trả về bảng mô tả test case hợp lệ. Hãy thử lại.');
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
// STEP 3: Generate Python Input Generator Script (Raw Code Block)
// =========================================================================
export async function generateTestScriptWithAI(problem, testPlan, settings) {
  const systemPrompt = `Bạn là kỹ sư viết Python Test Generator cho VNOJ & Themis.
Viết MỘT script Python 3 chuẩn (chỉ dùng stdlib: random, math, string...) định nghĩa ĐÚNG hàm:
def generate_input(case_type: str, params: str, index_in_row: int, rng) -> str:
- Bám sát định dạng mục ## Input và ## Sample Input của đề bài.
- Xử lý chính xác các giới hạn trong từng dòng của bảng mô tả testPlan.
- Chạy nhanh (< 0.5s mỗi test trong trình duyệt; nếu đề bài có giới hạn cực lớn tới 10^5..10^6 thì giới hạn kích thước mảng sinh trên trình duyệt tối đa khoảng 30000 phần tử cho max_constraint để đóng gói ZIP tức thì).
- Trả về duy nhất 1 khối mã \`\`\`python ... \`\`\`, chuỗi trả về luôn kết thúc bằng '\\n'.`;

  const userPrompt = `Bài: ${problem.code} — ${problem.title}

Nội dung đề bài:
${problem.content}

Bảng mô tả Test Case giáo viên đã chốt:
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
    throw new Error('Script AI sinh ra thiếu hàm generate_input(...). Vui lòng thử lại.');
  }
  return code;
}

// =========================================================================
// BATCH GRADING: Fast Student Submission Analysis & Class Summary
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

  const systemPrompt = `Bạn là giáo viên đội tuyển HSG Tin học. Phân tích bài làm học sinh theo thang ${maxScore} điểm.
QUY TẮC:
1. Trả về DUY NHẤT JSON hợp lệ, ngắn gọn.
2. Dùng ký hiệu toán Unicode (≤, ≥, ×, ·, O(N log N), 10^9) thay vì backslash LaTeX.
3. Soi kỹ lỗi tràn kiểu int (32-bit), thiếu kích thước mảng, edge cases, sai tên tệp INP/OUT, TLE.`;

  const userPrompt = `Đề bài:\n${(problemText || '').slice(0, 3500)}
${referenceSolution ? `\nLưu ý chấm:\n${referenceSolution.slice(0, 1500)}` : ''}

Học sinh: ${submission.studentName} | Tệp: ${submission.fileName} (${submission.language}) | Thang: ${maxScore}
Phong cách: ${styleDesc}

Mã nguồn:
\`\`\`
${(submission.code || '').slice(0, 14000)}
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

  return callAI({
    settings,
    systemPrompt: 'Bạn là giáo viên chuyên Tin. Tổng hợp ngắn gọn kết quả cả lớp và gợi ý chữa bài bằng Markdown tiếng Việt.',
    userPrompt: `Đợt chấm: ${sessionName} (Thang ${maxScore}) | Cảnh báo trùng lặp: ${similarityPairs.length} cặp\nĐề: ${problemText.slice(0, 1200)}\nKết quả:\n${JSON.stringify(compactList).slice(0, 14000)}\n\nViết 3 mục ngắn:\n1. **Tổng quan kết quả lớp**\n2. **Top lỗi sai trọng tâm cần chữa**\n3. **Gợi ý chữa bài trên lớp**`,
    expectJson: false,
    temperature: 0.35,
    thinkingBudget: 0,
    maxOutputTokens: 2048
  });
}
