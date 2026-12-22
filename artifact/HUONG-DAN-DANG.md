# Đăng phòng phỏng vấn lên Claude

Phòng phỏng vấn là file `interview.html` trong thư mục này. Bạn đăng nó một lần thành artifact trong tài khoản Claude của bạn. Sau đó, mỗi lần phỏng vấn chỉ cần mở link artifact.

Không mất tiền: artifact dùng lượt miễn phí của tài khoản Claude bạn đang đăng nhập. Hết lượt thì phiên được giữ lại để thử tiếp sau.

## Các bước

1. Vào [claude.ai](https://claude.ai) và đăng nhập. Mở **Settings**, chọn **Capabilities**, bật **Create and edit files**.
2. Mở một chat mới. Bấm nút đính kèm (hình kẹp giấy hoặc dấu +) và chọn file `artifact/interview.html` trong thư mục app.
3. Gửi đúng câu này:

   > Hãy đăng file HTML này thành artifact, giữ nguyên toàn bộ mã. Khai báo ba capability: sample, downloads và speech. Để riêng tư.

   `speech` để trả lời bằng giọng nói (nút **Nói** cạnh ô nhập). Không cần thì bỏ, app vẫn chạy và bạn gõ như thường.

4. Mở artifact vừa tạo. Chọn cấp độ, bấm **Bắt đầu**. Khi Claude hỏi có cho phép artifact dùng Claude không, chọn cho phép.
5. Sao chép link của artifact (bắt đầu bằng `https://claude.ai/`). Mở web Interview Coach, vào **Cài đặt**, dán link vào ô **Link artifact** và lưu. Từ giờ nút **Bắt đầu phỏng vấn** trên web sẽ mở thẳng artifact.
6. Nếu artifact báo không gọi được Claude (tài khoản chưa bật tính năng, hoặc bạn mở file ở ngoài Claude), vẫn phỏng vấn được: trên web bấm **Bắt đầu phỏng vấn**, chọn **Trong khung chat**, rồi làm theo các bước hiện ra.

## Sau mỗi buổi

Cuối buổi, bấm **Tải file .md**. Mở Dashboard trên web, bấm **Nạp file** (hoặc kéo file vào trang) để xem điểm và keyword cần ôn. Nếu không tải được file, bấm **Sao chép nội dung** rồi dùng **Dán nội dung** trên Dashboard.

## Khi có bản mới của file

Làm lại bước 2 và 3 trong chat có artifact cũ, gửi: "Thay artifact bằng file HTML mới này, giữ nguyên toàn bộ mã và ba capability sample, downloads, speech." Link cũ vẫn dùng được nếu Claude cập nhật đúng artifact đó; nếu Claude tạo artifact mới, dán link mới vào Cài đặt của web.

## Lưu ý

- Nút **Nói** dùng tính năng nhận giọng nói có sẵn của trình duyệt. Trình duyệt có thể gửi âm thanh tới nhà cung cấp của nó (ví dụ Google hoặc Apple) để chuyển thành chữ; app báo điều này trước lần đầu. Trình duyệt không hỗ trợ thì không có nút. Từ chối quyền micro thì vẫn gõ bình thường.
- Không dán khóa API vào đâu cả. App không cần và không có chỗ nhập khóa.
- Phiên đang dở được giữ trong trình duyệt. Tải lại trang sẽ thấy nút **Tiếp tục**.
- Câu hỏi, câu trả lời và điểm do AI chấm có thể sai. Đáp án tham khảo luôn ghi "AI soạn, cần kiểm lại."
