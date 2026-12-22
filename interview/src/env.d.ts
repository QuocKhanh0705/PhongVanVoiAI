declare module '@mock' {
  import type { InterviewAI } from './ai';
  export const createMockAI: ((scenario?: string, latencyMs?: number) => InterviewAI) | null;
}
