// POST /api/saque - recebe solicitacoes do formulario de atendimento da pagina /saque/.
// Gravacao no D1 (binding DB). Requer o binding DB configurado no projeto Pages.

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_HOUR = 8;
const hits = new Map();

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

export async function onRequestPost(context) {
  const { request, env } = context;
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  if (rateLimited(ip)) return json({ ok: false, error: 'rate_limited' }, 429);

  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid_json' }, 400); }

  // honeypot: campo invisivel - aceita e nao grava
  if (body && body.website) return json({ ok: true });

  const valor = digits(body && body.valor);
  const id1win = String((body && body.id1win) || '').trim().slice(0, 120);
  const whatsapp = digits(body && body.whatsapp);
  const nome = String((body && body.nome) || '').trim().slice(0, 120);
  const origem = String((body && body.origem) || '').slice(0, 200);
  const agent = String(request.headers.get('user-agent') || '').slice(0, 200);

  if (!valor || parseInt(valor, 10) > 1000000) return json({ ok: false, error: 'valor' }, 400);
  if (!id1win) return json({ ok: false, error: 'id1win' }, 400);
  if (whatsapp.length < 10 || whatsapp.length > 15) return json({ ok: false, error: 'whatsapp' }, 400);
  if (nome.length < 2) return json({ ok: false, error: 'nome' }, 400);

  const stmt = env.DB.prepare(
    'INSERT INTO saque_leads (created_at, valor, id1win, whatsapp, nome, origem, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(new Date().toISOString(), valor, id1win, whatsapp, nome, origem, agent);

  try {
    const res = await stmt.run();
    return json({ ok: true, id: res && res.meta ? res.meta.last_row_id : null });
  } catch (err) {
    const msg = String(err && err.message || err);
    if (/no such table/i.test(msg)) {
      await env.DB.prepare(
        'CREATE TABLE IF NOT EXISTS saque_leads (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, valor TEXT, id1win TEXT, whatsapp TEXT, nome TEXT, origem TEXT, user_agent TEXT)'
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
