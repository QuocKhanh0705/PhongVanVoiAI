// Gọi AI trong Claude artifact (docs/04-phan-a.md, mục 2 và 8). Không có khóa API: chạy bằng tài khoản Claude của người đang mở.
import turnTpl from '../../prompts/artifact-turn.txt?raw';
import scoreTpl from '../../prompts/artifact-score.txt?raw';
import {
  AIError, buildReferencePrompt, buildScorePrompt, buildTurnPrompt, validateReference, validateScore, validateTurn,
  type ReferenceInput, type ReferenceResponse, type ScoreInput, type ScoreResponse, type TurnInput, type TurnResponse,
} from '../../src/core/interviewAI';

export interface InterviewAI {
  nextTurn(input: TurnInput, signal: AbortSignal): Promise<TurnResponse>;
  score(input: ScoreInput, signal: AbortSignal): Promise<ScoreResponse>;
  referenceAnswers(input: ReferenceInput, signal: AbortSignal): Promise<ReferenceResponse>;
}

interface Sample {
  json(prompt: string, opts: { cache: false; signal: AbortSignal }): Promise<unknown>;
}
interface Downloads {
  save(o: { filename: string; data: string }): Promise<unknown>;
}
interface ClaudeRuntime {
  use(capability: string): Promise<unknown>;
}

declare global {
  interface Window {
    claude?: ClaudeRuntime;
  }
}

/** Đổi mọi lỗi về AIError có code. */
export function toAIError(e: unknown): AIError {
  if (e instanceof AIError) return e;
  if (e instanceof DOMException && e.name === 'AbortError') return new AIError('cancelled');
  const err = e as { code?: unknown; message?: unknown } | null;
  const code = typeof err?.code === 'string' ? err.code : 'unknown';
  return new AIError(code, typeof err?.message === 'string' ? err.message : code);
}

export function hasClaudeRuntime(): boolean {
  return typeof window !== 'undefined' && !!window.claude && typeof window.claude.use === 'function';
}

export class ClaudeAI implements InterviewAI {
  private sample: Promise<Sample> | null = null;

  /** use() có thể mất vài giây; chỉ gọi khi người dùng bấm. null/undefined nghĩa là không dùng được. */
  private getSample(): Promise<Sample> {
    this.sample ??= (async () => {
      if (!hasClaudeRuntime()) throw new AIError('not_declared', 'Trang không chạy trong Claude.');
      const s = (await window.claude!.use('sample')) as Sample | null | undefined;
      if (!s) throw new AIError('sampling_disabled', 'Tài khoản này không gọi được Claude trong artifact.');
      return s;
    })().catch((e) => {
      this.sample = null;
      throw toAIError(e);
    });
    return this.sample;
  }

  async nextTurn(input: TurnInput, signal: AbortSignal): Promise<TurnResponse> {
    try {
      const sample = await this.getSample();
      const raw = await sample.json(buildTurnPrompt(turnTpl, input), { cache: false, signal });
      return validateTurn(raw, input.allowedActions);
    } catch (e) {
      throw toAIError(e);
    }
  }

  async score(input: ScoreInput, signal: AbortSignal): Promise<ScoreResponse> {
    try {
      const sample = await this.getSample();
      const raw = await sample.json(buildScorePrompt(scoreTpl, input), { cache: false, signal });
      return validateScore(raw, input.questions.map((q) => q.no));
    } catch (e) {
      throw toAIError(e);
    }
  }

  async referenceAnswers(input: ReferenceInput, signal: AbortSignal): Promise<ReferenceResponse> {
    try {
      const sample = await this.getSample();
      const raw = await sample.json(buildReferencePrompt(input), { cache: false, signal });
      return validateReference(raw, input.questions.map((q) => q.no));
    } catch (e) {
      throw toAIError(e);
    }
  }
}

/** Tải file qua capability downloads. Trả false nếu không có hoặc người dùng từ chối. */
export async function saveViaClaude(filename: string, data: string): Promise<boolean> {
  try {
    if (!hasClaudeRuntime()) return false;
    const d = (await window.claude!.use('downloads')) as Downloads | null | undefined;
    if (!d) return false;
    await d.save({ filename, data });
    return true;
  } catch {
    return false;
  }
}
