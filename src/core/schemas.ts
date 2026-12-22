// Schema zod cho mọi cấu trúc ở docs/02-du-lieu.md. Mọi dữ liệu nạp vào hoặc AI trả về đều qua đây.
import { z } from 'zod';

z.config(z.locales.vi());

import { LEVELS } from './levels';

export { LEVELS };
export const levelSchema = z.enum(LEVELS);
export type Level = z.infer<typeof levelSchema>;

const score15 = z.number().int().min(1).max(5);
export const scoresSchema = z.object({
  knowledge: score15,
  depth: score15,
  clarity: score15,
  relevance: score15,
  confidence: score15,
});
export type Scores = z.infer<typeof scoresSchema>;

export const questionStatusSchema = z.enum(['answered', 'skipped']);
export type QuestionStatus = z.infer<typeof questionStatusSchema>;

const nonNegInt = z.number().int().min(0);
const isoWithOffset = z.iso.datetime({ offset: true });

export const questionResultSchema = z
  .object({
    no: z.number().int().min(1),
    question: z.string(),
    keywords: z.array(z.string().trim().min(1)).min(1).max(3),
    status: questionStatusSchema,
    scores: scoresSchema.nullable(),
    score: z.number().int().min(0).max(100),
    wordCount: nonNegInt.nullable(),
    responseSeconds: z.number().min(0).nullable(),
    hedgeCount: nonNegInt.nullable(),
    toReview: z.string(),
    referenceAnswer: z.string().optional(),
  })
  .superRefine((q, ctx) => {
    if (q.status === 'answered' && !q.scores) ctx.addIssue({ code: 'custom', path: ['scores'], message: 'Câu đã trả lời phải có điểm.' });
  });
export type QuestionResult = z.infer<typeof questionResultSchema>;

export const sessionDataSchema = z
  .object({
    schemaVersion: z.string().regex(/^1\.\d+$/),
    sessionId: z.string().min(1).nullable(),
    industry: z.string().trim().min(1),
    role: z.string().trim().min(1),
    level: levelSchema,
    language: z.enum(['vi', 'en']),
    aiTool: z.string(),
    startedAt: isoWithOffset.nullable(),
    endedAt: isoWithOffset.nullable(),
    endReason: z.enum(['completed', 'user_stopped']),
    plannedQuestions: z.number().int().min(1),
    overallScore: z.number().int().min(0).max(100),
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    questions: z.array(questionResultSchema).min(1),
  })
  .superRefine((s, ctx) => {
    const seen = new Set<number>();
    s.questions.forEach((q, i) => {
      if (seen.has(q.no)) ctx.addIssue({ code: 'custom', path: ['questions', i, 'no'], message: `Số câu ${q.no} bị lặp.` });
      seen.add(q.no);
    });
  });
export type SessionData = z.infer<typeof sessionDataSchema>;

export const transcriptEntrySchema = z.object({
  speaker: z.enum(['interviewer', 'candidate']),
  text: z.string(),
});
export type TranscriptEntry = z.infer<typeof transcriptEntrySchema>;

// ---------- IndexedDB (mục 5) ----------

export const difficultySchema = z.enum(['basic', 'medium', 'advanced']);
export type Difficulty = z.infer<typeof difficultySchema>;
export const masterySchema = z.enum(['new', 'learning', 'mastered']);
export type Mastery = z.infer<typeof masterySchema>;

export const DIFFICULTY_LABELS: Record<Difficulty, string> = { basic: 'Cơ bản', medium: 'Trung bình', advanced: 'Nâng cao' };
export const MASTERY_LABELS: Record<Mastery, string> = { new: 'Chưa nhớ', learning: 'Đang ôn', mastered: 'Đã nắm' };

const isoString = z.string().min(1);
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const keywordSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  normalized: z.string().min(1),
  aliases: z.array(z.string()),
  aliasesNormalized: z.array(z.string()),
});
export type Keyword = z.infer<typeof keywordSchema>;

export const noteSchema = z.object({
  id: z.string().min(1),
  question: z.string(),
  answer: z.string(),
  keywordIds: z.array(z.string()),
  industry: z.string(),
  role: z.string(),
  difficulty: difficultySchema,
  mastery: masterySchema,
  source: z.string().optional(),
  privateNote: z.string().optional(),
  srsStep: z.number().int().min(0).max(4),
  dueDate: dateOnly.nullable(),
  lastReviewedAt: isoString.nullable(),
  createdAt: isoString,
  updatedAt: isoString,
});
export type Note = z.infer<typeof noteSchema>;

/** Kiểm tra form ghi chú (B1-01). */
export const noteFormSchema = z.object({
  keywords: z.array(z.string().trim().min(1)).min(1, 'Cần ít nhất 1 keyword.').max(8, 'Tối đa 8 keyword.'),
  question: z.string().trim().min(10, 'Câu hỏi cần ít nhất 10 ký tự.').max(500, 'Câu hỏi tối đa 500 ký tự.'),
  answer: z.string().trim().min(20, 'Đáp án cần ít nhất 20 ký tự.'),
  industry: z.string().trim().min(1, 'Hãy nhập ngành.'),
  role: z.string().trim().min(1, 'Hãy nhập vị trí.'),
  difficulty: difficultySchema,
  mastery: masterySchema,
  source: z.string().optional(),
  privateNote: z.string().optional(),
});
export type NoteForm = z.infer<typeof noteFormSchema>;

export const importanceSchema = z.enum(['must', 'nice']);
export type Importance = z.infer<typeof importanceSchema>;

export const suggestionSchema = z.object({
  id: z.string().min(1),
  keywordId: z.string().min(1),
  question: z.string(),
  answer: z.string(),
  difficulty: difficultySchema,
  savedNoteId: z.string().nullable(),
});
export type Suggestion = z.infer<typeof suggestionSchema>;

export const jobSchema = z.object({
  id: z.string().min(1),
  company: z.string(),
  role: z.string(),
  level: z.string(),
  content: z.string(),
  scannedAt: isoString,
  interviewDate: dateOnly.nullable(),
  keywords: z.array(z.object({ keywordId: z.string().min(1), importance: importanceSchema })),
  suggestions: z.array(suggestionSchema),
});
export type Job = z.infer<typeof jobSchema>;

export const storedSessionSchema = z.object({
  sessionId: z.string().min(1),
  date: isoString,
  data: sessionDataSchema,
  rawMarkdown: z.string(),
  importedAt: isoString,
  isSample: z.boolean(),
});
export type StoredSession = z.infer<typeof storedSessionSchema>;

export const storySchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  situation: z.string(),
  task: z.string(),
  action: z.string(),
  result: z.string(),
  keywordIds: z.array(z.string()),
  updatedAt: isoString,
});
export type Story = z.infer<typeof storySchema>;

/** Form kho chuyện STAR (R-03). */
export const storyFormSchema = z.object({
  title: z.string().trim().min(3, 'Tiêu đề cần ít nhất 3 ký tự.').max(200, 'Tiêu đề tối đa 200 ký tự.'),
  keywords: z.array(z.string().trim().min(1)).max(8, 'Tối đa 8 keyword.'),
  situation: z.string().trim().min(1, 'Hãy kể bối cảnh.').max(4000, 'Tối đa 4000 ký tự.'),
  task: z.string().trim().min(1, 'Hãy nêu nhiệm vụ của bạn.').max(4000, 'Tối đa 4000 ký tự.'),
  action: z.string().trim().min(1, 'Hãy kể bạn đã làm gì.').max(4000, 'Tối đa 4000 ký tự.'),
  result: z.string().trim().min(1, 'Hãy nêu kết quả.').max(4000, 'Tối đa 4000 ký tự.'),
});
export type StoryForm = z.infer<typeof storyFormSchema>;

export const themeSchema = z.enum(['system', 'light', 'dark']);
export type Theme = z.infer<typeof themeSchema>;

export const settingsSchema = z.object({
  id: z.literal('app'),
  theme: themeSchema,
  artifactUrl: z.string(),
  lastBackupAt: isoString.nullable(),
  lastChangeAt: isoString.nullable(),
});
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = { id: 'app', theme: 'system', artifactUrl: '', lastBackupAt: null, lastChangeAt: null };

// ---------- Kết quả quét JD (mục 8) ----------

export const jdResultSchema = z.object({
  company: z.string().catch(''),
  role: z.string().catch(''),
  level: z.string().catch(''),
  keywords: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        importance: importanceSchema.optional().default('nice'),
        isExisting: z.boolean().optional(),
        suggestions: z
          .array(z.object({ question: z.string().trim().min(1), answer: z.string().trim().min(1), difficulty: difficultySchema }))
          .max(3)
          .optional()
          .default([]),
      }),
    )
    .min(1)
    .max(40),
});
export type JdResult = z.infer<typeof jdResultSchema>;

// ---------- File sao lưu (mục 9) ----------

export const backupSchema = z.object({
  app: z.literal('interview-coach'),
  backupVersion: z.literal(1),
  exportedAt: isoString,
  keywords: z.array(keywordSchema),
  notes: z.array(noteSchema),
  jobs: z.array(jobSchema),
  sessions: z.array(storedSessionSchema),
  stories: z.array(storySchema).optional().default([]),
  settings: settingsSchema.partial().optional().default({}),
});
export type Backup = z.infer<typeof backupSchema>;

/** Gộp lỗi zod thành một câu dễ đọc: "questions.0.keywords: ..." */
export function formatZodError(error: z.ZodError, max = 3): string {
  const parts = error.issues.slice(0, max).map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message));
  if (error.issues.length > max) parts.push(`và ${error.issues.length - max} lỗi khác`);
  return parts.join('; ');
}
