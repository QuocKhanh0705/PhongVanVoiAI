// Mã tham chiếu cho các quy tắc nghiệp vụ. Chuyển sang TypeScript trong src/core/, giữ nguyên hành vi.
// Chạy kiểm tra: node --test reference/core.test.mjs

export const WEIGHTS = { knowledge: 35, depth: 20, clarity: 20, relevance: 15, confidence: 10 };
export const WEAK_THRESHOLD = 60;
export const URGENT_THRESHOLD = 40;
export const RECENT_ANSWERS = 3;
export const SCHEMA_MAJOR = 1;

/** Chuẩn hóa keyword để so khớp. Giữ dấu tiếng Việt. */
export function normalizeKeyword(s) {
  return s.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('vi');
}

/** Tìm keyword theo tên hoặc tên đồng nghĩa. Chỉ khớp trọn vẹn, không khớp một phần. */
export function findKeyword(name, keywords) {
  const n = normalizeKeyword(name);
  return keywords.find((k) => [k.name, ...(k.aliases ?? [])].some((x) => normalizeKeyword(x) === n)) ?? null;
}

/** Điểm một câu, 0-100. Dùng trọng số nguyên để tránh sai số dấu phẩy động. */
export function questionScore(status, scores) {
  if (status === 'skipped' || !scores) return 0;
  const total = Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + scores[k] * w, 0);
  return Math.round(total / 5);
}

/** Điểm phiên = trung bình điểm các câu chính, tính cả câu bỏ qua. */
export function sessionScore(questions) {
  if (questions.length === 0) return 0;
  return Math.round(questions.reduce((s, q) => s + q.score, 0) / questions.length);
}

export function countWords(text) {
  return (text.match(/[\p{L}\p{N}]+(?:[-'’.][\p{L}\p{N}]+)*/gu) ?? []).length;
}

export const HEDGES = [
  'không chắc', 'không rõ lắm', 'hình như', 'có lẽ', 'chắc là', 'đại khái', 'hên xui',
  'not sure', 'i guess', 'maybe', 'probably', 'kind of', 'sort of',
];

/** \b không hiểu chữ có dấu, nên phải tự kiểm tra ranh giới bằng \p{L}. */
export function countHedges(text) {
  const alt = [...HEDGES].sort((a, b) => b.length - a.length).map((h) => h.replace(/ /g, '\\s+')).join('|');
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alt})(?![\\p{L}\\p{N}])`, 'giu');
  return (text.normalize('NFC').match(re) ?? []).length;
}

const oneLine = (s) => String(s).replace(/\s+/g, ' ').trim();
// Mọi dòng hội thoại đều có "> " đứng trước, nên khối mã trong câu trả lời không thể bị nhầm là khối JSON.
const quote = (s) => String(s).split(/\r?\n/).map((l) => `> ${l}`).join('\n');
const list = (items) => (items.length ? items.map((x) => `- ${oneLine(x)}`).join('\n') : '- Không có');

const LABELS = {
  knowledge: 'Kiến thức', depth: 'Chiều sâu', clarity: 'Rõ ràng',
  relevance: 'Đúng trọng tâm', confidence: 'Tự tin (qua cách viết)',
};

/** transcript: [{ speaker: 'interviewer' | 'candidate', text }] */
export function buildMarkdown(session, transcript) {
  const answered = session.questions.filter((q) => q.scores);
  const avg = (k) => (answered.length
    ? (answered.reduce((s, q) => s + q.scores[k], 0) / answered.length).toFixed(1) : '-');
  const review = session.questions.filter((q) => q.toReview)
    .map((q) => `**${q.keywords.join(', ')}** (câu ${q.no}, ${q.score} điểm): ${q.toReview}`);
  const num = (f) => {
    const v = answered.map((q) => q[f]).filter((x) => x !== null && x !== undefined);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '-';
  };
  return [
    `# Phỏng vấn ${oneLine(session.role)} ${session.level}`,
    '',
    `- Ngành: ${oneLine(session.industry)}`,
    `- Vị trí: ${oneLine(session.role)}`,
    `- Cấp độ: ${session.level}`,
    `- Bắt đầu: ${session.startedAt ?? 'không rõ'}`,
    `- Kết thúc: ${session.endedAt ?? 'không rõ'}`,
    `- Công cụ AI: ${session.aiTool}`,
    '',
    '## Tổng quan',
    '',
    `Điểm phiên: **${session.overallScore}/100**, ${session.questions.length} trên ${session.plannedQuestions} câu.`,
    '',
    '| Tiêu chí | Điểm trung bình (1-5) |',
    '| --- | --- |',
    ...Object.keys(WEIGHTS).map((k) => `| ${LABELS[k]} | ${avg(k)} |`),
    '',
    `- Số từ trung bình: ${num('wordCount')}`,
    `- Thời gian trả lời trung bình: ${num('responseSeconds')} giây`,
    `- Từ rào đón trung bình: ${num('hedgeCount')}`,
    '',
    '## Ưu điểm', '', list(session.strengths), '',
    '## Khuyết điểm', '', list(session.weaknesses), '',
    '## Kiến thức cần nắm lại', '', list(review), '',
    '## Lịch sử đối thoại', '',
    ...transcript.flatMap((t) => [
      `**${t.speaker === 'interviewer' ? 'Người phỏng vấn' : 'Ứng viên'}:**`, '', quote(t.text), '',
    ]),
    '## Dữ liệu', '',
    '```json', JSON.stringify(session, null, 2), '```', '',
  ].join('\n');
}

function tryParse(s) {
  try {
    const v = JSON.parse(s);
    return v && typeof v === 'object' && 'schemaVersion' in v ? v : null;
  } catch { return null; }
}

/** Cắt một đối tượng JSON cân bằng ngoặc, bắt đầu tại vị trí start. */
function sliceObject(text, start) {
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
}

/**
 * Lấy dữ liệu phiên từ nội dung .md. Trả về dữ liệu đã tính lại điểm.
 * Ném Error có .code: NO_DATA | UNSUPPORTED_VERSION | INVALID
 */
export function parseMarkdown(md) {
  const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
  const fences = [...md.matchAll(/^```json[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm)].map((m) => m[1]);
  let data = null;
  for (const f of fences.reverse()) if ((data = tryParse(f))) break;
  if (!data) {
    // Dự phòng: người dùng dán chữ đã mất dấu ``` khi sao chép từ khung chat.
    const at = md.lastIndexOf('"schemaVersion"');
    const start = at < 0 ? -1 : md.lastIndexOf('{', at);
    const raw = start < 0 ? null : sliceObject(md, start);
    data = raw && tryParse(raw);
  }
  if (!data) fail('NO_DATA', 'Không tìm thấy khối dữ liệu JSON trong file.');
  if (Number(String(data.schemaVersion).split('.')[0]) !== SCHEMA_MAJOR) {
    fail('UNSUPPORTED_VERSION', `Phiên bản dữ liệu ${data.schemaVersion} chưa được hỗ trợ.`);
  }
  if (!Array.isArray(data.questions) || data.questions.length === 0) fail('INVALID', 'Thiếu trường questions.');
  const questions = data.questions.map((q) => {
    if (q.status === 'answered') {
      for (const k of Object.keys(WEIGHTS)) {
        const v = q.scores?.[k];
        if (!Number.isInteger(v) || v < 1 || v > 5) fail('INVALID', `Câu ${q.no}: điểm ${k} phải là số nguyên 1-5.`);
      }
    } else if (q.status !== 'skipped') fail('INVALID', `Câu ${q.no}: status không hợp lệ.`);
    return { ...q, score: questionScore(q.status, q.scores) }; // không tin số AI tự cộng
  });
  return { ...data, questions, overallScore: sessionScore(questions) };
}

/**
 * Điểm theo keyword, yếu nhất đứng đầu. sessions: [{ date: 'ISO', data }].
 * keywords là danh sách keyword của người dùng, dùng để quy đổi tên đồng nghĩa.
 */
export function keywordScores(sessions, keywords = []) {
  const groups = new Map();
  const newestFirst = [...sessions].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  for (const s of newestFirst) {
    for (const q of [...s.data.questions].sort((a, b) => b.no - a.no)) {
      const names = new Map(q.keywords.map((k) => {
        const name = findKeyword(k, keywords)?.name ?? k;
        return [normalizeKeyword(name), name];
      }));
      for (const [id, name] of names) {
        const g = groups.get(id) ?? { name, scores: [], toReview: '' };
        if (g.scores.length < RECENT_ANSWERS) g.scores.push(q.score);
        g.toReview ||= q.toReview ?? '';
        groups.set(id, g);
      }
    }
  }
  return [...groups.values()].map(({ name, scores, toReview }) => {
    const score = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const level = score < URGENT_THRESHOLD ? 'urgent' : score < WEAK_THRESHOLD ? 'weak' : 'ok';
    return { name, score, level, answers: scores.length, toReview };
  }).sort((a, b) => a.score - b.score || a.name.localeCompare(b.name, 'vi'));
}
