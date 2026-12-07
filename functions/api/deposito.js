// POST /api/deposito - recebe solicitacoes do formulario de atendimento da pagina /depositar/.
// Gravacao no D1 (binding DB). Requer o binding DB configurado no projeto Pages.
// Validacao no servidor espelha a do front: telefone BR, ID 1Win, nome, valor e metodo.

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_HOUR = 8;
const hits = new Map();

/* DDDs validos no Brasil */
const DDD_VALIDOS = (function () {
  const lista = '11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 ' +
    '41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 ' +
    '71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99';
  const m = {};
  lista.split(' ').forEach(function (d) { m[d] = 1; });
  return m;
})();

const METODOS = ['pix', 'usdt-trc20', 'binance-pay'];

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
  if (!d) return 'whatsapp';
  if (d.length < 10 || d.length > 11) return 'whatsapp';
  if (!DDD_VALIDOS[d.slice(0, 2)]) return 'whatsapp';
  if (d.length === 11 && d.charAt(2) !== '9') return 'whatsapp';
  if (d.length === 10 && !/[2-5]/.test(d.charAt(2))) return 'whatsapp';
  return '';
}

function erroNome(n) {
  if (!n) return 'nome';
  if (n.length < 2 || n.length > 60) return 'nome';
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ'\u2019 \-]+$/.test(n)) return 'nome';
  if (!/[aeiouáéíóúãõâêôüÁÉÍÓÚÃÕÂÊÔÜ]/.test(n)) return 'nome';
  return '';
}

function erroId(v) {
  if (!v) return 'id1win';
  if (v.indexOf('@') > -1) return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v) ? '' : 'id1win';
  return /^\d{4,12}$/.test(v) ? '' : 'id1win';
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  if (rateLimited(ip)) return json({ ok: false, error: 'rate_limited' }, 429);

  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid_json' }, 400); }

  // honeypot: campo invisivel - aceita e nao grava
  if (body && body.website) return json({ ok: true });

  const valor = digits(body && body.valor);
  const metodo = String((body && body.metodo) || '').trim().toLowerCase().slice(0, 40);
  const id1win = String((body && body.id1win) || '').trim().slice(0, 120);
  const whatsapp = digits(body && body.whatsapp);
  const nome = String((body && body.nome) || '').trim().slice(0, 120);
  const origem = String((body && body.origem) || '').slice(0, 200);
  const agent = String(request.headers.get('user-agent') || '').slice(0, 200);

  if (!valor || parseInt(valor, 10) < 10 || parseInt(valor, 10) > 1000000) return json({ ok: false, error: 'valor' }, 400);
  if (METODOS.indexOf(metodo) === -1) return json({ ok: false, error: 'metodo' }, 400);
  const eid = erroId(id1win);
  if (eid) return json({ ok: false, error: eid }, 400);
  const etel = erroTel(whatsapp);
  if (etel) return json({ ok: false, error: etel }, 400);
  const enome = erroNome(nome);
  if (enome) return json({ ok: false, error: enome }, 400);

  const consentOk = body && (body.consent === true || body.consent === 'true' || body.consent === 1 || body.consent === '1');
  if (!consentOk) return json({ ok: false, error: 'consentimento' }, 400);
  const stmt = env.DB.prepare(
    'INSERT INTO deposito_leads (created_at, valor, metodo, id1win, whatsapp, nome, origem, user_agent, consent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(new Date().toISOString(), valor, metodo, id1win, whatsapp, nome, origem, agent, 1);

  try {
    const res = await stmt.run();
    return json({ ok: true, id: res && res.meta ? res.meta.last_row_id : null });
  } catch (err) {
    const msg = String(err && err.message || err);
    if (/no such table/i.test(msg)) {
      await env.DB.prepare(
        'CREATE TABLE IF NOT EXISTS deposito_leads (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, valor TEXT, metodo TEXT, id1win TEXT, whatsapp TEXT, nome TEXT, origem TEXT, user_agent TEXT)'
      ).run();
      await stmt.run();
      return json({ ok: true });
    }
    return json({ ok: false, error: 'storage' }, 500);
  }
}

export async function onRequest() {
  return json({ ok: false, error: 'method_not_allowed' }, 405);
}
