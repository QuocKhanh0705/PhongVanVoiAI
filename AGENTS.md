# Hướng dẫn cho agent: Interview Coach

Bạn xây một app luyện phỏng vấn cho **một người dùng duy nhất**, chi phí vận hành **0 đồng**. Đọc file này trước, rồi làm theo `docs/05-ke-hoach.md` từ đầu đến cuối.

## App gồm gì

- **Phần A, phòng phỏng vấn:** một file HTML độc lập chạy dưới dạng Claude artifact. AI hỏi, người dùng trả lời trong chatbox, cuối buổi xuất file `.md`.
- **Phần B, web:** trang tĩnh trên GitHub Pages. Ghi chú câu hỏi và đáp án, quét JD, dashboard từ các file `.md`.
- Hai phần chỉ trao đổi qua file `.md` và chữ sao chép. Không phần nào gọi phần kia.

## Thứ tự đọc

1. `docs/01-yeu-cau.md`: app phải làm gì. Mỗi yêu cầu có mã, ví dụ B2-03.
2. `docs/02-du-lieu.md`: cấu trúc dữ liệu, chuẩn file `.md`, cách tính điểm.
3. `docs/03-giao-dien.md`: màn hình, màu, câu chữ.
4. `docs/04-phan-a.md`: cách gọi AI trong artifact.
5. `docs/05-ke-hoach.md`: thứ tự việc và điều kiện xong của từng việc.

Tài liệu mâu thuẫn nhau thì ưu tiên: file này, rồi `02`, `01`, `04`, `03`, `05`. Ghi mâu thuẫn vào `PROGRESS.md`.

## Luật cứng

**Chi phí**

1. Không gọi API trả phí. Không có ô nhập khóa API, không SDK của nhà cung cấp AI, không khóa trong mã, kể cả ở dạng tùy chọn.
2. Không máy chủ, không database trên mạng, không đăng nhập, không analytics, không tên miền riêng.
3. Repo để công khai. GitHub Actions chỉ dùng `ubuntu-latest`, không dùng larger runner.
4. Thư viện đi vào app phải là mã nguồn mở, giấy phép MIT, Apache-2.0, BSD hoặc ISC (DOMPurify dùng theo Apache-2.0). Công cụ build và test phải miễn phí và mã nguồn mở, cho phép thêm MPL-2.0.
5. Một chức năng chỉ làm được bằng cách trả phí thì bỏ, ghi lý do vào `PROGRESS.md`. Không tự thay bằng bản dùng thử.

**Dữ liệu**

6. Web không gửi dữ liệu người dùng ra ngoài. Sau khi tải trang, không có request nào tới tên miền khác.
7. Không commit dữ liệu thật của người dùng. `.gitignore` phải chặn `interview_*.md` và `interview-coach-backup_*.json`, trừ thư mục `fixtures/`.
8. Coi mọi nội dung nạp vào hoặc AI trả về là dữ liệu không tin cậy: kiểm tra bằng zod, hiện bằng text, hoặc Markdown đã qua DOMPurify.

**Tính đúng**

9. `reference/core.mjs` là chuẩn hành vi cho điểm số, keyword và đọc/ghi `.md`. Chuyển nó sang TypeScript, giữ nguyên các test.
10. Máy tính điểm, đếm từ và đo giờ. Không dùng con số AI tự cộng.
11. Không sửa file trong `fixtures/` hay nới lỏng test để test qua.

## Công nghệ đã chốt

| Việc | Dùng |
| --- | --- |
| Build web | Vite, TypeScript `strict`, React |
| Điều hướng | React Router với `HashRouter` (GitHub Pages không hỗ trợ đường dẫn SPA) |
| Lưu trữ | IndexedDB qua Dexie |
| Kiểm tra dữ liệu | zod |
| Biểu đồ | Chart.js |
| Markdown | marked và DOMPurify |
| Kiểu dáng | CSS thuần với biến CSS. Không dùng framework CSS |
| Font | Font hệ thống. Không tải font từ mạng |
| Phần A | TypeScript thuần, không React, build thành một file HTML bằng `vite-plugin-singlefile`, `minify: false` |
| Test | Vitest, fake-indexeddb, Playwright, @axe-core/playwright |

Dùng bản ổn định mới nhất lúc cài, commit `package-lock.json`. Cần thư viện ngoài bảng thì chỉ thêm khi thật sự không tự viết gọn được, và ghi lý do vào `PROGRESS.md`.

## Cấu trúc repo cần có

```text
AGENTS.md  CLAUDE.md  README.md  PROGRESS.md  .gitignore
docs/  prompts/  fixtures/  reference/     giữ nguyên từ bộ tài liệu này
index.html                                 web (Phần B)
src/core/                                  logic thuần, dùng chung cho A và B, không import React hay DOM
src/db/                                    Dexie, sao lưu
src/features/{dashboard,notes,jobs,review,stories,settings}/
src/ui/                                    thành phần dùng chung, theme.css
interview/index.html  interview/src/       Phần A
artifact/interview.html                    bản build của Phần A, có commit
tests/unit/  tests/e2e/
.github/workflows/deploy.yml
```

## Lệnh phải có

| Lệnh | Việc |
| --- | --- |
| `npm run dev` | Chạy web |
| `npm run dev:interview` | Chạy Phần A, dùng AI giả |
| `npm run check` | Kiểm tra kiểu, lint, unit test |
| `npm run e2e` | Playwright |
| `npm run build` | Build web ra `dist/` |
| `npm run build:interview` | Build Phần A ra `artifact/interview.html` |

## Cách làm việc

1. Làm lần lượt từng việc trong `docs/05-ke-hoach.md`. Không nhảy việc.
2. Mỗi việc: viết test từ điều kiện xong, viết mã, chạy `npm run check`, commit với mã việc ở đầu, ví dụ `T05: thêm ghi chú`.
3. Sau mỗi việc, cập nhật `PROGRESS.md`: việc đã xong, bằng chứng (lệnh và kết quả), quyết định tự đưa ra, điều còn vướng.
4. Mở app và nhìn màn hình thật ở cả hai chế độ sáng và tối trước khi báo một việc giao diện là xong.
5. Tài liệu không nói rõ thì chọn cách đơn giản nhất không phạm luật cứng, ghi lại, rồi làm tiếp. Chỉ dừng để hỏi khi cần tài khoản của người dùng hoặc khi việc sắp làm có thể mất dữ liệu.
6. Test hỏng thì sửa nguyên nhân. Không xóa, bỏ qua hay làm yếu test.
7. Không nói đã kiểm tra điều bạn chưa chạy. Phần chỉ kiểm được trong tài khoản của người dùng thì ghi "chưa kiểm".

## Việc chỉ người dùng làm được

Chuẩn bị sẵn mọi thứ, rồi đưa hướng dẫn từng bước cho các việc này:

- Tạo repo GitHub công khai và cho phép push.
- Chọn nguồn "GitHub Actions" trong Settings, Pages của repo.
- Đăng `artifact/interview.html` thành artifact trong tài khoản Claude của họ (`docs/04-phan-a.md`, mục 7).

Trong lúc chờ, làm tiếp các việc không phụ thuộc.

## Khi nào xong

Mọi việc trong kế hoạch đạt điều kiện xong, `npm run check` và `npm run e2e` đều qua, bảng nghiệm thu cuối `docs/05-ke-hoach.md` được điền đủ, và README giúp người mới tự chạy được app từ đầu.
