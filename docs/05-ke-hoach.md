# 05. Kế hoạch làm việc

Làm theo thứ tự. Một việc chỉ xong khi đạt mọi điều kiện của nó và `npm run check` qua. Tick vào ô khi xong.

## Bản 1: dùng được trọn vòng

- [ ] **T00. Khởi động.** Đọc hết tài liệu. Chạy `node --test reference/core.test.mjs`. Tạo `PROGRESS.md` ghi cách hiểu, giả định và mâu thuẫn tìm thấy.
  - Xong khi: test tham chiếu qua hết.
- [ ] **T01. Khung dự án.** Vite, React, TypeScript, lint, Vitest, Playwright, cấu trúc thư mục, các lệnh trong `AGENTS.md`, `.gitignore`.
  - Xong khi: mọi lệnh chạy được; `git check-ignore interview_a.md` trúng, còn `fixtures/interview_chat_mode.md` thì không.
- [ ] **T02. Lõi nghiệp vụ.** Chuyển `reference/core.mjs` sang `src/core/`, thêm schema zod cho mọi cấu trúc ở `docs/02-du-lieu.md`.
  - Xong khi: toàn bộ test tham chiếu được chuyển sang Vitest và qua; `src/core` không import React hay DOM.
- [ ] **T03. Lưu trữ.** Dexie với các bảng ở mục 5, lớp truy cập dữ liệu, sao lưu và nhập (B1-06).
  - Xong khi: test xuất rồi nhập vào database trống cho dữ liệu y hệt; file sao lưu hỏng không làm thay đổi gì; ba cách xử lý trùng đều có test.
- [ ] **T04. Khung giao diện.** Màu, sáng tối, điều hướng, thành phần chung: nút, ô nhập, nhãn keyword, thẻ, ngăn bên, hộp thoại, thông báo có Hoàn tác.
  - Yêu cầu: C-01 đến C-04.
  - Xong khi: axe không báo lỗi ở hai chế độ; ở 360 px không cuộn ngang; tải lại ở chế độ tối không nháy trắng.
- [ ] **T05. Ghi chú.** B1-01 đến B1-05.
  - Xong khi: e2e thêm, sửa, tìm không dấu, xóa rồi hoàn tác; gộp keyword chuyển đủ liên kết; tìm trong 1.000 ghi chú dưới 0,3 giây.
- [ ] **T06. Quét JD.** B2-01 đến B2-08.
  - Xong khi: e2e dùng `jd-result.sample.json` với một ghi chú "regression testing" cho ra 1 đã có, 2 chưa có; lưu một gợi ý thì keyword chuyển nhóm ngay; "Java" không khớp "JavaScript"; JSON sai giữ nguyên nội dung đã dán.
- [ ] **T07. Nạp phiên và lịch sử.** B3-01 đến B3-03, B3-11, B3-12.
  - Xong khi: nạp cùng lúc ba file trong `fixtures/` thì hai file vào, một file báo lỗi đúng chỗ; nạp lại thì hỏi trùng; file chứa `<img src=x onerror=...>` trong hội thoại không chạy mã.
- [ ] **T08. Dashboard.** B3-04 đến B3-10.
  - Xong khi: số trên màn hình khớp số tính tay từ fixtures; lọc đổi mọi khu vực; đổi sáng tối thì biểu đồ đổi màu; 100 phiên vẽ dưới 1 giây; nút Tạo ghi chú điền sẵn đúng.
- [ ] **T09. Bắt đầu phỏng vấn trong khung chat.** B3-13 với `chat-interview.txt` và `chat-score.txt`.
  - Xong khi: prompt sao chép ra không còn dấu `{{`; `interview_chat_mode.md` dán vào thì nạp được.
- [ ] **T10. Phần A, máy trạng thái và AI giả.** Mục 3, 4, 5, 8 của `docs/04-phan-a.md`.
  - Xong khi: test đủ các nhánh: hết câu, dừng giữa chừng, dừng khi chưa trả lời, bỏ qua câu chính, bỏ qua câu phụ, quá 2 câu phụ, AI trả hành động không cho phép, 70% keyword với 5, 10, 15 câu.
- [ ] **T11. Phần A, giao diện.** A-01 đến A-10.
  - Xong khi: e2e với AI giả đi từ thiết lập đến file `.md`, và file đó nạp được vào web; lỗi giữa chừng không mất câu trả lời; tải lại trang thì tiếp tục được phiên.
- [ ] **T12. Build Phần A.** `artifact/interview.html` và `artifact/HUONG-DAN-DANG.md`.
  - Xong khi: một file dưới 150 KB, không minify, không có `http` trong thẻ `src` hay `href`, không chứa `MockAI`; mở ngoài Claude thì vào chế độ sao chép prompt.
- [ ] **T13. Đưa lên GitHub Pages.** Workflow chạy `check` và `build`, rồi deploy bằng các action chính thức `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`. Quyền tối thiểu: `contents: read`, `pages: write`, `id-token: write`. `base` của Vite dùng đường dẫn tương đối để fork đổi tên repo vẫn chạy.
  - Xong khi: trang mở được dưới đường dẫn con bằng `vite preview` hoặc máy chủ tĩnh; sau khi người dùng bật Pages thì trang thật mở được.
- [ ] **T14. README và rà soát bản 1.** README gồm: app làm gì, ảnh màn hình, chạy trên máy, fork và bật Pages, đăng artifact, sao lưu, giới hạn, chi phí 0 đồng.
  - Xong khi: e2e trọn vòng qua: phỏng vấn bằng AI giả, nạp file, thấy keyword yếu, tạo ghi chú, quét JD, thấy keyword trong nhóm Đã có. Báo cáo ngắn cho người dùng rồi làm tiếp bản 2.

## Bản 2: ôn có định hướng

- [ ] **T20. Thẻ ghi nhớ.** R-01 và B1-07.
  - Xong khi: mọi dòng trong bảng lịch ôn có test; qua nửa đêm và đổi múi giờ không lệch ngày.
- [ ] **T21. Đếm ngược và việc hôm nay.** B2-09, R-02.
  - Xong khi: test với còn 0, 1, 2, 10 ngày và đã qua ngày.
- [ ] **T22. Luyện điểm yếu và đáp án tham khảo.** B3-14, A-11, A-12.
  - Xong khi: keyword sao chép dán thẳng được vào Phần A; đổi phong cách không đổi prompt chấm điểm.
- [ ] **T23. Kho chuyện STAR.** R-03.
  - Xong khi: tìm thấy trong Ghi chú, có trong sao lưu; file sao lưu của bản 1 vẫn nhập được.

## Bản 3: sát phỏng vấn thật

- [ ] **T30. Giọng nói.** A-13. Dùng `SpeechRecognition` hoặc `webkitSpeechRecognition`. Trong artifact phải khai báo thêm capability `speech`; cập nhật hướng dẫn đăng.
  - Xong khi: trình duyệt không hỗ trợ thì không thấy nút; từ chối quyền micro thì vẫn gõ được bình thường.
- [ ] **T31. So CV với JD.** B2-10.
  - Xong khi: CV không xuất hiện trong IndexedDB, `localStorage` hay file sao lưu.
- [ ] **T32. Bộ câu hỏi mẫu.** R-04.
  - Xong khi: mỗi câu đạt schema ghi chú, không trùng câu; PROGRESS ghi rõ nội dung do agent soạn, cần người dùng đọc lại.

## Nghiệm thu cuối

Điền bằng chứng: tên test, lệnh, hoặc "chưa kiểm" kèm lý do.

| Kiểm tra | Bằng chứng |
| --- | --- |
| `npm run check`, `npm run e2e`, `npm run build`, `npm run build:interview` đều qua | |
| Mọi mã yêu cầu trong `01-yeu-cau.md` có ít nhất một test hoặc bước kiểm tay | |
| Dùng web 5 phút với tab Network mở: không có request ra tên miền khác | |
| Tìm trong mã nguồn: không có `api_key`, `apiKey`, `sk-`, SDK của nhà cung cấp AI | |
| Mọi thư viện có giấy phép được phép | |
| Trọn vòng chạy được ở chế độ sáng, tối và màn hình 360 px | |
| Làm được trọn vòng chỉ bằng bàn phím | |
| Artifact thật chạy trong tài khoản Claude Free của người dùng | |
| Phỏng vấn trong ChatGPT Free, xuất file, nạp vào web | |
| Trang GitHub Pages thật mở được và giữ dữ liệu sau khi tải lại | |
