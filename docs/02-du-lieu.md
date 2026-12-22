# 02. Dữ liệu và quy tắc tính

Hành vi chuẩn nằm trong `reference/core.mjs`, có test ở `reference/core.test.mjs`. Tài liệu này giải thích lý do và phần chưa có trong mã.

## 1. Dữ liệu một phiên

```ts
type Level = 'Intern' | 'Fresher' | 'Junior' | 'Middle' | 'Senior';
type Scores = { knowledge: number; depth: number; clarity: number; relevance: number; confidence: number }; // số nguyên 1-5

interface SessionData {
  schemaVersion: '1.0';
  sessionId: string | null;      // null khi phỏng vấn trong khung chat
  industry: string;
  role: string;
  level: Level;
  language: 'vi' | 'en';
  aiTool: string;                // 'Claude', 'ChatGPT', ...
  startedAt: string | null;      // ISO 8601 có múi giờ
  endedAt: string | null;
  endReason: 'completed' | 'user_stopped';
  plannedQuestions: number;
  overallScore: number;
  strengths: string[];
  weaknesses: string[];
  questions: QuestionResult[];   // ít nhất 1
}

interface QuestionResult {
  no: number;                    // từ 1
  question: string;              // câu chính, không gồm câu phụ
  keywords: string[];            // 1-3
  status: 'answered' | 'skipped';
  scores: Scores | null;         // null khi skipped
  score: number;                 // 0-100, 0 khi skipped
  wordCount: number | null;      // tổng số từ của câu trả lời chính và phụ
  responseSeconds: number | null;// tổng thời gian trả lời câu chính và phụ
  hedgeCount: number | null;
  toReview: string;              // rỗng nếu không có gì cần ôn
  referenceAnswer?: string;      // bản 2
}
```

Khi đọc, bỏ qua trường lạ. Thêm trường tùy chọn thì tăng số phụ (1.1); đổi nghĩa hoặc xóa trường thì tăng số chính (2.0) và viết phần chuyển đổi.

Phần A đặt `sessionId` = `startedAt` + `-` + vị trí viết thường, bỏ dấu, thay ký tự ngoài `a-z0-9` bằng `-`.

## 2. File .md

- Tên: `interview_<vị trí bỏ dấu>_<YYYY-MM-DD>_<HHmm>.md`, theo giờ địa phương.
- Cấu trúc: đúng như `buildMarkdown` tạo ra. Xem `fixtures/interview_tester_2026-12-22_2030.md`.
- Phần trên cho người đọc. Dashboard chỉ lấy số từ khối JSON cuối file.
- Mỗi dòng hội thoại bắt đầu bằng `> `, để nội dung người dùng gõ không bị nhầm với khối dữ liệu.

## 3. Đọc file

Theo `parseMarkdown`, rồi kiểm tra đầy đủ bằng zod. Thứ tự tìm dữ liệu:

1. Khối ```` ```json ```` cuối cùng có `schemaVersion`.
2. Không có thì tìm đối tượng JSON chứa `schemaVersion`, cho trường hợp chép từ khung chat bị mất dấu khối mã.

Luôn tính lại `score` và `overallScore`. Nếu khác số trong file, hiện dòng "Điểm đã được tính lại" ở chi tiết phiên, không coi là lỗi.

| Mã lỗi | Câu hiện cho người dùng |
| --- | --- |
| `NO_DATA` | Không tìm thấy dữ liệu phỏng vấn trong file này. Hãy dùng file do phòng phỏng vấn xuất ra. |
| `UNSUPPORTED_VERSION` | File được tạo bởi phiên bản mới hơn. Hãy cập nhật web rồi nạp lại. |
| `INVALID` | Dữ liệu chưa đúng: (chi tiết). Hãy nhờ AI xuất lại file. |

File quá 5 MB thì từ chối. Khi `sessionId` là `null`: đặt id = `chat-` + 16 ký tự đầu của SHA-256 của khối JSON, và hỏi ngày phỏng vấn. Dán cùng nội dung hai lần sẽ ra cùng id, nên vẫn chống trùng được.

## 4. Tính điểm

- Điểm câu = tổng (điểm tiêu chí × trọng số) × 20. Trọng số: kiến thức 35%, chiều sâu 20%, rõ ràng 20%, đúng trọng tâm 15%, tự tin 10%.
- Tính bằng trọng số nguyên rồi chia 5, vì 0.35 và 0.15 gây sai số khi làm tròn.
- Điểm phiên = trung bình điểm các câu, câu bỏ qua tính 0, làm tròn.
- Radar chỉ tính câu đã trả lời.
- Điểm keyword = trung bình 3 câu gần nhất có keyword đó, kể cả câu bỏ qua. Dưới 60 là cần nắm lại, dưới 40 là ôn gấp.
- "Tự tin" chỉ đánh giá cách viết. Nơi nào hiện con số này cũng phải ghi "đo qua cách viết".

Mức 1 và mức 5 của từng tiêu chí nằm trong `prompts/artifact-score.txt`.

## 5. Bảng trong IndexedDB

```ts
interface Keyword { id: string; name: string; normalized: string; aliases: string[]; aliasesNormalized: string[] }

interface Note {
  id: string; question: string; answer: string; keywordIds: string[];
  industry: string; role: string;
  difficulty: 'basic' | 'medium' | 'advanced';           // Cơ bản, Trung bình, Nâng cao
  mastery: 'new' | 'learning' | 'mastered';              // Chưa nhớ, Đang ôn, Đã nắm
  source?: string; privateNote?: string;
  srsStep: number; dueDate: string | null; lastReviewedAt: string | null;
  createdAt: string; updatedAt: string;
}

interface Job {
  id: string; company: string; role: string; level: string; content: string; scannedAt: string;
  interviewDate: string | null;                          // YYYY-MM-DD, bản 2
  keywords: { keywordId: string; importance: 'must' | 'nice' }[];
  suggestions: { id: string; keywordId: string; question: string; answer: string; difficulty: Note['difficulty']; savedNoteId: string | null }[];
}

interface StoredSession { sessionId: string; date: string; data: SessionData; rawMarkdown: string; importedAt: string; isSample: boolean }

interface Story { id: string; title: string; situation: string; task: string; action: string; result: string; keywordIds: string[]; updatedAt: string }

interface Settings { id: 'app'; theme: 'system' | 'light' | 'dark'; artifactUrl: string; lastBackupAt: string | null; lastChangeAt: string | null }
```

Quy tắc:

- `StoredSession.date` = `startedAt`, hoặc ngày người dùng nhập.
- Một chuỗi đã chuẩn hóa chỉ thuộc một keyword, dù là tên chính hay tên đồng nghĩa. Vi phạm thì gợi ý gộp.
- Keyword trong phiên lưu theo tên gốc, chỉ quy đổi khi hiển thị. Nhờ vậy thêm tên đồng nghĩa sau này vẫn có tác dụng với phiên cũ.
- Xóa ghi chú không xóa keyword. Keyword không còn ai dùng thì dọn trong Cài đặt.
- Tạo ghi chú kèm keyword mới phải nằm trong một transaction.
- Lưu theme thêm vào `localStorage`, để áp dụng trước khi vẽ trang.

## 6. Lịch ôn thẻ (bản 2)

Các bước cách nhau 1, 3, 7, 14 ngày. Tính theo ngày địa phương.

| Thao tác | `srsStep` | `dueDate` | `mastery` |
| --- | --- | --- | --- |
| Tạo ghi chú | 0 | hôm nay | `new` |
| Nhớ, khi bước là 0, 1, 2, 3 | cộng 1 | hôm nay + 1, 3, 7, 14 | `learning` |
| Nhớ, khi bước là 4 | 4 | `null` | `mastered` |
| Quên | 0 | ngày mai | `new` |
| Tự chọn "Đã nắm" | 4 | `null` | `mastered` |
| Tự chọn "Đang ôn" | 1 | ngày mai | `learning` |
| Tự chọn "Chưa nhớ" | 0 | hôm nay | `new` |

Từ bản 1 đã lưu đủ các trường này, để bản 2 không cần chuyển đổi dữ liệu. Tạo ghi chú với mức khác `new` thì áp dụng dòng "Tự chọn" tương ứng.

## 7. Chia việc theo ngày phỏng vấn (bản 2)

1. `daysLeft` = ngày phỏng vấn trừ hôm nay. Nhỏ hơn 0 thì hiện "Đã qua ngày phỏng vấn".
2. Lấy keyword của JD chưa có ghi chú `mastered`. Xếp: `must` trước, rồi điểm keyword thấp trước, chưa có điểm coi là 0.
3. `studyDays` = max(1, `daysLeft` - 1). Ngày cuối dành để ôn tổng quát.
4. Mỗi ngày = làm tròn lên (số keyword / `studyDays`). Danh sách hôm nay là phần đầu danh sách.
5. Tính lại mỗi lần mở, nên lỡ một ngày thì phần còn lại tự dồn.

## 8. Kết quả quét JD

Mẫu: `fixtures/jd-result.sample.json`.

- `keywords`: 1-40 phần tử, `name` không rỗng, `importance` là `must` hoặc `nice` (thiếu thì coi là `nice`).
- `suggestions`: 0-3 phần tử, có `question`, `answer`, `difficulty`.
- Hai keyword trùng sau chuẩn hóa thì gộp, giữ `must` nếu một trong hai là `must`.
- Đọc theo thứ tự: cả chuỗi, khối mã, rồi đoạn từ `{` đầu tới `}` cuối.

## 9. File sao lưu

Tên `interview-coach-backup_<YYYY-MM-DD>.json`:

```json
{ "app": "interview-coach", "backupVersion": 1, "exportedAt": "ISO", "keywords": [], "notes": [], "jobs": [], "sessions": [], "stories": [], "settings": {} }
```

- Kiểm tra toàn bộ file trước, rồi ghi trong một transaction. Lỗi thì không thay đổi gì.
- Keyword khớp theo tên đã chuẩn hóa, không theo id, rồi đổi `keywordIds` cho đúng.
- Sau khi nhập, hiện số bản ghi thêm mới, thay thế, bỏ qua theo từng loại.
- Không xuất phiên có `isSample`.
