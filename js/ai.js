// Unified AI Client (Google Gemini with multimodal Image/PDF support, OpenAI, Custom OpenAI-compatible)
// Specialized prompts for VNOJ Problem Normalization, Test Plan Design, Generator Script, and Batch Grading.

export const MODEL_PRESETS = {
  gemini: [
    { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Nhanh, hỗ trợ đọc ảnh & PDF tốt)' },
    { value: 'gemini-2.5-pro', label: 'gemini-2.5-pro (Suy luận thuật toán & sinh test sâu)' },
    { value: 'gemini-2.0-flash', label: 'gemini-2.0-flash (Ổn định)' }
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini (Nhanh, tiết kiệm)' },
    { value: 'gpt-4o', label: 'gpt-4o (Chất lượng cao, hỗ trợ đọc ảnh)' },
    { value: 'o3-mini', label: 'o3-mini (Suy luận thuật toán mạnh)' }
  ],
  custom: [
    { value: 'deepseek-chat', label: 'deepseek-chat' },
    { value: 'deepseek-reasoner', label: 'deepseek-reasoner' },
    { value: 'llama-3.3-70b-versatile', label: 'llama-3.3-70b-versatile (Groq)' }
  ]
};

export function extractJsonFromText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Phản hồi từ AI trống.');
  }
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const firstObj = cleaned.indexOf('{');
    const lastObj = cleaned.lastIndexOf('}');
    const firstArr = cleaned.indexOf('[');
    const lastArr = cleaned.lastIndexOf(']');

    let candidate = '';
    if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr) && lastObj > firstObj) {
      candidate = cleaned.slice(firstObj, lastObj + 1);
    } else if (firstArr !== -1 && lastArr > firstArr) {
      candidate = cleaned.slice(firstArr, lastArr + 1);
    }

    if (candidate) {
      try {
        return JSON.parse(candidate);
      } catch {
        const noTrailing = candidate.replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(noTrailing);
      }
    }
    throw new Error('Không thể phân tích định dạng JSON từ phản hồi của AI. Vui lòng thử lại.');
  }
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
    return `Vượt giới hạn tốc độ / hết hạn mức API (429). Hãy đợi vài giây rồi thử lại. ${detail}`;
  }
  return `Lỗi kết nối ${provider.toUpperCase()} (${status}): ${detail || 'Không xác định'}`;
}

/**
 * mediaAttachment (optional): { mimeType: 'image/png' | 'application/pdf', base64Data: '...' }
 */
export async function callAI({
  settings,
  systemPrompt,
  userPrompt,
  mediaAttachment = null,
  expectJson = true,
  temperature = 0.35,
  signal = null
}) {
  const provider = settings?.provider || 'gemini';
  const apiKey = (settings?.apiKey || '').trim();
  const model = (settings?.model || '').trim();

  if (!apiKey) {
    throw new Error('Chưa cấu hình API Key. Hãy vào mục "Cài đặt hệ thống" để nhập API Key của bạn.');
  }
  if (!model) {
    throw new Error('Chưa chọn tên Model AI trong phần Cài đặt.');
  }

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const userParts = [];
    if (mediaAttachment?.base64Data) {
      userParts.push({
        inlineData: {
          mimeType: mediaAttachment.mimeType,
          data: mediaAttachment.base64Data
        }
      });
    }
    userParts.push({ text: userPrompt });

    const body = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: userParts }],
      generationConfig: {
        temperature,
        ...(expectJson ? { responseMimeType: 'application/json' } : {})
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal
    });

    if (!res.ok) throw new Error(formatApiError(res.status, await res.text(), 'gemini'));
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!text) {
      throw new Error(`Gemini không trả về nội dung (lý do: ${data?.candidates?.[0]?.finishReason || 'EMPTY'}).`);
    }
    return expectJson ? extractJsonFromText(text) : text;
  }

  // OpenAI or OpenAI-compatible
  if (mediaAttachment?.mimeType === 'application/pdf') {
    throw new Error('Đọc trực tiếp tệp PDF hiện hỗ trợ tốt nhất với Google Gemini API. Với OpenAI, hãy chụp ảnh đề hoặc dùng tệp .docx/.txt.');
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

  if (!res.ok) throw new Error(formatApiError(res.status, await res.text(), provider));
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text) throw new Error('API không trả về nội dung.');
  return expectJson ? extractJsonFromText(text) : text;
}

export async function testConnection(settings) {
  const text = await callAI({
    settings,
    systemPrompt: 'Chỉ trả lời ngắn gọn: OK.',
    userPrompt: 'Ping',
    expectJson: false,
    temperature: 0
  });
  return { ok: true, reply: text.trim().slice(0, 60) };
}

// =========================================================================
// STEP 1 -> STEP 2: Recognize & Standardize Problem into VNOJ Format
// =========================================================================
export async function normalizeProblemToVnojWithAI(params, settings) {
  const isCreateNew = params.mode === 'create';
  const systemPrompt = `Bạn là chuyên gia biên tập đề thi trên hệ thống VNOJ (DMOJ Việt Nam) và bồi dưỡng HSG Tin học.
Nhiệm vụ của bạn là ${
    isCreateNew
      ? 'sáng tác một bài tập lập trình thuật toán chất lượng cao từ ý tưởng của giáo viên'
      : 'nhận diện đầy đủ nội dung đề bài gốc (từ văn bản, tệp Word, ảnh chụp hoặc PDF) và chuẩn hóa thành bài tập đúng chuẩn định dạng trang VNOJ'
  }.

QUY TẮC CHUẨN VNOJ BẮT BUỘC:
1. Trả về DUY NHẤT 1 đối tượng JSON hợp lệ (không có văn bản thừa bên ngoài).
2. Mọi công thức toán, biến số, giới hạn dùng chuẩn LaTeX $...$ (VD: $1 \\le N \\le 2 \\cdot 10^5$, $a_i$, $O(N \\log N)$).
3. Cấu trúc rõ ràng chuẩn VNOJ: Tiêu đề hấp dẫn, Mã bài viết liền IN HOA không dấu (VD: TRAMSAC, SEQGAME), Giới hạn thời gian/bộ nhớ, Mô tả bài toán mạch lạc, Dữ liệu vào (Input), Dữ liệu ra (Output), Giới hạn (Constraints), Subtasks có tổng điểm đúng bằng ${params.maxScore}, các Ví dụ (Samples) đã kiểm chứng CHÍNH XÁC 100% kèm giải thích.
4. Kèm ĐỒNG THỜI hai lời giải mẫu chuẩn đọc/ghi qua stdin/stdout:
   - "solutionCodeCpp": mã nguồn C++17 tối ưu chuẩn HSG để giảng dạy/làm đáp án.
   - "solutionCodePy": mã nguồn Python 3 ngắn gọn, nhanh, đúng 100% logic tương đương để trình duyệt chạy kiểm thử Ví dụ và sinh Output tự động cho bộ test.`;

  const userPrompt = `Chế độ: ${isCreateNew ? 'Sáng tác bài tập mới từ ý tưởng' : 'Nhận diện & Chuẩn hóa đề gốc sang chuẩn VNOJ'}
Thông số mong muốn:
- Mức độ kỳ thi: ${params.level}
- Thang điểm bài tập: ${params.maxScore} điểm
- Yêu cầu/Chú thích bổ sung của giáo viên: ${params.extraNotes || 'Không có'}

=== NỘI DUNG NGUỒN ĐỀ BÀI / Ý TƯỞNG ===
${params.rawInput || '(Đề bài nằm trong tệp ảnh / PDF đính kèm. Hãy đọc thật chính xác toàn bộ nội dung, công thức toán và ví dụ trong tệp đính kèm!)'}

Trả về JSON ĐÚNG cấu trúc sau:
{
  "code": "MABAI",
  "title": "Tên bài tiếng Việt chuẩn VNOJ",
  "level": "${params.level}",
  "topics": ["Chuyên đề 1", "Chuyên đề 2"],
  "timeLimit": "1.0 giây",
  "memoryLimit": "256 MB",
  "maxScore": ${params.maxScore},
  "statement": "Nội dung mô tả bài toán đầy đủ chuẩn VNOJ bằng Markdown + LaTeX $...$",
  "inputFormat": "Mô tả chi tiết dữ liệu vào (từng dòng, kiểu biến)",
  "outputFormat": "Mô tả chi tiết dữ liệu ra",
  "constraints": "Liệt kê giới hạn các biến bằng Markdown + LaTeX",
  "subtasks": [
    { "name": "Subtask 1", "score": 6, "constraint": "Ràng buộc chi tiết subtask 1" }
  ],
  "samples": [
    { "input": "dữ liệu vào mẫu", "output": "kết quả ra mẫu", "explanation": "Giải thích từng bước" }
  ],
  "solutionIdea": "Phân tích thuật toán theo từng subtask và thuật toán tối ưu, độ phức tạp",
  "timeComplexity": "$O(...)$",
  "spaceComplexity": "$O(...)$",
  "solutionCodeCpp": "Mã nguồn lời giải mẫu C++17 hoàn chỉnh (stdin/stdout)",
  "solutionCodePy": "Mã nguồn lời giải mẫu Python 3 hoàn chỉnh (stdin/stdout, chạy nhanh với sys.stdin.buffer/sys.stdin.read)"
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    mediaAttachment: params.mediaAttachment || null,
    expectJson: true,
    temperature: isCreateNew ? 0.45 : 0.2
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
// STEP 2 -> STEP 3: Propose Editable Test Case Plan Table from Problem
// =========================================================================
export async function proposeTestPlanWithAI(problem, settings) {
  const systemPrompt = `Bạn là chuyên gia thiết kế bộ test chấm thi lập trình (chuẩn VNOJ & Themis).
Dựa trên nội dung, cấu trúc dữ liệu vào/ra, ràng buộc và các Subtask của bài tập, hãy thiết kế một BẢNG KẾ HOẠCH TEST CASE đầy đủ, khoa học, chống ăn gian/tham lam sai, có test mẫu, test biên nhỏ, test đặc biệt (tràn số, đồ thị đặc biệt, bằng nhau...), test ngẫu nhiên và test giới hạn tối đa.

QUY TẮC:
1. Trả về DUY NHẤT JSON hợp lệ có trường "testPlan" (mảng các dòng) và "notes" (ghi chú chiến lược ngắn).
2. Các dòng phải phủ hết mọi Subtask của đề bài; giữ nguyên tên Subtask và điểm của Subtask (nếu nhiều dòng thuộc cùng 1 Subtask thì ghi cùng tên group và cùng groupPoints = điểm của Subtask đó).
3. Tổng số test toàn bài nên ở mức thực tế hợp lý (15–30 test) để sinh nhanh và chấm chính xác.
4. Trường "type" dùng một trong các mã: "sample", "edge_min", "edge_special", "random", "anti_greedy", "max_constraint".`;

  const userPrompt = `Hãy phân tích bài tập sau và lập bảng mô tả kế hoạch bộ test case:
- Mã bài: ${problem.code} — ${problem.title}
- Giới hạn thời gian: ${problem.timeLimit}
- Thang điểm: ${problem.maxScore}
- Mô tả đề: ${problem.statement}
- Dữ liệu vào: ${problem.inputFormat}
- Dữ liệu ra: ${problem.outputFormat}
- Ràng buộc chung: ${problem.constraints}
- Subtasks: ${JSON.stringify(problem.subtasks || [])}
- Số ví dụ mẫu có sẵn: ${(problem.samples || []).length}
- Ý tưởng lời giải: ${problem.solutionIdea || ''}

Trả về JSON theo schema:
{
  "notes": "Tóm tắt ngắn chiến lược thiết kế test (2-3 câu)",
  "testPlan": [
    {
      "group": "Subtask 1",
      "points": 6,
      "type": "sample",
      "count": 2,
      "params": "Lấy trực tiếp từ các Ví dụ mẫu của đề bài",
      "description": "Kiểm tra đúng hiểu đề và định dạng I/O cơ bản"
    },
    {
      "group": "Subtask 1",
      "points": 6,
      "type": "edge_min",
      "count": 2,
      "params": "N=1..2, K=1 hoặc K=N, a_i=1",
      "description": "Test biên nhỏ nhất (tránh lỗi chia 0, vòng lặp rỗng)"
    }
  ]
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.3
  });

  if (!result || !Array.isArray(result.testPlan) || !result.testPlan.length) {
    throw new Error('AI chưa trả về bảng kế hoạch test case hợp lệ. Vui lòng thử lại.');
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
// STEP 3 -> STEP 4: Generate Executable Python Input Generator Script
// =========================================================================
export async function generateTestScriptWithAI(problem, testPlan, settings) {
  const systemPrompt = `Bạn là kỹ sư chuyên viết Python Test Generator cho hệ thống chấm thi VNOJ và Themis.
Nhiệm vụ: Viết MỘT script Python 3 hoàn chỉnh, chạy cực nhanh, không dùng thư viện ngoài (chỉ dùng stdlib: random, math, string, itertools...), định nghĩa ĐÚNG hàm:

def generate_input(case_type: str, params: str, index_in_row: int, rng) -> str:
    ...

QUY TẮC BẮT BUỘC:
1. Trả về DUY NHẤT một đối tượng JSON: { "generatorScript": "...code python..." }.
2. Hàm generate_input PHẢI nhận đúng 4 tham số (case_type, params, index_in_row, rng) và trả về một chuỗi str đúng 100% định dạng Dữ liệu vào (Input) của đề bài, kết thúc bằng '\\n'.
3. Dùng đối tượng rng (là random.Random) được truyền vào để đảm bảo kết quả tái lập được.
4. Xử lý rõ ràng mọi dòng (case_type + params) có trong Bảng kế hoạch Test Case do giáo viên đã chốt: parse được các giới hạn N, M, K, giá trị max... từ chuỗi params hoặc nhánh theo từ khóa trong params và case_type để sinh đúng kích thước & tính chất yêu cầu (đảm bảo hợp lệ 100% với ràng buộc đề bài, không sinh test sai định dạng, không vượt quá giới hạn gây crash).
5. Code phải chạy nhanh (< 1 giây cho test lớn nhất $N=2\\cdot 10^5$, dùng list comprehension và ' '.join(...) thay vì cộng chuỗi trong vòng lặp).`;

  const userPrompt = `Hãy viết script Python sinh Input chuẩn cho bài tập sau:
- Mã bài: ${problem.code} — ${problem.title}
- Định dạng Dữ liệu vào (Input):
${problem.inputFormat}
- Ràng buộc chung:
${problem.constraints}
- Ví dụ Input chuẩn để bám đúng format:
${(problem.samples || []).map((s, i) => `--- Sample ${i + 1} ---\n${s.input}`).join('\n')}

=== BẢNG KẾ HOẠCH TEST CASE GIÁO VIÊN ĐÃ DUYỆT ===
${JSON.stringify(testPlan, null, 2)}

Trả về JSON duy nhất:
{
  "generatorScript": "# Script Python định nghĩa hàm generate_input(case_type, params, index_in_row, rng) -> str\\n..."
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.2
  });

  if (!result || !result.generatorScript) {
    throw new Error('AI không trả về mã nguồn script sinh test. Vui lòng thử lại.');
  }
  return result.generatorScript;
}

// =========================================================================
// FEATURE 2: Batch Student Submission Analysis & Class Summary
// =========================================================================
export async function analyzeSubmissionWithAI(
  { problemText, referenceSolution, maxScore, feedbackStyle, submission },
  settings,
  signal = null
) {
  const styleDesc =
    feedbackStyle === 'strict'
      ? 'Nghiêm khắc, súc tích, đi thẳng vào lỗi kỹ thuật và yêu cầu sửa.'
      : feedbackStyle === 'concise'
      ? 'Cực kỳ ngắn gọn (1-2 câu), tóm lược điểm mạnh/lỗi chính.'
      : 'Mang tính sư phạm, khích lệ điểm làm được và chỉ rõ 1-2 điểm quan trọng nhất cần khắc phục.';

  const systemPrompt = `Bạn là giáo viên dạy đội tuyển Học sinh giỏi Tin học chuyên nghiệp.
Hãy đọc kỹ đề bài và mã nguồn bài làm của học sinh, phân tích sâu về thuật toán, lỗi cài đặt, độ phức tạp, trường hợp biên, tràn kiểu dữ liệu (int vs long long), định dạng vào/ra (.INP/.OUT hay stdin/stdout) và ước lượng điểm công bằng theo thang điểm ${maxScore}.

QUY TẮC:
1. Trả về DUY NHẤT một đối tượng JSON hợp lệ.
2. Không bịa lỗi nếu code đã đúng; soi kỹ các bẫy chuyên Tin (tràn 32-bit, mảng thiếu kích thước, thiếu khởi tạo, edge cases, sai tên file I/O, TLE).
3. Viết tiếng Việt rõ ràng, mang tính sư phạm để có thể in phiếu gửi trực tiếp cho học sinh xem.`;

  const codeTrimmed = (submission.code || '').slice(0, 18000);
  const userPrompt = `=== ĐỀ BÀI ===
${problemText}

${referenceSolution ? `=== LỜI GIẢI MẪU / LƯU Ý CHẤM ===\n${referenceSolution}\n` : ''}
=== BÀI LÀM HỌC SINH ===
- Học sinh: ${submission.studentName}
- Tệp nộp: ${submission.fileName} (${submission.language})
- Thang điểm tối đa: ${maxScore}
- Phong cách lời nhận xét gửi học sinh: ${styleDesc}

=== MÃ NGUỒN ===
\`\`\`
${codeTrimmed}
\`\`\`

Trả về JSON đúng cấu trúc:
{
  "score": 16,
  "level": "Tối ưu | Khá tốt | Đúng một phần | Sai thuật toán | Lỗi nghiêm trọng",
  "approach": "Tóm tắt ngắn gọn hướng giải / thuật toán học sinh đã dùng",
  "estimatedSubtasks": "Ước lượng mức độ qua các subtask",
  "timeComplexity": "O(...)",
  "spaceComplexity": "O(...)",
  "errors": [
    {
      "type": "Tràn số | Lỗi thuật toán | Thiếu Edge Case | Quá thời gian (TLE) | Tràn mảng / MLE | Sai I/O | Lỗi cú pháp | Phong cách code",
      "detail": "Mô tả cụ thể lỗi và cách khắc phục"
    }
  ],
  "codeQuality": "Nhận xét ngắn về cách tổ chức code, đặt tên biến, tối ưu I/O",
  "studentFeedback": "Lời nhận xét trực tiếp gửi cho học sinh theo đúng phong cách yêu cầu",
  "teacherNotes": "Ghi chú thêm cho giáo viên (nếu có)"
}`;

  const result = await callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.25,
    signal
  });

  const clampedScore = Math.max(0, Math.min(Number(maxScore) || 20, Number(result.score) || 0));

  return {
    score: Math.round(clampedScore * 10) / 10,
    level: result.level || 'Đúng một phần',
    approach: result.approach || '',
    estimatedSubtasks: result.estimatedSubtasks || '',
    timeComplexity: result.timeComplexity || 'Chưa xác định',
    spaceComplexity: result.spaceComplexity || 'Chưa xác định',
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
      student: r.studentName,
      score: r.analysis.score,
      level: r.analysis.level,
      approach: r.analysis.approach,
      timeComplexity: r.analysis.timeComplexity,
      errors: (r.analysis.errors || []).map((e) => `${e.type}: ${e.detail}`)
    }));

  const systemPrompt = `Bạn là tổ trưởng chuyên môn Tin học. Dựa vào kết quả phân tích bài làm của cả lớp, hãy tổng hợp báo cáo sư phạm thực tế, rõ ràng và đề xuất hướng chữa bài hiệu quả.`;

  const userPrompt = `Đợt chấm: ${sessionName} (Thang điểm ${maxScore})
Đề bài tóm tắt: ${problemText.slice(0, 2000)}
Số cặp bài có cảnh báo giống nhau: ${similarityPairs.length}
Kết quả từng học sinh:
${JSON.stringify(compactList, null, 1).slice(0, 18000)}

Hãy viết báo cáo tổng hợp bằng tiếng Việt (Markdown rõ ràng) gồm:
1. **Đánh giá tổng quan chất lượng làm bài của lớp**
2. **Các hướng giải học sinh đã sử dụng**
3. **Top lỗi sai trọng tâm cần nhấn mạnh khi chữa bài**
4. **Đề xuất kế hoạch chữa bài & bài tập củng cố**`;

  return callAI({
    settings,
    systemPrompt,
    userPrompt,
    expectJson: false,
    temperature: 0.4
  });
}
