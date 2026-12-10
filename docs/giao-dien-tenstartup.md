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
| `images/` | Ảnh đã nén; nén lại bằng `python site-src/make-images.py <thư mục ảnh gốc>` |
| `fonts/` | Be Vietnam Pro đã rút gọn còn bộ chữ Latin và tiếng Việt, giấy phép OFL |
| `bundle.mjs` | Gói trang chủ thành một tệp HTML nhúng sẵn ảnh, phông và video |

Đo trước mỗi lần đăng (cần Node 22 trở lên và Chrome):

    node site-src/do-trang.mjs _site --json so-do.json --anh thu-muc-anh
    node site-src/do-trang.mjs _site --lighthouse 3

Lệnh đầu đo mọi trang trong sitemap ở 1440, 1024, 768, 390, 360 và trả mã 1 khi không đạt: tràn ngang, bảng bị cắt mép,
lỗi console, liên kết hỏng trong trang; riêng điện thoại còn xét chữ dưới 12px, vùng chạm dưới 44px và trang chủ phải có
đúng một nút chính ở màn đầu. Liên kết giữa câu văn được miễn mốc 44px nhưng vẫn đếm. Thêm `--co 375,320` để đo cỡ khác.

Điều lệnh dựng tự làm:

- Link và dung lượng bộ cài lấy từ bản phát hành mới nhất trên GitHub, có hỏi lại đúng tệp. Không lấy được thì ẩn dung lượng và nút dẫn tới trang phát hành.
- "Bài mới" là ba bài có `datePublished` mới nhất trong `cam-nang/`.
- Mọi chỗ ghi giá, mã QR và số tài khoản đổi thành "Liên hệ". Còn sót thì lệnh dừng với mã lỗi 1.
- Trang nguồn đổi cấu trúc khiến lệnh không tìm thấy phần cần lấy thì cũng dừng, không đăng trang thiếu.
