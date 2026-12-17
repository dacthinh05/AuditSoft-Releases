/* Mở video trong khung; tắt JavaScript thì liên kết vẫn mở thẳng tệp video. */
(function () {
  var box = document.querySelector('.h-video');
  if (!box || !box.showModal) return;
  var video = box.querySelector('video');
  document.querySelectorAll('[data-video]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (!video.getAttribute('src')) { video.poster = video.dataset.poster; video.src = a.href; }
      box.showModal();
      var p = video.play();
      if (p) p.catch(function () {});
    });
  });
  box.addEventListener('close', function () { video.pause(); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
})();

/* Ảnh chớp mắt gốc, chỉ khi đầu trang hiện trong tầm nhìn. */
(() => {
  const stage = document.querySelector('.desk-face');
  if (!stage || !window.IntersectionObserver) return;
  const get = selector => stage.querySelector(selector);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = get('.h-pic img'), pose = get('.h-pose');
  let visible = false, eyeSource = '';
  function updateGaze() {
    const active = !!eyeSource && visible && !document.hidden && !reduce.matches;
    if (active !== pose.classList.contains('awake')) pose.classList.toggle('awake', active);
  }
  function drawEyes() {
    if (!portrait.complete || !portrait.naturalHeight || !portrait.currentSrc || !window.IntersectionObserver) return;
    const h = portrait.naturalHeight, ratio = portrait.naturalWidth / h;
    if (eyeSource === portrait.currentSrc) return;
    const small = ratio < 1.5;
    const width = small ? 420 : 480, left = small ? 0 : 460.8;
    const boxes = small ? [[154,97,51,56],[235,98,48,56]] : [[607,98,55,66],[703,99,62,66]];
    const lids = boxes.map(([x,y,w,height]) => {
      const eye = document.createElement('span'), tile = document.createElement('canvas');
      eye.className = 'h-eye'; eye.setAttribute('aria-hidden','true');
      Object.assign(eye.style,{left:(x-left)*100/width+'%', top:y*100/width+'%',width:w*100/width+'%',height:height*100/width+'%'});
      tile.width = w*2; tile.height = height*2;
      const context = tile.getContext('2d');
      if (!context) return null;
      // Vẽ cả ảnh lệch gốc để canvas tự cắt, không phụ thuộc mật độ srcset.
      context.drawImage(portrait, -2*x, -2*y, (small ? 1 : 2)*width*2, width*2);
      eye.append(tile);
      return eye;
    });
    if (lids.some(x=>!x)) return;
    pose.querySelectorAll('.h-eye').forEach(x=>x.remove());
    pose.append(...lids);
    const cap = document.createElement('span'), capImage = document.createElement('canvas');
    cap.className = 'h-keypress';
    cap.setAttribute('aria-hidden','true');
    capImage.width = capImage.height = 88;
    const capContext = capImage.getContext('2d');
    if (capContext && ratio >= 1.5) {
      capContext.drawImage(portrait, h*1.5201, h*.4846, h*.0728, h*.0728, 0, 0, 88, 88);
      cap.append(capImage);
      pose.querySelector('.h-keypress')?.remove();
      pose.append(cap);
    }

    eyeSource = portrait.currentSrc;
    updateGaze();
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateGaze();
    }).observe(stage);
    document.addEventListener('visibilitychange',updateGaze);
    portrait.addEventListener('load',drawEyes);
  }

  reduce.addEventListener('change',updateGaze);
  portrait.addEventListener('error',() => { eyeSource = ''; updateGaze(); });
  drawEyes();
})();

/* Thử đối chiếu một tình huống đơn giản, độc lập phần cuộn. */
(() => {
  const sheet = document.querySelector('#thu-b360');
  if (!sheet) return;
  const get = selector => sheet.querySelector(selector);
  // Ba dòng giả lập trong nguồn, không đọc dữ liệu từ người dùng.
  // Ghi chú vận chuyển chỉ là tình huống giả lập trên trang, không suy đoán từ sổ.
  const ui = document.querySelector("#b360-rows").content;
  const rows = Array.from(ui.querySelectorAll('tbody tr'), row => {
    const [ref, first, last] = Array.from(row.cells, cell => cell.textContent.trim());
    const change = Number(last.replaceAll('.', '')) - Number(first.replaceAll('.', ''));
    return {ref, first, last, change};
  });
  const different = rows.filter(row => row.change !== 0);
  const entry = different[0];
  // Nếu bảng nguồn đã đổi, không gắn ghi chú giả lập cũ vào một dòng khác.
  if (different.length !== 1 || entry.ref !== 'ĐC042' || entry.change !== 5000000) return;
  const amount = entry.change.toLocaleString('vi-VN') + ' ₫';
  const inspect = document.querySelector('.h-inspect'), book = get('.h-ledger-sample'), proof = get('.b-proof');
  const cta = get('.b-next'), question = get('[data-question]'), status = get('.b-context');
  get('[data-ref]').textContent = entry.ref;
  for (const sel of ['[data-entry-debit]', '[data-entry-credit]']) get(sel).textContent = amount;
  sheet.querySelectorAll('[data-plus]').forEach(node => { node.textContent = '+' + amount; });
  sheet.querySelectorAll('[data-minus]').forEach(node => { node.textContent = '−' + amount; });
  const story = document.querySelector('.ledger-story');
  for (const [selector, text] of [['[data-ledger-before]',entry.first],['[data-ledger-after]',entry.last],['[data-ledger-money]',amount],['[data-ledger-plus]','+'+amount],['[data-ledger-minus]','−'+amount]]) {
    story?.querySelectorAll(selector).forEach(node => { node.textContent = text; });
  }
  let page = 0;
  function show(n) {
    page = n;
    sheet.dataset.page = String(n);
    question.textContent = ['So NKC trước và sau điều chỉnh', 'Có 1 bút toán điều chỉnh', 'Bút toán ảnh hưởng thế nào?'][n];
    cta.firstElementChild.textContent = ['Đối chiếu 2 NKC', 'Xem ảnh hưởng BCTC', 'Thử lại'][n];
    // Giữ tiêu điểm ở nút tiếp theo khi cất bảng.
    if (n === 2 && book.contains(document.activeElement)) cta.focus({preventScroll:true});
    book.inert = n === 2;
    proof.setAttribute('aria-hidden', String(n !== 2));
    status.replaceChildren();
    if (n === 0) status.textContent = 'Đối chiếu hai sổ để tìm bút toán phát sinh.';
    if (n === 1) {
      const number = document.createElement('strong');
      number.textContent = '+' + amount;
      status.append(entry.ref + ' phát sinh ', number);
    }
    if (n === 2) status.textContent = 'Nợ và Có cùng 5 triệu đồng; tài sản không đổi.';
    for (const row of rows) {
      row.tr.classList.remove('b-match');
      row.btn.setAttribute('aria-label', (n ? (row.change ? 'Xem bút toán điều chỉnh ' : 'Bút toán không đổi ') : 'Kiểm tra ') + row.ref + ', ' + row.first + ' và ' + row.last + ' đồng');
    }
  }
  for (const row of rows) {
    const tr = row.tr = get('.h-ledger-sample tbody').insertRow();
    const btn = row.btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = row.ref;
    tr.insertCell().append(btn);
    tr.insertCell().textContent = row.first;
    tr.insertCell().textContent = row.last;
    if (row.change) tr.className = 'b-change';
    btn.addEventListener('click', () => {
      if (row.change) { show(page === 1 ? 2 : 1); return; }
      tr.classList.add('b-match');
      if (!page) status.textContent = row.ref + ' không đổi. Thử một dòng khác nhé!';
      else status.textContent = row.ref + ' không đổi. ' + entry.ref + ' phát sinh ' + amount + '.';
    });
  }
  cta.addEventListener('click', () => show((page + 1) % 3));
  show(0);
  inspect.hidden = false;
  const launch = document.querySelector('.b-try');
  function openDemo() {
    show(0);
    sheet.scrollIntoView({block:'start',behavior:'instant'});
    cta.focus({preventScroll:true});
  }
  for (const trigger of [launch, document.querySelector('.desk-skip')]) {
    if (!trigger) continue;
    trigger.hidden = false;
    trigger.addEventListener('click', openDemo);
  }
})();


/* Bàn phím đổi vị trí tab trước; Enter hoặc Space mới mở sản phẩm. */
(() => {
  const stage = document.querySelector('.tool-stage');
  if (!stage) return;
  const list = stage.querySelector('.tool-tablist');
  const tabs = Array.from(list.querySelectorAll('a'));
  const panels = tabs.map(tab => stage.querySelector(tab.hash));
  if (tabs.length !== 4 || panels.some(panel => !panel)) return;
  let activeIndex = -1;
  function select(i) {
    const animate = activeIndex >= 0 && activeIndex !== i;
    for (let j=0;j<tabs.length;j++) {
      const selected = j === i;
      tabs[j].setAttribute('aria-selected', String(selected));
      tabs[j].tabIndex = selected ? 0 : -1;
      panels[j].hidden = !selected;
      panels[j].classList.toggle('is-arriving',selected && animate);
    }
    activeIndex = i;
  }
  function focus(i) {
    tabs.forEach((tab,j) => {tab.tabIndex = j===i ? 0 : -1;});
    tabs[i].focus();
  }
  list.setAttribute('role','tablist');
  tabs.forEach((tab,i) => {
    tab.id = 'tool-tab-'+i;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',panels[i].id);
    panels[i].setAttribute('role','tabpanel');
    panels[i].setAttribute('aria-labelledby',tab.id);
    panels[i].tabIndex=0;
    tab.addEventListener('click',e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button!==0) return;
      e.preventDefault();
      select(i);
    });
    tab.addEventListener('keydown',e => {
      const go = {'ArrowLeft':(i+tabs.length-1)%tabs.length,'ArrowRight':(i+1)%tabs.length,'Home':0,'End':tabs.length-1};
      const destination=go[e.key];
      if (destination!==undefined) {e.preventDefault();focus(destination);}
      if (e.key===' ' || e.key==='Enter') {e.preventDefault();select(i);}
    });
  });
  const fromHash=()=>tabs.findIndex(tab=>tab.hash===location.hash);
  select(Math.max(0,fromHash()));
  window.addEventListener('hashchange',() => { const i=fromHash(); if(i>=0) select(i); });
  stage.classList.add('ready');
})();


/* Tình huống minh họa cục bộ. Không tải tệp, không đăng nhập, không suy diễn nghĩa vụ. */
(() => {
  const player = document.getElementById('intro-tenstartup');
  const play = document.querySelector('[data-intro-play]');
  if (player && play) {
    play.hidden = false;
    play.addEventListener('click', () => {
      player.play().then(() => {
        player.scrollIntoView({block:'nearest', behavior:'instant'});
        player.focus({preventScroll:true});
      }).catch(() => player.focus({preventScroll:true}));
    });
  }
  const results = (node, title, list) => {
    const heading = document.createElement('strong');
    heading.textContent = title;
    node.replaceChildren(heading);
    if (!list.length) return;
    const ul = document.createElement('ul');
    for (const text of list) {
      const item = document.createElement('li');
      item.textContent = text;
      ul.append(item);
    }
    node.append(ul);
  };
  const invoice = document.querySelector('[data-demo="invoice"]');
  if (invoice) {
    const form = invoice.querySelector('form'), field = form.elements.invoice, out = invoice.querySelector('[data-result]');
    const records = new Map([
      ['HD-018',['Gốc',['Minh họa loại tệp XML/PDF; không tải tệp trong demo.','Không có hóa đơn thay thế trong tình huống này.']]],
      ['HD-031',['Bị thay thế',['Mã hóa đơn thay thế: HD-047.','Giữ liên kết tới hóa đơn gốc khi rà soát.']]],
      ['HD-047',['Thay thế',['Thay thế hóa đơn HD-031.','Minh họa loại tệp XML/PDF của mã thay thế.']]],
    ]);
    const lookup = () => {
      const code = field.value.trim().toUpperCase(), record = records.get(code);
      if (record) results(out,code + ' · ' + record[0],record[1]);
      else results(out,'Không thấy mã này trong dữ liệu mẫu.',['Thử HD-018, HD-031 hoặc HD-047.']);
      for (const btn of invoice.querySelectorAll('[data-invoice]')) btn.setAttribute('aria-pressed', String(btn.dataset.invoice===code));
    };
    form.addEventListener('submit', e => { e.preventDefault(); lookup(); });
    for (const btn of invoice.querySelectorAll('[data-invoice]')) btn.addEventListener('click', () => { field.value = btn.dataset.invoice; lookup(); });
    lookup();
    invoice.hidden = false;
  }
  const tax = document.querySelector('[data-demo="tax"]');
  if (tax) {
    const form = tax.querySelector('form'), out = tax.querySelector('[data-result]');
    const docs = {
      'a:2026-03':['01/GTGT · Tờ khai mẫu','C1-02/NS · Giấy nộp tiền mẫu'],
      'a:2026-04':['01/GTGT · Tờ khai mẫu'],
      'b:2026-03':['C1-02/NS · Giấy nộp tiền mẫu'],
      'b:2026-04':[],
    };
    const show = () => {
      const c = form.elements.customer, t = form.elements.period;
      const list = docs[c.value + ':' + t.value] ?? [];
      const title = c.selectedOptions[0].text + ' · ' + t.selectedOptions[0].text;
      results(out, title + ' · ' + (list.length ? list.length+' tệp mẫu' : 'Chưa có tệp mẫu'), list);
    };
    form.addEventListener('submit',e => { e.preventDefault(); show(); });
    form.addEventListener('change',show);
    show();
    tax.hidden=false;
  }
  const comps = document.querySelector('[data-demo="vietstock"]');
  if (comps) {
    const form = comps.querySelector('form'), out = comps.querySelector('[data-result]');
    const examples = [
      {group:'retail', text:'Doanh nghiệp mẫu A · Phân phối · Có tài liệu để rà soát'},
      {group:'retail', text:'Doanh nghiệp mẫu B · Phân phối · Cần bổ sung tài liệu'},
      {group:'service', text:'Doanh nghiệp mẫu C · Dịch vụ · Có tài liệu để rà soát'},
      {group:'service', text:'Doanh nghiệp mẫu D · Dịch vụ · Cần bổ sung tài liệu'},
    ];
    const refresh = () => {
      const group = form.elements.industry.value;
      const rows = examples.filter(r => group==='all' || r.group===group);
      results(out,'Hiển thị ' + rows.length + ' trong ' + examples.length + ' doanh nghiệp giả lập',rows.map(r => r.text));
    };
    form.addEventListener('submit',e => { e.preventDefault(); refresh(); });
    form.addEventListener('change',refresh);
    refresh();
    comps.hidden=false;
  }
})();
