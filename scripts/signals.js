/* ============================================================
   INTERCEPTED SIGNALS — live Instagram + Facebook fragments
   ------------------------------------------------------------
   Reads The Herald's merged feed (newest first, cross-posts folded
   into one, tokens kept server-side). Nothing here is invented: if
   there is no real fragment, the section stays hidden.

   Failure handling, in order:
     1. The section is hidden in the HTML, so the page renders and
        works with this script slow, blocked or broken.
     2. The last good feed is kept in localStorage and shown at once
        on the next visit, then refreshed.
     3. If Herald or Meta is down, the retained fragments stay up
        with "Signal temporarily unavailable. Previous fragments retained."
   ============================================================ */
(function () {
  'use strict';

  var section = document.getElementById('signals');
  if (!section || !window.fetch) return;

  var list = section.querySelector('.signals-list');
  var statusEl = section.querySelector('.signals-status');
  var moreBtn = section.querySelector('.signals-more');
  var navItem = document.querySelector('.nav-signals');

  var STORE_KEY = 'tpm-signals-v1';
  var STORE_MAX_AGE = 30 * 24 * 3600 * 1000;
  var FETCH_TIMEOUT = 8000;
  var PAGE = 6;
  var LIMIT = 24;
  var shown = 0;
  var items = [];

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PLATFORM = { instagram: 'Instagram', facebook: 'Facebook' };
  var TYPE_CODE = { image: 'PH', carousel: 'SQ', video: 'VF', text: 'TX' };
  var TYPE_NAME = { image: 'Recovered photograph', carousel: 'Recovered sequence', video: 'Video fragment', text: 'Text transmission' };

  /* Local testing only: ?signals-src=<url> points the section at another
     Herald (e.g. a preview deploy). Ignored on the live domain. */
  function feedUrl() {
    var src = section.getAttribute('data-signals-src');
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    var override = local && new URLSearchParams(location.search).get('signals-src');
    return (override || src) + (/\?/.test(override || src) ? '&' : '?') + 'limit=' + LIMIT;
  }

  /* ── storage (every access guarded: private mode, blocked storage) ── */
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !d.saved_at || Date.now() - d.saved_at > STORE_MAX_AGE) return null;
      return d.feed && Array.isArray(d.feed.items) ? d.feed : null;
    } catch (e) { return null; }
  }
  function save(feed) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ saved_at: Date.now(), feed: feed })); } catch (e) {}
  }
  function forget() { try { localStorage.removeItem(STORE_KEY); } catch (e) {} }

  /* ── small helpers ── */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function stamp(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return null;
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  /* Stable reference number from the item id (same fragment, same number). */
  function refNum(id) {
    var h = 2166136261;
    for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'SIG-' + String((h >>> 0) % 9000 + 1000);
  }
  function sourceLabel(platforms) {
    return 'Source: ' + platforms.map(function (p) { return PLATFORM[p] || p; }).join(' / ');
  }
  function bindCursor(root) {
    var cursor = document.querySelector('.cursor');
    if (!cursor || !window.matchMedia('(hover: hover)').matches) return;
    root.querySelectorAll('a, button').forEach(function (n) {
      n.addEventListener('mouseenter', function () { cursor.classList.add('hovering'); });
      n.addEventListener('mouseleave', function () { cursor.classList.remove('hovering'); });
    });
  }
  function firstLink(item) {
    var l = item.links || {};
    return l.instagram || l.facebook || null;
  }

  /* A frame that failed to load (Meta image links expire) — never a broken icon. */
  function degrade(frame, item) {
    frame.innerHTML = '';
    frame.classList.add('is-degraded');
    var msg = el('span', 'signal-degraded', 'Fragment degraded');
    frame.appendChild(msg);
    var href = firstLink(item);
    if (href) {
      var a = el('a', 'signal-degraded-link', 'View the original transmission');
      a.href = href; a.target = '_blank'; a.rel = 'noopener';
      frame.appendChild(a);
      bindCursor(frame);
    }
  }

  function image(src, alt, item, frame) {
    var img = el('img');
    img.src = src;
    img.alt = alt;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', function () { degrade(frame, item); }, { once: true });
    return img;
  }

  function videoFrame(m, alt, item, ref) {
    var frame = el('div', 'signal-frame is-video');
    if (m.kind === 'video') {
      var btn = el('button', 'signal-play');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Play video fragment ' + ref);
      if (m.poster) btn.appendChild(image(m.poster, '', item, frame));
      btn.appendChild(el('span', 'signal-play-mark', 'Play fragment'));
      btn.addEventListener('click', function () {
        var v = document.createElement('video');
        v.src = m.src;
        if (m.poster) v.poster = m.poster;
        v.controls = true;
        v.playsInline = true;
        v.preload = 'metadata';
        v.setAttribute('aria-label', 'Video fragment ' + ref);
        v.addEventListener('error', function () { degrade(frame, item); }, { once: true });
        frame.replaceChild(v, btn);
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
        v.focus();
      });
      frame.appendChild(btn);
    } else {
      /* Meta gave a cover image only (e.g. licensed audio): plays at the source. */
      frame.appendChild(image(m.src, alt, item, frame));
      var href = firstLink(item);
      if (href) {
        var a = el('a', 'signal-play signal-play-out');
        a.href = href; a.target = '_blank'; a.rel = 'noopener';
        a.setAttribute('aria-label', 'Play video fragment ' + ref + ' at the original source (opens in a new tab)');
        a.appendChild(el('span', 'signal-play-mark', 'Plays at source ↗'));
        frame.appendChild(a);
      }
    }
    return frame;
  }

  function mediaBlock(item, ref) {
    var media = item.media || [];
    if (!media.length) return null;
    var alt = (item.caption ? item.caption.split('\n')[0].slice(0, 120) : TYPE_NAME[item.type] + ' ' + ref);

    if (media.length === 1) {
      var m = media[0];
      if (m.kind === 'video' || m.onPlatformVideo) return videoFrame(m, alt, item, ref);
      var f = el('div', 'signal-frame');
      f.appendChild(image(m.src, alt, item, f));
      return f;
    }

    /* Sequence (carousel): swipe / scroll, with a frame counter. */
    var wrap = el('div', 'signal-sequence');
    var strip = el('div', 'signal-strip');
    strip.tabIndex = 0;
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'Recovered sequence, ' + media.length + ' frames. Scroll sideways to see each frame.');
    media.forEach(function (mm, i) {
      var fr = (mm.kind === 'video' || mm.onPlatformVideo) ? videoFrame(mm, alt, item, ref) : el('div', 'signal-frame');
      if (!(mm.kind === 'video' || mm.onPlatformVideo)) fr.appendChild(image(mm.src, alt + ' (frame ' + (i + 1) + ')', item, fr));
      strip.appendChild(fr);
    });
    var count = el('span', 'signal-count', '1 / ' + media.length);
    count.setAttribute('aria-hidden', 'true');
    strip.addEventListener('scroll', function () {
      var i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
      count.textContent = Math.min(media.length, i + 1) + ' / ' + media.length;
    }, { passive: true });
    wrap.appendChild(strip);
    wrap.appendChild(count);
    return wrap;
  }

  function card(item, featured) {
    var ref = refNum(item.id);
    var li = el('li', 'signal' + (featured ? ' is-featured' : '') + ' is-' + item.type);
    var art = el('article');
    var headId = 'sig-' + item.id.replace(/[^a-z0-9]/gi, '-');
    art.setAttribute('aria-labelledby', headId);

    var meta = el('header', 'signal-meta');
    var head = el('h3', 'signal-ref');
    head.id = headId;
    head.appendChild(el('span', null, ref + ' · ' + (TYPE_CODE[item.type] || 'PH')));
    head.appendChild(el('span', 'visually-hidden', ' — ' + (TYPE_NAME[item.type] || 'Fragment')));
    meta.appendChild(head);
    var when = stamp(item.timestamp);
    if (when) {
      var t = el('time', 'signal-time', when);
      t.dateTime = item.timestamp;
      meta.appendChild(t);
    }
    art.appendChild(meta);

    var mb = mediaBlock(item, ref);
    if (mb) art.appendChild(mb);

    if (item.caption) {
      var cap = el('p', 'signal-caption', item.caption);
      art.appendChild(cap);
      if (item.caption.length > 220 || item.caption.split('\n').length > 4) {
        cap.classList.add('is-clamped');
        var tog = el('button', 'signal-expand', 'Recover full transmission');
        tog.type = 'button';
        tog.setAttribute('aria-expanded', 'false');
        tog.addEventListener('click', function () {
          var open = cap.classList.toggle('is-clamped') === false;
          tog.setAttribute('aria-expanded', String(open));
          tog.textContent = open ? 'Collapse transmission' : 'Recover full transmission';
        });
        art.appendChild(tog);
      }
    }

    var foot = el('footer', 'signal-foot');
    foot.appendChild(el('span', 'signal-src', sourceLabel(item.platforms || [])));
    var links = el('span', 'signal-links');
    (item.platforms || []).forEach(function (p) {
      var href = item.links && item.links[p];
      if (!href) return;
      var a = el('a', null, 'Original transmission');
      a.href = href; a.target = '_blank'; a.rel = 'noopener';
      if ((item.platforms || []).length > 1) a.textContent = PLATFORM[p];
      a.appendChild(el('span', 'visually-hidden', ' — ' + ref + ' on ' + PLATFORM[p] + ' (opens in a new tab)'));
      a.appendChild(document.createTextNode(' ↗'));
      links.appendChild(a);
    });
    foot.appendChild(links);
    art.appendChild(foot);

    li.appendChild(art);
    return li;
  }

  /* Fragments fade up as they come into view (skipped for reduced motion). */
  var io = (!reduced && 'IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('is-received'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;

  function renderMore() {
    var next = items.slice(shown, shown + PAGE);
    next.forEach(function (it, i) {
      var c = card(it, shown === 0 && i === 0);
      if (io) { c.classList.add('is-pending'); io.observe(c); }
      list.appendChild(c);
      bindCursor(c);
    });
    shown += next.length;
    moreBtn.hidden = shown >= items.length;
  }

  function render(feed) {
    items = (feed.items || []).filter(function (x) { return x && x.id && x.platforms && x.platforms.length; });
    list.innerHTML = '';
    shown = 0;
    if (!items.length) return false;
    renderMore();
    section.hidden = false;
    if (navItem) navItem.hidden = false;
    return true;
  }

  function setStatus(kind, feed) {
    statusEl.classList.toggle('is-lost', kind === 'lost');
    if (kind === 'lost') {
      statusEl.textContent = 'Signal temporarily unavailable. Previous fragments retained.';
      return;
    }
    var when = feed && feed.fetched_at ? stamp(feed.fetched_at) : null;
    statusEl.textContent = 'Transmission received' + (when ? ' — last contact ' + when + '.' : '.');
  }

  moreBtn.addEventListener('click', function () {
    var first = shown;
    renderMore();
    var target = list.children[first];
    if (target) {
      var a = target.querySelector('a, button, [tabindex]');
      if (a) a.focus({ preventScroll: true });
    }
  });
  bindCursor(section);

  /* ── run ── */
  var cached = load();
  if (cached && render(cached)) setStatus('received', cached);

  var ctrl = window.AbortController ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, FETCH_TIMEOUT);

  fetch(feedUrl(), { signal: ctrl ? ctrl.signal : undefined, credentials: 'omit' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (feed) {
      clearTimeout(timer);
      var st = feed && feed.status;
      if (st === 'not_connected' || st === 'not_found') {
        /* No account linked any more: drop what we kept, show nothing. */
        forget();
        section.hidden = true;
        if (navItem) navItem.hidden = true;
        return;
      }
      if ((st === 'ok' || st === 'partial') && feed.items && feed.items.length) {
        save(feed);
        render(feed);
        setStatus(st === 'ok' ? 'received' : 'lost', feed);
        return;
      }
      /* stale / unavailable: the server kept what it could; keep ours if it has none. */
      if (feed && feed.items && feed.items.length) { render(feed); setStatus('lost', feed); }
      else if (cached) setStatus('lost', cached);
    })
    .catch(function () {
      clearTimeout(timer);
      if (cached) setStatus('lost', cached);
      /* no cache and no signal: the section simply stays hidden */
    });
}());
