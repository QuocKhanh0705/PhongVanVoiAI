// Nhận giọng nói bằng tính năng có sẵn của trình duyệt (A-13). Không dùng dịch vụ ngoài, không lưu âm thanh.

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

export function speechSupported(): boolean {
  return getCtor() !== null;
}

function getCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface SpeechHandlers {
  /** Đoạn đã chốt, nối vào ô nhập. */
  onFinal(text: string): void;
  /** Đoạn đang nghe, chỉ để hiện tạm. */
  onInterim(text: string): void;
  onError(code: string): void;
  onEnd(): void;
}

export class Listener {
  private rec: Recognition | null = null;

  get active(): boolean {
    return this.rec !== null;
  }

  start(lang: 'vi' | 'en', h: SpeechHandlers): boolean {
    const Ctor = getCtor();
    if (!Ctor || this.rec) return false;
    try {
      const rec = new Ctor();
      rec.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i]!;
          const t = r[0].transcript;
          if (r.isFinal) h.onFinal(t.trim());
          else interim += t;
        }
        h.onInterim(interim.trim());
      };
      rec.onerror = (e) => h.onError(e.error);
      rec.onend = () => {
        this.rec = null;
        h.onEnd();
      };
      this.rec = rec;
      rec.start();
      return true;
    } catch {
      this.rec = null;
      h.onError('start_failed');
      h.onEnd();
      return false;
    }
  }

  stop(): void {
    try {
      this.rec?.stop();
    } catch {
      // Đã dừng.
    }
  }
}

export function speechErrorText(code: string): string {
  if (code === 'no-speech' || code === 'aborted') return '';
  if (code === 'not-allowed' || code === 'service-not-allowed') return 'Không dùng được micro (quyền bị từ chối). Bạn vẫn gõ câu trả lời bình thường.';
  if (code === 'audio-capture') return 'Không tìm thấy micro. Bạn vẫn gõ câu trả lời bình thường.';
  if (code === 'network') return 'Trình duyệt không kết nối được dịch vụ nhận giọng nói. Bạn vẫn gõ câu trả lời bình thường.';
  return 'Nhận giọng nói bị gián đoạn. Bạn vẫn gõ câu trả lời bình thường.';
}
