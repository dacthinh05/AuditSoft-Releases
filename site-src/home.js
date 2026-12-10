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
