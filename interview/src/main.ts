// Phòng phỏng vấn (Phần A): TypeScript thuần, không React. Mọi chữ từ AI hoặc người dùng hiện bằng textContent.
import './style.css';
import chatInterviewTpl from '../../prompts/chat-interview.txt?raw';
import chatScoreTpl from '../../prompts/chat-score.txt?raw';
import { ClaudeAI, hasClaudeRuntime, saveViaClaude, toAIError, type InterviewAI } from './ai';
import { createMockAI } from '@mock';
import {
  initialState, nextRefBatch, nextScoreBatch, progress, reduce, refInput, scoreInput, turnInput, SKIP_TEXT,
  type MachineEvent, type MachineState,
} from '../../src/core/interviewMachine';
import { buildMarkdown } from '../../src/core/markdownWrite';
import {
  buildChatInterviewPrompt, buildChatScorePrompt, DEFAULT_SETUP, parseKeywordLines, QUESTION_COUNTS, setupSchema,
  type InterviewSetup,
} from '../../src/core/interviewSetup';
import { LEVELS } from '../../src/core/levels';
import { STYLE_LABELS, type InterviewStyle } from '../../src/core/prompt';
import { CRITERIA, type Criterion } from '../../src/core/scoring';
import { toLocalDate, toLocalHHmm, toLocalIso } from '../../src/core/dates';
import { slugify } from '../../src/core/text';
import { Listener, speechErrorText, speechSupported } from './speech';

// ---------- Cấu hình ----------

const STORE_KEY = 'ic-interview-state-v1';
const DRAFT_KEY = 'ic-interview-draft-v1';
const SPEECH_OK_KEY = 'ic-speech-ok-v1';
const MAX_ANSWER = 6000;
/** Bản 2: lưu đáp án tham khảo cho câu dưới 60 điểm (A-11). */
const KEEP_REFERENCE_ANSWERS = true;
const CAPABILITY_CODES = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
const LABELS: Record<Criterion, string> = {
  knowledge: 'Kiến thức', depth: 'Chiều sâu', clarity: 'Rõ ràng', relevance: 'Đúng trọng tâm', confidence: 'Tự tin (đo qua cách viết)',
};

const params = new URLSearchParams(location.search);
const mockScenario = params.get('mock');
const ai: InterviewAI | null = createMockAI && mockScenario !== 'none'
  ? createMockAI(mockScenario ?? 'normal', Number(params.get('latency') ?? 120))
  : hasClaudeRuntime() ? new ClaudeAI() : null;

// ---------- Trạng thái ----------

let state: MachineState = initialState();
let chatMode = ai === null;
let busy: AbortController | null = null;
let draft = '';
let setupForm: Omit<InterviewSetup, 'level' | 'keywords'> & { level: InterviewSetup['level'] | ''; keywordsText: string } = {
  ...DEFAULT_SETUP, keywordsText: '',
};
let pendingResume: MachineState | null = null;
let notice = '';

function load<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function save() {
  try {
    if (state.phase === 'setup' && !state.questions.length) localStorage.removeItem(STORE_KEY);
    else localStorage.setItem(STORE_KEY, JSON.stringify(state));
    localStorage.setItem(DRAFT_KEY, draft);
  } catch {
    // Bị chặn localStorage: phiên vẫn chạy, chỉ không giữ được khi tải lại.
  }
}

// ---------- DOM ----------

type Child = Node | string | null | undefined | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return el;
}
const btn = (text: string, onClick: () => void, cls = 'btn', extra: Record<string, unknown> = {}) =>
  h('button', { type: 'button', class: cls, text, onClick, ...extra });

const root = document.getElementById('app')!;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = h('textarea', { readonly: 'readonly' });
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function confirmDialog(title: string, message: string, okLabel: string, cancelLabel = 'Hủy'): Promise<boolean> {
  return new Promise((resolve) => {
    const opener = document.activeElement as HTMLElement | null;
    const d = h('dialog', { 'aria-labelledby': 'dlg-title' },
      h('h2', { id: 'dlg-title', text: title }),
      h('p', { text: message }),
    );
    const done = (v: boolean) => {
      d.close();
      d.remove();
      opener?.focus();
      resolve(v);
    };
    d.append(h('div', { class: 'row', style: 'justify-content:flex-end' },
      btn(cancelLabel, () => done(false)),
      btn(okLabel, () => done(true), 'btn btn-primary', { autofocus: true })));
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      done(false);
    });
    document.body.append(d);
    d.showModal();
  });
}

// ---------- Đo giờ: từ lúc câu hỏi hiện xong đến lúc bấm gửi, tạm dừng khi tab bị ẩn ----------

const watch = {
  total: 0,
  since: null as number | null,
  start() {
    this.total = 0;
    this.since = document.hidden ? null : performance.now();
  },
  pause() {
    if (this.since !== null) this.total += performance.now() - this.since;
    this.since = null;
  },
  resume() {
    if (this.since === null) this.since = performance.now();
  },
  seconds() {
    const extra = this.since !== null ? performance.now() - this.since : 0;
    return Math.round((this.total + extra) / 1000);
  },
};
document.addEventListener('visibilitychange', () => (document.hidden ? watch.pause() : state.phase === 'waiting_answer' && watch.resume()));

// ---------- Điều khiển ----------

function dispatch(e: MachineEvent, callAI = true) {
  const before = state.phase;
  state = reduce(state, e);
  if (state.phase === 'waiting_answer' && before !== 'waiting_answer') watch.start();
  save();
  render();
  if (callAI) void maybeCallAI();
}

const nowIso = () => toLocalIso(new Date());

async function maybeCallAI() {
  if (busy || !ai) return;
  if (state.phase === 'asking') {
    const ac = new AbortController();
    busy = ac;
    render();
    try {
      const resp = await ai.nextTurn(turnInput(state), ac.signal);
      busy = null;
      dispatch({ type: 'TURN', response: resp, now: nowIso() });
    } catch (e) {
      busy = null;
      fail(e);
    }
  } else if (state.phase === 'scoring' && !nextScoreBatch(state)) {
    const batch = nextRefBatch(state);
    if (!batch) return;
    const ac = new AbortController();
    busy = ac;
    render();
    try {
      const resp = await ai.referenceAnswers(refInput(state, batch), ac.signal);
      busy = null;
      dispatch({ type: 'REFS', batch, response: resp });
    } catch (e) {
      busy = null;
      fail(e);
    }
  } else if (state.phase === 'scoring') {
    const batch = nextScoreBatch(state);
    if (!batch) return;
    const ac = new AbortController();
    busy = ac;
    render();
    try {
      const resp = await ai.score(scoreInput(state, batch), ac.signal);
      busy = null;
      dispatch({ type: 'SCORED', batch, response: resp, now: nowIso() });
    } catch (e) {
      busy = null;
      fail(e);
    }
  }
}

function fail(e: unknown) {
  const err = toAIError(e);
  if (CAPABILITY_CODES.includes(err.code)) chatMode = true;
  // Không tự gọi lại: người dùng bấm Thử lại.
  dispatch({ type: 'FAIL', code: err.code, message: err.message }, false);
}

function errorText(code: string): string {
  if (code === 'cancelled') return '';
  if (code === 'rate_limited') return 'Bạn đã hết lượt miễn phí lúc này. Phiên vẫn được giữ, hãy thử lại sau.';
  if (code === 'session_expired') return 'Phiên đăng nhập Claude đã hết hạn. Hãy đăng nhập lại claude.ai trong thẻ khác, rồi bấm Thử lại. Phiên vẫn được giữ.';
  if (code === 'refused') return 'Claude không xử lý được câu này. Bạn có thể sửa câu trả lời hoặc bỏ qua câu hỏi.';
  if (CAPABILITY_CODES.includes(code)) return 'Không gọi được Claude trong artifact này. Bạn có thể tiếp tục trong khung chat Claude hoặc ChatGPT bằng các prompt bên dưới.';
  return 'Claude chưa trả lời được. Phiên vẫn được giữ, hãy bấm Thử lại.';
}

function currentSetup(): InterviewSetup | null {
  const r = setupSchema.safeParse({ ...setupForm, keywords: parseKeywordLines(setupForm.keywordsText) });
  return r.success ? r.data : null;
}

function startSession() {
  const setup = currentSetup();
  if (!setup) return;
  draft = '';
  notice = '';
  dispatch({ type: 'START', setup, now: nowIso(), keepReferenceAnswers: KEEP_REFERENCE_ANSWERS });
}

function send() {
  const text = draft.trim();
  if (!text || state.phase !== 'waiting_answer') return;
  listener.stop();
  const seconds = watch.seconds();
  draft = '';
  dispatch({ type: 'ANSWER', text, seconds, now: nowIso() });
}

async function stop() {
  const answered = state.questions.some((q) => q.status !== 'pending');
  const ok = await confirmDialog(
    'Dừng phỏng vấn?',
    answered ? 'App sẽ chấm các câu bạn đã trả lời hoặc đã bỏ qua. Câu đang hiện mà chưa trả lời sẽ không tính.' : 'Bạn chưa trả lời câu nào nên sẽ không có báo cáo.',
    'Dừng', 'Tiếp tục phỏng vấn',
  );
  if (!ok) return;
  listener.stop();
  busy?.abort();
  busy = null;
  dispatch({ type: 'STOP', now: nowIso() });
}

function fileName(s: MachineState): string {
  const d = s.startedAt ? new Date(s.startedAt) : new Date();
  return `interview_${slugify(s.setup?.role ?? 'phien')}_${toLocalDate(d)}_${toLocalHHmm(d)}.md`;
}

function markdown(): string {
  return state.session ? buildMarkdown(state.session, state.transcript) : '';
}

async function download() {
  const md = markdown();
  const name = fileName(state);
  if (await saveViaClaude(name, md)) {
    notice = 'Đã tải file. Nạp file này vào Dashboard của web.';
  } else {
    try {
      const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
      const a = h('a', { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notice = 'Nếu không thấy file tải về, hãy bấm Sao chép nội dung rồi dán vào web.';
    } catch {
      notice = 'Không tải được file. Hãy bấm Sao chép nội dung rồi dán vào web.';
    }
  }
  render();
}

// ---------- Giọng nói (A-13) ----------

const listener = new Listener();

function setSpeechStatus(text: string) {
  const el = document.getElementById('speech-status');
  if (el) el.textContent = text;
}

function updateComposerControls() {
  const sb = document.getElementById('send-btn') as HTMLButtonElement | null;
  if (sb) sb.disabled = !(state.phase === 'waiting_answer' && draft.trim());
  const cnt = document.getElementById('answer-count');
  if (cnt) cnt.textContent = `${draft.length}/${MAX_ANSWER} ký tự`;
  const mic = document.getElementById('mic-btn');
  if (mic) {
    mic.setAttribute('aria-pressed', String(listener.active));
    mic.textContent = listener.active ? 'Dừng nghe' : 'Nói';
  }
}

async function toggleMic() {
  if (listener.active) {
    listener.stop();
    return;
  }
  let ok = false;
  try {
    ok = localStorage.getItem(SPEECH_OK_KEY) === '1';
  } catch {
    // Không đọc được: hỏi lại mỗi lần.
  }
  if (!ok) {
    ok = await confirmDialog(
      'Trả lời bằng giọng nói?',
      'App dùng tính năng nhận giọng nói có sẵn của trình duyệt. Trình duyệt có thể gửi âm thanh tới nhà cung cấp của nó (ví dụ Google hoặc Apple) để chuyển thành chữ. App không lưu âm thanh. Chữ nhận được sẽ vào ô nhập để bạn sửa trước khi gửi.',
      'Bật micro',
    );
    if (!ok) return;
    try {
      localStorage.setItem(SPEECH_OK_KEY, '1');
    } catch {
      // Bỏ qua.
    }
  }
  setSpeechStatus('Đang nghe... Nói xong bấm Dừng nghe.');
  listener.start(state.setup?.language ?? 'vi', {
    onFinal: (text) => {
      if (!text) return;
      draft = draft.trim() ? `${draft.replace(/\s+$/, '')} ${text}` : text;
      draft = draft.slice(0, MAX_ANSWER);
      if (composer) {
        composer.value = draft;
        grow();
      }
      saveDraftSoon();
      updateComposerControls();
    },
    onInterim: (text) => setSpeechStatus(text ? `Đang nghe: ${text}` : 'Đang nghe... Nói xong bấm Dừng nghe.'),
    onError: (code) => setSpeechStatus(speechErrorText(code)),
    onEnd: () => {
      const el = document.getElementById('speech-status');
      if (el?.textContent?.startsWith('Đang nghe')) el.textContent = '';
      updateComposerControls();
    },
  });
  updateComposerControls();
}

// ---------- Chế độ khung chat (docs/04 mục 6) ----------

function historyText(s: MachineState): string {
  return s.transcript.map((t) => `${t.speaker === 'interviewer' ? 'Người phỏng vấn' : 'Ứng viên'}: ${t.text === SKIP_TEXT ? 'BỎ QUA' : t.text}`).join('\n\n');
}

function chatPanel(): HTMLElement {
  const getSetup = () => state.setup ?? currentSetup();
  const box = h('section', { class: 'card', 'aria-labelledby': 'chat-h' },
    h('h2', { id: 'chat-h', text: 'Phỏng vấn trong khung chat' }),
    h('p', { text: ai ? 'Không gọi được Claude trong artifact này.' : 'Trang này không chạy bên trong Claude nên không gọi được AI.' }),
    h('ol', {},
      h('li', { text: 'Bấm Sao chép prompt phỏng vấn, dán vào khung chat mới của Claude hoặc ChatGPT, rồi trả lời từng câu.' }),
      h('li', { text: 'Hết buổi, bấm Sao chép prompt chấm điểm và dán vào cùng khung chat.' }),
      h('li', { text: 'Sao chép câu trả lời của AI, dán vào Dashboard của web (nút Dán nội dung).' })),
  );
  const out = h('pre', { 'aria-label': 'Nội dung vừa sao chép', tabindex: '0', hidden: true });
  const status = h('p', { role: 'status', class: 'small' });
  const copy = async (label: string, make: (setup: InterviewSetup) => string) => {
    const setup = getSetup();
    if (!setup) {
      status.textContent = 'Hãy điền đủ thông tin ở phần thiết lập (nhất là cấp độ) để tạo prompt.';
      return;
    }
    const text = make(setup);
    const ok = await copyText(text);
    out.textContent = text;
    out.hidden = false;
    status.textContent = ok ? `Đã sao chép ${label}.` : 'Trình duyệt chặn sao chép. Hãy chọn chữ trong ô bên dưới và sao chép tay.';
  };
  const row = h('div', { class: 'row' },
    btn('Sao chép prompt phỏng vấn', () => void copy('prompt phỏng vấn', (x) => buildChatInterviewPrompt(chatInterviewTpl, x)), 'btn btn-primary'),
    btn('Sao chép prompt chấm điểm', () => void copy('prompt chấm điểm', (x) => buildChatScorePrompt(chatScoreTpl, x))));
  if (state.transcript.length) {
    // Phiên đang dở: chép lịch sử kèm prompt chấm để chấm trong khung chat.
    row.append(btn('Sao chép lịch sử để chấm', () => void copy('lịch sử và prompt chấm điểm',
      (x) => `Đây là lịch sử buổi phỏng vấn:\n\n${historyText(state)}\n\n${buildChatScorePrompt(chatScoreTpl, x)}`)));
  }
  box.append(row, status, out);
  return box;
}

// ---------- Màn hình ----------

function setupScreen(): HTMLElement {
  const wrap = h('main', { class: 'wrap' }, h('h1', { text: 'Phòng phỏng vấn' }));
  if (pendingResume) {
    const p = pendingResume;
    wrap.append(h('section', { class: 'banner', role: 'region', 'aria-label': 'Phiên đang dở' },
      h('p', { text: `Bạn có một phiên ${p.setup?.role ?? ''} ${p.setup?.level ?? ''} đang dở (${p.questions.length} câu). Tiếp tục hay bỏ?` }),
      h('div', { class: 'row' },
        btn('Tiếp tục', () => resume(p), 'btn btn-primary'),
        btn('Bỏ phiên này', () => {
          pendingResume = null;
          state = initialState();
          draft = '';
          save();
          render();
        }))));
  }
  const form = h('form', { class: 'card', 'aria-labelledby': 'setup-h', novalidate: true, onSubmit: (e: Event) => {
    e.preventDefault();
    startSession();
  } });
  form.append(h('h2', { id: 'setup-h', text: 'Thiết lập buổi phỏng vấn' }));
  const field = (id: string, label: string, control: HTMLElement, err?: string) =>
    h('div', { class: 'field' }, h('label', { for: id, text: label }), control, err ? h('span', { class: 'err', id: `${id}-err`, text: err }) : null);
  const update = () => {
    const ok = !!currentSetup();
    startBtn.disabled = !ok;
    hint.textContent = ok ? '' : setupForm.level ? 'Hãy điền đủ ngành và vị trí.' : 'Hãy chọn cấp độ để bắt đầu.';
  };
  const input = (id: string, key: 'industry' | 'role') => {
    const el = h('input', { id, value: setupForm[key], required: true, autocomplete: 'off' });
    el.addEventListener('input', () => {
      setupForm[key] = el.value;
      update();
    });
    return el;
  };
  const select = <T extends string | number>(id: string, value: T | '', options: [T | '', string][], onChange: (v: string) => void) => {
    const el = h('select', { id }, ...options.map(([v, l]) => h('option', { value: String(v), text: l })));
    el.value = String(value);
    el.addEventListener('change', () => {
      onChange(el.value);
      update();
    });
    return el;
  };
  const kw = h('textarea', { id: 's-kw', rows: 3, 'aria-describedby': 's-kw-hint' });
  kw.value = setupForm.keywordsText;
  kw.addEventListener('input', () => {
    setupForm.keywordsText = kw.value;
    update();
  });
  const startBtn = h('button', { type: 'submit', class: 'btn btn-primary', text: 'Bắt đầu' });
  const hint = h('p', { class: 'err', role: 'status' });
  form.append(
    h('div', { class: 'grid' },
      field('s-industry', 'Ngành', input('s-industry', 'industry')),
      field('s-role', 'Vị trí', input('s-role', 'role')),
      field('s-level', 'Cấp độ', select('s-level', setupForm.level, [['', 'Chọn cấp độ'], ...LEVELS.map((l) => [l, l] as [string, string])], (v) => (setupForm.level = v as InterviewSetup['level'] | ''))),
      field('s-count', 'Số câu', select('s-count', setupForm.totalQuestions, QUESTION_COUNTS.map((n) => [n, `${n} câu`] as [number, string]), (v) => (setupForm.totalQuestions = Number(v) as 5 | 10 | 15))),
      field('s-lang', 'Ngôn ngữ', select('s-lang', setupForm.language, [['vi', 'Tiếng Việt'], ['en', 'English']], (v) => (setupForm.language = v as 'vi' | 'en'))),
      field('s-style', 'Phong cách', select('s-style', setupForm.style, (Object.keys(STYLE_LABELS) as InterviewStyle[]).map((s) => [s, STYLE_LABELS[s]] as [string, string]), (v) => (setupForm.style = v as InterviewStyle))),
    ),
    h('div', { class: 'field', style: 'margin-top:16px' },
      h('label', { for: 's-kw', text: 'Keyword ưu tiên (không bắt buộc)' }), kw,
      h('span', { id: 's-kw-hint', class: 'small muted', text: 'Mỗi dòng một keyword. Dán từ web (Quét JD hoặc Dashboard). Khi có, ít nhất 70% câu chính sẽ hỏi về chúng.' })),
    h('p', { class: 'small muted', style: 'margin-top:16px', text: 'Phiên dùng lượt miễn phí của tài khoản Claude đang đăng nhập. Hết lượt thì phiên được giữ để thử lại sau.' }),
    hint,
    h('div', { class: 'row' }, ai ? startBtn : null),
  );
  wrap.append(form);
  if (chatMode) wrap.append(chatPanel());
  queueMicrotask(update);
  return wrap;
}

function resume(p: MachineState) {
  pendingResume = null;
  state = p;
  // Không tự gọi AI khi mở lại: người dùng bấm Tiếp tục.
  if (state.phase === 'asking' || state.phase === 'scoring') {
    state = { ...state, phase: 'error', error: { code: 'cancelled', message: '', retry: state.phase } };
  }
  if (state.phase === 'waiting_answer') watch.start();
  save();
  render();
}

let logEl: HTMLElement | null = null;
let renderedCount = 0;
let composer: HTMLTextAreaElement | null = null;

function messageEl(t: { speaker: string; text: string }) {
  const me = t.speaker === 'candidate';
  return h('div', { class: `msg ${me ? 'msg-me' : 'msg-ai'}` },
    h('span', { class: 'who', text: me ? 'Bạn' : 'Người phỏng vấn' }),
    t.text);
}

function interviewScreen(): HTMLElement {
  const p = progress(state);
  const wrap = h('main', { class: 'wrap' });
  const label = p.no ? `Câu ${p.no}/${p.total}${p.followUp ? ' (câu hỏi thêm)' : ''}` : `Chuẩn bị câu 1/${p.total}`;
  wrap.append(h('div', { class: 'topbar' },
    h('span', { class: 'progress', 'aria-live': 'polite', text: label }),
    h('div', { class: 'row' },
      btn('Bỏ qua', () => dispatch({ type: 'SKIP', now: nowIso() }), 'btn', { disabled: state.phase !== 'waiting_answer' }),
      btn('Dừng', () => void stop(), 'btn btn-danger'))));
  // Hội thoại: chỉ thêm tin mới để trình đọc màn hình không đọc lại từ đầu.
  if (!logEl || renderedCount > state.transcript.length) {
    logEl = h('div', { class: 'log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Hội thoại' });
    renderedCount = 0;
  }
  for (const t of state.transcript.slice(renderedCount)) logEl.append(messageEl(t));
  renderedCount = state.transcript.length;
  logEl.querySelector('.typing')?.remove();
  if (busy && state.phase === 'asking') {
    logEl.append(h('div', { class: 'typing', role: 'status' }, 'Người phỏng vấn đang soạn câu hỏi... ',
      btn('Hủy', () => busy?.abort(), 'btn', { style: 'min-height:32px;padding:2px 10px;font-style:normal' })));
  }
  wrap.append(logEl);

  if (state.phase === 'error' && state.error) {
    const code = state.error.code;
    const box = h('div', { class: code === 'cancelled' ? 'banner' : 'banner banner-error', role: 'alert' },
      h('p', { text: errorText(code) || 'Đã tạm dừng. Bấm Tiếp tục khi bạn sẵn sàng.' }));
    const row = h('div', { class: 'row' });
    if (!CAPABILITY_CODES.includes(code)) {
      row.append(btn(code === 'cancelled' ? 'Tiếp tục' : 'Thử lại', () => dispatch({ type: 'RETRY' }), 'btn btn-primary'));
    }
    if (code === 'refused') {
      row.append(btn('Sửa câu trả lời', () => {
        const last = state.transcript[state.transcript.length - 1];
        dispatch({ type: 'EDIT_LAST_ANSWER' }, false);
        if (last?.speaker === 'candidate') {
          draft = last.text;
          if (composer) composer.value = draft;
          save();
        }
      }));
    }
    box.append(row);
    wrap.append(box);
    if (chatMode) wrap.append(chatPanel());
  }

  // Ô nhập: dùng lại cùng một phần tử để không mất chữ đang gõ và vị trí con trỏ.
  if (!composer) {
    composer = h('textarea', { id: 'answer', rows: 2, maxlength: MAX_ANSWER, 'aria-label': 'Câu trả lời của bạn', placeholder: 'Gõ câu trả lời. Enter để gửi, Shift+Enter để xuống dòng.' });
    composer.value = draft;
    composer.addEventListener('input', () => {
      draft = composer!.value;
      grow();
      saveDraftSoon();
      updateComposerControls();
    });
    composer.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        send();
      }
    });
  }
  const sendBtn = btn('Gửi', send, 'btn btn-primary', { id: 'send-btn', disabled: !(state.phase === 'waiting_answer' && draft.trim()) });
  // Trình duyệt không có nhận giọng nói thì không có nút.
  const micBtn = speechSupported()
    ? btn(listener.active ? 'Dừng nghe' : 'Nói', () => void toggleMic(), 'btn', { id: 'mic-btn', 'aria-pressed': String(listener.active), title: 'Trả lời bằng giọng nói' })
    : null;
  composer.value = draft;
  wrap.append(h('div', { class: 'composer' },
    h('div', { class: 'row', style: 'flex-wrap:nowrap;align-items:flex-end' }, composer, micBtn, sendBtn),
    h('div', { class: 'row', style: 'justify-content:space-between;margin-top:4px' },
      h('p', { class: 'small muted', id: 'answer-count', style: 'margin:0', text: `${draft.length}/${MAX_ANSWER} ký tự` }),
      micBtn ? h('p', { class: 'small', id: 'speech-status', role: 'status', style: 'margin:0' }) : null)));
  queueMicrotask(() => {
    grow();
    if (state.phase === 'waiting_answer' && document.activeElement === document.body) composer?.focus();
    logEl?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  });
  return wrap;
}

function grow() {
  if (!composer) return;
  composer.style.height = 'auto';
  composer.style.height = `${composer.scrollHeight + 2}px`;
}
let draftTimer: ReturnType<typeof setTimeout> | undefined;
function saveDraftSoon() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(save, 300);
}

function scoringScreen(): HTMLElement {
  const batch = nextScoreBatch(state);
  const refs = !batch && !!state.scoring.refs;
  const text = batch ? `Đang chấm câu ${batch[0]}-${batch[batch.length - 1]}...` : refs ? 'Đang soạn đáp án tham khảo...' : 'Đang tổng hợp...';
  const wrap = h('main', { class: 'wrap' }, h('h1', { text: 'Đang chấm' }), h('p', { role: 'status', text }));
  if (state.phase === 'error' && state.error) {
    const code = state.error.code;
    wrap.append(h('div', { class: code === 'cancelled' ? 'banner' : 'banner banner-error', role: 'alert' },
      h('p', { text: errorText(code) || 'Đã tạm dừng chấm. Bấm Tiếp tục khi bạn sẵn sàng.' }),
      h('div', { class: 'row' },
        CAPABILITY_CODES.includes(code) ? null : btn(code === 'cancelled' ? 'Tiếp tục' : 'Thử lại', () => dispatch({ type: 'RETRY' }), 'btn btn-primary'),
        refs ? btn('Bỏ qua đáp án tham khảo', () => dispatch({ type: 'SKIP_REFS' }, false)) : null)));
    if (chatMode) wrap.append(chatPanel());
  }
  return wrap;
}

function list(title: string, items: string[], id: string) {
  return h('section', { class: 'card', 'aria-labelledby': id },
    h('h2', { id, text: title }),
    items.length ? h('ul', {}, ...items.map((x) => h('li', { text: x }))) : h('p', { class: 'muted', text: 'Không có.' }));
}

function reportScreen(): HTMLElement {
  const s = state.session!;
  const answered = s.questions.filter((q) => q.scores);
  const avg = (k: Criterion) => (answered.length ? (answered.reduce((a, q) => a + q.scores![k], 0) / answered.length).toFixed(1) : '-');
  const review = s.questions.filter((q) => q.toReview).map((q) => `${q.keywords.join(', ')} (câu ${q.no}, ${q.score} điểm): ${q.toReview}`);
  const refs = s.questions.filter((q) => q.referenceAnswer);
  const wrap = h('main', { class: 'wrap' },
    h('h1', { text: 'Báo cáo buổi phỏng vấn' }),
    h('section', { class: 'card', 'aria-label': 'Điểm phiên' },
      h('p', { class: 'muted', style: 'margin:0', text: `${s.role} ${s.level} · ${s.questions.length}/${s.plannedQuestions} câu${s.endReason === 'user_stopped' ? ' · dừng sớm' : ''}` }),
      h('p', { class: 'stat', 'data-testid': 'overall', text: `${s.overallScore}/100` }),
      h('table', {},
        h('caption', { class: 'sr-only', text: 'Điểm trung bình 5 tiêu chí' }),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Tiêu chí' }), h('th', { scope: 'col', text: 'Trung bình (1-5)' }))),
        h('tbody', {}, ...CRITERIA.map((k) => h('tr', {}, h('th', { scope: 'row', text: LABELS[k] }), h('td', { text: avg(k) })))))),
    list('Ưu điểm', s.strengths, 'r-good'),
    list('Khuyết điểm', s.weaknesses, 'r-bad'),
    list('Kiến thức cần nắm lại', review, 'r-review'),
  );
  if (refs.length) {
    wrap.append(h('section', { class: 'card', 'aria-labelledby': 'r-ref' },
      h('h2', { id: 'r-ref', text: 'Đáp án tham khảo' }),
      h('p', { class: 'small muted', text: 'AI soạn, cần kiểm lại.' }),
      ...refs.map((q) => h('div', {}, h('h3', { text: `Câu ${q.no}: ${q.question}` }), h('p', { text: q.referenceAnswer ?? '' })))));
  }
  const status = h('p', { role: 'status', class: 'small', text: notice });
  wrap.append(h('div', { class: 'card' },
    h('div', { class: 'row' },
      btn('Tải file .md', () => void download(), 'btn btn-primary'),
      btn('Sao chép nội dung', () => void copyText(markdown()).then((ok) => {
        notice = ok ? 'Đã sao chép. Dán vào Dashboard của web (nút Dán nội dung).' : 'Trình duyệt chặn sao chép. Hãy chọn chữ trong ô bên dưới.';
        if (!ok) mdBox.hidden = false;
        status.textContent = notice;
      })),
      btn('Phỏng vấn lại', () => {
        notice = '';
        draft = '';
        dispatch({ type: 'RESET' }, false);
      })),
    status));
  const mdBox = h('pre', { hidden: true, tabindex: '0', 'aria-label': 'Nội dung file .md', text: markdown() });
  wrap.append(mdBox);
  return wrap;
}

function render() {
  const active = document.activeElement as HTMLElement | null;
  const activeId = active?.id;
  root.replaceChildren();
  if (state.phase === 'setup') {
    logEl = null;
    renderedCount = 0;
    root.append(setupScreen());
  } else if (state.phase === 'scoring' || (state.phase === 'error' && state.error?.retry === 'scoring')) root.append(scoringScreen());
  else if (state.phase === 'report') root.append(reportScreen());
  else root.append(interviewScreen());
  if (activeId) document.getElementById(activeId)?.focus();
}

// ---------- Khởi động ----------

const saved = load<MachineState>(STORE_KEY);
draft = (() => {
  try {
    return localStorage.getItem(DRAFT_KEY) ?? '';
  } catch {
    return '';
  }
})();
if (saved && saved.phase && saved.phase !== 'setup' && saved.setup) {
  pendingResume = saved;
  setupForm = { ...saved.setup, keywordsText: saved.setup.keywords.join('\n') };
}
render();
