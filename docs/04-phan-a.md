# 04. Phần A: Phòng phỏng vấn trong Claude artifact

## 1. Môi trường chạy

- Một file `artifact/interview.html`. CSS và JS nằm hết bên trong. Không tải gì từ mạng, vì artifact chặn.
- Không minify và giữ dưới 150 KB. Người dùng sẽ nhờ Claude đăng file này, và Claude cần đọc hết file trước khi đăng.
- Artifact phải khai báo hai khả năng: `sample` (gọi Claude) và `downloads` (tải file).
- AI chạy bằng tài khoản Claude của người đang mở, tính vào hạn mức của gói họ dùng. Không có khóa API.
- Trang hỗ trợ của Claude ghi artifact có ở gói Free, nhưng không nói riêng gói nào được gọi Claude bên trong artifact. Vì vậy cách phỏng vấn trong khung chat (B3-13) là bắt buộc, không phải phần phụ.

## 2. API được dùng

Thông tin này lấy ngày 2026-12-22, runtime contract 0.2.111. Nếu artifact báo lỗi khác, nhờ Claude trong tài khoản người dùng tra lại tài liệu `sample` và `downloads`.

```ts
const sample = await window.claude?.use('sample');       // null hoặc undefined: không dùng được
const data = await sample.json(prompt, { cache: false, signal }); // trả về JSON đã parse, chưa kiểm tra
const downloads = await window.claude?.use('downloads'); // có thể null
await downloads.save({ filename, data: markdown });      // người dùng có thể từ chối, nên phải bắt lỗi
```

- `use()` có thể mất vài giây hoặc lâu hơn. Vẽ giao diện ngay, không chờ.
- Mỗi lần gọi không nhớ lần trước. Phải gửi đủ luật và lịch sử.
- Chỉ gọi khi người dùng bấm. Lần đầu Claude sẽ hỏi quyền.
- Một câu trả lời có thể mất 5-60 giây. Hiện trạng thái chờ và cho hủy bằng `AbortController` mới cho mỗi lần gọi.
- Không đặt `modelTier: 'quick'`. Để mặc định.
- Dữ liệu trả về phải qua zod và hiện bằng `textContent`.

Xử lý theo `error.code`:

| Mã | Làm gì |
| --- | --- |
| `cancelled` | Im lặng, trở về trạng thái trước |
| `rate_limited` | Báo hết lượt, giữ phiên, nút Thử lại |
| `not_granted`, `sampling_disabled`, `not_declared`, `capability_disabled`, `capability_removed` | Chuyển sang chế độ khung chat (mục 6) |
| `session_expired` | Báo đăng nhập lại, giữ phiên |
| `invalid_json`, `upstream_error`, `empty_completion`, mã lạ | "Claude chưa trả lời được", nút Thử lại |
| `refused` | Báo câu này không xử lý được, cho sửa câu trả lời hoặc bỏ qua |

Không bao giờ tự gọi lại trong vòng lặp.

## 3. Trạng thái

```text
setup -> asking -> waiting_answer -> asking -> ... -> scoring -> report
asking hoặc scoring lỗi -> error (giữ nguyên dữ liệu) -> Thử lại quay về bước vừa lỗi
```

Viết thành reducer thuần trong `src/core/interviewMachine.ts`, test không cần DOM hay AI. App quyết định, AI chỉ soạn câu:

- App đếm số câu chính và câu phụ.
- App gửi `allowedActions`. Đủ 2 câu phụ, hoặc vừa bỏ qua, thì chỉ còn `next_question`.
- Ở câu chính cuối cùng, `allowedActions` là `follow_up` và `finish`. Đủ 2 câu phụ hoặc bỏ qua thì không gọi AI nữa mà chuyển thẳng sang chấm.
- AI trả hành động ngoài danh sách thì coi như lỗi `invalid_json`.
- Có keyword ưu tiên: `ceil(0,7 × số câu)` câu đầu lấy `targetKeyword` lần lượt từ danh sách, hết thì quay vòng. Các câu sau `targetKeyword` rỗng.

Tính giờ từ lúc câu hỏi hiện xong đến lúc bấm gửi, tạm dừng khi `document.hidden`. Số từ và từ rào đón tính bằng `countWords`, `countHedges`.

## 4. Lượt phỏng vấn

Dùng `prompts/artifact-turn.txt`. Kết quả mong đợi:

```json
{ "action": "next_question", "message": "Lời nói hiện cho ứng viên", "question": "Câu hỏi chính, ngắn gọn", "keywords": ["regression testing"] }
```

- `action`: `next_question`, `follow_up` hoặc `finish`.
- `question` và `keywords` (1-3) chỉ bắt buộc với `next_question`.
- Lần gọi đầu gửi lịch sử rỗng, `allowedActions` là `next_question`.
- Lịch sử gửi đi chỉ gồm người nói và nội dung. Mỗi câu trả lời giới hạn 6.000 ký tự ở ô nhập.

## 5. Chấm điểm

Dùng `prompts/artifact-score.txt`. Chia tối đa 5 câu một lần gọi, để câu trả lời của AI không bị cắt. Chỉ gửi câu `answered`; câu `skipped` do app tự ghi 0 điểm, `toReview` là "Ôn lại: " cộng các keyword.

```json
{
  "results": [{ "no": 1, "scores": { "knowledge": 4, "depth": 3, "clarity": 4, "relevance": 5, "confidence": 4 }, "toReview": "", "referenceAnswer": "" }],
  "strengths": [{ "no": 1, "text": "Phân biệt đúng regression và retest" }],
  "weaknesses": []
}
```

- Kiểm tra: đủ mọi `no` đã gửi, không thừa, điểm nguyên 1-5. Sai thì báo lỗi và cho thử lại đúng nhóm đó, giữ nhóm đã chấm.
- App ghép thành chuỗi `"Phân biệt đúng regression và retest (câu 1)"`, bỏ nhận xét có `no` không tồn tại.
- `referenceAnswer` chỉ lưu và hiện từ bản 2, khi điểm câu dưới 60.
- Tính điểm, tạo `SessionData`, rồi gọi `buildMarkdown`.

## 6. Khi không gọi được AI

`sample` là `null` hoặc bị từ chối thì trang vẫn hữu ích: hiện hai nút Sao chép prompt phỏng vấn (`chat-interview.txt`) và Sao chép prompt chấm điểm (`chat-score.txt`), đã điền theo form, kèm hướng dẫn dán vào khung chat Claude hoặc ChatGPT. Nếu phiên đang dở, cho sao chép luôn lịch sử để chấm trong khung chat.

Giữ phiên khi tải lại trang: lưu trạng thái vào `localStorage` sau mỗi lượt, bọc `try/catch` vì có thể bị chặn. Có phiên dở thì hỏi Tiếp tục hay Bỏ.

### Điền prompt

Các chỗ `{{...}}` do một hàm dùng chung điền; còn sót chỗ nào thì báo lỗi. Chỉ quét mẫu gốc một lần, để chữ người dùng nhập có chứa `{{` không bị thay tiếp.

| Biến | Giá trị |
| --- | --- |
| `languageName`, `languageCode` | "tiếng Việt", `vi` hoặc "English", `en` |
| `style` | Bản 1 luôn là "thân thiện, chuyên nghiệp". Bản 2 thêm "nghiêm khắc, ít lời, đòi hỏi chính xác" và "hỏi dồn, thường xuyên đào sâu lý do và tình huống xấu" |
| `keywords`, `targetKeyword`, `askedKeywords`, `existingKeywords` | Danh sách, hoặc "(không có)" khi rỗng |
| `allowedActions` | Ví dụ `follow_up, next_question` |
| `historyJson` | `[{"speaker":"interviewer","text":"..."}]` |
| `questionsJson` | `[{"no":1,"question":"...","dialogue":[{"speaker":"...","text":"..."}]}]` |

Trong `chat-score.txt`, `industry` và `role` nằm trong chuỗi JSON nên phải escape theo JSON.

## 7. Đăng artifact

Agent tạo `artifact/HUONG-DAN-DANG.md` với các bước sau, viết cho người không biết lập trình:

1. Trong claude.ai, mở Settings, Capabilities, bật Create and edit files.
2. Mở chat mới, đính kèm `artifact/interview.html`.
3. Gửi: "Hãy đăng file HTML này thành artifact, giữ nguyên toàn bộ mã. Khai báo hai capability: sample và downloads. Để riêng tư."
4. Mở artifact, bấm Bắt đầu, cho phép dùng Claude khi được hỏi.
5. Chép link artifact vào Cài đặt của web.
6. Nếu không gọi được Claude, dùng nút Bắt đầu phỏng vấn trên web và chọn cách phỏng vấn trong khung chat.

## 8. AI giả để phát triển và test

- `interview/src/ai.ts` có interface `InterviewAI { nextTurn(input, signal); score(input, signal) }`, với hai bản: `ClaudeAI` và `MockAI`.
- `MockAI` trả lời theo kịch bản cố định và giả lập được `rate_limited`, JSON sai, từ chối quyền.
- Chỉ dùng `MockAI` khi `import.meta.env.DEV` hoặc build test. Bản `artifact/interview.html` không được chứa nó.
- Test không gọi AI thật.
