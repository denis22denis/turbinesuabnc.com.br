// Redirecionamento do link de conversão: /go/* → oferta parceira (302).
const OFFER_TARGET = 'https://ptgateway.com/v1/process/5064?landing=/registration/signup&token1=CLICK&token2=BUYER';

export function onRequest() {
  return Response.redirect(OFFER_TARGET, 302);
}
