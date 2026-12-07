/* Event layer: pushes user actions to window.dataLayer (GTM-T385PCF4) and to GA4 */
(function () {
  window.dataLayer = window.dataLayer || [];
  var push = function (event, data) {
    var payload = { event: event, page_path: location.pathname };
    if (data) { for (var k in data) { payload[k] = data[k]; } }
    window.dataLayer.push(payload);
    /* GA4 direto: o container GTM nao repassa eventos do dataLayer para o GA4,
       entao enviamos o evento tambem via gtag('event') com a mesma carga. */
    var params = {};
    for (var p in payload) {
      if (p === 'event') continue;
      var v = payload[p];
      params[p] = (typeof v === 'string') ? v.slice(0, 100) : v;
    }
    gtagSend(event, params);
  };
  var gtagSend = function (event, params) {
    if (typeof window.gtag === 'function') {
      try { window.gtag('event', event, params); return; } catch (e) {}
    }
    /* fallback: enfileira no padrao gtag.js e mantem o dataLayer alimentado */
    if (typeof window.gtag !== 'function') {
      window.gtag = function () { (window.gtag.q = window.gtag.q || []).push(arguments); };
    }
    try { window.gtag('event', event, params); } catch (e) {}
  };
  /* exposto para os formularios de atendimento (saque/deposito) */
  window.siteTrack = push;

  /* --- outbound link + contact + internal CTA clicks (delegation) --- */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) { return; }
    var href = a.getAttribute('href') || '';
    var text = (a.textContent || '').trim().slice(0, 100);
    var rel = a.getAttribute('rel') || '';

    if (/^mailto:/i.test(href) || /^tel:/i.test(href)) {
      push('contact_click', { method: href.split(':')[0], link_url: href, link_text: text });
      return;
    }
    if (/wa\.me|whatsapp/i.test(href)) {
      push('contact_click', { method: 'whatsapp', link_url: href, link_text: text });
      return;
    }
    var url;
    try { url = new URL(href, location.href); } catch (err) { return; }
    if (url.host && url.host !== location.host) {
      push('outbound_click', {
        link_url: url.href,
        link_domain: url.host,
        link_text: text,
        is_affiliate: /sponsored/.test(rel),
        link_rel: rel
      });
      return;
    }
    /* internal CTA: sticky bonus bar, demo buttons, chapter nav */
    if (a.closest('.sales-sticky')) {
      push('cta_click', { cta: 'sticky_bonus', link_text: text });
    } else if (a.closest('.demo-play, .v10-demo')) {
      push('cta_click', { cta: 'demo_block', link_text: text });
    } else if (a.classList.contains('zoom')) {
      push('gallery_zoom', { image: url.pathname });
    }
  }, true);

  /* --- FAQ / details open --- */
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.tagName === 'DETAILS' && d.open) {
      var s = d.querySelector('summary');
      push('faq_open', { question: (s ? s.textContent : '').trim().slice(0, 120), section_id: d.id || '' });
    }
  }, true);

  /* --- video plays --- */
  document.addEventListener('play', function (e) {
    var v = e.target;
    if (v && v.tagName === 'VIDEO') {
      push('video_play', { video_src: v.currentSrc || v.src || '' });
    }
  }, true);

  /* --- demo iframe views (50% visible) --- */
  if ('IntersectionObserver' in window) {
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) { return; }
        var f = en.target, src = f.getAttribute('src') || '';
        if (seen[src]) { return; }
        seen[src] = 1;
        var m = src.match(/\/embed\/([a-z-]+)\//i);
        push('demo_view', { game: m ? m[1] : src });
        io.unobserve(f);
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('iframe[src*="\/embed\/"]').forEach(function (f) { io.observe(f); });
  }

  /* --- site search --- */
  var search = document.querySelector('#site-search, #home-q, input[type=search], input[name=q]');
  if (search) {
    var t;
    search.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        var q = search.value.trim();
        if (q.length >= 2) { push('site_search', { query_length: q.length }); }
      }, 800);
    });
  }

  /* --- scroll depth 25/50/75/100 --- */
  var marks = [25, 50, 75, 100], hit = {};
  var onScroll = function () {
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    if (max <= 0) { return; }
    var pct = Math.round((h.scrollTop / max) * 100);
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      if (pct >= m && !hit[m]) { hit[m] = 1; push('scroll_depth', { percent: m }); }
    }
    if (hit[100]) { document.removeEventListener('scroll', onScroll); }
  };
  document.addEventListener('scroll', onScroll, { passive: true });

  /* --- engaged session: 15s + 60s --- */
  [15000, 60000].forEach(function (ms) {
    setTimeout(function () { push('engaged_session', { seconds: ms / 1000 }); }, ms);
  });
})();
