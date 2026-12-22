# 01. Yêu cầu

Cột "Bản" cho biết thứ tự làm: bản 1 phải dùng được trọn vòng trước khi sang bản 2, rồi bản 3.

Mã yêu cầu trong bộ tài liệu này là mã chính thức. Mã trong bản BA có thể khác, vì ở đây yêu cầu được chia nhỏ hơn.

Người dùng chính là người đang tìm việc IT Tester/QA. Ngành khác dùng chung luồng, chỉ khác dữ liệu nhập. Giao diện bằng tiếng Việt.

## Phần A: Phòng phỏng vấn

| Mã | Yêu cầu | Điều kiện chấp nhận | Bản |
| --- | --- | --- | --- |
| A-01 | Thiết lập phiên | Bắt buộc: ngành (mặc định IT), vị trí (mặc định Tester), cấp độ (Intern, Fresher, Junior, Middle, Senior), số câu (5, 10, 15; mặc định 5), ngôn ngữ (Việt, Anh). Thiếu trường nào thì nút Bắt đầu bị khóa. | 1 |
| A-02 | Chatbox | Tin nhắn AI bên trái, người dùng bên phải. Có trạng thái đang trả lời, hiện "Câu 2/5". Enter gửi, Shift+Enter xuống dòng. | 1 |
| A-03 | AI giữ vai | Mỗi lượt hỏi một câu. Không nhận xét, không đưa đáp án khi đang phỏng vấn. Không đổi vai khi được yêu cầu. | 1 |
| A-04 | Hỏi sâu | Tối đa 2 câu phụ mỗi câu chính, do app chặn bằng mã. Câu phụ không tính vào tổng số câu. | 1 |
| A-05 | Bỏ qua | Câu ghi `skipped`, 0 điểm, sang câu tiếp. Nếu đã trả lời câu chính và chỉ bỏ câu phụ thì câu vẫn là `answered`. | 1 |
| A-06 | Dừng | Hỏi xác nhận. Chỉ chấm câu đã trả lời hoặc đã bỏ qua, không tính câu đang hiện mà chưa trả lời. Chưa trả lời câu nào thì về màn hình thiết lập, không tạo báo cáo. | 1 |
| A-07 | Báo cáo | Hiện điểm phiên, 5 tiêu chí, ưu điểm, khuyết điểm, kiến thức cần nắm lại. Mỗi nhận xét dẫn số câu. | 1 |
| A-08 | Xuất `.md` | Tải file đúng `docs/02-du-lieu.md`. Luôn có thêm nút Sao chép nội dung, phòng khi việc tải bị từ chối. | 1 |
| A-09 | Lỗi và hết lượt | Không mất câu trả lời đã gõ. Có nút Thử lại do người dùng bấm, không tự lặp. Hết lượt miễn phí thì báo rõ và giữ phiên. | 1 |
| A-10 | Keyword ưu tiên | Ô dán keyword, mỗi dòng một keyword. Khi có, ít nhất 70% câu chính thuộc danh sách này. | 1 |
| A-11 | Đáp án tham khảo | Trong báo cáo, mỗi câu dưới 60 điểm có một đáp án gợi ý, kèm chữ "AI soạn, cần kiểm lại". | 2 |
| A-12 | Phong cách | Thân thiện (mặc định), Nghiêm khắc, Hỏi dồn. Chỉ đổi giọng và mức hỏi sâu, không đổi cách chấm điểm. | 2 |
| A-13 | Giọng nói | Nút micro dùng tính năng nhận giọng nói có sẵn của trình duyệt. Không có thì ẩn nút. Chữ nhận được đưa vào ô nhập để sửa trước khi gửi. Trước lần đầu, báo rằng trình duyệt có thể gửi âm thanh tới nhà cung cấp của nó. | 3 |

## Phần B1: Ghi chú

| Mã | Yêu cầu | Điều kiện chấp nhận | Bản |
| --- | --- | --- | --- |
| B1-01 | Thêm, sửa, xóa | Bắt buộc: 1-8 keyword, câu hỏi 10-500 ký tự, đáp án từ 20 ký tự, ngành, vị trí, độ khó, mức độ thuộc. Lỗi hiện ngay tại trường. Xóa có nút Hoàn tác trong 5 giây. | 1 |
| B1-02 | Keyword nổi bật | Keyword là nhãn ở đầu thẻ, nổi hơn mọi trường khác. Khi gõ có gợi ý từ keyword đã dùng. | 1 |
| B1-03 | Tìm và lọc | Tìm trong keyword (kể cả tên đồng nghĩa), câu hỏi, đáp án; không cần gõ dấu. Lọc theo vị trí, độ khó, mức độ thuộc. Dưới 0,3 giây với 1.000 ghi chú. | 1 |
| B1-04 | Chuẩn hóa | "API Testing" và "api  testing" là một keyword. Theo `normalizeKeyword`. | 1 |
| B1-05 | Đồng nghĩa | Thêm, sửa, xóa tên đồng nghĩa; gộp hai keyword làm một, mọi ghi chú và JD chuyển theo. | 1 |
| B1-06 | Sao lưu | Xuất và nhập toàn bộ dữ liệu bằng một file `.json`. Khi trùng: giữ bản cũ, thay thế, hoặc giữ cả hai (chỉ với ghi chú và câu chuyện). Nhắc sao lưu nếu đã 7 ngày và có thay đổi. | 1 |
| B1-07 | Cảnh báo trùng | Câu hỏi giống hệt sau chuẩn hóa thì hiện ghi chú cũ trước khi lưu, vẫn cho lưu. | 2 |

## Phần B2: Quét JD

| Mã | Yêu cầu | Điều kiện chấp nhận | Bản |
| --- | --- | --- | --- |
| B2-01 | Tạo prompt | Dán JD 100-20.000 ký tự. App điền `prompts/scan-jd.txt`, có nút Sao chép prompt, kèm lời nhắc xóa thông tin nhạy cảm. | 1 |
| B2-02 | Nhận kết quả | Dán JSON do AI trả về, chấp nhận khối mã hoặc chữ thừa trước sau. Sai thì chỉ rõ trường lỗi và giữ nguyên nội dung đã dán. | 1 |
| B2-03 | Nhóm Đã có | Keyword có ít nhất một ghi chú. Mở ra xem câu hỏi và đáp án tại chỗ, ghi chú chưa thuộc đứng đầu. | 1 |
| B2-04 | Nhóm Chưa có | Keyword chưa có ghi chú, kèm 1-3 câu hỏi gợi ý. Lưu thành ghi chú phải qua form xem lại, có chữ "AI soạn, cần kiểm lại". | 1 |
| B2-05 | Hiện cả hai nhóm | Luôn hiện hai nhóm cùng lúc kèm số lượng. App tự khớp lại theo dữ liệu hiện tại, không tin trường `isExisting` của AI. | 1 |
| B2-06 | Mức sẵn sàng | Số keyword có ít nhất một ghi chú "Đã nắm" chia tổng keyword, làm tròn phần trăm. Không có keyword thì hiện "-". | 1 |
| B2-07 | Lưu JD | Danh sách JD: công ty, vị trí, ngày quét, mức sẵn sàng. Mở lại thì tính theo ghi chú mới nhất. | 1 |
| B2-08 | Tạo đề phỏng vấn | Sao chép keyword của JD, mỗi dòng một keyword, "must" trước, để dán vào Phần A. | 1 |
| B2-09 | Đếm ngược | Nhập ngày phỏng vấn cho JD. App chia các keyword chưa nắm theo ngày còn lại (`docs/02-du-lieu.md`, mục 7). | 2 |
| B2-10 | So CV với JD | Dán CV, app điền `prompts/cv-jd.txt` để người dùng chạy ở Claude hoặc ChatGPT. Kết quả đọc ngay ở đó. App không lưu CV. | 3 |

## Phần B3: Dashboard

| Mã | Yêu cầu | Điều kiện chấp nhận | Bản |
| --- | --- | --- | --- |
| B3-01 | Nạp phiên | Kéo thả hoặc chọn nhiều file `.md`, hoặc dán nội dung. Lỗi báo riêng từng file, file đúng vẫn được nạp. | 1 |
| B3-02 | Thiếu thông tin | File không có giờ (từ khung chat) thì hỏi ngày phỏng vấn, mặc định hôm nay. | 1 |
| B3-03 | Chống trùng | Trùng `sessionId` thì hỏi Thay thế hay Bỏ qua, không tính hai lần. | 1 |
| B3-04 | Tổng quan | Số phiên, điểm phiên gần nhất, chênh lệch với phiên trước. | 1 |
| B3-05 | Biểu đồ kỹ năng | Radar 5 tiêu chí: phiên gần nhất so với trung bình các phiên trước. Kèm bảng số. | 1 |
| B3-06 | Xu hướng | Đường điểm phiên theo ngày. Dưới 2 phiên thì ẩn. | 1 |
| B3-07 | Theo keyword | Thanh ngang, yếu nhất trên cùng, tối đa 10, có nút xem hết. Theo `keywordScores`. | 1 |
| B3-08 | Kiến thức cần nắm lại | Thẻ nổi bật cho keyword dưới 60 điểm; dưới 40 ghi "Ôn gấp". Có ghi chú thì mở được, chưa có thì nút Tạo ghi chú điền sẵn keyword và câu hỏi. | 1 |
| B3-09 | Cách trả lời | Số từ, thời gian, từ rào đón trung bình. Bỏ qua `null`; không có dữ liệu thì hiện "-". | 1 |
| B3-10 | Bộ lọc | Vị trí, cấp độ, khoảng thời gian. Mọi số và biểu đồ đổi theo. | 1 |
| B3-11 | Lịch sử | Danh sách phiên, mở lại toàn bộ nội dung file, xóa có Hoàn tác 5 giây, số liệu tính lại ngay. | 1 |
| B3-12 | Trạng thái trống | Chưa có phiên thì hiện hướng dẫn 3 bước và nút Xem dữ liệu mẫu. Dữ liệu mẫu có nhãn riêng, xóa bằng một nút, không lẫn vào sao lưu. | 1 |
| B3-13 | Bắt đầu phỏng vấn | Hộp thoại có hai cách: mở artifact (dán link trong Cài đặt), hoặc phỏng vấn trong khung chat bằng `chat-interview.txt` rồi `chat-score.txt`, điền theo lựa chọn của người dùng. | 1 |
| B3-14 | Phỏng vấn lại điểm yếu | Nút sao chép các keyword dưới 60 điểm, mỗi dòng một keyword, để dán vào Phần A. | 2 |

## Ôn tập và nội dung thêm

| Mã | Yêu cầu | Điều kiện chấp nhận | Bản |
| --- | --- | --- | --- |
| R-01 | Thẻ ghi nhớ | Màn hình Ôn tập hiện câu hỏi, lật ra đáp án, chọn Quên hoặc Nhớ. Lịch theo `docs/02-du-lieu.md`, mục 6. | 2 |
| R-02 | Việc hôm nay | Dashboard hiện số thẻ đến hạn và keyword cần học hôm nay theo đếm ngược. | 2 |
| R-03 | Kho chuyện STAR | Lưu tình huống thật: tiêu đề, Situation, Task, Action, Result, keyword. Có trong tìm kiếm và sao lưu. | 2 |
| R-04 | Bộ câu hỏi mẫu | Một bộ IT Tester khoảng 30 câu, tự soạn, nằm trong mã nguồn. Xem trước, chọn câu, nhập thành ghi chú. Không chép từ sách hay website. | 3 |

## Phần C: Giao diện

| Mã | Yêu cầu | Điều kiện chấp nhận | Bản |
| --- | --- | --- | --- |
| C-01 | Sáng và tối | Lần đầu theo hệ điều hành. Nút đổi trên thanh điều hướng, ghi nhớ lựa chọn, không nháy màu khi tải trang. | 1 |
| C-02 | Tươi sáng, ấm | Theo bảng màu `docs/03-giao-dien.md`. Chế độ tối là nâu ấm, không đen thuần. | 1 |
| C-03 | Dễ tiếp cận | Tương phản chữ từ 4,5:1. Trạng thái luôn có chữ, không chỉ màu. Làm được mọi thao tác bằng bàn phím. | 1 |
| C-04 | Màn hình nhỏ | Dùng tốt từ 360 px, không cuộn ngang cả trang. | 1 |

## Yêu cầu chung

| Mã | Yêu cầu |
| --- | --- |
| N-01 | Mở trang lần đầu dưới 2 giây trên mạng 4G. Dashboard vẽ dưới 1 giây với 100 phiên. |
| N-02 | Hai phiên bản mới nhất của Chrome, Edge, Firefox, Safari. |
| N-03 | Lưu thất bại (đầy bộ nhớ, chế độ ẩn danh) thì báo rõ và giữ nội dung form. |
| N-04 | Nâng cấp cấu trúc IndexedDB phải có migration, không mất dữ liệu cũ. |

## Không làm

Gọi AI trực tiếp từ web, nhập khóa API, đăng nhập, đồng bộ giữa các máy, nhiều người dùng, nộp hồ sơ xin việc, dịch vụ giọng nói bên ngoài, thông báo đẩy qua máy chủ.
