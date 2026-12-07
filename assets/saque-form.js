(function () {
  var card = document.querySelector('[data-sqcard]');
  if (!card) return;

  var steps = {};
  card.querySelectorAll('[data-sq-step]').forEach(function (el) { steps[el.getAttribute('data-sq-step')] = el; });
  var chat = card.querySelector('[data-sq-chat]');
  var dots = card.querySelectorAll('[data-sq-dot]');
  var data = { valor: '', id1win: '', whatsapp: '', nome: '', website: '', origem: location.pathname, ts: new Date().toISOString() };

  function setErr(n, msg) {
    var box = card.querySelector('[data-sq-err="' + n + '"]');
    if (box) box.textContent = msg || '';
  }
  function digits(s) { return (s || '').replace(/\D+/g, ''); }
  function show(n) {
    Object.keys(steps).forEach(function (k) { steps[k].classList.toggle('is-active', k === String(n)); });
    if (n === 1) { chat.hidden = true; } else { chat.hidden = false; }
    var on = n < 3 ? 0 : n === 3 ? 1 : n === 4 ? 2 : 3;
    dots.forEach(function (d, i) { d.classList.toggle('on', i < on); });
    setErr(3, ''); setErr(4, ''); setErr(5, '');
    var el = steps[String(n)];
    if (!el) return;
    var target = el.querySelector('.sq-input') || el.querySelector('.sq-btn');
    if (target) { try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); } }
    var r = card.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) {
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function validate(n) {
    if (n === 3) {
      var v = digits(document.getElementById('sq-valor').value);
      if (!v) { setErr(3, 'Informe o valor do saque.'); return false; }
      if (parseInt(v, 10) > 1000000) { setErr(3, 'Informe um valor até R$ 1.000.000.'); return false; }
      data.valor = v;
      return true;
    }
    if (n === 4) {
      var id = document.getElementById('sq-id').value.trim();
      if (!id) { setErr(4, 'Informe o ID da 1Win ou o e-mail da conta.'); return false; }
      if (id.indexOf('@') > -1 && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(id)) { setErr(4, 'Revise o e-mail informado.'); return false; }
      if (id.indexOf('@') === -1 && id.length < 3) { setErr(4, 'Informe o ID da 1Win ou o e-mail da conta.'); return false; }
      data.id1win = id;
      return true;
    }
    if (n === 5) {
      var w = digits(document.getElementById('sq-whats').value);
      var nome = document.getElementById('sq-nome').value.trim();
      if (w.length < 10) { setErr(5, 'Informe o WhatsApp com DDD.'); return false; }
      if (nome.length < 2) { setErr(5, 'Informe o seu nome.'); return false; }
      data.whatsapp = w;
      data.nome = nome;
      data.website = (card.querySelector('[name="website"]') || {}).value || '';
      return true;
    }
    return true;
  }

  card.addEventListener('click', function (ev) {
    var start = ev.target.closest('[data-sq-start]');
    if (start) { show(2); return; }
    var quick = ev.target.closest('[data-sq-amount]');
    if (quick) {
      var input = document.getElementById('sq-valor');
      input.value = quick.getAttribute('data-sq-amount');
      setErr(3, '');
      input.focus();
      return;
    }
    var back = ev.target.closest('[data-sq-back]');
    if (back) { show(parseInt(back.getAttribute('data-sq-back'), 10)); return; }
    var next = ev.target.closest('[data-sq-next]');
    if (next) {
      var to = parseInt(next.getAttribute('data-sq-next'), 10);
      if (!validate(to - 1)) return;
      show(to);
      return;
    }
    var send = ev.target.closest('[data-sq-send]');
    if (send) {
      if (!validate(5)) return;
      send.disabled = true;
      send.textContent = 'Enviando…';
      show(6);
      var note = card.querySelector('[data-sq-sendstate]');
      fetch('/api/saque', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data)
      }).then(function (r) {
        if (r.ok) { note.textContent = 'Solicitação registrada. Um gerente entra em contato em até 10 minutos.'; }
        else { note.textContent = 'Não foi possível registrar agora. Tente novamente em alguns minutos.'; }
      }).catch(function () {
        note.textContent = 'Prévia local: o envio não foi gravado. A API entra no ar junto com o deploy.';
      }).then(function () {
        send.disabled = false;
        send.textContent = 'Enviar solicitação';
      });
    }
  });

  var valor = document.getElementById('sq-valor');
  if (valor) {
    valor.addEventListener('input', function () {
      var clean = valor.value.replace(/[^\d.,]/g, '');
      if (clean !== valor.value) valor.value = clean;
    });
  }
  var whats = document.getElementById('sq-whats');
  if (whats) {
    whats.addEventListener('input', function () {
      var clean = whats.value.replace(/[^\d+\s()-]/g, '');
      if (clean !== whats.value) whats.value = clean;
    });
  }
  ['sq-valor', 'sq-id', 'sq-whats', 'sq-nome'].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var btn = steps[String(currentStep())].querySelector('.sq-btn');
      if (btn) btn.click();
    });
  });
  function currentStep() {
    for (var k in steps) { if (steps[k].classList.contains('is-active')) return parseInt(k, 10); }
    return 1;
  }
})();


