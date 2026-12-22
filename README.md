# Interview Coach

App luyện phỏng vấn cho một người dùng, chi phí vận hành 0 đồng. Không máy chủ, không đăng nhập, không khóa API.

- **Phòng phỏng vấn** (Phần A): một file HTML chạy thành artifact trong tài khoản Claude của bạn. AI hỏi từng câu, bạn trả lời trong khung chat, cuối buổi AI chấm và app xuất file `.md`.
- **Web** (Phần B): trang tĩnh trên GitHub Pages. Ghi chú câu hỏi và đáp án, quét JD (mô tả công việc) để biết còn thiếu gì, Dashboard điểm số từ các file `.md`.

Hai phần chỉ trao đổi qua file `.md` và chữ sao chép. Dữ liệu web nằm trong trình duyệt của bạn (IndexedDB), không gửi đi đâu.

| Dashboard | Phòng phỏng vấn |
| --- | --- |
| ![Dashboard với dữ liệu mẫu](screenshots/dashboard.png) | ![Phòng phỏng vấn đang hỏi](screenshots/phong-phong-van.png) |
| **Quét JD** | **Chế độ tối trên điện thoại** |
| ![Kết quả quét JD: Đã có và Chưa có](screenshots/quet-jd.png) | ![Dashboard chế độ tối](screenshots/dashboard-toi-dien-thoai.png) |

## Một vòng luyện

1. Trên web, bấm **Bắt đầu phỏng vấn**. Có link artifact thì mở phòng phỏng vấn; không có thì chọn **Trong khung chat** và dán prompt vào Claude hoặc ChatGPT.
2. Trả lời 5, 10 hoặc 15 câu. Cuối buổi bấm **Tải file .md**.
3. Trên Dashboard, bấm **Nạp file** (hoặc kéo file vào trang). Xem điểm, keyword cần nắm lại.
4. Bấm **Tạo ghi chú** ở keyword yếu để ghi câu hỏi và đáp án của bạn.
5. Có JD mới, vào **Quét JD**: dán JD, sao chép prompt sang AI, dán kết quả về. App chia keyword thành **Đã có** (đã có ghi chú) và **Chưa có**.
6. **Sao chép keyword để phỏng vấn** rồi dán vào ô keyword ưu tiên ở buổi sau.

Điểm số do máy tính từ điểm từng tiêu chí, không dùng con số AI tự cộng. Câu hỏi, điểm và đáp án tham khảo do AI soạn nên có thể sai: luôn kiểm lại.

## Chạy lần đầu

Dành cho người chưa từng lập trình. Làm một lần, khoảng 10 phút.

1. **Cài Node.js.** Vào [nodejs.org](https://nodejs.org), tải bản có chữ **LTS**, cài như phần mềm bình thường (cứ bấm Next). Node.js miễn phí.
2. **Giải nén** file zip, ví dụ ra `D:\interview-coach`.
3. **Mở cửa sổ lệnh trong thư mục đó.**
   - Windows: mở thư mục `interview-coach` trong File Explorer, bấm vào thanh địa chỉ, gõ `cmd` rồi Enter.
   - macOS: mở ứng dụng **Terminal**, gõ `cd ` (có dấu cách), kéo thư mục `interview-coach` thả vào cửa sổ, rồi Enter.
4. **Cài thư viện** (chỉ lần đầu, cần mạng, mất 1-3 phút). Gõ rồi Enter:

   ```sh
   npm ci
   ```

5. **Chạy app.** Gõ rồi Enter:

   ```sh
   npm run dev
   ```

   Cửa sổ lệnh hiện một dòng như `Local: http://localhost:5173/`. Giữ Ctrl (macOS: Cmd) và bấm vào địa chỉ đó, hoặc chép địa chỉ vào trình duyệt.
6. **Tắt app:** quay lại cửa sổ lệnh, bấm `Ctrl + C`. Lần sau chỉ cần làm lại bước 3 và 5.

Dữ liệu (ghi chú, phiên phỏng vấn) nằm trong trình duyệt bạn dùng, ở địa chỉ `localhost:5173`. Đổi trình duyệt hoặc xóa dữ liệu trình duyệt là mất, nên thỉnh thoảng vào **Cài đặt** bấm **Xuất file sao lưu**.

**Đăng phòng phỏng vấn lên Claude của bạn** (làm một lần, cần tài khoản [claude.ai](https://claude.ai), bản miễn phí là đủ):

1. Trên claude.ai, mở **Settings**, **Capabilities**, bật **Create and edit files**.
2. Mở chat mới, đính kèm file `artifact/interview.html` trong thư mục app, gửi câu: *"Hãy đăng file HTML này thành artifact, giữ nguyên toàn bộ mã. Khai báo ba capability: sample, downloads và speech. Để riêng tư."*
3. Mở artifact vừa tạo, cho phép nó dùng Claude khi được hỏi. Chép link artifact, dán vào ô **Link artifact** trong **Cài đặt** của web.

Chi tiết và cách xử lý khi lỗi: [artifact/HUONG-DAN-DANG.md](artifact/HUONG-DAN-DANG.md). Không có tài khoản Claude vẫn phỏng vấn được: trên web bấm **Bắt đầu phỏng vấn**, chọn **Trong khung chat** và dán prompt vào ChatGPT hay Claude.

**Không phải ngành IT?** Ô **Ngành** và **Vị trí** trong phòng phỏng vấn gõ tự do, ví dụ ngành "Game", vị trí "Technical Artist". Quét JD, ghi chú, kho chuyện STAR dùng được cho mọi ngành. Riêng **Bộ câu hỏi mẫu** chỉ có cho IT Tester, ngành khác bỏ qua nút này.

## Chạy trên máy

Cần [Node.js](https://nodejs.org) bản LTS (20.19 trở lên) và Git.

```sh
git clone https://github.com/<tên-bạn>/<tên-repo>.git
cd <tên-repo>
npm ci
npm run dev              # web: http://localhost:5173
npm run dev:interview    # phòng phỏng vấn với AI giả: http://localhost:5174
```

Phòng phỏng vấn khi chạy dev dùng AI giả, không gọi AI thật. Thêm `?mock=<kịch bản>` để thử lỗi: `rate_limited_once`, `invalid_json_once`, `refused_once`, `upstream_error_once`, `score_invalid_once`, `not_granted`. `?mock=none` để xem chế độ khung chat.

| Lệnh | Việc |
| --- | --- |
| `npm run dev` | Chạy web |
| `npm run dev:interview` | Chạy phòng phỏng vấn với AI giả |
| `npm run check` | Kiểm tra kiểu, lint, unit test |
| `npm run e2e` | Test trình duyệt bằng Playwright (lần đầu chạy `npx playwright install chromium`) |
| `npm run build` | Build web ra `dist/` |
| `npm run build:interview` | Build phòng phỏng vấn ra `artifact/interview.html` |

## Đưa web lên GitHub Pages

1. Fork repo này (hoặc tạo repo công khai mới rồi push mã lên). Tên repo đặt gì cũng được: web dùng đường dẫn tương đối.
2. Trong repo trên GitHub, mở **Settings**, **Pages**. Ở **Build and deployment**, mục **Source**, chọn **GitHub Actions**.
3. Push lên nhánh `main` (hoặc mở tab **Actions**, chọn **Deploy**, bấm **Run workflow**).
4. Chờ workflow xong (khoảng 1-2 phút). Link trang là `https://<tên-bạn>.github.io/<tên-repo>/`, cũng hiện trong **Settings**, **Pages**.

Workflow ở [.github/workflows/deploy.yml](.github/workflows/deploy.yml) chạy `npm run check`, build web, và báo lỗi nếu `artifact/interview.html` đã commit cũ hơn mã nguồn.

## Đăng phòng phỏng vấn

Làm theo [artifact/HUONG-DAN-DANG.md](artifact/HUONG-DAN-DANG.md): đính kèm `artifact/interview.html` vào một chat trên claude.ai, nhờ Claude đăng thành artifact với các capability `sample`, `downloads` và `speech`, rồi chép link vào **Cài đặt** của web.

Không đăng được hoặc tài khoản không cho artifact gọi Claude: vẫn phỏng vấn được bằng chế độ khung chat trên web.

## Sao lưu

Dữ liệu chỉ nằm trong trình duyệt đang dùng. Xóa dữ liệu trình duyệt hoặc đổi máy là mất.

- **Cài đặt**, **Xuất file sao lưu**: tải file `interview-coach-backup_<ngày>.json`. Web nhắc khi đã hơn 7 ngày chưa sao lưu mà có thay đổi.
- **Nhập file sao lưu**: chọn file sao lưu. Khi có dữ liệu trùng, chọn giữ bản đang có, thay bằng bản trong file, hoặc giữ cả hai.
- Giữ cả các file `interview_*.md`: nạp lại vào Dashboard bất cứ lúc nào.
- `.gitignore` chặn `interview_*.md` và `interview-coach-backup_*.json` để bạn không lỡ commit dữ liệu thật lên repo công khai.

## Giới hạn

- Phòng phỏng vấn dùng lượt miễn phí của tài khoản Claude đang đăng nhập. Hết lượt thì phiên được giữ, thử lại sau.
- Quét JD và chế độ khung chat cần bạn sao chép qua lại với AI bằng tay: web không gọi AI.
- Một người dùng, một trình duyệt. Không đồng bộ giữa các máy (dùng file sao lưu để chuyển).
- "Tự tin" chỉ đo qua cách viết (độ dài, từ ngập ngừng), không phải giọng nói.
- AI có thể hỏi lệch, chấm sai hoặc soạn đáp án sai.

## Chi phí 0 đồng

- Không gọi API trả phí, không có ô nhập khóa API.
- Web là trang tĩnh trên GitHub Pages, miễn phí với repo công khai. GitHub Actions chạy trên `ubuntu-latest`, miễn phí với repo công khai.
- Không máy chủ, không database trên mạng, không analytics, không tên miền riêng, không font tải từ mạng.
- Mọi thư viện là mã nguồn mở (MIT, Apache-2.0, BSD, ISC).

## Tài liệu

Yêu cầu, dữ liệu, giao diện và kế hoạch nằm trong [docs/](docs/). Tiến độ và bằng chứng từng việc ở [PROGRESS.md](PROGRESS.md).
