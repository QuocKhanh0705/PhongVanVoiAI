# 03. Giao diện

Cảm giác cần đạt: một góc học tập nhiều nắng. Nền kem, điểm nhấn cam đất, bo góc mềm, nhiều khoảng thở.

## Màu

Các cặp chữ và nền dưới đây đều đạt tương phản trên 4,5:1. Đổi màu thì phải tính lại.

| Biến CSS | Sáng | Tối | Dùng cho |
| --- | --- | --- | --- |
| `--bg` | `#FFF8EF` | `#1F1A17` | Nền trang |
| `--surface` | `#FFFFFF` | `#2B2420` | Thẻ, form |
| `--text` | `#3B2A20` | `#F6EBDD` | Chữ |
| `--accent` | `#B8481F` | `#F2A477` | Nút chính, link, keyword, đường biểu đồ |
| `--on-accent` | `#FFFFFF` | `#1F1A17` | Chữ trên nền accent |
| `--good` | `#3F7345` | `#9CCB9F` | Tốt, Đã nắm |
| `--review` | `#B3372F` | `#F08C82` | Cần nắm lại, lỗi |

- Đặt biến ở `:root`, ghi đè ở `:root[data-theme='dark']`. Một đoạn script nhỏ trong `<head>` đặt `data-theme` trước khi trang vẽ.
- Viền và chữ phụ pha từ `--text` bằng `color-mix`. Chữ phụ vẫn phải đạt 4,5:1.
- Chart.js đọc màu từ biến CSS và vẽ lại khi đổi chế độ.
- Phần A dùng cùng bảng màu.

## Chữ và khoảng cách

- Font: `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`.
- Chữ thường 16 px, dòng 1,6. Tiêu đề trang 28 px, tiêu đề thẻ 18 px. Không nhỏ hơn 13 px.
- Khoảng cách theo bội số 4 px. Thẻ bo 16 px, nút và ô nhập bo 10 px.
- Vùng bấm tối thiểu 44 × 44 px trên điện thoại. Luôn thấy rõ viền khi focus bằng bàn phím.
- Chuyển động dưới 200 ms, tắt khi có `prefers-reduced-motion`.

## Điều hướng

Màn hình rộng: thanh bên trái. Dưới 768 px: thanh dưới cùng.

| Mục | Đường dẫn | Bản |
| --- | --- | --- |
| Dashboard | `#/` | 1 |
| Ghi chú | `#/notes` | 1 |
| Quét JD | `#/jobs`, `#/jobs/:id` | 1 |
| Ôn tập | `#/review` | 2 |
| Cài đặt | `#/settings` | 1 |

Chi tiết phiên ở `#/sessions/:id`. Kho chuyện STAR là một tab trong Ghi chú.

## Màn hình web

**Dashboard**, từ trên xuống:

1. Tiêu đề, nút Bắt đầu phỏng vấn (chính), nút Nạp file.
2. Bộ lọc: vị trí, cấp độ, thời gian (30 ngày, 90 ngày, tất cả).
3. Ba con số: điểm gần nhất kèm chênh lệch, số phiên, số keyword cần nắm lại.
4. **Kiến thức cần nắm lại**: khu vực nổi bật nhất trang. Mỗi thẻ có keyword, điểm, nhãn "Ôn gấp" hoặc "Cần ôn", điều cần ôn, và một nút.
5. Radar và xu hướng cạnh nhau; xếp dọc trên điện thoại.
6. Điểm theo keyword.
7. Cách trả lời.
8. Lịch sử phiên.

Kéo file vào bất kỳ đâu trên trang này đều nạp được.

**Ghi chú:** ô tìm kiếm, bộ lọc, nút Thêm ghi chú. Thẻ xếp theo thứ tự: nhãn keyword, câu hỏi, 2 dòng đầu của đáp án, độ khó và mức độ thuộc. Form mở trong ngăn bên phải, toàn màn hình trên điện thoại. Đóng form khi chưa lưu thì hỏi lại.

**Quét JD:** ba bước trên một trang, bước sau mở khi bước trước xong.

1. Dán JD.
2. Sao chép prompt, chạy ở Claude hoặc ChatGPT.
3. Dán kết quả.

Kết quả: mức sẵn sàng ở trên, rồi hai cột "Đã có" và "Chưa có", xếp dọc trên điện thoại.

**Cài đặt:** giao diện, link artifact, sao lưu và nhập, quản lý keyword (đổi tên, đồng nghĩa, gộp, dọn), dữ liệu mẫu, xóa toàn bộ (phải gõ chữ XÓA).

## Màn hình Phần A

1. **Thiết lập:** form ngắn, một dòng cho biết phiên dùng lượt miễn phí của tài khoản Claude đang đăng nhập.
2. **Phỏng vấn:** thanh trên có "Câu 2/5", nút Bỏ qua, nút Dừng. Giữa là hội thoại. Dưới là ô nhập tự cao theo nội dung.
3. **Đang chấm:** "Đang chấm câu 1-5...".
4. **Báo cáo:** điểm, 5 tiêu chí, ưu và khuyết điểm, cần nắm lại, nút Tải file .md, Sao chép nội dung, Phỏng vấn lại.

## Câu chữ

Ngắn, ấm, nói thẳng việc cần làm. Nút là động từ. Lỗi gồm điều đã xảy ra và cách xử lý.

| Tình huống | Câu |
| --- | --- |
| Chưa có phiên | Chưa có buổi phỏng vấn nào. Hãy thử một buổi 5 câu, rồi nạp file kết quả vào đây. |
| Chưa có ghi chú | Lưu câu hỏi đầu tiên bạn muốn nhớ. |
| Hết lượt AI | Bạn đã hết lượt miễn phí lúc này. Phiên vẫn được giữ, hãy thử lại sau. |
| Không lưu được | Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra dung lượng hoặc thoát chế độ ẩn danh. |
| Nhắc sao lưu | Dữ liệu chỉ nằm trong trình duyệt này. Đã 7 ngày bạn chưa sao lưu. |

## Dễ tiếp cận

- Ngăn bên và hộp thoại: giữ focus bên trong, Esc để đóng, trả focus về nút đã mở. Ưu tiên thẻ `<dialog>`.
- Tin nhắn mới trong chatbox được đọc qua `aria-live="polite"`.
- Mỗi biểu đồ có tên và bảng số tương ứng.
