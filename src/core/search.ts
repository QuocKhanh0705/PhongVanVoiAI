// Tìm ghi chú không cần gõ dấu (B1-03): khớp mọi từ trong keyword (kể cả đồng nghĩa), câu hỏi, đáp án.
import { fold } from './text';
import type { Difficulty, Keyword, Mastery, Note, Story } from './schemas';

export interface NoteFilter {
  query: string;
  role: string;
  difficulty: Difficulty | '';
  mastery: Mastery | '';
}

export const EMPTY_FILTER: NoteFilter = { query: '', role: '', difficulty: '', mastery: '' };

export interface IndexedNote {
  note: Note;
  haystack: string;
}

export function buildNoteIndex(notes: readonly Note[], keywords: readonly Keyword[]): IndexedNote[] {
  const byId = new Map(keywords.map((k) => [k.id, k]));
  return notes.map((note) => {
    const kws = note.keywordIds.flatMap((id) => {
      const k = byId.get(id);
      return k ? [k.name, ...k.aliases] : [];
    });
    return { note, haystack: fold([...kws, note.question, note.answer].join('\n')) };
  });
}

export function filterNotes(index: readonly IndexedNote[], f: NoteFilter): Note[] {
  const terms = fold(f.query).split(' ').filter(Boolean);
  const role = fold(f.role);
  return index
    .filter(({ note, haystack }) =>
      (!role || fold(note.role) === role) &&
      (!f.difficulty || note.difficulty === f.difficulty) &&
      (!f.mastery || note.mastery === f.mastery) &&
      terms.every((t) => haystack.includes(t)),
    )
    .map((x) => x.note);
}

/** Ghi chú có câu hỏi giống hệt sau chuẩn hóa (B1-07). */
export function findDuplicateQuestion(question: string, notes: readonly Note[], exceptId?: string): Note | null {
  const q = fold(question).replace(/[\s\p{P}]+/gu, ' ').trim();
  if (!q) return null;
  return notes.find((n) => n.id !== exceptId && fold(n.question).replace(/[\s\p{P}]+/gu, ' ').trim() === q) ?? null;
}

// ---------- Kho chuyện STAR ----------

export interface IndexedStory {
  story: Story;
  haystack: string;
}

export function buildStoryIndex(stories: readonly Story[], keywords: readonly Keyword[]): IndexedStory[] {
  const byId = new Map(keywords.map((k) => [k.id, k]));
  return stories.map((story) => {
    const kws = story.keywordIds.flatMap((id) => {
      const k = byId.get(id);
      return k ? [k.name, ...k.aliases] : [];
    });
    return { story, haystack: fold([...kws, story.title, story.situation, story.task, story.action, story.result].join('\n')) };
  });
}

/** Tìm không dấu trên tiêu đề, bốn phần STAR và keyword (kể cả tên đồng nghĩa). Mới sửa trước. */
export function filterStories(index: readonly IndexedStory[], query: string): Story[] {
  const terms = fold(query).split(' ').filter(Boolean);
  return index
    .filter(({ haystack }) => terms.every((t) => haystack.includes(t)))
    .map((x) => x.story)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
