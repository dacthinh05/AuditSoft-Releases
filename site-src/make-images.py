"""Nén ảnh trang chủ: python site-src/make-images.py <thư mục ảnh muse>
Khung cắt cố định theo tỉ lệ nên đổi ảnh không xê dịch bố cục."""
import sys
from pathlib import Path
from PIL import Image, ImageOps

src = Path(sys.argv[1])
out = Path(__file__).parent / 'images'
# tên ra: (ảnh nguồn, tỉ lệ, các bề rộng)
JOBS = {
    'hero': ('a2-hero-may-tinh.png', 2 / 1, (960, 1440, 2000)),
    'hero-dt': ('a2-hero-dien-thoai.png', 1 / 1, (420, 800, 1125)),
    'xem': ('a2-xem-phan-mem.png', 4 / 3, (480, 800, 1280)),
}
for f in out.glob('*'):
    f.unlink()
for name, (source, ratio, widths) in JOBS.items():
    im = Image.open(src / source).convert('RGB')
    w, h = im.size
    w, h = (w, round(w / ratio)) if w / h <= ratio else (round(h * ratio), h)
    im = ImageOps.fit(im, (w, h))
    for width in widths:
        r = im.resize((width, round(width / ratio)), Image.LANCZOS)
        r.save(out / f'{name}-{width}.avif', quality=55, speed=3)
        r.save(out / f'{name}-{width}.webp', quality=76, method=6)
    print(name, '<-', source)
# Biểu tượng InvoiceDesk ở menu chỉ hiện 24 đến 32 px, bản gốc 512 px nặng 62 KB.
icon = Image.open(Path(__file__).parents[1] / 'assets/invoicedesk.png').convert('RGBA').resize((96, 96), Image.LANCZOS)
icon.save(out / 'invoicedesk-96.webp', quality=85, method=6)
# Ảnh chụp đầu trang sản phẩm: thêm cỡ 800 px cho điện thoại.
for shot in ('auditsoft', 'invoicedesk', 'taxinsight', 'vietstock'):
    im = Image.open(Path(__file__).parents[1] / f'assets/shot-{shot}.webp').convert('RGB')
    im.resize((800, round(800 * im.height / im.width)), Image.LANCZOS).save(out / f'shot-{shot}-800.webp', quality=82, method=6)
poster = Image.open(Path(__file__).parents[1] / 'assets/poster-invoicedesk.jpg').convert('RGB')
poster.resize((1280, 720), Image.LANCZOS).save(out / 'poster-invoicedesk.webp', quality=80, method=6)
for f in sorted(out.glob('*')):
    print(f.name, f.stat().st_size)
