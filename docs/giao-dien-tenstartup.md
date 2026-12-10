# Giao diện tenstartup.com (giấy kem, sổ cái)

Dựng và xem thử ở máy (cần Node 20 trở lên, không cần cài gói nào):

    node site-src/build.mjs --out _site
    node site-src/bundle.mjs _site trang-chu.html

`build.mjs` không sửa các trang ở gốc repo. Các trang đó do bộ sinh trang ở kho mã nguồn phần mềm sinh ra;
lệnh dựng đọc chúng rồi ghi bản hoàn chỉnh vào thư mục `--out`.

| Tệp | Việc |
|---|---|
| `home.html`, `home.css`, `home.js` | Thân trang chủ |
| `so-cai.css` | Giao diện dùng chung, nối sau `assets/theme.css` rồi nhúng thẳng vào từng trang |
| `token-chung.css` | Danh sách 8 cỡ chữ và 4 mức bo góc dùng chung với lynxai.vn. Đây là bản gốc |
| `token.mjs` | Lúc dựng, đưa cỡ viết tay ở mọi trang về bậc gần nhất |
| `do-trang.mjs`, `do-trang.json` | Đo trước khi đăng; phần riêng của trang này nằm ở tệp json |
| `images/` | Ảnh đã nén; nén lại bằng `python site-src/make-images.py <thư mục ảnh gốc>` |
| `fonts/` | Be Vietnam Pro đã rút gọn còn bộ chữ Latin và tiếng Việt, giấy phép OFL |
| `bundle.mjs` | Gói trang chủ thành một tệp HTML nhúng sẵn ảnh, phông và video |

GitHub Actions đo mọi trang trước mỗi lần đăng. Không đạt thì dừng và trang đang chạy giữ nguyên, kể cả `version.json`
của lần đẩy đó. Đẩy lên nhánh `thu/...` thì chỉ dựng và đo, không đăng. Chạy ở máy (cần Node 22 trở lên và Chrome):

    node site-src/do-trang.mjs _site --json so-do.json --anh thu-muc-anh
    node site-src/do-trang.mjs _site --lighthouse 3

Lệnh đầu đo mọi trang trong sitemap ở 1440, 1024, 768, 390, 360, nền sáng (thêm `--toi` để đo nền tối). Mã 0 là đạt, 1 là trang không đạt, 2 là máy đo hỏng.
Trang không đạt khi: tràn ngang, bảng bị cắt mép, lỗi console, liên kết hỏng trong trang, cỡ chữ hoặc bo góc ngoài
`token-chung.css`; riêng điện thoại còn xét chữ dưới 12px, vùng chạm dưới 44px và trang chủ phải có đúng một nút chính ở
màn đầu. Liên kết giữa câu văn được miễn mốc 44px nhưng vẫn đếm. Thêm `--co 375,320` để đo cỡ khác.

`token-chung.css` và `do-trang.mjs` có bản chép ở repo lynxai.vn. Sửa ở đây trước rồi chép sang; bên đó có lệnh kiểm lệch.

Điều lệnh dựng tự làm:

- Link và dung lượng bộ cài lấy từ bản phát hành mới nhất trên GitHub, có hỏi lại đúng tệp. Không lấy được thì ẩn dung lượng và nút dẫn tới trang phát hành.
- "Bài mới" là ba bài có `datePublished` mới nhất trong `cam-nang/`.
- Mọi chỗ ghi giá, mã QR và số tài khoản đổi thành "Liên hệ". Còn sót thì lệnh dừng với mã lỗi 1.
- Trang nguồn đổi cấu trúc khiến lệnh không tìm thấy phần cần lấy thì cũng dừng, không đăng trang thiếu.
