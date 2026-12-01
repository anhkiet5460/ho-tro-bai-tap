// Local token-based structural code similarity engine (Plagiarism / Copy detection)
// Runs 100% in the browser without consuming AI tokens.

const KEYWORDS = new Set([
  // C / C++
  'int', 'long', 'short', 'char', 'bool', 'void', 'double', 'float', 'auto', 'const', 'unsigned', 'signed',
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return',
  'struct', 'class', 'public', 'private', 'namespace', 'using', 'typedef', 'template', 'typename',
  'vector', 'string', 'pair', 'map', 'set', 'unordered_map', 'unordered_set', 'queue', 'stack', 'priority_queue', 'deque',
  'cin', 'cout', 'scanf', 'printf', 'freopen', 'sort', 'max', 'min', 'swap', 'push_back', 'emplace_back', 'size', 'begin', 'end',
  'true', 'false', 'nullptr', 'new', 'delete',
  // Python
  'def', 'elif', 'in', 'not', 'and', 'or', 'is', 'lambda', 'yield', 'pass', 'import', 'from', 'as', 'with', 'try', 'except',
  'range', 'len', 'sum', 'list', 'dict', 'tuple', 'int', 'str', 'print', 'input', 'open', 'append', 'sorted', 'True', 'False', 'None',
  // Pascal
  'program', 'var', 'begin', 'end', 'then', 'to', 'downto', 'of', 'array', 'procedure', 'function', 'div', 'mod', 'read', 'readln', 'write', 'writeln', 'assign', 'reset', 'rewrite', 'close'
]);

function stripCommentsAndBoilerplate(code, language = '') {
  let src = String(code || '');
  const isPython = /py/i.test(language);
  const isPascal = /pas/i.test(language);

  if (isPython) {
    src = src.replace(/'''[\s\S]*?'''|"""[\s\S]*?"""/g, ' ');
    src = src.replace(/#[^\n]*/g, '');
    src = src.replace(/^\s*(import|from)\s+[^\n]+$/gm, '');
  } else if (isPascal) {
    src = src.replace(/\{[\s\S]*?\}|\(\*[\s\S]*?\*\)/g, ' ');
    src = src.replace(/\/\/[^\n]*/g, '');
  } else {
    // C / C++ / Java
    src = src.replace(/\/\*[\s\S]*?\*\//g, ' ');
    src = src.replace(/\/\/[^\n]*/g, '');
    // Remove standard competitive programming boilerplate lines so short files don't false-positive
    src = src.replace(/^\s*#\s*include\s*[<"][^>"]+[>"]/gm, '');
    src = src.replace(/^\s*using\s+namespace\s+std\s*;/gm, '');
    src = src.replace(/ios(?:_base)?::sync_with_stdio\s*\([^)]*\)\s*;/g, '');
    src = src.replace(/cin\.tie\s*\([^)]*\)\s*;/g, '');
    src = src.replace(/cout\.tie\s*\([^)]*\)\s*;/g, '');
    src = src.replace(/freopen\s*\([^)]*\)\s*;/g, '');
  }

  return src;
}

export function tokenizeStructural(code, language = '') {
  const cleaned = stripCommentsAndBoilerplate(code, language);
  // Match strings, numbers, identifiers, multi-char operators, or single punctuation
  const regex = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|[A-Za-z_][A-Za-z0-9_]*|<=|>=|==|!=|\+=|-=|\*=|\/=|&&|\|\||<<|>>|->|::|[+\-*/%<>=!&|^~?:;,.()[\]{}]/g;
  const rawTokens = cleaned.match(regex) || [];

  return rawTokens.map((tok) => {
    if (tok[0] === '"' || tok[0] === "'") return 'STR';
    if (/^\d/.test(tok)) return 'NUM';
    if (/^[A-Za-z_]/.test(tok)) {
      const lower = tok.toLowerCase();
      if (KEYWORDS.has(tok) || KEYWORDS.has(lower)) return lower;
      return 'ID';
    }
    return tok;
  });
}

function buildShingles(tokens, k = 5) {
  const counts = new Map();
  if (tokens.length < k) {
    if (tokens.length > 0) counts.set(tokens.join(' '), 1);
    return counts;
  }
  for (let i = 0; i <= tokens.length - k; i++) {
    const gram = tokens.slice(i, i + k).join(' ');
    counts.set(gram, (counts.get(gram) || 0) + 1);
  }
  return counts;
}

function diceMultisetSimilarity(mapA, mapB) {
  let totalA = 0;
  let totalB = 0;
  let intersection = 0;

  for (const v of mapA.values()) totalA += v;
  for (const v of mapB.values()) totalB += v;
  if (totalA === 0 || totalB === 0) return 0;

  for (const [key, countA] of mapA.entries()) {
    const countB = mapB.get(key);
    if (countB) intersection += Math.min(countA, countB);
  }
  return (2 * intersection) / (totalA + totalB);
}

/**
 * Computes pairwise code similarity across submissions.
 * Returns pairs with similarity >= threshold (0..100).
 */
export function detectSimilarSubmissions(submissions, threshold = 75) {
  const valid = (submissions || []).filter((s) => (s.code || '').trim().length > 20);
  const prepared = valid.map((s) => {
    const tokens = tokenizeStructural(s.code, s.language);
    return {
      sub: s,
      tokens,
      shingles: buildShingles(tokens, 5)
    };
  });

  const pairs = [];
  for (let i = 0; i < prepared.length; i++) {
    if (prepared[i].tokens.length < 10) continue;
    for (let j = i + 1; j < prepared.length; j++) {
      if (prepared[j].tokens.length < 10) continue;
      // Only compare submissions of same problemKey if both have one
      const keyA = (prepared[i].sub.problemKey || '').toUpperCase();
      const keyB = (prepared[j].sub.problemKey || '').toUpperCase();
      if (keyA && keyB && keyA !== keyB && keyA !== 'GENERAL' && keyB !== 'GENERAL') {
        continue;
      }

      const sim = Math.round(diceMultisetSimilarity(prepared[i].shingles, prepared[j].shingles) * 100);
      if (sim >= threshold) {
        pairs.push({
          idA: prepared[i].sub.id,
          idB: prepared[j].sub.id,
          studentA: prepared[i].sub.studentName,
          studentB: prepared[j].sub.studentName,
          fileA: prepared[i].sub.fileName,
          fileB: prepared[j].sub.fileName,
          similarity: sim
        });
      }
    }
  }

  return pairs.sort((a, b) => b.similarity - a.similarity);
}

/**
 * Identifies structurally matching lines between two code files for side-by-side highlighting.
 */
export function computeSharedLineIndices(codeA, codeB, langA = '', langB = '') {
  const normLine = (line, lang) => {
    const tokens = tokenizeStructural(line, lang);
    return tokens.length >= 3 ? tokens.join(' ') : '';
  };

  const linesA = String(codeA || '').split('\n');
  const linesB = String(codeB || '').split('\n');

  const normA = linesA.map((l) => normLine(l, langA));
  const normB = linesB.map((l) => normLine(l, langB));

  const setA = new Set(normA.filter(Boolean));
  const setB = new Set(normB.filter(Boolean));

  const sharedA = new Set();
  const sharedB = new Set();

  normA.forEach((n, idx) => {
    if (n && setB.has(n)) sharedA.add(idx);
  });
  normB.forEach((n, idx) => {
    if (n && setA.has(n)) sharedB.add(idx);
  });

  return { linesA, linesB, sharedA, sharedB };
}
