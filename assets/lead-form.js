/* Formulario de captura de lead (sticky) - /login/ e /problemas/
   Valida telefone BR, nome, e grava no D1 via /api/lead. Exige consentimento (opt-in). */
(function () {
  var root = document.querySelector('[data-lead]');
  if (!root) { return; }
  var PAGE = root.getAttribute('data-lead');
  var form = root.querySelector('form');
  var open = root.querySelector('.lead-open');
  var close = root.querySelector('.lead-x');
  var reopen = document.querySelector('.lead-reopen');
  var err = root.querySelector('.lead-err');
  var ok = root.querySelector('.lead-ok');
  var btn = root.querySelector('.lead-submit');
  var KEY = 'lead_sticky_' + PAGE + '_closed';

  function track(ev, extra) {
    var payload = { form_name: 'lead', page: PAGE };
    if (extra) { for (var k in extra) { payload[k] = extra[k]; } }
    if (typeof window.siteTrack === 'function') { window.siteTrack(ev, payload); return; }
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: ev }, payload));
  }
  function digits(s) { return (s || '').replace(/\D+/g, ''); }
  var DDD = { '11':1,'12':1,'13':1,'14':1,'15':1,'16':1,'17':1,'18':1,'19':1,'21':1,'22':1,'24':1,'27':1,'28':1,'31':1,'32':1,'33':1,'34':1,'35':1,'37':1,'38':1,'41':1,'42':1,'43':1,'44':1,'45':1,'46':1,'47':1,'48':1,'49':1,'51':1,'53':1,'54':1,'55':1,'61':1,'62':1,'63':1,'64':1,'65':1,'66':1,'67':1,'68':1,'69':1,'71':1,'73':1,'74':1,'75':1,'77':1,'79':1,'81':1,'82':1,'83':1,'84':1,'85':1,'86':1,'87':1,'88':1,'89':1,'91':1,'92':1,'93':1,'94':1,'95':1,'96':1,'97':1,'98':1,'99':1 };
  function erroTel(d) {
    if (!d || d.length < 10 || d.length > 11) return 'Informe WhatsApp com DDD.';
    if (!DDD[d.slice(0, 2)]) return 'DDD inválido. Confira o número.';
    if (d.length === 11 && d.charAt(2) !== '9') return 'Celular deve ter 9 dígitos depois do DDD.';
    if (d.length === 10 && !/[2-5]/.test(d.charAt(2))) return 'Telefone fixo deve começar com 2 a 5.';
    return '';
  }
  function erroNome(n) {
    if (!n) return 'Informe o seu nome.';
    if (n.length < 2 || n.length > 60) return 'Informe o nome completo (máx. 60 letras).';
    if (!/^[A-Za-zÀ-ÖØ-öø-ÿ' \-]+$/.test(n)) return 'Use apenas letras no nome.';
    if (!/[aeiouáéíóúãõâêôü]/i.test(n)) return 'Revise o nome informado.';
    return '';
  }
  function erroId(v) {
    if (!v) return '';
    if (v.indexOf('@') > -1) return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v) ? '' : 'Revise o e-mail informado.';
    return /^\d{4,12}$/.test(v) ? '' : 'O ID da 1Win tem de 4 a 12 números.';
  }
  function mask(v) {
    var d = digits(v).slice(0, 11);
    if (!d.length) return '';
    if (d.length <= 2) return '(' + d;
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }
  function say(msg) { if (err) { err.textContent = msg || ''; } }
  function openForm() {
    root.classList.add('is-open');
    if (reopen) { reopen.classList.remove('is-on'); }
    track('lead_open', { page: PAGE });
  }
  function closeForm() {
    root.classList.add('is-hidden');
    if (reopen) { reopen.classList.add('is-on'); }
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
  }
  if (open) { open.addEventListener('click', openForm); }
  if (close) { close.addEventListener('click', closeForm); }
  if (reopen) { reopen.addEventListener('click', function () { root.classList.remove('is-hidden'); openForm(); }); }

  var closed = false;
  try { closed = localStorage.getItem(KEY) === '1'; } catch (e) {}
  if (closed) { root.classList.add('is-hidden'); if (reopen) { reopen.classList.add('is-on'); } }

  var tel = root.querySelector('[name="whatsapp"]');
  if (tel) {
    tel.addEventListener('input', function () { var m = mask(tel.value); if (m !== tel.value) { tel.value = m; } });
  }
  var nome = root.querySelector('[name="nome"]');
  if (nome) {
    nome.addEventListener('input', function () {
      var clean = nome.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ' \-]/g, '');
      if (clean !== nome.value) { nome.value = clean; }
    });
  }
  var idf = root.querySelector('[name="id1win"]');
  if (idf) {
    idf.addEventListener('input', function () {
      var clean = idf.value.replace(/[^A-Za-z0-9@._-]/g, '');
      if (clean !== idf.value) { idf.value = clean; }
    });
  }

  if (!form) { return; }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    say('');
    if (ok) { ok.textContent = ''; }
    var n = nome ? nome.value.trim() : '';
    var d = digits(tel ? tel.value : '');
    var idv = idf ? idf.value.trim() : '';
    var prob = '';
    var sel = root.querySelector('[name="problema"]');
    if (sel) { prob = sel.value; }
    var cons = form.querySelector('[name="consent"]');
    var e = erroNome(n);
    if (e) { say(e); track('lead_validation_error', { field: 'nome', message: e }); return; }
    e = erroTel(d);
    if (e) { say(e); track('lead_validation_error', { field: 'whatsapp', message: e }); return; }
    e = erroId(idv);
    if (e) { say(e); track('lead_validation_error', { field: 'id1win', message: e }); return; }
    if (sel && !prob) { say('Escolha o que aconteceu.'); track('lead_validation_error', { field: 'problema' }); return; }
    if (!cons || !cons.checked) {
      say('Precisamos da sua autorização para entrar em contato.');
      track('lead_validation_error', { field: 'consent' });
      return;
    }
    var payload = {
      page: PAGE,
      nome: n,
      whatsapp: d,
      id1win: idv,
      problema: prob,
      consent: true,
      origem: location.pathname
    };
    btn.disabled = true;
    btn.textContent = 'Enviando…';
    fetch('/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (r.ok) {
        form.style.display = 'none';
        if (ok) { ok.textContent = 'Recebemos seu contato. Um gerente responde em até 10 minutos.'; }
        track('lead_submit', { page: PAGE, problema: prob });
      } else {
        say('Não foi possível registrar agora. Tente novamente em alguns minutos.');
        track('lead_submit_error', { status: r.status });
        btn.disabled = false;
        btn.textContent = 'Enviar';
      }
    }).catch(function () {
      say('Não foi possível registrar agora. Tente novamente em alguns minutos.');
      track('lead_submit_error', { status: 0 });
      btn.disabled = false;
      btn.textContent = 'Enviar';
    });
  });
  track('lead_view', { page: PAGE });
})();
