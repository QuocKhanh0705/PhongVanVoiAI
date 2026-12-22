# PROGRESS

Nhật ký làm việc của agent. Mỗi việc ghi: đã xong gì, bằng chứng, quyết định tự đưa ra, điều còn vướng.

## T00. Khởi động — xong

**Bằng chứng:** `node --test reference/core.test.mjs` → `tests 9, pass 9, fail 0`.

**Cách hiểu**

- Hai phần độc lập: Phần A (một file HTML chạy trong Claude artifact, gọi AI bằng `window.claude.use('sample')`) và Phần B (web tĩnh trên GitHub Pages, IndexedDB). Hai phần chỉ trao đổi qua file `.md` và chữ sao chép.
- `src/core/` là logic thuần dùng chung: điểm, keyword, đọc/ghi `.md`, điền prompt, máy trạng thái phỏng vấn, lịch ôn, chia việc theo ngày.
- Máy luôn tự tính điểm (`questionScore`, `sessionScore`), không tin số AI cộng.

**Quyết định tự đưa ra**

- Repo git có sẵn ở thư mục `PhongVan` (đã có remote `QuocKhanh0705/PhongVanVoiAI`), còn bộ tài liệu nằm trong thư mục con `interview-coach-kit/`. GitHub Pages chỉ đọc `.github/workflows` ở gốc repo, nên đã chuyển toàn bộ nội dung bộ tài liệu lên gốc repo. `README.md` cũ (một dòng tiêu đề, mã UTF-16) sẽ được thay bằng README thật ở T14.
- `referenceAnswer`: prompt chấm yêu cầu AI soạn khi có tiêu chí ≤ 2, nhưng A-11 và `04` mục 5 chỉ lưu và hiện khi điểm câu < 60. App làm theo `04`: chỉ giữ khi điểm < 60 (bản 2).
- Khi Dừng giữa lúc đang hiện câu phụ chưa trả lời: câu chính đã trả lời nên vẫn tính là `answered` (suy từ A-05, A-06).
- Tên file `.md`: `interview_<slug vị trí>_<YYYY-MM-DD>_<HHmm>.md`, slug dùng cùng hàm với `sessionId` (viết thường, bỏ dấu, ký tự ngoài `a-z0-9` thành `-`), khớp fixture `interview_tester_...`.

**Mâu thuẫn / điểm chưa rõ tìm thấy**

1. `prompts/artifact-score.txt` nói soạn `referenceAnswer` khi có tiêu chí ≤ 2; `04` mục 5 nói chỉ lưu khi điểm câu < 60. Theo thứ tự ưu tiên (`04` trên prompt), dùng < 60.
2. `03` có mục "Ôn tập" bản 2 trong điều hướng; bản 1 ẩn mục này cho tới T20.
3. `02` mục 3 nói "Luôn tính lại score và overallScore", nhưng `parseMarkdown` tham chiếu chỉ kiểm điểm 1-5 và status. Phần còn lại (kiểu trường, độ dài keyword...) kiểm bằng zod sau `parseMarkdown`, lỗi trả mã `INVALID`.
4. `interview_chat_mode.md` không có `startedAt` nên web hỏi ngày (B3-02); id = `chat-` + 16 ký tự đầu SHA-256 của khối JSON (`02` mục 3).

**Còn vướng:** không.
