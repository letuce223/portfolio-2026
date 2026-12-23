(function () {
  var lb = document.getElementById('lightbox');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Fade images in once loaded ── */
  document.querySelectorAll('.m img').forEach(function (img) {
    if (img.complete && img.naturalWidth) img.classList.add('is-loaded');
    else {
      img.addEventListener('load', function () { img.classList.add('is-loaded'); });
      img.addEventListener('error', function () { img.classList.add('is-loaded'); });
    }
  });

  /* ── Reveal blocks as they scroll in ── */
  var revealEls = document.querySelectorAll('.p-head, .media > .m, .rail, .sec-head, .about > *' + (reduceMotion ? ', .wall .m' : ''));
  if ('IntersectionObserver' in window && !reduceMotion) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); revealIO.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(function (el) { el.classList.add('reveal'); revealIO.observe(el); });
  }

  /* ── Video tiles: play silently while on screen, button for sound ── */
  var tiles = document.querySelectorAll('.m.video');
  tiles.forEach(function (fig) {
    var v = fig.querySelector('video');
    var btn = document.createElement('button');
    btn.className = 'vid-btn';
    btn.type = 'button';
    fig.appendChild(btn);

    function label() {
      btn.textContent = v.muted ? '♪ sound on' : '♪ sound off';
      // only a sound button, never a play button: videos start by themselves
      btn.hidden = v.paused || v.hasAttribute('data-silent');
    }
    v.addEventListener('play', label);
    v.addEventListener('pause', label);
    v.addEventListener('volumechange', label);
    label();

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      v.muted = !v.muted;
      fig.dataset.userSound = v.muted ? '' : '1';
    });
  });

  // start a video. If the phone blocks video (e.g. iPhone Low Power Mode),
  // show the looping image next to it instead: demo.mp4 -> demo-loop.webp
  function start(v) {
    v.play().catch(function (err) {
      if (err.name !== 'NotAllowedError') return;
      if (!v.muted) { v.muted = true; start(v); return; }
      if (v.loopImg) return;
      var img = v.loopImg = new Image();
      img.className = 'vid-loop is-loaded';
      img.alt = '';
      img.src = v.getAttribute('src').split('#')[0].replace('.mp4', '-loop.webp?v=2');
      v.after(img);
      v.addEventListener('playing', function () { img.remove(); v.loopImg = null; }, { once: true });
    });
  }

  document.querySelectorAll('video[data-always]').forEach(function (v) {
    var go = function () { start(v); };
    v.addEventListener('pause', function () { if (!v.ended) setTimeout(go, 0); });
    v.addEventListener('ended', go);
    go();
  });

  // play every video that is on screen
  var onScreen = [];
  function playVisible() {
    if (!lb.hidden) return;   // not while the big view is open
    onScreen.forEach(function (v) { if (v.paused) start(v); });
  }

  if ('IntersectionObserver' in window) {
    var vidIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target.querySelector('video');
        onScreen = onScreen.filter(function (o) { return o !== v; });
        if (e.isIntersecting) onScreen.push(v);
        else v.pause();
      });
      playVisible();
    }, { threshold: 0.15 });
    tiles.forEach(function (fig) { if (!fig.querySelector('video[data-always]')) vidIO.observe(fig); });
    // if video was blocked, try again on every touch
    document.addEventListener('touchend', playVisible, { passive: true });
  }

  /* ── Scroll scenes: dive into the eye, deal the archive ── */
  if (!reduceMotion) {
    document.documentElement.classList.add('dive');

    var clamp = function (v) { return Math.min(1, Math.max(0, v)); };
    var smooth = function (a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

    // Hero
    var track = document.querySelector('.hero-track');
    var heroBox = document.querySelector('.hero');
    var zoom = document.querySelector('.hero-zoom');
    var first = document.querySelector('.h-first');
    var last = document.querySelector('.h-last');
    var fade = document.querySelector('.hero-fade');
    var fadeOut = document.querySelectorAll('.kicker, .hero-index');

    // Where the green eye is in assets/me/portrait.jpg (1755 × 1282 px).
    // If you swap the photo, change these to the point you want to dive into.
    var PHOTO_W = 1755, PHOTO_H = 1282, EYE_X = 975, EYE_Y = 730;
    var FOCUS_X = 0.51, FOCUS_Y = 0.80;        // same as object-position in style.css

    function placeEye() {
      var W = heroBox.clientWidth, H = heroBox.clientHeight;
      var s = Math.max(W / PHOTO_W, H / PHOTO_H);
      var x = (W - PHOTO_W * s) * FOCUS_X + EYE_X * s;
      var y = (H - PHOTO_H * s) * FOCUS_Y + EYE_Y * s;
      zoom.style.transformOrigin = x + 'px ' + y + 'px';
    }

    // Archive
    var wall = document.querySelector('.wall');
    var prints = Array.prototype.slice.call(wall.querySelectorAll('.m'));
    var notes = prints.map(function (p) { return p.querySelector('figcaption'); });   // hidden while in the pile
    var rest = [], order = [];
    var spins = [-9, 6, -3, 11, -7, 4, -12, 8, 2, -5, 10, -2];

    function measure() {
      prints.forEach(function (p) { p.style.transform = 'none'; });
      rest = prints.map(function (p) {
        return { x: p.offsetLeft + p.offsetWidth / 2, y: p.offsetTop + p.offsetHeight / 2 };
      });
      // deal row by row (top to bottom, then left to right), not column by column
      var idx = rest.map(function (r, i) { return i; });
      idx.sort(function (a, b) { return (rest[a].y - rest[b].y) || (rest[a].x - rest[b].x); });
      idx.forEach(function (i, rank) { order[i] = rank; });
      placeEye();
      update();
    }

    function update() {
      var vh = innerHeight;

      // dive: 0 at the top, 1 when the track has scrolled past
      var p = clamp(-track.getBoundingClientRect().top / (track.offsetHeight - vh));
      var dive = Math.pow(clamp(p / 0.8), 2.6);
      zoom.style.transform = 'scale(' + (1 + dive * 26) + ')';
      var spread = Math.pow(p, 1.4) * 80;
      first.style.transform = 'translateX(' + -spread + 'vw)';
      last.style.transform = 'translateX(' + spread + 'vw)';
      fadeOut.forEach(function (el) { el.style.opacity = 1 - clamp(p * 4); });
      fade.style.opacity = smooth(0.55, 0.8, p);

      // deal: the pile rises with the section, waits in the middle of the screen,
      // then each print flies to its place, top of the pile first
      var top = wall.getBoundingClientRect().top;
      var q = clamp((vh * 0.2 - top) / vh);
      var pileX = wall.clientWidth / 2;
      // keep the whole (tilted) pile below the line under the Archive heading, with some air
      var card = prints[0];
      var minY = card.offsetHeight / 2 + card.offsetWidth * 0.12 + 48;
      var pileY = Math.max(vh * 0.5 - top, minY);
      var n = prints.length;
      prints.forEach(function (el, i) {
        var rank = order[i];
        var e = clamp((q - (rank / n) * 0.6) / 0.4);
        e = 1 - Math.pow(1 - e, 3);
        var k = 1 - e;
        // caption only appears once the print has almost landed
        notes[i].style.opacity = clamp((e - 0.85) / 0.15);
        if (k === 0) { el.style.transform = 'none'; el.style.zIndex = ''; return; }
        var r = rest[i];
        el.style.zIndex = n - rank;
        el.style.transform = 'translate(' + (pileX - r.x) * k + 'px,' + (pileY - r.y) * k + 'px) rotate(' + spins[i % spins.length] * k + 'deg)';
      });
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; update(); });
    }, { passive: true });
    window.addEventListener('resize', measure);
    prints.forEach(function (p) {
      var img = p.querySelector('img');
      if (!img.complete) img.addEventListener('load', measure);
    });
    measure();
  }

  /* ── Lightbox: images and videos, grouped per section ── */
  var body = lb.querySelector('.lb-body');
  var cap = lb.querySelector('.lb-cap');
  var group = [], index = 0, lastFocus = null;

  function captionOf(fig) {
    var fc = fig.querySelector('figcaption');
    if (fc) return fc.textContent.trim();
    var img = fig.querySelector('img');
    return img ? img.alt : '';
  }

  function show(i) {
    index = (i + group.length) % group.length;
    var fig = group[index];
    body.innerHTML = '';
    var v = fig.querySelector('video');
    if (v) {
      var big = document.createElement('video');
      big.src = v.currentSrc || v.src;
      big.controls = true;
      big.playsInline = true;
      big.autoplay = true;
      big.addEventListener('loadedmetadata', function () {
        if (v.currentTime) big.currentTime = v.currentTime;
      }, { once: true });
      body.appendChild(big);
    } else {
      var img = fig.querySelector('img');
      var big = new Image();
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      body.appendChild(big);
    }
    // no caption in the big view, only the position (e.g. 3 / 6)
    cap.textContent = group.length > 1 ? (index + 1) + ' / ' + group.length : '';
  }

  function open(fig) {
    var scope = fig.closest('.project, .archive, .about') || document;
    group = Array.prototype.slice.call(scope.querySelectorAll('.m'));
    lastFocus = document.activeElement;
    tiles.forEach(function (t) { var v = t.querySelector('video'); if (!v.hasAttribute('data-always')) v.pause(); });
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    show(group.indexOf(fig));
    lb.querySelector('.lb-close').focus();
  }

  function close() {
    lb.hidden = true;
    body.innerHTML = '';
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
    playVisible();   // carry on where the page left off
  }

  document.querySelectorAll('.m').forEach(function (fig) {
    fig.addEventListener('click', function () { open(fig); });
  });
  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.querySelector('.lb-prev').addEventListener('click', function () { show(index - 1); });
  lb.querySelector('.lb-next').addEventListener('click', function () { show(index + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target === body) close(); });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  // swipe on touch screens
  var startX = null;
  lb.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    startX = null;
  });

  /* ── Menu links: scroll there, but keep #top, #work etc. out of the address ── */
  function cleanUrl() {
    if (location.href.indexOf('#') > -1) history.replaceState(null, '', location.pathname + location.search);
  }
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var target = document.querySelector(a.getAttribute('href'));
      if (!target || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      target.scrollIntoView();
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });   // so keyboard users continue from there
    });
  });
  // old links that still have a # work, then get cleaned up
  window.addEventListener('load', function () { setTimeout(cleanUrl, 100); });
  window.addEventListener('hashchange', cleanUrl);
})();
