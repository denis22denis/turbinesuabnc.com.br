// POST /api/lead - recebe contatos das paginas de cliente existente (/login/, /problemas/).
// Grava no D1 (binding DB) e exige consentimento explicito (opt-in) do lead.
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_HOUR = 8;
const hits = new Map();

const DDD_VALIDOS = (function () {
  const lista = '11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 ' +
    '41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 ' +
    '71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99';
  const m = {};
  lista.split(' ').forEach(function (d) { m[d] = 1; });
  return m;
})();

const PAGINAS = { login: 1, problemas: 1 };
const PROBLEMAS = {
  'site-nao-abre': 1,
  'nao-consigo-entrar': 1,
  'pix-nao-caiu': 1,
  'saque-nao-sai': 1,
  'bonus-nao-creditado': 1,
  'outro': 1
};

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }
  });
}
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_HOUR) { hits.set(ip, list); return true; }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return false;
}
function digits(s) { return String(s || '').replace(/\D+/g, ''); }
function erroTel(d) {
  if (!d || d.length < 10 || d.length > 11) return 'whatsapp';
  if (!DDD_VALIDOS[d.slice(0, 2)]) return 'whatsapp';
  if (d.length === 11 && d.charAt(2) !== '9') return 'whatsapp';
  if (d.length === 10 && !/[2-5]/.test(d.charAt(2))) return 'whatsapp';
  return '';
}
function erroNome(n) {
  if (!n || n.length < 2 || n.length > 60) return 'nome';
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ' \-]+$/.test(n)) return 'nome';
  if (!/[aeiouáéíóúãõâêôü]/i.test(n)) return 'nome';
  return '';
}
function erroId(v) {
  if (!v) return '';
  if (v.indexOf('@') > -1) return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v) ? '' : 'id1win';
  return /^\d{4,12}$/.test(v) ? '' : 'id1win';
}

export async function onRequestPost(context) {
  const req = context.request;
  const ip = req.headers.get('cf-connecting-ip') || 'sem-ip';
  if (rateLimited(ip)) { return json({ ok: false, erro: 'rate_limit' }, 429); }

  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false, erro: 'json' }, 400); }
  if (!body || typeof body !== 'object') { return json({ ok: false, erro: 'json' }, 400); }

  const page = String(body.page || '');
  if (!PAGINAS[page]) { return json({ ok: false, erro: 'pagina' }, 400); }

  const nome = String(body.nome || '').trim();
  const whatsapp = digits(body.whatsapp);
  const id1win = String(body.id1win || '').trim();
  const problema = String(body.problema || '');

  if (body.consent !== true && body.consent !== 'true' && body.consent !== 1 && body.consent !== '1') {
    return json({ ok: false, erro: 'consentimento' }, 400);
  }
  const en = erroNome(nome);
  if (en) { return json({ ok: false, erro: en }, 400); }
  const et = erroTel(whatsapp);
  if (et) { return json({ ok: false, erro: et }, 400); }
  const ei = erroId(id1win);
  if (ei) { return json({ ok: false, erro: ei }, 400); }
  if (page === 'problemas' && !PROBLEMAS[problema]) {
    return json({ ok: false, erro: 'problema' }, 400);
  }
  if (id1win.length > 120 || nome.length > 60) { return json({ ok: false, erro: 'tamanho' }, 400); }

  const ua = req.headers.get('user-agent') || '';
  try {
    await context.env.DB.prepare(
      'INSERT INTO lead_leads (page, nome, whatsapp, id1win, problema, consent, origem, user_agent, created_at) VALUES (?,?,?,?,?,?,?,?,?)'
    ).bind(
      page, nome, whatsapp, id1win || null, page === 'problemas' ? problema : null, 1,
      String(body.origem || '').slice(0, 200), String(ua).slice(0, 300), new Date().toISOString()
    ).run();
  } catch (e) {
    return json({ ok: false, erro: 'servidor' }, 500);
  }
  return json({ ok: true });
}

export async function onRequest() {
  return json({ ok: false, erro: 'method_not_allowed' }, 405);
}
