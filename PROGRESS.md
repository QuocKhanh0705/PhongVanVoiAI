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

## T01. Khung dự án — xong

**Bằng chứng**

- `npm run check` → tsc, eslint (0 cảnh báo), Vitest `1 passed`.
- `npm run build` → `dist/index.html`, `dist/assets/*.js`. `npm run build:interview` → `artifact/interview.html` một file.
- `npm run e2e` → `2 passed` (web mở được, Phần A mở được; Playwright tự chạy `vite` cho cả hai).
- `git check-ignore -v interview_a.md` → trúng `.gitignore:13`; `git check-ignore fixtures/interview_chat_mode.md` → không trúng.

**Phiên bản cài (bản ổn định mới nhất lúc cài):** Vite 8, React 19, React Router 8 (`react-router`, đã có `HashRouter`), TypeScript 6, zod 4, Dexie 4, Chart.js 4, marked 18, DOMPurify 3, Vitest 5, Playwright 1.66, ESLint 10.

**Quyết định tự đưa ra**

- `scripts/run.mjs`: chạy Vitest/Playwright với chữ ổ đĩa viết hoa. Trên Windows, mở thư mục bằng `d:\` làm Vitest nạp hai bản module (`Cannot read properties of undefined (reading 'config')`). Không thêm thư viện.
- `.gitattributes` đặt `eol=lf` để fixture và prompt không bị đổi sang CRLF trên Windows.
- Phần A: alias `@mock` trỏ tới `mockAI.ts` khi chạy dev hoặc build mode `e2e` (ra `artifact/.test/`, bị gitignore), trỏ tới `mockAI.stub.ts` khi build thật, để artifact không chứa MockAI.
- ESLint chặn `src/core` import React/Dexie/DOM và dùng `window`, `document`, `localStorage`.
- `index.html` có CSP `connect-src 'self'` (chặn request ra tên miền khác, luật cứng 6). `ws://localhost:*` chỉ để Vite dev.

## T02. Lõi nghiệp vụ — xong

**Bằng chứng:** `npm run check` → `Test Files 3 passed, Tests 18 passed`. `tests/unit/core.test.ts` chứa đủ 9 test của `reference/core.test.mjs`, cùng giá trị kỳ vọng. `tests/unit/core-purity.test.ts` và luật ESLint kiểm `src/core` không import React/Dexie, không dùng DOM.

**Đã làm:** `src/core/{scoring,text,keywords,markdown,keywordScores,schemas}.ts`. Schema zod cho SessionData, QuestionResult, Keyword, Note, form ghi chú (B1-01), Job, StoredSession, Story, Settings, kết quả quét JD, file sao lưu. `parseSession` = `parseMarkdown` + zod, báo `recalculated` khi điểm trong file khác điểm máy tính.

**Quyết định tự đưa ra**

- Thông báo lỗi zod dùng locale tiếng Việt có sẵn trong zod 4 (`z.locales.vi()`), không thêm thư viện.
- `fold()` bỏ dấu (kể cả `đ`) cho tìm kiếm không dấu; `slugify()` dựa trên `fold()` cho `sessionId` và tên file.

## T03. Lưu trữ — xong

**Bằng chứng:** `npm run check` → `Test Files 4 passed, Tests 30 passed`. `tests/unit/db.test.ts` (fake-indexeddb):
- "xuất rồi nhập vào database trống cho dữ liệu y hệt, không kèm dữ liệu mẫu"
- "file hỏng không làm thay đổi gì": JSON hỏng, sai schema, keyword tham chiếu không tồn tại, id lặp, và lỗi giữa transaction (giả lỗi khi ghi câu chuyện sau khi đã ghi ghi chú) → dữ liệu y nguyên.
- "ba cách xử lý trùng: giữ cũ, thay thế, giữ cả hai"
- "keyword khớp theo tên chuẩn hóa, không theo id", gộp keyword, một chuỗi chỉ thuộc một keyword, nhắc sao lưu 7 ngày.

**Đã làm:** `src/db/db.ts` (Dexie, version 1), `src/db/repo.ts` (mọi ghi trong transaction, cập nhật `lastChangeAt`, lỗi trình duyệt đổi thành `StorageError` với câu "Không lưu được"), `src/db/backup.ts`. Thêm `src/core/dates.ts`, `src/core/srs.ts` (tạo ghi chú cần `srsStep`, `dueDate` theo bảng mục 6).

**Quyết định tự đưa ra**

- "Giữ cả hai" chỉ áp dụng cho ghi chú và câu chuyện (theo B1-06); với keyword, JD, phiên thì "giữ cả hai" hành xử như "giữ bản cũ".
- Cài đặt trong file sao lưu chỉ được áp dụng khi chọn Thay thế; ngoại lệ: nếu web chưa có link artifact thì lấy link trong file.
- Đổi tên keyword thì tên cũ thành tên đồng nghĩa, để phiên cũ vẫn quy đổi được.
- Đổi cài đặt (theme, link) không tính là "thay đổi dữ liệu" cho nhắc sao lưu. Nhập dữ liệu mẫu cũng không.
- Không đánh index cho `isSample` (IndexedDB không index boolean), lọc thủ công.

## T04. Khung giao diện — xong

**Bằng chứng:** `npm run e2e` → `tests/e2e/shell.spec.ts` 6 test qua: axe (wcag2a/aa, 21a/aa) không lỗi ở 4 trang × 2 chế độ; 360 px không cuộn ngang trên 4 trang, thanh điều hướng ở đáy; chặn JS của app mà nền `html` vẫn là `rgb(31, 26, 23)` (không nháy trắng); lần đầu theo hệ điều hành, nút đổi ghi nhớ sau khi tải lại; điều hướng bằng bàn phím. `npm run check` qua. Đã chụp và xem màn hình Cài đặt ở 1280 px sáng và 360 px tối.

**Đã làm:** `src/ui/theme.css` (biến màu theo `03`, chữ phụ và viền pha bằng `color-mix`), `theme.ts`, `components.tsx` (nút, ô nhập, chọn, nhãn keyword, ô nhập keyword có gợi ý, thẻ, sao chép, tải file), `Dialog.tsx` (`<dialog>` cho hộp thoại và ngăn bên, hộp xác nhận dạng Promise), `Toast.tsx` (Hoàn tác 5 giây, `aria-live`), `Layout.tsx` (thanh bên ≥ 768 px, thanh dưới < 768 px, nút đổi sáng/tối, banner nhắc sao lưu), `useLive.ts` (dùng `liveQuery` có sẵn trong Dexie, không thêm `dexie-react-hooks`).

**Quyết định tự đưa ra**

- Nhãn keyword là nền `--accent` chữ `--on-accent` (5,3:1 ở chế độ sáng), để nổi hơn mọi trường khác (B1-02). Nền accent nhạt với chữ accent chỉ đạt ~4,3:1 nên không dùng.
- `index.html` có một khối `<style>` nhỏ đặt nền trang theo `data-theme`, để không nháy trắng cả khi CSS của app chưa nạp.
- Mục "Ôn tập" chưa hiện trên điều hướng cho tới T20.

## T05. Ghi chú — xong

**Bằng chứng**

- `npx playwright test notes` → 2 passed: "thêm, sửa, tìm không dấu, xóa rồi hoàn tác" (kể cả lỗi tại trường, hỏi lại khi đóng form chưa lưu, keyword "regression   testing" dùng chung với "Regression Testing", lọc mức độ thuộc, axe trên form); "gộp keyword trong Cài đặt chuyển ghi chú theo".
- `tests/unit/search.test.ts`: "1.000 ghi chú: dựng chỉ mục và tìm dưới 0,3 giây" qua; tìm không dấu và tên đồng nghĩa.
- `tests/unit/db.test.ts`: "gộp keyword chuyển ghi chú, JD và câu chuyện".
- Đã xem màn hình Ghi chú 1280 px sáng và form 360 px tối.

**Đã làm:** `src/core/search.ts`, `src/features/notes/{NotesPage,NoteFormDrawer}.tsx`, `src/features/settings/KeywordManager.tsx` (đổi tên, tên đồng nghĩa, gộp, dọn, báo trùng kèm nút Gộp).

**Quyết định tự đưa ra**

- Form chỉ hiện lỗi sau lần bấm Lưu đầu tiên, sau đó cập nhật ngay khi gõ; focus nhảy tới trường lỗi đầu.
- Danh sách hiện tối đa 200 thẻ một lúc (tìm vẫn trên toàn bộ), để trang nhẹ với 1.000 ghi chú.
- Cảnh báo câu hỏi trùng (B1-07, bản 2) làm luôn vì chỉ vài dòng: so sau khi bỏ dấu, dấu câu, khoảng trắng.

## T06. Quét JD — xong

**Bằng chứng**

- `npx playwright test jobs` → 3 passed: fixture `jd-result.sample.json` với một ghi chú "regression testing" cho ra **Đã có (1), Chưa có (2)**; lưu gợi ý (form có chữ "AI soạn, cần kiểm lại.") thì thành Đã có (2), Chưa có (1) ngay; "Java" không khớp ghi chú "JavaScript"; JSON sai giữ nguyên nội dung đã dán và chỉ ra `keywords.2.importance`; prompt không còn `{{`; nút sao chép keyword cho `regression testing\nAPI testing\nJira` (must trước); axe không lỗi.
- `tests/unit/jd.test.ts` 10 test: điền prompt một lượt, độ dài JD, đọc khối mã và chữ thừa, nhóm, mức sẵn sàng (33%), `null` khi không có keyword.
- Đã xem màn hình chi tiết JD 1280 px sáng và 360 px tối; sửa nhãn keyword bị bẻ giữa chữ trên điện thoại.

**Đã làm:** `src/core/prompt.ts` (điền mẫu, dùng chung với Phần A), `src/core/jd.ts`, `src/features/jobs/{JobsPage,JobDetailPage}.tsx`.

**Quyết định tự đưa ra**

- Bước 3 mở khi đã bấm "Sao chép prompt" hoặc "Tôi đã chạy prompt" (phòng khi trình duyệt chặn clipboard).
- Kết quả quét tạo keyword mới cho cả nhóm Chưa có (JD cần `keywordId`). Các keyword này chỉ bị "Dọn" khi không còn JD nào dùng.
- Mức sẵn sàng hiển thị kèm "x/y keyword có ghi chú Đã nắm" để rõ cách tính.

## T07. Nạp phiên và lịch sử — xong

**Bằng chứng:** `npx playwright test sessions` → 3 passed:
- "nạp cùng lúc ba file": 2 file `data-status="added"`, `interview_invalid_score.md` báo "Dữ liệu chưa đúng: Câu 1: điểm knowledge phải là số nguyên 1-5. Hãy nhờ AI xuất lại file."; file khung chat hỏi ngày (mặc định hôm nay); nạp lại hỏi "Thay thế / Bỏ qua"; dán lại nội dung file khung chat ra cùng id nên vẫn hỏi trùng; chi tiết phiên hiện "Điểm đã được tính lại." và 31/100; xóa có Hoàn tác; axe không lỗi.
- "file chứa `<img src=x onerror=...>`": không chạy mã (`window.__xss` vẫn `undefined`), không có `img`/`script` trong trang, không có request nào ra ngoài `localhost` (kể cả ảnh Markdown trỏ tới example.com).
- "dữ liệu mẫu có nhãn riêng và xóa bằng một nút".
- `tests/unit/sessions.test.ts`: id `chat-` + 16 ký tự băm ổn định, câu lỗi theo mã, từ chối file > 5 MB.

**Đã làm:** `src/core/sessions.ts`, `src/ui/markdown.ts` (marked + DOMPurify, cấm ảnh/nhúng/style), `src/features/dashboard/{SessionImporter,History,SessionDetailPage,sampleData}.tsx`.

**Quyết định tự đưa ra**

- `StoredSession.date` của file khung chat lưu dạng `YYYY-MM-DD` người dùng chọn.
- Trong DOMPurify cấm thẻ `img`, `video`, `iframe`, `svg`, `style`... để file .md không kéo tài nguyên từ tên miền khác (luật cứng 6).
- Dữ liệu mẫu gồm 3 phiên IT Tester do agent soạn, `aiTool` = "Dữ liệu mẫu", nhãn "Mẫu". Nạp hoặc xóa dữ liệu mẫu không tính là thay đổi dữ liệu.

## T08. Dashboard — xong

**Bằng chứng**

- `tests/unit/dashboard.test.ts` (7 test) và `tests/e2e/dashboard.spec.ts` (4 test) qua. Số tính tay từ hai fixture (phiên khung chat đặt ngày 15/12, phiên artifact 22/12): 2 phiên, gần nhất 65, +34; keyword cần nắm lại 2 (SQL 0 "Ôn gấp", boundary value analysis 50 "Cần ôn"); radar gần nhất 3.0/2.5/3.5/4.5/3.0 so với trước 3.0/2.0/3.0/4.0/4.0; cách trả lời 50 từ, 96 giây, 2 từ rào đón (bỏ qua `null` của phiên khung chat). Màn hình khớp đúng các số này.
- Lọc 30 ngày (đồng hồ cố định 20/01/2027) đổi số phiên, chênh lệch, keyword, radar, ẩn xu hướng, lịch sử; lọc cấp độ không có phiên thì hiện "-".
- Đổi sáng/tối: canvas đổi `data-series-color` từ `#b8481f` sang `#f2a477`, axe không lỗi.
- 100 phiên (nhập qua file sao lưu): Dashboard vẽ xong trong 365 ms.
- Nút "Tạo ghi chú" điền sẵn keyword SQL và câu "INNER JOIN khác LEFT JOIN thế nào?"; lưu xong nút đổi thành "Mở ghi chú".
- `npm run e2e` toàn bộ: 20 passed. Đã xem Dashboard 1280 px sáng và 360 px tối; sửa thanh keyword quá ngắn và bảng lịch sử tràn trên điện thoại.

**Đã làm:** `src/core/dashboard.ts`, `src/ui/charts.tsx` (Chart.js, chỉ đăng ký thành phần cần dùng), `src/features/dashboard/Sections.tsx`. Cài đặt có thêm: link artifact, sao lưu và nhập (hỏi Giữ bản cũ / Giữ cả hai / Thay thế khi trùng, hiện bảng số bản ghi thêm, thay, bỏ qua), dữ liệu mẫu, xóa toàn bộ (gõ XÓA).

**Quyết định tự đưa ra**

- Màu biểu đồ: theo `03`, đường dùng `--accent`. Chuỗi thứ hai của radar dùng `--series-2` (xanh `#257de0` / `#338ced`), nét đứt và điểm vuông để không chỉ phân biệt bằng màu. Đã chạy bộ kiểm tra màu của skill dataviz: cặp sáng qua hết; cặp tối báo `#f2a477` vượt dải độ sáng 0,005 (0,785 so với 0,78), nhưng tương phản và phân biệt mù màu đều qua. Giữ `#f2a477` vì đó là màu accent bắt buộc của bảng màu.
- "Điểm theo keyword" vẽ bằng thanh HTML thay vì canvas: đọc được bằng trình đọc màn hình mà không cần bảng phụ. Thanh dưới 60 điểm màu `--review`, kèm ghi chú bằng chữ và nhãn ẩn "cần ôn/ôn gấp".
- Radar: "trung bình các phiên trước" = trung bình mọi câu đã trả lời của các phiên trước trong bộ lọc.
- Nhãn "Tự tin" trên web ghi "(đo qua cách viết)". File `.md` giữ nhãn "Tự tin (qua cách viết)" của `buildMarkdown` tham chiếu để không đổi chuẩn file.

## T09. Bắt đầu phỏng vấn trong khung chat — xong

**Bằng chứng:** `npx playwright test chat-mode` → 2 passed: thiếu cấp độ thì nút sao chép bị khóa; prompt phỏng vấn và prompt chấm điểm sao chép ra không còn `{{`; dán `interview_chat_mode.md` qua nút "Dán kết quả" thì nạp được (điểm 31); link artifact phải bắt đầu bằng `https://claude.ai/`, có link thì hiện nút "Mở phòng phỏng vấn". `tests/unit/chatPrompts.test.ts`: khối JSON mẫu trong prompt chấm vẫn là JSON hợp lệ khi vị trí có dấu `"` (escape JSON), mọi biến của mẫu đều được điền. `npm run check` qua. Đã xem hộp thoại ở 360 px tối.

**Đã làm:** `src/core/interviewSetup.ts` (schema thiết lập, đọc ô keyword, dựng hai prompt; dùng chung với Phần A), `src/features/dashboard/StartInterviewDialog.tsx`.

**Quyết định tự đưa ra**

- Cấp độ không có mặc định (A-01 bắt buộc chọn), ngành mặc định IT, vị trí Tester, 5 câu, tiếng Việt.
- Ô phong cách (A-12, bản 2) có luôn vì prompt khung chat đã có chỗ `{{style}}`; mặc định Thân thiện.
- Ô keyword bỏ gạch đầu dòng ("- ", "1. ") nhưng giữ số ở đầu keyword (ví dụ "3D testing").

## T10. Phần A, máy trạng thái và AI giả — xong

**Bằng chứng:** `tests/unit/interviewMachine.test.ts` 20 test qua (T11 thêm 1 → 21), `npm run check` → 79 passed. Các nhánh: hết câu (câu chính cuối đủ 2 câu phụ thì chấm luôn, không gọi AI), AI chọn finish, dừng giữa chừng (bỏ câu đang hiện chưa trả lời, cả lời thoại của nó), dừng khi đang ở câu phụ, dừng khi chưa trả lời câu nào (về thiết lập, không báo cáo), bỏ qua câu chính (skipped, 0 điểm, "Ôn lại: ..."), bỏ qua câu phụ (vẫn answered), bỏ qua ở câu cuối, quá 2 câu phụ (không còn follow_up), AI trả hành động không được phép (invalid_json, Thử lại quay về bước vừa lỗi), lỗi không mất câu trả lời, keyword ưu tiên 5/10/15 câu → 4/7/11 câu đầu (≥ 70%, quay vòng), chấm theo nhóm 5 câu và thử lại đúng nhóm lỗi, prompt không còn `{{`, phong cách không đổi prompt chấm, file `.md` tạo ra đọc lại được.

**Đã làm:** `src/core/interviewMachine.ts` (reducer thuần), `src/core/interviewAI.ts` (schema lượt hỏi và chấm điểm, dựng prompt, kiểm `allowedActions` và đủ số câu), `interview/src/ai.ts` (`InterviewAI`, `ClaudeAI` dùng `window.claude.use('sample')`, lưu file qua `downloads`), `interview/src/mockAI.ts` (kịch bản `?mock=normal|rate_limited_once|invalid_json_once|refused_once|upstream_error_once|score_invalid_once|not_granted`).

**Quyết định tự đưa ra**

- Bản artifact phải dưới 150 KB và không minify. zod bản đầy đủ đã chiếm ~170 KB, nên các module Phần A dùng (`interviewAI.ts`, `interviewSetup.ts`) chuyển sang `zod/mini` (cùng gói zod, không thêm thư viện), và `buildMarkdown` tách ra `markdownWrite.ts` không import schema lúc chạy. Bản build thử: 59 KB khi chưa có giao diện.
- `keywordQuota` = `ceil(0,7 × n)` có trừ sai số dấu phẩy động (0,7 × 10 = 7,000000000000001 sẽ ra 8 nếu không trừ).
- Khi có keyword ưu tiên, app ép keyword đầu tiên của câu chính là `targetKeyword` nếu AI quên, để đảm bảo A-10 bằng mã.
- Câu bỏ qua ghi vào lịch sử là "(Bỏ qua)".
- `cancelled` được xử lý ở giao diện (T11): không báo lỗi, giữ phiên, cho gọi lại.

## T11. Phần A, giao diện — xong

**Bằng chứng**

- `npm run e2e -- interview` → 9 passed (`tests/e2e/interview.spec.ts`): trọn vòng với AI giả (thiết lập thiếu cấp độ thì khóa nút, Shift+Enter xuống dòng, câu trả lời ngắn → câu hỏi thêm không tính vào tổng, bỏ qua, báo cáo, tải file `interview_tester_<ngày>_<HHmm>.md`, dán file đó vào Dashboard của web → nạp được, điểm mới nhất trùng điểm báo cáo, keyword câu bỏ qua vào "Cần nắm lại"); hết lượt giữa chừng không mất câu trả lời và chữ đang gõ, Thử lại do người dùng bấm; AI từ chối → Sửa câu trả lời đưa câu cũ về ô nhập; JSON sai → Thử lại; chấm lỗi một nhóm → thử lại đúng nhóm; dừng khi chưa trả lời câu nào → về thiết lập; tải lại trang → hiện "Tiếp tục", phiên và chữ đang gõ còn nguyên; `not_granted` → chế độ khung chat, prompt không còn `{{`; 360 px không cuộn ngang; axe không lỗi ở thiết lập, khung chat, báo cáo.
- `npm run e2e` toàn bộ → 31 passed. `npm run check` → 80 passed.
- Đã chụp và xem: thiết lập (sáng 1280), hội thoại và báo cáo (sáng 1280, tối 360).
- `npm run build:interview` thử → 105 KB, không có chữ `createMockAI`, không `http` trong `src`/`href` (bản chính thức ở T12).

**Đã làm:** `interview/src/main.ts` (thiết lập, banner phiên đang dở, khung chat `role="log"`, chỉ báo đang soạn có nút Hủy, banner lỗi, ô nhập lớn dần, đồng hồ dừng khi tab ẩn, màn chấm "Đang chấm câu x-y...", báo cáo, tải/sao chép `.md`), `interview/src/style.css`, sự kiện `EDIT_LAST_ANSWER` trong máy trạng thái.

**Quyết định tự đưa ra**

- Lưu phiên và chữ đang gõ vào `localStorage` (`ic-interview-state-v1`, `ic-interview-draft-v1`). Mở lại trang không tự gọi AI: người dùng bấm Tiếp tục.
- Lỗi không bao giờ tự gọi lại; mọi lần gọi lại do người dùng bấm.
- Câu bỏ qua được máy chấm 0 điểm, không gửi AI chấm, nên không có đáp án tham khảo.
- Hủy (đang soạn câu hỏi) chuyển về trạng thái tạm dừng, nút Tiếp tục.
- Nhãn "Bạn" trong tin của người dùng bỏ `opacity` vì axe báo thiếu tương phản trên nền màu nhấn.
- `vite.config.ts` thêm `optimizeDeps.entries: ['index.html']`: Vite dev của web từng quét cả `interview/index.html`, gặp alias `@mock` không có, bỏ bước pre-bundle và làm React hỏng ở dev.

## T12. Build Phần A — xong

**Bằng chứng**

- `npm run build:interview` → `artifact/interview.html` 105,2 KB (dưới 150 KB), một file, `minify: false`.
- `npm run e2e -- artifact` → 2 passed (`tests/e2e/artifact.spec.ts`): dưới 150 KB, không `src`/`href` trỏ `http(s):`, không `<script src>` hay stylesheet ngoài, không chứa `MockAI`, mã không minify (hơn 1000 dòng, còn tên hàm); mở bằng `file://` (ngoài Claude) thì hiện "Trang này không chạy bên trong Claude nên không gọi được AI.", không có nút Bắt đầu, sao chép prompt phỏng vấn ra chữ không còn `{{`, axe không lỗi, không có request nào ra ngoài.
- `npm run check` → 80 passed.

**Đã làm:** `artifact/HUONG-DAN-DANG.md` (các bước trong `docs/04-phan-a.md` mục 7, viết cho người không lập trình, thêm cách cập nhật bản mới).

**Quyết định tự đưa ra**

- Ô `pre` hiện prompt hoặc nội dung `.md` có `tabindex="0"` để cuộn được bằng bàn phím (axe `scrollable-region-focusable`).
- Test đọc đúng file đã commit. T13 thêm bước CI build lại Phần A và báo lỗi nếu file commit khác bản build, để file không bị cũ.

**Chưa kiểm:** gọi Claude thật trong artifact (`window.claude.use('sample')`, lưu file qua `downloads`). Chỉ kiểm được sau khi người dùng đăng artifact trong tài khoản của họ.

## T13. Đưa lên GitHub Pages — phần trên máy xong, phần trên tài khoản chưa kiểm

**Bằng chứng**

- `npm run e2e -- pages` → 1 passed (`tests/e2e/pages.spec.ts`): build web, phục vụ `dist/` dưới đường dẫn con `/ten-repo-bat-ky/` bằng máy chủ tĩnh tự viết trong test; trang mở được, chuyển trang bằng hash (`#/notes`, `#/settings`), tải lại vẫn chạy, không request lỗi, không request ra ngoài, không lỗi JavaScript.
- `.github/workflows/deploy.yml`: `ubuntu-latest`, quyền `contents: read`, `pages: write`, `id-token: write`; chạy `npm ci`, `npm run check`, `npm run build`, `npm run build:interview` rồi `git diff --exit-code -- artifact/interview.html` (file artifact đã commit phải trùng bản build); deploy bằng `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`.
- `package-lock.json` có sẵn gói nhị phân Linux (`@rolldown/binding-linux-x64-gnu`, `lightningcss-linux-x64-gnu`) nên `npm ci` trên Ubuntu không thiếu gói.

**Quyết định tự đưa ra**

- Node trong CI là `lts/*`.
- Không thêm plugin CSP riêng cho bản build: CSP trong `index.html` đã chặn mọi tên miền khác (`default-src 'self'`); script nội tuyến duy nhất là đoạn đặt theme trước khi vẽ.
- CI không chạy Playwright (kế hoạch chỉ yêu cầu `check` và `build`), để workflow nhanh. e2e chạy trên máy bằng `npm run e2e`.

**Chưa kiểm (cần tài khoản của người dùng):** workflow chạy thật trên GitHub và trang Pages thật mở được. Cần người dùng push và chọn nguồn "GitHub Actions" trong Settings, Pages.

## T14. README và rà soát bản 1 — xong

**Bằng chứng**

- `npm run e2e -- full-loop` → 1 passed (`tests/e2e/full-loop.spec.ts`): phỏng vấn 5 câu bằng AI giả với keyword ưu tiên SQL, API testing (bỏ qua câu API testing), tải file `.md`, nạp vào Dashboard qua ô chọn file, thấy "Cần nắm lại: API testing" (mức Cần ôn, 51 điểm), bấm Tạo ghi chú (form điền sẵn câu hỏi), lưu, thẻ đổi thành "Mở ghi chú", quét JD mẫu → API testing ở nhóm Đã có, không ở nhóm Chưa có.
- `npm run check` → 80 passed. `npm run e2e` → 35 passed (1,2 phút).
- Ảnh trong `screenshots/` chụp từ app thật (dashboard sáng, quét JD, phòng phỏng vấn, dashboard tối 390 px), đã mở xem.

**Đã làm:** `README.md` (thay file UTF-16 một dòng cũ): app làm gì, ảnh màn hình, một vòng luyện, chạy trên máy, bảng lệnh, fork và bật Pages, đăng artifact, sao lưu, giới hạn, chi phí 0 đồng.

**Quyết định tự đưa ra:** ảnh README để ở `screenshots/` ở gốc repo (không đặt trong `docs/` để giữ nguyên bộ tài liệu).

**Báo cáo bản 1:** Phần A và Phần B chạy đủ vòng trên máy với AI giả. Chưa kiểm: Pages thật và artifact thật (cần tài khoản người dùng, xem cuối file).

## T20. Thẻ ghi nhớ — xong

**Bằng chứng**

- `tests/unit/srs.test.ts` 16 test qua: mỗi dòng của bảng lịch ôn (`docs/02-du-lieu.md` mục 6) một test (tạo ghi chú; Nhớ ở bước 0, 1, 2, 3, 4; Quên; tự chọn Đã nắm, Đang ôn, Chưa nhớ), chuỗi Nhớ liên tiếp ra đúng 1, 3, 7, 14 ngày; qua nửa đêm (23:59 và 00:01 giờ Việt Nam); đổi múi giờ (Việt Nam sang Los Angeles: hạn lưu bằng ngày lịch, "hôm nay" theo nơi đang ở); qua ngày đổi giờ mùa hè ở New York vẫn cộng đúng ngày lịch.
- `tests/e2e/review.spec.ts` 5 test qua: lật thẻ (focus vào đáp án), Nhớ, Hoàn tác, sang ngày mai thẻ quay lại, Quên, mức độ thuộc trong Ghi chú cập nhật, đồng hồ cố định 23:59 rồi 00:01 thì thẻ mới đến hạn; thẻ Đã nắm không vào lịch; chưa có ghi chú thì mời thêm; sáng và tối ở 360 px không cuộn ngang, axe không lỗi; B1-07 câu hỏi trùng sau chuẩn hóa hiện ghi chú cũ và vẫn lưu được.
- `npm run check` → 96 passed. `npm run e2e` → 40 passed.
- Đã chụp và xem màn Ôn tập: sáng 1280, tối 360 (thanh dưới 5 mục vẫn vừa).

**Đã làm:** `src/features/review/ReviewPage.tsx`, route `#/review`, mục "Ôn tập" trên thanh điều hướng, `dueCards` và `nextReviewText` trong `src/core/srs.ts`.

**Quyết định tự đưa ra**

- "Hôm nay" lấy một lần khi mở màn Ôn tập; mở lại trang thì tính lại.
- Thẻ đến hạn gồm cả thẻ quá hạn, hạn cũ trước, cùng hạn thì ghi chú tạo trước đứng trước.
- Mỗi lần Nhớ hoặc Quên có thông báo lần ôn sau kèm nút Hoàn tác 5 giây (trả lại bước, hạn và mức độ thuộc cũ).
- Đáp án hiện bằng chữ thường giữ xuống dòng, giống thẻ ghi chú.

## T21. Đếm ngược và việc hôm nay — xong

**Bằng chứng**

- `tests/unit/countdown.test.ts` 10 test qua: chưa có ngày thì không có kế hoạch; thứ tự must trước, điểm thấp trước, chưa có điểm coi là 0, bỏ keyword có ghi chú Đã nắm; còn 0, 1, 2, 10 ngày (số ngày học và số keyword mỗi ngày); đã qua ngày (báo đã qua, không có việc hôm nay); lỡ ngày thì phần còn lại tự dồn; mọi keyword đã nắm; câu đếm ngược.
- `tests/e2e/countdown.spec.ts` 3 test qua: nhập ngày ở trang JD, còn 10 ngày → 1 keyword mỗi ngày; Dashboard có thẻ "Việc hôm nay" với đếm ngược của JD và link tạo ghi chú; tạo ghi chú Đã nắm thì keyword rời danh sách; hôm nay phỏng vấn → mọi keyword còn lại; đã qua ngày → Dashboard không còn đếm ngược của JD; xóa ngày; sáng và tối 360 px không cuộn ngang, axe không lỗi.
- `npm run check` → 106 passed. `npm run e2e` → 43 passed.
- Đã chụp và xem: thẻ Đếm ngược ở trang JD (sáng 1280), Dashboard có Việc hôm nay (tối 360).

**Đã làm:** `src/core/countdown.ts` (`studyPlan`, `countdownText`), thẻ Đếm ngược trong `src/features/jobs/JobCountdown.tsx`, `src/features/dashboard/TodayCard.tsx` ở đầu Dashboard.

**Quyết định tự đưa ra**

- Thẻ "Việc hôm nay" đứng ngay dưới tiêu đề Dashboard (docs/03 chưa nói chỗ đặt), chỉ hiện khi có ghi chú hoặc có JD còn hạn. JD gần ngày nhất đứng trước.
- Điểm keyword lấy theo cách tính của Dashboard (`keywordScores`, 3 câu gần nhất), tính cả phiên mẫu nếu đang có.
- Keyword trong danh sách hôm nay là link: đã có ghi chú thì mở ghi chú, chưa có thì mở form tạo ghi chú điền sẵn keyword.
- `daysLeft` = 0 hoặc 1 hoặc 2 đều cho 1 ngày học (theo công thức `max(1, daysLeft - 1)`), nên mọi keyword còn lại là việc hôm nay.

## T22. Luyện điểm yếu và đáp án tham khảo — xong

**Bằng chứng**

- `tests/unit/interviewMachine.test.ts` 28 test qua (thêm 7): câu bỏ qua và câu dưới 60 điểm mà lượt chấm không có đáp án thì gọi thêm một lần, chỉ gửi số câu và câu hỏi; chỉ có câu bỏ qua thì không chấm nhưng vẫn soạn đáp án; lượt chấm đã có đáp án thì không gọi thêm; bản tắt đáp án thì không gọi; lỗi thì Thử lại về đúng bước, hoặc bỏ bước này ra báo cáo không mất điểm; kiểm kết quả thiếu, thừa, rỗng; phong cách không đổi prompt chấm (đã có từ T10) và không đổi prompt đáp án.
- `tests/e2e/weak-practice.spec.ts` 4 test qua: nút "Sao chép keyword để phỏng vấn lại" trên Dashboard chép đúng các keyword dưới 60 điểm, mỗi dòng một keyword, yếu nhất trước; dán thẳng vào ô keyword của Phần A, câu 1 hỏi đúng keyword yếu nhất (đọc từ file `.md`); báo cáo Phần A có "Đáp án tham khảo" với "AI soạn, cần kiểm lại." cho câu bỏ qua, không có cho câu 79 điểm; nạp file vào web thì trang chi tiết phiên hiện lại đáp án; soạn đáp án lỗi thì Thử lại hoặc "Bỏ qua đáp án tham khảo"; ba phong cách, mặc định Thân thiện.
- `npm run check` → 113 passed. `npm run e2e` → 47 passed. `npm run build:interview` → 110 KB.
- Đã chụp và xem: báo cáo Phần A có đáp án tham khảo (sáng), Dashboard có nút sao chép (tối 360).

**Quyết định tự đưa ra**

- Mâu thuẫn tài liệu: A-11 (`docs/01`) đòi đáp án tham khảo cho mọi câu dưới 60 điểm, còn `docs/04` mục 5 chỉ gửi câu đã trả lời đi chấm và `prompts/artifact-score.txt` chỉ đòi đáp án khi có tiêu chí từ 2 trở xuống. Với trọng số hiện tại, câu đã trả lời dưới 60 điểm luôn có tiêu chí từ 2 trở xuống, nên chỗ hở chỉ là câu bỏ qua và lúc AI quên soạn. Theo thứ tự ưu tiên (`01` trước `04`), app giữ nguyên cách chấm của `docs/04` và gọi thêm một lần (tối đa 5 câu mỗi lần) để soạn đáp án cho các câu còn thiếu. Prompt này nằm trong `src/core/interviewAI.ts` (`REFERENCE_PROMPT`) để không sửa thư mục `prompts/`. Chỉ gửi số câu và câu hỏi, không gửi câu trả lời.
- Trang chi tiết phiên trên web hiện thêm thẻ "Đáp án tham khảo" (chữ thường, không HTML) khi file có `referenceAnswer`.
- Nút sao chép đặt ở đầu khu "Kiến thức cần nắm lại", theo thứ tự yếu nhất trước như các thẻ.

## T23. Kho chuyện STAR — xong

**Bằng chứng**

- `tests/unit/stories.test.ts` 9 test qua: form bắt buộc tiêu đề và bốn phần STAR, keyword tối đa 8, lỗi tiếng Việt; tìm không dấu trên tiêu đề, phần STAR và keyword kể cả tên đồng nghĩa, rỗng thì mới sửa trước; lưu dùng chung keyword với ghi chú, sửa giữ id, xóa rồi hoàn tác, keyword chuyện đang dùng không bị dọn; xuất sao lưu có chuyện, nhập lại đúng keyword; file sao lưu bản 1 không có `stories` vẫn nhập được (cùng với test cũ trong `db.test.ts`).
- `tests/e2e/stories.spec.ts` 5 test qua: tab "Kho chuyện STAR" trong Ghi chú; lưu form trống báo lỗi tại trường và focus trường lỗi đầu; thêm, xem đủ bốn phần, tìm không dấu, sửa, xóa rồi hoàn tác; tìm trong tab Câu hỏi và đáp án hiện "Có 1 chuyện STAR khớp" và chuyển sang tab chuyện giữ từ khóa; file sao lưu tải từ Cài đặt có chuyện kèm keyword; sáng và tối 360 px không cuộn ngang, axe không lỗi.
- `npm run check` → 122 passed. `npm run e2e` → 52 passed.
- Đã chụp và xem: danh sách chuyện (sáng 1280), form thêm chuyện (tối 360).

**Quyết định tự đưa ra**

- Bắt buộc đủ bốn phần STAR và tiêu đề tối thiểu 3 ký tự; keyword không bắt buộc (chuyện có thể dùng cho nhiều câu hỏi hành vi).
- "Có trong tìm kiếm": tab chuyện có ô tìm riêng; ô tìm ở tab ghi chú báo số chuyện khớp và mở tab chuyện với cùng từ khóa, thay vì trộn chuyện vào danh sách ghi chú.
- Không thêm trường mới vào `Story` (giữ đúng `docs/02` mục 5), nên không đổi phiên bản sao lưu.

## T30. Giọng nói — xong trên máy, phần trong artifact chưa kiểm

**Bằng chứng**

- `tests/e2e/speech.spec.ts` 3 test qua (nhận giọng nói giả lập bằng `addInitScript`, không gọi dịch vụ thật): trình duyệt không có `SpeechRecognition`/`webkitSpeechRecognition` thì không có nút micro; lần đầu bấm "Nói" hiện thông báo "Trình duyệt có thể gửi âm thanh tới nhà cung cấp của nó", Hủy thì không bật; bật thì ngôn ngữ `vi-VN`, đoạn đang nghe hiện tạm, đoạn chốt nối vào ô nhập sau chữ đã gõ, sửa rồi gửi bình thường; lần sau không hỏi lại; từ chối quyền micro (`not-allowed`) thì báo rõ, nút về trạng thái tắt, vẫn gõ và gửi được. axe không lỗi khi hộp thoại mở.
- `npm run check` → 122 passed. `npm run e2e` → 55 passed. `npm run build:interview` → 114 KB.
- Đã chụp và xem ô nhập có nút "Nói": tối 360, sáng 1000.

**Đã làm:** `interview/src/speech.ts` (`Listener`, `speechSupported`, câu báo lỗi), nút "Nói"/"Dừng nghe" (`aria-pressed`) cạnh nút Gửi, dòng trạng thái `role="status"`, dừng nghe khi gửi hoặc dừng buổi. `artifact/HUONG-DAN-DANG.md` và README: thêm capability `speech` và lưu ý về âm thanh.

**Quyết định tự đưa ra**

- Đã đồng ý thông báo một lần thì nhớ trong `localStorage` (`ic-speech-ok-v1`).
- Nghe liên tục (`continuous`), chỉ nối đoạn đã chốt vào ô nhập; người dùng bấm "Dừng nghe" để kết thúc.
- App không gọi `window.claude.use('speech')`: dùng thẳng API của trình duyệt; capability chỉ khai báo khi đăng artifact.
- Sửa test cũ `tests/e2e/sessions.spec.ts`: test phụ thuộc ngày chạy (file khung chat lấy ngày hôm nay làm mặc định, sang ngày 23/12 thì thứ tự lịch sử đổi và test mở nhầm phiên). Cố định đồng hồ trong test về ngày của fixture; điều kiện kiểm tra giữ nguyên.

**Chưa kiểm (cần tài khoản người dùng):** micro bên trong artifact trên claude.ai với capability `speech`.

## T31. So CV với JD — xong

**Bằng chứng**

- `tests/unit/jd.test.ts` thêm 2 test: prompt `cv-jd.txt` điền đủ JD và CV, không còn `{{`, chữ `{{...}}` nằm trong CV không bị điền lại; kiểm độ dài CV (100 đến 20.000 ký tự).
- `tests/e2e/cv.spec.ts` 4 test qua: CV ngắn báo lỗi, không tạo prompt; prompt chứa JD và CV, sao chép đúng; sau khi tạo prompt, đọc toàn bộ IndexedDB và `localStorage` của trang: có JD, không có chuỗi đánh dấu trong CV; URL không chứa CV; file sao lưu xuất từ Cài đặt không chứa CV; quay lại trang JD thì ô CV trống; "Xóa CV" làm trống ô và prompt; sáng và tối 360 px không cuộn ngang, axe không lỗi.
- `npm run check` → 124 passed. `npm run e2e` → 59 passed.
- Đã chụp và xem thẻ "So CV với JD": sáng 1280, tối 360.

**Quyết định tự đưa ra**

- Thẻ "So CV với JD" ở cuối trang chi tiết JD, dùng nội dung JD đã lưu. CV chỉ nằm trong state của React; không tự lưu nháp.
- Nhắc xóa số điện thoại, địa chỉ, email trước khi dán, giống lời nhắc khi quét JD.

## T32. Bộ câu hỏi mẫu — xong

**Bằng chứng**

- `tests/unit/questionBank.test.ts` 36 test qua: bộ có 32 câu (trong khoảng 28-35), mọi câu là IT, Tester, ghi nguồn "Bộ câu hỏi mẫu của app"; mỗi câu một test đạt `noteFormSchema`; không trùng câu hỏi sau chuẩn hóa; có đủ ba độ khó; nhập cả bộ trong một transaction, keyword dùng chung, nhập xong thì mọi câu bị nhận ra là đã có.
- `tests/e2e/question-bank.spec.ts` 3 test qua: mở từ Ghi chú, có lời nhắc đọc lại; xem trước đáp án; chọn 2 câu, nhập; mở lại thì 2 câu đó bị khóa và ghi "Đã có"; "Chọn tất cả" chỉ chọn câu chưa có; nhập phần còn lại; mọi câu mới đến hạn ôn hôm nay; sáng và tối 360 px không cuộn ngang, axe không lỗi.
- `npm run check` → 160 passed. `npm run e2e` → 62 passed.
- Đã chụp và xem ngăn "Bộ câu hỏi mẫu IT Tester": sáng 1280, tối 360.

**Đã làm:** `src/core/questionBank.ts` (32 câu), `src/features/notes/QuestionBankDialog.tsx`, nút "Bộ câu hỏi mẫu" trong Ghi chú (và "Xem bộ câu hỏi mẫu" khi chưa có ghi chú), `repo.createNotes` nhập nhiều ghi chú trong một transaction.

**Cần người dùng đọc lại:** toàn bộ 32 câu hỏi và đáp án trong `src/core/questionBank.ts` do agent tự soạn (không chép từ sách hay website). Nội dung có thể chưa khớp kinh nghiệm hoặc cách gọi tên ở nơi bạn ứng tuyển; hãy đọc và sửa trước khi học thuộc. Trong app, ngăn chọn câu cũng nhắc điều này.

**Quyết định tự đưa ra**

- Câu nhập vào ở mức "Chưa nhớ", đến hạn ôn ngay hôm nay.
- Câu đã có trong kho (trùng câu hỏi sau chuẩn hóa) không cho chọn lại, để không tạo bản trùng.

## Nghiệm thu cuối — xong trên máy, phần trên tài khoản chưa kiểm

Bảng nghiệm thu đã điền trong `docs/05-ke-hoach.md`. Ô của T13 chưa tick vì còn chờ người dùng bật Pages.

**Bằng chứng (23/12/2026)**

- `npm run check` → tsc, eslint 0 cảnh báo, 162 unit test qua, kiểm giấy phép qua.
- `npm run e2e` → 65 qua (Chromium, cũng là nhân của Edge).
- `npm run e2e:browsers` → 75 qua, 1 bỏ qua (Firefox, WebKit).
- `npm run build` qua. `npm run build:interview` qua: 114 KB, `artifact/interview.html` không đổi.
- Thời gian mở trang lần đầu (Chromium, bản build, không cache, giả lập mạng): 4G (9 Mbps, 85 ms) 747 ms; 4G chậm (1,6 Mbps, 150 ms) 1.944 ms. Đo với `vite preview` không nén; GitHub Pages có gzip nên sẽ nhanh hơn.
- Dashboard 100 phiên, bản build, 3 lần đo (ms): Chromium 256/185/147, Firefox 673/367/346, WebKit 731/388/366. Đều dưới 1 giây.

**Thêm cho nghiệm thu**

- `tests/e2e/storage.spec.ts` (N-03): giả lập `QuotaExceededError` khi ghi. Màn hình báo lỗi bằng chữ, form vẫn giữ nội dung, gỡ lỗi xong thì lưu được.
- `tests/unit/migration.test.ts` (N-04): database Dexie bản 1 tạo bằng tay vẫn mở, đọc và ghi được với mã hiện tại.
- `tests/e2e/keyboard.spec.ts`: trọn vòng chỉ dùng bàn phím.
- `tests/e2e/full-loop.spec.ts`: hai biến thể, sáng 1280 và tối 360. Bắt mọi request: không có request nào ra ngoài localhost.
- `scripts/check-licenses.mjs`, gọi trong `npm run check` (lệnh riêng: `npm run licenses`).
- `npm run e2e:browsers` chạy trên Firefox và WebKit.

**Quyết định tự đưa ra**

- `npm run e2e` chỉ chạy Chromium, để vòng làm việc nhanh. `npm run e2e:browsers` chạy các spec giao diện chính trên Firefox và WebKit. Những phần không chạy trên hai trình duyệt này, và lý do:
  - Các test cần cấp quyền clipboard: `countdown.spec.ts` và một test trong `interview.spec.ts`. Playwright không cấp được quyền `clipboard-read`/`clipboard-write` trên Firefox, WebKit. Đây là giới hạn của công cụ test.
  - Test "100 phiên vẽ dưới 1 giây" chạy trên máy chủ dev. Ở chế độ dev, Firefox và WebKit chậm hơn (khoảng 1,1 đến 1,3 giây ở lần chạy đầu). Đã đo lại trên bản build ở cả ba trình duyệt, số đo ở trên.
  - Test điều hướng bằng bàn phím trên WebKit. WebKit, giống Safari mặc định, không đưa phím Tab tới link; Alt+Tab trên Playwright Windows cũng không. Người dùng Safari bật "Press Tab to highlight each item" trong cài đặt. Test này vẫn chạy trên Chromium và Firefox.
- `dashboard.spec.ts`: thêm bước chờ hộp thoại đóng (lưu xong) rồi mới rời trang. WebKit để lộ race này. Đây là lỗi của test, không phải của app.

**Mã yêu cầu → kiểm tra**

| Mã | Kiểm tra |
| --- | --- |
| A-01 | `interview.spec.ts` (thiết lập, giá trị mặc định), `interviewMachine.test.ts` |
| A-02 | `interview.spec.ts` (Câu x/y, Enter gửi, Shift+Enter xuống dòng, trạng thái đang trả lời) |
| A-03 | `interviewMachine.test.ts` (AI trả hành động không cho phép bị chặn); prompt `prompts/` qua `interviewAI.ts`; phần giữ vai của AI thật chưa kiểm |
| A-04 | `interviewMachine.test.ts` (quá 2 câu phụ, câu phụ không tính tổng) |
| A-05 | `interviewMachine.test.ts` (bỏ qua câu chính, bỏ qua câu phụ), `keyboard.spec.ts` |
| A-06 | `interviewMachine.test.ts` (dừng giữa chừng, dừng khi chưa trả lời), `interview.spec.ts` |
| A-07 | `interview.spec.ts` (màn hình báo cáo), `core.test.ts` (điểm do máy tính) |
| A-08 | `interview.spec.ts`, `full-loop.spec.ts`, `keyboard.spec.ts` (tải file `.md` và nạp vào web; nút Sao chép nội dung) |
| A-09 | `interview.spec.ts` (lỗi giữa chừng không mất câu trả lời, nút Thử lại, tải lại thì tiếp tục) |
| A-10 | `interviewMachine.test.ts` (70% keyword với 5, 10, 15 câu) |
| A-11 | `interviewMachine.test.ts`, `weak-practice.spec.ts` |
| A-12 | `weak-practice.spec.ts`, `interviewMachine.test.ts` (đổi phong cách không đổi prompt chấm) |
| A-13 | `speech.spec.ts` |
| B1-01…B1-05 | `notes.spec.ts`, `search.test.ts`, `schemas.test.ts`, `db.test.ts` (gộp keyword) |
| B1-06 | `db.test.ts` (xuất, nhập, file hỏng, ba cách xử lý trùng), `stories.spec.ts` |
| B1-07 | `review.spec.ts` (cảnh báo trùng) |
| B2-01…B2-08 | `jobs.spec.ts`, `jd.test.ts` |
| B2-09 | `countdown.test.ts`, `countdown.spec.ts` |
| B2-10 | `jd.test.ts`, `cv.spec.ts` |
| B3-01…B3-03, B3-11, B3-12 | `sessions.spec.ts`, `sessions.test.ts` |
| B3-04…B3-10 | `dashboard.spec.ts`, `dashboard.test.ts` |
| B3-13 | `chat-mode.spec.ts`, `chatPrompts.test.ts` |
| B3-14 | `weak-practice.spec.ts` |
| C-01 | `shell.spec.ts` (theo hệ điều hành, ghi nhớ, không nháy) |
| C-02 | Kiểm tay qua ảnh `screenshots/` và ảnh chụp sáng, tối ở mỗi việc giao diện |
| C-03 | axe trong các spec giao diện (tương phản, nhãn), `keyboard.spec.ts`, `shell.spec.ts` |
| C-04 | Kiểm không cuộn ngang ở 360 px trong các spec giao diện, `full-loop.spec.ts` |
| N-01 | `dashboard.spec.ts` (100 phiên), số đo mở trang qua 4G ở trên |
| N-02 | `npm run e2e` (Chromium/Edge), `npm run e2e:browsers` (Firefox, WebKit/Safari) |
| N-03 | `storage.spec.ts` |
| N-04 | `migration.test.ts` |
| R-01 | `srs.test.ts`, `review.spec.ts` |
| R-02 | `countdown.test.ts`, `countdown.spec.ts` |
| R-03 | `stories.test.ts`, `stories.spec.ts` |
| R-04 | `questionBank.test.ts`, `question-bank.spec.ts` |

**Còn chờ người dùng (chưa kiểm)**

1. Push lên repo công khai và bật GitHub Pages với nguồn "GitHub Actions".
2. Đăng `artifact/interview.html` thành artifact trong tài khoản Claude.
3. Thử phỏng vấn trong ChatGPT Free bằng prompt sao chép từ web.
