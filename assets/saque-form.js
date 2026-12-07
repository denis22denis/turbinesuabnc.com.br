/* Formulario de atendimento 1Win - /saque/
   Validacao no navegador (telefone BR, ID 1Win, nome, valor) + eventos GA4 por etapa. */
(function () {
  var card = document.querySelector('[data-sqcard]');
  if (!card) return;

  var FORM_NAME = 'saque';
  var EV = FORM_NAME + '_';

  /* DDDs validos no Brasil */
  var DDD_VALIDOS = (function () {
    var lista = '11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 ' +
      '41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 ' +
      '71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99';
    var m = {};
    lista.split(' ').forEach(function (d) { m[d] = 1; });
    return m;
  })();

  var steps = {};
  card.querySelectorAll('[data-sq-step]').forEach(function (el) { steps[el.getAttribute('data-sq-step')] = el; });
  var chat = card.querySelector('[data-sq-chat]');
  var dots = card.querySelectorAll('[data-sq-dot]');
  var data = { valor: '', id1win: '', whatsapp: '', nome: '', website: '', consent: 0, origem: location.pathname, ts: new Date().toISOString() };
  var maxStep = 1;

  /* --- eventos GA4 (um evento por etapa + evento de envio) --- */
  function track(event, extra) {
    var payload = { form_name: FORM_NAME };
    if (extra) { for (var k in extra) { payload[k] = extra[k]; } }
    if (typeof window.siteTrack === 'function') { window.siteTrack(event, payload); return; }
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: event }, payload));
  }
  function trackStep(n, name) {
    if (n <= maxStep) return;
    maxStep = n;
    track(EV + 'step_' + n, { step: n, step_name: name });
  }

  function setErr(n, msg) {
    var box = card.querySelector('[data-sq-err="' + n + '"]');
    if (box) box.textContent = msg || '';
  }
  function markInvalid(id, on) {
    var el = document.getElementById(id);
    if (el) el.setAttribute('aria-invalid', on ? 'true' : 'false');
  }
  function digits(s) { return (s || '').replace(/\D+/g, ''); }

  /* --- telefone brasileiro: (DD) 99999-9999 / (DD) 3333-4444 --- */
  function mascaraTel(v) {
    var d = digits(v).slice(0, 11);
    if (!d.length) return '';
    if (d.length <= 2) return '(' + d;
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }
  function erroTel(d) {
    if (!d) return 'Informe o WhatsApp com DDD.';
    if (d.length < 10) return 'Faltam dígitos: use DDD + número.';
    if (d.length > 11) return 'Número longo demais: DDD + até 9 dígitos.';
    if (!DDD_VALIDOS[d.slice(0, 2)]) return 'DDD inválido. Confira o número.';
    if (d.length === 11 && d.charAt(2) !== '9') return 'Celular deve ter 9 dígitos depois do DDD.';
    if (d.length === 10 && !/[2-5]/.test(d.charAt(2))) return 'Telefone fixo deve começar com 2 a 5.';
    return '';
  }
  function erroNome(n) {
    if (!n) return 'Informe o seu nome.';
    if (n.length < 2) return 'Informe o seu nome completo.';
    if (n.length > 60) return 'Nome muito longo (máx. 60 letras).';
    if (!/^[A-Za-zÀ-ÖØ-öø-ÿ' \-]+$/.test(n)) return 'Use apenas letras no nome.';
    if (!/[aeiouáéíóúãõâêôüÁÉÍÓÚÃÕÂÊÔÜ]/.test(n)) return 'Revise o nome informado.';
    return '';
  }
  function erroId(v) {
    if (!v) return 'Informe o ID da 1Win ou o e-mail da conta.';
    if (v.indexOf('@') > -1) {
      if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v)) return 'Revise o e-mail informado.';
      return '';
    }
    if (!/^\d{4,12}$/.test(v)) return 'O ID da 1Win tem de 4 a 12 números (só dígitos).';
    return '';
  }
  function erroValor(v) {
    if (!v) return 'Informe o valor do saque.';
    var n = parseInt(v, 10);
    if (isNaN(n)) return 'Informe apenas números.';
    if (n < 10) return 'Informe um valor a partir de R$ 10.';
    if (n > 1000000) return 'Informe um valor até R$ 1.000.000.';
    return '';
  }

  function show(n) {
    Object.keys(steps).forEach(function (k) { steps[k].classList.toggle('is-active', k === String(n)); });
    if (n === 1) { chat.hidden = true; } else { chat.hidden = false; }
    var on = n < 3 ? 0 : n === 3 ? 1 : n === 4 ? 2 : 3;
    dots.forEach(function (d, i) { d.classList.toggle('on', i < on); });
    setErr(3, ''); setErr(4, ''); setErr(5, '');
    markInvalid('sq-valor', false); markInvalid('sq-id', false);
    markInvalid('sq-whats', false); markInvalid('sq-nome', false);
    var el = steps[String(n)];
    if (!el) return;
    if (n === 2) { trackStep(2, 'inicio'); }
    if (n === 3) { trackStep(3, 'valor'); }
    if (n === 4) { trackStep(4, 'id'); }
    if (n === 5) { trackStep(5, 'contato'); }
    var target = el.querySelector('.sq-input') || el.querySelector('.sq-btn');
    if (target) { try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); } }
    var r = card.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) {
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function fail(step, field, msg) {
    setErr(step, msg);
    markInvalid(field, true);
    track(EV + 'validation_error', { step: step, field: field, message: msg });
    return false;
  }

  function validate(n) {
    if (n === 3) {
      var v = digits(document.getElementById('sq-valor').value);
      var ev = erroValor(v);
      if (ev) return fail(3, 'sq-valor', ev);
      markInvalid('sq-valor', false);
      data.valor = v;
      return true;
    }
    if (n === 4) {
      var id = document.getElementById('sq-id').value.trim();
      var ei = erroId(id);
      if (ei) return fail(4, 'sq-id', ei);
      markInvalid('sq-id', false);
      data.id1win = id;
      return true;
    }
    if (n === 5) {
      var w = digits(document.getElementById('sq-whats').value);
      var nome = document.getElementById('sq-nome').value.trim();
      var ew = erroTel(w);
      if (ew) return fail(5, 'sq-whats', ew);
      var en = erroNome(nome);
      if (en) return fail(5, 'sq-nome', en);
      markInvalid('sq-whats', false); markInvalid('sq-nome', false);
      data.whatsapp = w;
      data.nome = nome;
      var consBox = card.querySelector('[name="consent"]');
      if (!consBox || !consBox.checked) {
        setErr(5, 'Precisamos da sua autorização para entrar em contato.');
        track(EV + 'validation_error', { step: 5, field: 'consent', message: 'consentimento' });
        return false;
      }
      data.consent = 1;
      data.website = (card.querySelector('[name="website"]') || {}).value || '';
      return true;
    }
    return true;
  }

  card.addEventListener('click', function (ev) {
    var start = ev.target.closest('[data-sq-start]');
    if (start) { track(EV + 'start'); show(2); return; }
    var quick = ev.target.closest('[data-sq-amount]');
    if (quick) {
      var input = document.getElementById('sq-valor');
      input.value = quick.getAttribute('data-sq-amount');
      setErr(3, '');
      markInvalid('sq-valor', false);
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
        if (r.ok) {
          note.textContent = 'Solicitação registrada. Um gerente entra em contato em até 10 minutos.';
          track(EV + 'submit', { valor: data.valor });
        } else {
          note.textContent = 'Não foi possível registrar agora. Tente novamente em alguns minutos.';
          track(EV + 'submit_error', { status: r.status });
        }
      }).catch(function () {
        note.textContent = 'Prévia local: o envio não foi gravado. A API entra no ar junto com o deploy.';
        track(EV + 'submit_error', { status: 0 });
      }).then(function () {
        send.disabled = false;
        send.textContent = 'Enviar solicitação';
      });
    }
  });

  var valor = document.getElementById('sq-valor');
  if (valor) {
    valor.addEventListener('input', function () {
      var d = digits(valor.value);
      var limpo = d.replace(/^0+(?=\d)/, '');
      var formatado = limpo ? Number(limpo).toLocaleString('pt-BR') : '';
      if (formatado !== valor.value) valor.value = formatado;
    });
    valor.addEventListener('blur', function () {
      if (!valor.value) return;
      var ev = erroValor(digits(valor.value));
      if (ev) { setErr(3, ev); markInvalid('sq-valor', true); }
    });
  }
  var whats = document.getElementById('sq-whats');
  if (whats) {
    whats.addEventListener('input', function () {
      var m = mascaraTel(whats.value);
      if (m !== whats.value) whats.value = m;
    });
    whats.addEventListener('blur', function () {
      if (!whats.value) return;
      var ew = erroTel(digits(whats.value));
      if (ew) { setErr(5, ew); markInvalid('sq-whats', true); }
    });
  }
  var nome = document.getElementById('sq-nome');
  if (nome) {
    nome.addEventListener('input', function () {
      var clean = nome.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ' \-]/g, '');
      if (clean !== nome.value) nome.value = clean;
    });
    nome.addEventListener('blur', function () {
      if (!nome.value) return;
      var en = erroNome(nome.value.trim());
      if (en) { setErr(5, en); markInvalid('sq-nome', true); }
    });
  }
  var idField = document.getElementById('sq-id');
  if (idField) {
    idField.addEventListener('blur', function () {
      if (!idField.value) return;
      var ei = erroId(idField.value.trim());
      if (ei) { setErr(4, ei); markInvalid('sq-id', true); }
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

  /* primeira exibicao da card */
  if ('IntersectionObserver' in window) {
    var visto = false;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting || visto) return;
        visto = true;
        track(EV + 'view');
        io.disconnect();
      });
    }, { threshold: 0.35 });
    io.observe(card);
  } else {
    track(EV + 'view');
  }
})();
