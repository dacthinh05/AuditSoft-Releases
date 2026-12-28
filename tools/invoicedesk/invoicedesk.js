/* 1. Bàn 12 tháng và bảng kê. Hóa đơn sinh từ một hạt giống cố định, không phải dữ liệu của ai. */
(function () {
  'use strict';
  var NAM = 2025;
  var MUA = [14, 11, 15, 14, 16, 15, 16, 15, 16, 17, 17, 20];
  var BAN = [4, 3, 5, 5, 5, 5, 6, 5, 5, 6, 6, 7];
  var BEN = ['Công ty Ví dụ A', 'Công ty Ví dụ B', 'Công ty Ví dụ C', 'Công ty Ví dụ D', 'Công ty Ví dụ E', 'Siêu thị Ví dụ F', 'Quán ăn Ví dụ G', 'Khách hàng Ví dụ H', 'Khách hàng Ví dụ K'];
  var hat = 20251;
  function rnd() { hat = (hat * 48271) % 2147483647; return hat / 2147483647; }
  function chon(a) { return a[Math.floor(rnd() * a.length)]; }
  function hai(n) { return (n < 10 ? '0' : '') + n; }
  function tien(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function ngayCuoi(m) { return new Date(NAM, m + 1, 0).getDate(); }
  function $(id) { return document.getElementById(id); }

  // 186 tờ mua vào: 96 có mã, 45 không mã, 45 máy tính tiền.
  var dang = [];
  for (var i = 0; i < 186; i++) dang.push(i < 96 ? 'ma' : i < 141 ? 'khong' : 'mtt');
  for (i = 185; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = dang[i]; dang[i] = dang[j]; dang[j] = t; }

  var hd = [], k = 0, soBan = 0, soCuaBen = [312, 1048, 77, 2205, 640, 18230, 5411];
  for (var m = 0; m < 12; m++) {
    var thang = [];
    for (i = 0; i < MUA[m] + BAN[m]; i++) {
      var ban = i >= MUA[m], d = ban ? 'ma' : dang[k++];
      var ben = ban ? 7 + Math.floor(rnd() * 2) : d === 'mtt' ? 5 + Math.floor(rnd() * 2) : Math.floor(rnd() * 5);
      var truoc = d === 'mtt' ? 10000 * (12 + Math.floor(rnd() * 180)) : 100000 * (15 + Math.floor(rnd() * 620));
      thang.push({ m: m, ngay: 1 + Math.floor(rnd() * ngayCuoi(m)), chieu: ban ? 'ban' : 'mua', dang: d, ben: ben,
        truoc: truoc, thue: Math.round(truoc * chon([.08, .08, .1])), tt: '' });
    }
    thang.sort(function (a, b) { return a.ngay - b.ngay; });
    thang.forEach(function (h) {
      h.so = h.chieu === 'ban' ? ++soBan : (soCuaBen[h.ben] += 1 + Math.floor(rnd() * 9));
      h.kh = '1' + (h.dang === 'khong' ? 'K' : 'C') + '25' + (h.dang === 'mtt' ? 'MVD' : 'TVD');
      hd.push(h);
    });
  }
  // Hai cặp thay thế, một cặp điều chỉnh: tờ sau cùng bên bán, cùng số tiền gần nhau.
  var coMa = hd.filter(function (h) { return h.chieu === 'mua' && h.dang === 'ma'; });
  [[20, 27, 'Bị thay thế', 'Thay thế'], [58, 63, 'Bị thay thế', 'Thay thế'], [80, 88, 'Bị điều chỉnh', 'Điều chỉnh']].forEach(function (c) {
    var cu = coMa[c[0]], moi = coMa[c[1]];
    cu.tt = c[2]; moi.tt = c[3]; moi.ben = cu.ben; moi.so = cu.so + 3;
    if (c[3] === 'Thay thế') { moi.truoc = cu.truoc + 500000; moi.thue = Math.round(moi.truoc * .08); }
  });

  var TEN_DANG = { ma: 'Có mã', khong: 'Không mã', mtt: 'Máy tính tiền' };
  var loc = { m: -1, chieu: 'het', dang: 'het' }, hien = 6;
  function hop(h, boThang) {
    return (boThang || loc.m < 0 || h.m === loc.m) && (loc.chieu === 'het' || h.chieu === loc.chieu) &&
      (loc.dang === 'het' || (loc.dang === 'sua' ? h.tt : h.dang === loc.dang));
  }

  // Bàn 12 tháng
  var cot = [];
  for (m = 0; m < 12; m++) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'o-thang' + (m === 6 ? ' da-lai' : ''); b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<span class="o-ten"><span class="id-an">Tháng </span>' + (m + 1) + '</span><span class="o-ngay id-so">01/' + hai(m + 1) + '–' + ngayCuoi(m) + '/' + hai(m + 1) + '</span><span class="o-to" aria-hidden="true"></span><span class="o-dem id-so"></span>';
    var o = b.querySelector('.o-to'), cua = hd.filter(function (h) { return h.m === m; });
    cua.sort(function (a, c) { return thuTu(a) - thuTu(c); });
    var els = cua.map(function (h) {
      var e = document.createElement('i');
      e.className = 'to ' + (h.chieu === 'ban' ? 'ban-ra' : h.dang === 'mtt' ? 'mtt' : 'mua');
      o.appendChild(e); h.el = e; return e;
    });
    $('thang').appendChild(b);
    cot.push({ nut: b, els: els, dem: b.querySelector('.o-dem'), n: -1, tt: '' });
    (function (m) { b.addEventListener('click', function () { xongNgay(); loc.m = loc.m === m ? -1 : m; hien = 6; ve(); }); })(m);
  }
  function thuTu(h) { return h.chieu === 'ban' ? 2 : h.dang === 'mtt' ? 1 : 0; }

  function datCot(c, n, tt) {
    if (c.n !== n) { c.els.forEach(function (e, i) { e.classList.toggle('cho', i >= n); }); c.n = n; }
    if (c.tt !== tt) { c.nut.classList.remove('doi', 'dang', 'loi', 'lai'); if (tt !== 'xong') c.nut.classList.add(tt); c.tt = tt; }
    var s = tt === 'doi' ? 'Chờ' : tt === 'loi' ? 'Lỗi, sẽ thử lại' : tt === 'lai' ? 'Đang thử lại' : tt === 'dang' ? 'Đang tải' : c.els.length + ' tờ';
    if (tt === 'xong' && c === cot[HONG]) s += ', đã thử lại';
    if (c.dem.textContent !== s) c.dem.textContent = s;
  }

  // Trạng thái chỉ phụ thuộc thời điểm t: tháng 7 lỗi ở lượt đầu, được tải lại sau tháng 12.
  var MOI = 255, DAU = 150, HONG = 6, LAI = DAU + 12 * MOI + 450, DAI_LAI = 1000, HET = LAI + DAI_LAI + 150, bat = 0, dangChay = false;
  function veLuc(t) {
    var tong = 0, du = 0, dang = -1, lai = t >= LAI - 450;
    cot.forEach(function (c, m) {
      var p = (t - DAU - m * MOI) / MOI, tt = p < 0 ? 'doi' : p < 1 ? 'dang' : 'xong';
      if (tt === 'dang') dang = m;
      if (m === HONG) {
        if (p >= .55) { p = (t - LAI) / DAI_LAI; tt = p < 0 ? 'loi' : p < 1 ? 'lai' : 'xong'; } else p = Math.min(p, 0);
      }
      var n = Math.round(Math.max(0, Math.min(1, p)) * c.els.length);
      tong += n; if (tt === 'xong') du++;
      datCot(c, n, tt);
    });
    var s = du === 12 ? '<b class="xong">Đủ 12/12 tháng, ' + tong + ' hóa đơn.</b>'
      : lai ? '<b class="loi">Tự thử lại tháng 7</b> vì lượt đầu bị lỗi.'
      : cot[HONG].tt === 'loi' ? '<b class="loi">Tháng 7 lỗi.</b> Phần mềm tải tiếp tháng ' + (dang === HONG ? HONG + 2 : dang + 1 || 12) + ' rồi tự thử lại.'
      : '<b>Đang tải tháng ' + (dang + 1 || 1) + '</b>, đã có ' + tong + ' hóa đơn.';
    if (s !== chu) { $('tinh').innerHTML = chu = s; }
    $('vong-lai').classList.toggle('co', lai);
  }
  var chu = '';
  function vong(now) {
    if (!dangChay) return;
    var t = now - bat;
    if (t >= HET) { xongNgay(); return; }
    veLuc(t); requestAnimationFrame(vong);
  }
  function chay() {
    loc = { m: -1, chieu: 'het', dang: 'het' }; ve();
    dangChay = true; $('lai').textContent = 'Hiện luôn kết quả';
    requestAnimationFrame(function (n) { bat = n; vong(n); });
  }
  function xongNgay() { dangChay = false; veLuc(1e9); $('lai').textContent = 'Xem lại từ đầu'; }
  $('lai').addEventListener('click', function () { if (dangChay) xongNgay(); else chay(); });

  // Bộ lọc và bảng kê
  function nhom(id, khoa, ds) {
    ds.forEach(function (x) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.v = x[0]; b.innerHTML = x[1] + '<span class="id-so"></span>';
      b.addEventListener('click', function () { xongNgay(); loc[khoa] = x[0]; if (khoa === 'dang' && x[0] !== 'het' && x[0] !== 'ma' ) loc.chieu = loc.chieu === 'ban' ? 'het' : loc.chieu; hien = 6; ve(); });
      $(id).appendChild(b);
    });
  }
  nhom('loc-chieu', 'chieu', [['het', 'Mua và bán'], ['mua', 'Mua vào'], ['ban', 'Bán ra']]);
  nhom('loc-dang', 'dang', [['het', 'Tất cả'], ['ma', 'Có mã'], ['khong', 'Không mã'], ['mtt', 'Máy tính tiền'], ['sua', 'Thay thế, điều chỉnh']]);

  function dem(khoa, v) {
    var cu = loc[khoa]; loc[khoa] = v;
    var n = hd.filter(function (h) { return hop(h); }).length; loc[khoa] = cu; return n;
  }
  function ve() {
    ['chieu', 'dang'].forEach(function (khoa) {
      Array.prototype.forEach.call($('loc-' + khoa).children, function (b) {
        b.setAttribute('aria-pressed', String(loc[khoa] === b.dataset.v));
        b.querySelector('span').textContent = dem(khoa, b.dataset.v);
      });
    });
    cot.forEach(function (c, m) { c.nut.setAttribute('aria-pressed', String(loc.m === m)); });
    hd.forEach(function (h) { h.el.classList.toggle('mo', !hop(h, true)); });
    $('ke-ky').textContent = loc.m < 0 ? 'cả năm ' + NAM : 'tháng ' + (loc.m + 1) + '/' + NAM;
    var ds = hd.filter(function (h) { return hop(h); }), a = 0, b = 0, bo = 0;
    ds.forEach(function (h) { if (h.tt === 'Bị thay thế') { bo++; return; } a += h.truoc; b += h.thue; });
    $('dong').innerHTML = ds.slice(0, hien).map(function (h) {
      return '<tr><td>' + h.kh + '</td><td class="so">' + ('0000000' + h.so).slice(-8) + '</td><td>' + hai(h.ngay) + '/' + hai(h.m + 1) + '/' + NAM +
        '</td><td><span class="nhan ' + (h.dang === 'khong' ? 'k' : h.dang === 'mtt' ? 'm' : '') + '">' + TEN_DANG[h.dang] + '</span></td><td>' + BEN[h.ben] + '<small>MST 000000000' + (h.ben + 1) +
        '</small></td><td class="phai">' + tien(h.truoc) + '</td><td class="phai">' + tien(h.thue) + '</td><td class="phai tt">' + tien(h.truoc + h.thue) +
        '</td><td><span class="nhan ' + (h.tt.indexOf('Bị') === 0 ? 'bi' : h.tt ? 'thay' : '') + '">' + (h.tt || 'Gốc') + '</span></td></tr>';
    }).join('') || '<tr><td colspan="9">Không có tờ nào khớp bộ lọc này.</td></tr>';
    $('tong').innerHTML = '<b>' + ds.length + ' tờ.</b> Trước thuế ' + tien(a) + ' đ, thuế GTGT ' + tien(b) + ' đ, tổng <b>' + tien(a + b) + ' đ</b>.' + (bo ? ' Đã loại ' + bo + ' tờ bị thay thế khỏi số cộng.' : '');
    if (!dangChay && loc.m >= 0) { $('tinh').innerHTML = chu = '<b>Tháng ' + (loc.m + 1) + '</b> <span class="id-so">' + ds.length + ' tờ, tổng ' + tien(a + b) + ' đ</span>'; }
    $('them').hidden = ds.length <= hien;
    $('them').textContent = 'Hiện thêm ' + Math.min(20, ds.length - hien) + ' tờ';
  }
  $('them').addEventListener('click', function () { hien += 20; ve(); });

  xongNgay(); ve();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); if (loc.m < 0) chay(); } }, { threshold: .1 });
      veLuc(0); io.observe($('thang'));
    }
  }
})();

/* 2. Cây thước dò. Số trong hai danh sách là ví dụ, mọi kết quả đều tính từ mảng này. */
(function () {
  'use strict';
  // [số hóa đơn, ngày, thuế trên Cổng, thuế trong bảng kê]; null là không có tờ đó
  var DS = [
    ['00000101', '04/01', 420000, 420000], ['00000102', '22/01', 9200000, 9200000], ['00000103', '01/03', 1232000, 1412000],
    ['00000104', '04/04', 5750000, 5750000], ['00000105', '07/05', 1150000, null], ['00000106', '10/06', 768000, 768000],
    ['00000107', '13/07', 185000, 185000], ['00000108', '16/08', 2480000, 2480000], ['00000109', '19/09', null, 1500000],
    ['00000110', '22/10', 6200000, 6200000], ['00000111', '25/11', 3100000, 310000], ['00000112', '19/12', 148000, 148000]
  ];
  var caoDong = 38;
  function $(id) { return document.getElementById(id); }
  function tien(n) { return (n < 0 ? '−' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function lech(d) { return (d[2] || 0) - (d[3] || 0); }
  function to(d, v) { return v === null ? '<div class="to-giay trong"><span></span></div>' : '<div class="to-giay"><b>' + d[0] + '</b><span>' + d[1] + '</span><em>' + tien(v) + '</em></div>'; }
  var CHO = DS.map(function (d, i) { return lech(d) ? i : -1; }).filter(function (i) { return i >= 0; });

  $('hai-ben').innerHTML = DS.map(function (d) {
    var l = lech(d);
    return '<div class="hang' + (l ? ' lech' : '') + '">' + to(d, d[2]) + '<div class="ket ' + (l ? 'lech' : 'khop') + '">' + (l ? (l > 0 ? '+' : '') + tien(l) : 'Khớp') + '</div>' + to(d, d[3]) + '</div>';
  }).join('');
  var hang = Array.prototype.slice.call($('hai-ben').children);
  $('dem').textContent = DS.length + ' dòng, ' + (DS.length - CHO.length) + ' khớp, ' + CHO.length + ' cần xem lại.';

  // Chỉ nói bốn kết quả mà phần mềm có: khớp, lệch, chỉ trên Cổng, chỉ trong bảng kê.
  function loi(i) {
    var d = DS[i], ten = '<b>Tờ ' + d[0] + '</b>';
    if (d[2] === null) return ten + 'Chỉ có trong bảng kê, trên Cổng không thấy. Bạn xem lại số hóa đơn hoặc mã số thuế đã nhập.';
    if (d[3] === null) return ten + 'Có trên Cổng nhưng chưa vào bảng kê, thuế ' + tien(d[2]) + ' đ.';
    if (lech(d)) return ten + 'Cổng ghi thuế ' + tien(d[2]) + ' đ, bảng kê ghi ' + tien(d[3]) + ' đ. Bạn mở XML gốc để xem lại.';
    return ten + 'Khớp, hai bên cùng ghi thuế ' + tien(d[2]) + ' đ.';
  }

  var vt = 0, dich = 0, truoc = 0, chay = false, noi = -1, tuChay = false, bat = 0;
  var giam = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function datThuoc(v) { vt = v; $('thuoc').style.transform = 'translate3d(0,' + (v * caoDong) + 'px,0)'; }
  function doc(i) { if (i === noi) return; noi = i; $('doc').innerHTML = loi(i); $('keo').value = i + 1; $('keo').setAttribute('aria-valuetext', 'Dòng ' + (i + 1) + ', ' + DS[i][0]); }
  function hienHet() { hang.forEach(function (h) { h.classList.remove('chua'); }); }

  function toi(i, ngay) {
    tuChay = false; hienHet(); dich = Math.max(0, Math.min(DS.length - 1, i)); doc(dich);
    if (giam || ngay) { datThuoc(dich); return; }
    if (!chay) { chay = true; truoc = performance.now(); requestAnimationFrame(khung); }
  }
  function khung(n) {
    var dt = Math.min(.05, (n - truoc) / 1000); truoc = n;
    var v = vt + (dich - vt) * (1 - Math.exp(-dt * 11));
    if (Math.abs(dich - v) < .004) { datThuoc(dich); chay = false; return; }
    datThuoc(v); requestAnimationFrame(khung);
  }

  // Lượt dò tự chạy một lần: dừng 420 ms ở mỗi chỗ lệch, về nghỉ ở chỗ lệch đầu tiên.
  var MOI = 150, NGHI = 420;
  function viTri(t) {
    for (var i = 0; i < DS.length; i++) {
      if (t < MOI) return i - 1 + t / MOI;
      t -= MOI;
      if (CHO.indexOf(i) >= 0) { if (t < NGHI) return i; t -= NGHI; }
    }
    return DS.length;
  }
  function tu(n) {
    if (!tuChay) return;
    var v = viTri(n - bat);
    if (v >= DS.length) { toi(CHO[0]); return; }
    datThuoc(Math.max(0, v));
    hang.forEach(function (h, i) { h.classList.toggle('chua', i > v + .05); });
    requestAnimationFrame(tu);
  }

  $('keo').addEventListener('input', function () { toi(this.value - 1); });
  $('tiep').addEventListener('click', function () {
    var s = CHO.filter(function (i) { return i > dich; }); toi(s.length ? s[0] : CHO[0]);
  });
  var than = $('than'), keo = false;
  function tuDiem(e) { return Math.floor((e.clientY - than.getBoundingClientRect().top) / caoDong); }
  than.addEventListener('click', function (e) { toi(tuDiem(e)); });
  than.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' && e.button === 0) { keo = true; than.setPointerCapture(e.pointerId); toi(tuDiem(e)); } });
  than.addEventListener('pointermove', function (e) { if (keo) toi(tuDiem(e)); });
  than.addEventListener('pointerup', function () { keo = false; });
  than.addEventListener('pointercancel', function () { keo = false; });
  // Đo chiều cao dòng sau khi trình duyệt dàn trang xong, để lúc tải không phải dàn trang hai lần.
  function doCao() { var h = hang[0].offsetHeight; if (h && h !== caoDong) { caoDong = h; datThuoc(vt); } }
  if ('ResizeObserver' in window) new ResizeObserver(doCao).observe(hang[0]);
  else { addEventListener('load', doCao); addEventListener('resize', doCao); }

  dich = CHO[0]; doc(dich); datThuoc(dich);
  if (!giam && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (e) {
      if (!e[0].isIntersecting) return;
      io.disconnect(); tuChay = true; datThuoc(0);
      requestAnimationFrame(function (n) { bat = n + 350; tu(n); });
    }, { threshold: .3 });
    io.observe(than);
  }
})();

/* 3. Video chỉ tải khi bấm. */
(function () {
  'use strict';
  var v = document.getElementById('phim'), mo = document.getElementById('phim-mo');
  v.controls = false;
  function phat(giay) {
    function di() { v.currentTime = giay; v.play(); }
    mo.hidden = true;
    if (v.readyState >= 1) di(); else { v.addEventListener('loadedmetadata', di, { once: true }); v.load(); }
  }
  mo.addEventListener('click', function () { phat(0); v.focus(); });
  v.addEventListener('play', function () { mo.hidden = true; v.controls = true; });
  Array.prototype.forEach.call(document.querySelectorAll('[data-giay]'), function (b) { b.addEventListener('click', function () { phat(+b.dataset.giay); }); });
})();

/* 4. Khi khách nhảy tới một mục thì dàn đủ trang trước, để đứng đúng chỗ. */
(function () {
  'use strict';
  var goc = document.querySelector('.idk.hoan');
  if (!goc) return;
  function dan() { goc.classList.remove('hoan'); }
  function toiMuc() {
    dan();
    var e = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (e) e.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  if (location.hash.length > 1) { toiMuc(); addEventListener('load', toiMuc, { once: true }); }
  addEventListener('hashchange', function () { if (goc.classList.contains('hoan')) toiMuc(); });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href*="#"]')) dan(); }, true);
  addEventListener('beforeprint', dan);
})();
