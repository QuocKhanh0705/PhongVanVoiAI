# 05. Kế hoạch làm việc

Làm theo thứ tự. Một việc chỉ xong khi đạt mọi điều kiện của nó và `npm run check` qua. Tick vào ô khi xong.

## Bản 1: dùng được trọn vòng

- [x] **T00. Khởi động.** Đọc hết tài liệu. Chạy `node --test reference/core.test.mjs`. Tạo `PROGRESS.md` ghi cách hiểu, giả định và mâu thuẫn tìm thấy.
  - Xong khi: test tham chiếu qua hết.
- [x] **T01. Khung dự án.** Vite, React, TypeScript, lint, Vitest, Playwright, cấu trúc thư mục, các lệnh trong `AGENTS.md`, `.gitignore`.
  - Xong khi: mọi lệnh chạy được; `git check-ignore interview_a.md` trúng, còn `fixtures/interview_chat_mode.md` thì không.
- [x] **T02. Lõi nghiệp vụ.** Chuyển `reference/core.mjs` sang `src/core/`, thêm schema zod cho mọi cấu trúc ở `docs/02-du-lieu.md`.
  - Xong khi: toàn bộ test tham chiếu được chuyển sang Vitest và qua; `src/core` không import React hay DOM.
- [x] **T03. Lưu trữ.** Dexie với các bảng ở mục 5, lớp truy cập dữ liệu, sao lưu và nhập (B1-06).
  - Xong khi: test xuất rồi nhập vào database trống cho dữ liệu y hệt; file sao lưu hỏng không làm thay đổi gì; ba cách xử lý trùng đều có test.
- [x] **T04. Khung giao diện.** Màu, sáng tối, điều hướng, thành phần chung: nút, ô nhập, nhãn keyword, thẻ, ngăn bên, hộp thoại, thông báo có Hoàn tác.
  - Yêu cầu: C-01 đến C-04.
  - Xong khi: axe không báo lỗi ở hai chế độ; ở 360 px không cuộn ngang; tải lại ở chế độ tối không nháy trắng.
- [x] **T05. Ghi chú.** B1-01 đến B1-05.
  - Xong khi: e2e thêm, sửa, tìm không dấu, xóa rồi hoàn tác; gộp keyword chuyển đủ liên kết; tìm trong 1.000 ghi chú dưới 0,3 giây.
- [x] **T06. Quét JD.** B2-01 đến B2-08.
  - Xong khi: e2e dùng `jd-result.sample.json` với một ghi chú "regression testing" cho ra 1 đã có, 2 chưa có; lưu một gợi ý thì keyword chuyển nhóm ngay; "Java" không khớp "JavaScript"; JSON sai giữ nguyên nội dung đã dán.
- [x] **T07. Nạp phiên và lịch sử.** B3-01 đến B3-03, B3-11, B3-12.
  - Xong khi: nạp cùng lúc ba file trong `fixtures/` thì hai file vào, một file báo lỗi đúng chỗ; nạp lại thì hỏi trùng; file chứa `<img src=x onerror=...>` trong hội thoại không chạy mã.
- [x] **T08. Dashboard.** B3-04 đến B3-10.
  - Xong khi: số trên màn hình khớp số tính tay từ fixtures; lọc đổi mọi khu vực; đổi sáng tối thì biểu đồ đổi màu; 100 phiên vẽ dưới 1 giây; nút Tạo ghi chú điền sẵn đúng.
- [x] **T09. Bắt đầu phỏng vấn trong khung chat.** B3-13 với `chat-interview.txt` và `chat-score.txt`.
  - Xong khi: prompt sao chép ra không còn dấu `{{`; `interview_chat_mode.md` dán vào thì nạp được.
- [x] **T10. Phần A, máy trạng thái và AI giả.** Mục 3, 4, 5, 8 của `docs/04-phan-a.md`.
  - Xong khi: test đủ các nhánh: hết câu, dừng giữa chừng, dừng khi chưa trả lời, bỏ qua câu chính, bỏ qua câu phụ, quá 2 câu phụ, AI trả hành động không cho phép, 70% keyword với 5, 10, 15 câu.
- [x] **T11. Phần A, giao diện.** A-01 đến A-10.
  - Xong khi: e2e với AI giả đi từ thiết lập đến file `.md`, và file đó nạp được vào web; lỗi giữa chừng không mất câu trả lời; tải lại trang thì tiếp tục được phiên.
- [x] **T12. Build Phần A.** `artifact/interview.html` và `artifact/HUONG-DAN-DANG.md`.
  - Xong khi: một file dưới 150 KB, không minify, không có `http` trong thẻ `src` hay `href`, không chứa `MockAI`; mở ngoài Claude thì vào chế độ sao chép prompt.
- [ ] **T13. Đưa lên GitHub Pages.** Workflow chạy `check` và `build`, rồi deploy bằng các action chính thức `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`. Quyền tối thiểu: `contents: read`, `pages: write`, `id-token: write`. `base` của Vite dùng đường dẫn tương đối để fork đổi tên repo vẫn chạy.
  - Xong khi: trang mở được dưới đường dẫn con bằng `vite preview` hoặc máy chủ tĩnh; sau khi người dùng bật Pages thì trang thật mở được.
- [x] **T14. README và rà soát bản 1.** README gồm: app làm gì, ảnh màn hình, chạy trên máy, fork và bật Pages, đăng artifact, sao lưu, giới hạn, chi phí 0 đồng.
  - Xong khi: e2e trọn vòng qua: phỏng vấn bằng AI giả, nạp file, thấy keyword yếu, tạo ghi chú, quét JD, thấy keyword trong nhóm Đã có. Báo cáo ngắn cho người dùng rồi làm tiếp bản 2.

## Bản 2: ôn có định hướng

- [x] **T20. Thẻ ghi nhớ.** R-01 và B1-07.
  - Xong khi: mọi dòng trong bảng lịch ôn có test; qua nửa đêm và đổi múi giờ không lệch ngày.
- [x] **T21. Đếm ngược và việc hôm nay.** B2-09, R-02.
  - Xong khi: test với còn 0, 1, 2, 10 ngày và đã qua ngày.
- [x] **T22. Luyện điểm yếu và đáp án tham khảo.** B3-14, A-11, A-12.
  - Xong khi: keyword sao chép dán thẳng được vào Phần A; đổi phong cách không đổi prompt chấm điểm.
- [x] **T23. Kho chuyện STAR.** R-03.
  - Xong khi: tìm thấy trong Ghi chú, có trong sao lưu; file sao lưu của bản 1 vẫn nhập được.

## Bản 3: sát phỏng vấn thật

- [x] **T30. Giọng nói.** A-13. Dùng `SpeechRecognition` hoặc `webkitSpeechRecognition`. Trong artifact phải khai báo thêm capability `speech`; cập nhật hướng dẫn đăng.
  - Xong khi: trình duyệt không hỗ trợ thì không thấy nút; từ chối quyền micro thì vẫn gõ được bình thường.
- [x] **T31. So CV với JD.** B2-10.
  - Xong khi: CV không xuất hiện trong IndexedDB, `localStorage` hay file sao lưu.
- [x] **T32. Bộ câu hỏi mẫu.** R-04.
  - Xong khi: mỗi câu đạt schema ghi chú, không trùng câu; PROGRESS ghi rõ nội dung do agent soạn, cần người dùng đọc lại.

## Nghiệm thu cuối

Điền bằng chứng: tên test, lệnh, hoặc "chưa kiểm" kèm lý do.

| Kiểm tra | Bằng chứng |
| --- | --- |
| `npm run check`, `npm run e2e`, `npm run build`, `npm run build:interview` đều qua | Chạy ngày 23/12/2026: `npm run check` gồm tsc, eslint, 162 unit test và kiểm giấy phép, qua hết; `npm run e2e` 65 qua (Chromium); `npm run e2e:browsers` 75 qua, 1 bỏ qua có lý do (Firefox, WebKit); `npm run build` qua; `npm run build:interview` qua, 114 KB, `git diff` không đổi |
| Mọi mã yêu cầu trong `01-yeu-cau.md` có ít nhất một test hoặc bước kiểm tay | Bảng "Mã yêu cầu → kiểm tra" trong `PROGRESS.md`, mục Nghiệm thu cuối. C-02 kiểm tay bằng ảnh trong `screenshots/` |
| Dùng web 5 phút với tab Network mở: không có request ra tên miền khác | Tự động: `full-loop.spec.ts` (sáng 1280, tối 360) và `keyboard.spec.ts` bắt mọi request, chỉ có localhost; `pages.spec.ts` chạy bản build. Dùng tay 5 phút trên trang thật: chưa kiểm, cần trang Pages của người dùng |
| Tìm trong mã nguồn: không có `api_key`, `apiKey`, `sk-`, SDK của nhà cung cấp AI | `git grep -nIE "api_key|apiKey|sk-[A-Za-z0-9]"` trên `src`, `interview`, `artifact`, `package.json`, `package-lock.json`: không có (chỉ có "risk-based", không phải khóa). Không có gói `openai`, `@anthropic-ai`, `@google/generative-ai` |
| Mọi thư viện có giấy phép được phép | `node scripts/check-licenses.mjs`, chạy trong `npm run check`: 16 gói vào app (MIT 14, Apache-2.0 1, DOMPurify "(MPL-2.0 OR Apache-2.0)" dùng theo Apache-2.0) và 176 gói công cụ đều được phép |
| Trọn vòng chạy được ở chế độ sáng, tối và màn hình 360 px | `full-loop.spec.ts`: 2 biến thể, sáng 1280 px và tối 360 px, đều qua, không cuộn ngang; axe không lỗi trong các spec giao diện |
| Làm được trọn vòng chỉ bằng bàn phím | `keyboard.spec.ts`: phỏng vấn (bỏ qua câu 1, trả lời câu 2, dừng, tải file), dán vào web, Tạo ghi chú, Quét JD, chỉ dùng Tab, Enter, Space, qua |
| Artifact thật chạy trong tài khoản Claude Free của người dùng | Chưa kiểm: cần người dùng đăng `artifact/interview.html` theo `artifact/HUONG-DAN-DANG.md`. Trên máy: `artifact.spec.ts` qua (chế độ sao chép prompt khi mở ngoài Claude) |
| Phỏng vấn trong ChatGPT Free, xuất file, nạp vào web | Chưa kiểm với ChatGPT thật (cần tài khoản người dùng). Trên máy: `chat-mode.spec.ts` dùng prompt `chat-interview.txt`, `chat-score.txt` và nạp `fixtures/interview_chat_mode.md`, qua |
| Trang GitHub Pages thật mở được và giữ dữ liệu sau khi tải lại | Chưa kiểm: cần người dùng push và bật Pages. Trên máy: `pages.spec.ts` mở bản build dưới đường dẫn con, giữ dữ liệu sau khi tải lại, qua |
