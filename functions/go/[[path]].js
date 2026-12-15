// Link de conversão /go/*: o destino é montado no navegador a partir de um
// payload ofuscado. O endereço do parceiro existe só neste arquivo de
// servidor; robôs recebem uma página neutra, sem redirect.
// ---------------------------------------------------------------------------
// Offer gate — o endereço do parceiro não fica exposto para robôs.
//
//  • O destino real existe apenas neste arquivo de servidor.
//  • O HTML entregue ao navegador carrega um payload ofuscado (XOR + salt
//    aleatório por requisição) que só é decodificado no cliente.
//  • Robôs (User-Agent de crawler) recebem uma página neutra: sem redirect,
//    sem cabeçalho Location e sem qualquer rastro do destino.
//  • /go/ está fechado no robots.txt e as respostas levam noindex.
// ---------------------------------------------------------------------------

const OFFER_TARGET = 'https://ptgateway.com/v1/process/5064?landing=/registration/signup&token1=CLICK&token2=BUYER';
const OFFER_KEY = 's7#k2@q9!m4';

// Crawlers conhecidos. A lista não inclui apps reais de usuários (Facebook,
// Instagram, WhatsApp, Telegram, in-app browsers): eles seguem recebendo
// o redirect normal.
const BOT_UA = /(googlebot|googleother|google-inspectiontool|storebot-google|mediapartners-google|adsbot-google|adsbotbing|bingbot|bingpreview|yandex|baiduspider|sogou|duckduckbot|slurp|applebot|petalbot|ahrefsbot|semrushbot|mj12bot|dotbot|dataprovider|seznambot|rogerbot|crawlerbot|ia_archiver|facebookexternalhit|facebot|twitterbot|linkedinbot|telegrambot|discordbot|slackbot|skypeuripreview|embedly|redditbot|headlesschrome|phantomjs|puppeteer|playwright|selenium|lighthouse|gtmetrix|serpstat|(^|[^a-z])(bot|crawler|spider|archiver)([^a-z]|$))/i;

// Payload ofuscado: destino XOR com a chave e com um salt aleatório de 8
// bytes, gerado a cada requisição. Não existe assinatura fixa para coletar
// em massa, e o HTML não entrega nada aproveitável sem a chave.
function offerPayload(target, key) {
  const bytes = new TextEncoder().encode(target);
  const keyBytes = new TextEncoder().encode(key);
  const salt = crypto.getRandomValues(new Uint8Array(8));
  const packed = new Uint8Array(salt.length + bytes.length);
  packed.set(salt, 0);
  for (let i = 0; i < bytes.length; i++) {
    packed[salt.length + i] =
      bytes[i] ^ keyBytes[i % keyBytes.length] ^ salt[i % salt.length];
  }
  let bin = '';
  for (let i = 0; i < packed.length; i++) bin += String.fromCharCode(packed[i]);
  return btoa(bin);
}

// Página de espera para visitantes: o destino é montado no cliente.
function offerStub() {
  const payload = offerPayload(OFFER_TARGET, OFFER_KEY);
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<title>Redirecionando…</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b1118;color:#dde6f2;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
.box{text-align:center;max-width:32rem;padding:1.5rem}
.spin{width:2.2rem;height:2.2rem;margin:0 auto 1.1rem;border:3px solid #243248;border-top-color:#3d8bfd;border-radius:50%;animation:spin .9s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
</style>
<script>
(function(){try{
var raw=atob('${payload}'),k='${OFFER_KEY}',salt=raw.slice(0,8),blob=raw.slice(8),out='',i,b;
for(i=0;i<blob.length;i++){b=blob.charCodeAt(i)^k.charCodeAt(i%k.length)^salt.charCodeAt(i%8);out+=String.fromCharCode(b);}
location.replace(out);
}catch(e){}})();
</script>
</head>
<body><div class="box"><div class="spin"></div><p>Redirecionando para a plataforma…</p></div></body>
</html>`;
}

// Resposta para robôs: mesma rota, nenhum destino, nenhum redirect.
function neutralStub() {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Redirecionando…</title>
</head>
<body><p>Redirecionando…</p></body>
</html>`;
}

function gateHeaders() {
  return {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex, nofollow',
    'referrer-policy': 'no-referrer',
    'vary': 'User-Agent',
  };
}

// /go/* — resposta única para qualquer cliente; o destino só existe no
// navegador de uma pessoa.
function offerResponse(request) {
  const ua = request.headers.get('user-agent') || '';
  const html = BOT_UA.test(ua) ? neutralStub() : offerStub();
  return new Response(html, { status: 200, headers: gateHeaders() });
}

export function onRequest({ request }) {
  return offerResponse(request);
}
