// Bộ câu hỏi mẫu IT Tester (R-04). Agent tự soạn cho app này, không chép từ sách hay website.
// Người dùng nên đọc lại và sửa theo kinh nghiệm của mình trước khi học thuộc.
import type { Difficulty, NoteForm } from './schemas';

export const QUESTION_BANK_SOURCE = 'Bộ câu hỏi mẫu của app';

interface BankItem {
  keywords: string[];
  question: string;
  answer: string;
  difficulty: Difficulty;
}

const ITEMS: BankItem[] = [
  {
    keywords: ['verification', 'validation'],
    question: 'Verification khác validation thế nào?',
    answer: 'Verification hỏi "làm đúng cách chưa": rà tài liệu, thiết kế, mã xem có khớp đặc tả không, thường không cần chạy phần mềm (review, walkthrough). Validation hỏi "làm đúng thứ người dùng cần chưa": chạy phần mềm và so với nhu cầu thật, ví dụ kiểm thử chấp nhận. Một sản phẩm có thể qua verification mà vẫn trượt validation nếu đặc tả hiểu sai nhu cầu.',
    difficulty: 'basic',
  },
  {
    keywords: ['test levels'],
    question: 'Kể các mức kiểm thử và mục đích của từng mức.',
    answer: 'Unit test kiểm một hàm hoặc lớp riêng lẻ, thường do lập trình viên viết. Integration test kiểm các phần ghép với nhau, ví dụ service gọi database hoặc API khác. System test kiểm cả hệ thống theo yêu cầu, trên môi trường gần thật. Acceptance test do khách hàng hoặc người đại diện xác nhận hệ thống dùng được cho việc của họ. Lỗi phát hiện ở mức càng thấp thì sửa càng rẻ.',
    difficulty: 'basic',
  },
  {
    keywords: ['regression testing', 'retest'],
    question: 'Regression testing khác retest ở điểm nào?',
    answer: 'Retest là chạy lại đúng ca đã làm lộ lỗi, sau khi lỗi được sửa, để xác nhận lỗi đó hết. Regression testing là chạy lại các ca ở những phần liên quan (hoặc cả bộ) để chắc thay đổi mới không làm hỏng chức năng đang chạy tốt. Retest nhắm vào một lỗi cụ thể; regression nhắm vào tác động phụ, và là ứng viên tốt để tự động hóa vì chạy lặp lại nhiều lần.',
    difficulty: 'basic',
  },
  {
    keywords: ['smoke testing', 'sanity testing'],
    question: 'Smoke test và sanity test khác nhau ra sao?',
    answer: 'Smoke test chạy nhanh một nhóm ca rộng nhưng nông trên bản build mới để quyết định bản đó có đủ ổn để test tiếp không, ví dụ mở được app, đăng nhập được, các màn chính hiện ra. Sanity test hẹp và sâu hơn, làm sau một bản sửa nhỏ để kiểm nhanh phần vừa đổi có hợp lý không. Smoke hỏi "build có sống không", sanity hỏi "phần vừa sửa có đúng hướng không".',
    difficulty: 'basic',
  },
  {
    keywords: ['equivalence partitioning'],
    question: 'Phân vùng tương đương là gì? Cho một ví dụ.',
    answer: 'Chia dữ liệu vào thành các nhóm mà phần mềm được kỳ vọng xử lý giống nhau, rồi chỉ chọn một giá trị đại diện cho mỗi nhóm. Ví dụ ô tuổi nhận 18 đến 60: nhóm hợp lệ 18-60 (chọn 30), nhóm nhỏ hơn 18 (chọn 10), nhóm lớn hơn 60 (chọn 70), và nhóm không phải số (chọn "abc"). Kỹ thuật này giảm số ca mà vẫn phủ các kiểu hành vi.',
    difficulty: 'basic',
  },
  {
    keywords: ['boundary value analysis'],
    question: 'Bạn áp dụng phân tích giá trị biên thế nào?',
    answer: 'Lỗi hay nằm ở biên vì lập trình viên dễ nhầm dấu so sánh. Với mỗi biên, tôi test giá trị ngay tại biên, ngay dưới và ngay trên. Ví dụ ô tuổi 18-60: thử 17, 18, 19 và 59, 60, 61. Thường dùng cùng phân vùng tương đương: phân vùng chọn nhóm, giá trị biên chọn điểm dễ sai trong nhóm.',
    difficulty: 'basic',
  },
  {
    keywords: ['decision table'],
    question: 'Khi nào bạn dùng bảng quyết định để thiết kế ca kiểm thử?',
    answer: 'Khi kết quả phụ thuộc vào tổ hợp nhiều điều kiện, ví dụ giảm giá tùy khách là thành viên hay không, đơn trên 500 nghìn hay không, có mã khuyến mãi hay không. Tôi liệt kê điều kiện thành các hàng, mỗi cột là một tổ hợp kèm kết quả mong đợi, rồi gộp các cột cho kết quả giống nhau. Bảng giúp thấy tổ hợp nào đặc tả chưa nói tới để hỏi lại BA.',
    difficulty: 'medium',
  },
  {
    keywords: ['state transition testing'],
    question: 'Kiểm thử chuyển trạng thái dùng cho loại chức năng nào?',
    answer: 'Cho chức năng có trạng thái và hành vi phụ thuộc trạng thái hiện tại, ví dụ đơn hàng: mới, đã thanh toán, đang giao, đã giao, đã hủy. Tôi vẽ sơ đồ trạng thái và sự kiện chuyển, rồi viết ca cho mỗi chuyển hợp lệ và cả chuyển không hợp lệ, như hủy đơn đã giao. Lỗi hay gặp là cho phép chuyển trạng thái sai hoặc quên cập nhật dữ liệu khi chuyển.',
    difficulty: 'medium',
  },
  {
    keywords: ['bug life cycle'],
    question: 'Mô tả vòng đời của một bug.',
    answer: 'Thường gồm: New khi tester báo, Assigned khi giao cho lập trình viên, Open hoặc In progress khi đang sửa, Fixed khi sửa xong, rồi tester Retest. Qua thì Closed, chưa qua thì Reopened và quay lại vòng sửa. Ngoài ra có Rejected (không phải lỗi), Duplicate (trùng), Deferred (để bản sau). Mỗi lần đổi trạng thái nên ghi lý do để người sau hiểu.',
    difficulty: 'basic',
  },
  {
    keywords: ['severity', 'priority'],
    question: 'Severity khác priority thế nào? Cho ví dụ lệch nhau.',
    answer: 'Severity là mức ảnh hưởng của lỗi tới hệ thống, do tester đánh giá. Priority là mức cần sửa sớm, thường do PO hoặc trưởng nhóm quyết theo kế hoạch kinh doanh. Ví dụ lệch: sai chính tả tên công ty trên trang chủ có severity thấp nhưng priority cao; chương trình sập khi xuất báo cáo năm, một tính năng ít người dùng, có severity cao nhưng có thể priority thấp hơn nếu sắp tới chưa ai cần.',
    difficulty: 'basic',
  },
  {
    keywords: ['bug report'],
    question: 'Một bug report tốt cần có những gì?',
    answer: 'Tiêu đề ngắn nói rõ lỗi gì ở đâu; môi trường (bản build, trình duyệt, thiết bị); dữ liệu và các bước tái hiện đánh số; kết quả thực tế và kết quả mong đợi; severity; bằng chứng như ảnh, video, log. Mỗi report chỉ một lỗi. Tôi tự làm lại các bước một lần trước khi gửi để chắc người khác tái hiện được.',
    difficulty: 'basic',
  },
  {
    keywords: ['test case'],
    question: 'Một test case gồm những phần nào? Thế nào là test case tốt?',
    answer: 'Gồm mã, tiêu đề, điều kiện trước, dữ liệu, các bước, kết quả mong đợi, và liên kết tới yêu cầu. Test case tốt kiểm một ý rõ ràng, người khác đọc là làm theo được, kết quả mong đợi cụ thể đến mức phân biệt được đúng sai, không phụ thuộc thứ tự chạy với ca khác, và truy được về yêu cầu để biết yêu cầu nào đã được phủ.',
    difficulty: 'basic',
  },
  {
    keywords: ['test plan'],
    question: 'Test plan thường có những nội dung gì?',
    answer: 'Phạm vi test và những gì không test; chiến lược và loại kiểm thử; môi trường và dữ liệu; tiêu chí bắt đầu và kết thúc; vai trò, lịch, ước lượng công sức; rủi ro và cách giảm; công cụ; sản phẩm bàn giao như báo cáo. Với nhóm agile, test plan có thể gọn trong một trang, quan trọng là mọi người thống nhất phạm vi và tiêu chí xong.',
    difficulty: 'medium',
  },
  {
    keywords: ['exploratory testing'],
    question: 'Exploratory testing là gì và khi nào nên dùng?',
    answer: 'Là vừa học sản phẩm, vừa thiết kế và chạy ca kiểm thử cùng lúc, dựa vào quan sát để quyết bước tiếp. Tôi làm theo phiên có giới hạn thời gian và một mục tiêu (charter), ghi lại đã thử gì và tìm thấy gì. Hợp khi yêu cầu chưa rõ, tính năng mới, thời gian gấp, hoặc để bổ sung cho bộ ca viết sẵn vốn chỉ kiểm điều đã nghĩ tới.',
    difficulty: 'medium',
  },
  {
    keywords: ['API testing'],
    question: 'Khi test một API, bạn kiểm tra những gì ngoài status code?',
    answer: 'Nội dung response: đúng trường, đúng kiểu, đúng giá trị so với dữ liệu trong database. Header như content-type. Thông báo lỗi khi gửi dữ liệu sai, thiếu trường, sai kiểu. Phân quyền: không có token, token hết hạn, token của người khác. Thời gian phản hồi. Và tác động phụ: sau POST thì dữ liệu có thật sự được lưu, sau DELETE thì GET lại có ra 404 không.',
    difficulty: 'medium',
  },
  {
    keywords: ['HTTP status code'],
    question: 'Phân biệt các nhóm mã trạng thái HTTP và vài mã hay gặp.',
    answer: '2xx thành công: 200 OK, 201 Created khi tạo mới, 204 không có nội dung. 3xx chuyển hướng. 4xx lỗi phía client: 400 dữ liệu sai, 401 chưa xác thực, 403 không có quyền, 404 không tìm thấy, 409 xung đột, 422 dữ liệu không hợp lệ. 5xx lỗi phía server: 500 lỗi chung, 502, 503 dịch vụ không sẵn sàng. Khi test tôi kiểm API trả đúng mã cho đúng tình huống, không trả 200 kèm thông báo lỗi.',
    difficulty: 'basic',
  },
  {
    keywords: ['idempotency', 'API testing'],
    question: 'Idempotent nghĩa là gì? Bạn test tính chất này thế nào?',
    answer: 'Một thao tác idempotent cho cùng trạng thái cuối dù gọi một lần hay nhiều lần. GET, PUT, DELETE nên idempotent; POST thường không. Tôi gọi cùng request hai lần rồi so dữ liệu: PUT hai lần không tạo bản ghi thứ hai, DELETE lần hai không làm lỗi server. Với thanh toán, tôi kiểm gửi lại cùng mã giao dịch thì không bị trừ tiền hai lần.',
    difficulty: 'advanced',
  },
  {
    keywords: ['SQL'],
    question: 'INNER JOIN khác LEFT JOIN thế nào?',
    answer: 'INNER JOIN chỉ trả các dòng khớp ở cả hai bảng. LEFT JOIN trả mọi dòng của bảng bên trái, dòng nào không khớp thì cột bảng phải là NULL. Khi kiểm thử, LEFT JOIN hữu ích để tìm dữ liệu mồ côi, ví dụ đơn hàng không có khách: LEFT JOIN customers rồi lọc customer_id IS NULL ở bảng phải.',
    difficulty: 'basic',
  },
  {
    keywords: ['SQL'],
    question: 'WHERE khác HAVING ra sao? Viết truy vấn tìm email bị trùng.',
    answer: 'WHERE lọc từng dòng trước khi gom nhóm; HAVING lọc nhóm sau GROUP BY, nên dùng được hàm tổng hợp như COUNT. Tìm email trùng: SELECT email, COUNT(*) AS so_lan FROM users GROUP BY email HAVING COUNT(*) > 1. Tester dùng kiểu truy vấn này để kiểm ràng buộc duy nhất có thật sự được áp dụng không.',
    difficulty: 'medium',
  },
  {
    keywords: ['agile', 'scrum'],
    question: 'Vai trò của tester trong một sprint Scrum là gì?',
    answer: 'Tham gia từ lúc làm rõ user story: hỏi để tiêu chí chấp nhận đo được, chỉ ra trường hợp biên. Ước lượng cả công test khi lên kế hoạch sprint. Trong sprint, viết và chạy ca kiểm thử song song với lúc lập trình, test sớm từng phần xong. Báo rủi ro trong daily, góp ý ở retrospective. Mục tiêu là cả nhóm cùng chịu trách nhiệm chất lượng, không dồn test vào cuối sprint.',
    difficulty: 'medium',
  },
  {
    keywords: ['acceptance criteria'],
    question: 'Tiêu chí chấp nhận tốt trông như thế nào?',
    answer: 'Cụ thể, kiểm được, có kết quả rõ đúng sai, nói về hành vi chứ không về cách cài đặt, và phủ cả trường hợp lỗi. Ví dụ thay vì "đăng nhập nhanh", viết "nhập sai mật khẩu 5 lần thì khóa tài khoản 15 phút và hiện thông báo ...". Dạng Given-When-Then giúp viết rõ: cho trước trạng thái, khi người dùng làm gì, thì hệ thống phải ra sao.',
    difficulty: 'medium',
  },
  {
    keywords: ['test automation'],
    question: 'Bạn chọn ca nào để tự động hóa, ca nào để test tay?',
    answer: 'Tự động hóa ca chạy lặp lại nhiều lần và ổn định: regression, smoke, kiểm nhiều bộ dữ liệu, kiểm API. Giữ test tay cho tính năng còn thay đổi liên tục, kiểm trải nghiệm và giao diện cần mắt người, exploratory, và ca chỉ chạy một lần. Tôi cân chi phí viết và bảo trì script so với thời gian tiết kiệm qua nhiều lần chạy.',
    difficulty: 'medium',
  },
  {
    keywords: ['flaky test'],
    question: 'Flaky test là gì? Bạn xử lý thế nào?',
    answer: 'Là test lúc qua lúc trượt dù mã không đổi. Nguyên nhân hay gặp: chờ cố định bằng sleep thay vì chờ điều kiện, phụ thuộc thứ tự chạy hoặc dữ liệu dùng chung, phụ thuộc giờ hệ thống, mạng hoặc dịch vụ ngoài. Tôi chạy lại nhiều lần để tái hiện, đọc log và ảnh chụp lúc trượt, sửa nguyên nhân như chờ đúng điều kiện, cô lập dữ liệu, cố định đồng hồ. Không để test flaky nằm im vì nó làm cả nhóm mất tin vào bộ test.',
    difficulty: 'advanced',
  },
  {
    keywords: ['Page Object Model'],
    question: 'Page Object Model giải quyết vấn đề gì trong test UI tự động?',
    answer: 'Gom cách tìm phần tử và thao tác của mỗi màn hình vào một lớp riêng, test chỉ gọi hành động có nghĩa như loginPage.login(user). Khi giao diện đổi, chỉ sửa một chỗ thay vì mọi test. Test cũng dễ đọc hơn vì nói về hành vi người dùng chứ không về selector. Không nên nhét assertion và logic kiểm thử vào page object.',
    difficulty: 'medium',
  },
  {
    keywords: ['test pyramid'],
    question: 'Kim tự tháp kiểm thử nói gì?',
    answer: 'Nên có nhiều unit test nhanh và rẻ ở đáy, ít hơn integration hoặc API test ở giữa, và ít test UI đầu cuối ở đỉnh vì chúng chậm, dễ vỡ và tốn bảo trì. Lỗi logic nên bắt ở tầng thấp; test UI chỉ giữ cho các luồng chính. Nhóm nào dồn phần lớn vào test UI sẽ có bộ test chậm và hay đỏ vô cớ.',
    difficulty: 'medium',
  },
  {
    keywords: ['performance testing'],
    question: 'Load test, stress test và soak test khác nhau thế nào?',
    answer: 'Load test đo hệ thống dưới tải dự kiến, ví dụ 500 người dùng cùng lúc, xem thời gian phản hồi và tỷ lệ lỗi có đạt mục tiêu. Stress test đẩy tải vượt mức để tìm điểm gãy và xem hệ thống hỏng có êm và hồi phục được không. Soak test giữ tải vừa phải trong nhiều giờ để lộ rò bộ nhớ hoặc cạn kết nối. Cả ba cần mục tiêu đo được từ trước.',
    difficulty: 'advanced',
  },
  {
    keywords: ['security testing', 'SQL injection'],
    question: 'Là tester, bạn kiểm cơ bản lỗi SQL injection thế nào?',
    answer: 'Nhập vào ô tìm kiếm, đăng nhập, tham số URL những chuỗi có dấu nháy đơn hoặc điều kiện luôn đúng, ví dụ chữ có dấu nháy ở giữa, rồi xem ứng dụng có báo lỗi database, trả dữ liệu bất thường hay cho đăng nhập sai không. Ứng dụng đúng phải xử lý chuỗi đó như dữ liệu bình thường. Tôi chỉ làm trên môi trường test được phép, và báo nhóm phát triển dùng truy vấn tham số hóa.',
    difficulty: 'advanced',
  },
  {
    keywords: ['mobile testing'],
    question: 'Test ứng dụng di động cần chú ý gì khác so với web?',
    answer: 'Nhiều kích thước màn hình và phiên bản hệ điều hành; xoay màn hình; mạng chập chờn, chuyển wifi sang 4G, mất mạng giữa chừng; bị gián đoạn bởi cuộc gọi, thông báo, chuyển app; quyền như camera, vị trí, thông báo; pin và bộ nhớ; cập nhật app mà dữ liệu cũ còn nguyên. Nên kết hợp máy ảo cho độ phủ rộng với máy thật cho cảm giác dùng thật.',
    difficulty: 'medium',
  },
  {
    keywords: ['shift-left testing'],
    question: 'Shift-left testing là gì? Tester làm gì để "dịch sang trái"?',
    answer: 'Là đưa hoạt động kiểm thử lên sớm hơn trong quy trình, vì lỗi phát hiện sớm sửa rẻ hơn. Tester rà yêu cầu và thiết kế để tìm chỗ mơ hồ, tham gia viết tiêu chí chấp nhận, chuẩn bị ca kiểm thử trước khi có mã, khuyến khích unit test và review mã, đưa test tự động vào CI để mỗi lần đẩy mã đều được kiểm.',
    difficulty: 'medium',
  },
  {
    keywords: ['CI/CD'],
    question: 'Test tự động được đặt vào pipeline CI/CD như thế nào?',
    answer: 'Mỗi lần đẩy mã hoặc mở pull request, pipeline build rồi chạy unit test và kiểm tra tĩnh trước vì nhanh; qua thì chạy integration hoặc API test; trước khi lên môi trường thật chạy smoke hoặc bộ UI chính. Test trượt thì chặn merge hoặc chặn deploy. Cần giữ pipeline nhanh, kết quả dễ đọc, và xử lý test flaky ngay để mọi người tin vào màu đỏ.',
    difficulty: 'advanced',
  },
  {
    keywords: ['test estimation'],
    question: 'Bạn ước lượng thời gian test cho một tính năng thế nào?',
    answer: 'Chia việc thành phần nhỏ: đọc yêu cầu, thiết kế ca, chuẩn bị dữ liệu và môi trường, chạy, báo và retest lỗi, regression. Ước từng phần dựa trên tính năng tương tự đã làm, cộng phần dự phòng cho rủi ro như yêu cầu chưa rõ hay môi trường hay hỏng. Nói rõ giả định đi kèm con số, và cập nhật khi giả định thay đổi.',
    difficulty: 'medium',
  },
  {
    keywords: ['risk-based testing'],
    question: 'Khi thiếu thời gian, bạn ưu tiên test gì trước?',
    answer: 'Tôi xếp theo rủi ro: khả năng lỗi nhân với mức thiệt hại. Ưu tiên luồng kinh doanh chính như thanh toán, đăng nhập; phần vừa thay đổi nhiều; phần trước đây hay lỗi; và chức năng nhiều người dùng. Phần rủi ro thấp test lướt hoặc để sau. Tôi ghi rõ những gì chưa test và báo cho PO để họ quyết có chấp nhận rủi ro đó không.',
    difficulty: 'medium',
  },
];

/** Bộ câu hỏi dưới dạng form ghi chú, sẵn để nhập. */
export const QUESTION_BANK: NoteForm[] = ITEMS.map((x) => ({
  keywords: x.keywords,
  question: x.question,
  answer: x.answer,
  industry: 'IT',
  role: 'Tester',
  difficulty: x.difficulty,
  mastery: 'new',
  source: QUESTION_BANK_SOURCE,
  privateNote: '',
}));
