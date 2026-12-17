const LIMITE_DESCRIPTION = 160;

// Une description de partage tient en deux lignes : coupée à la dernière phrase entière, sinon au dernier mot.
export function resumer(texte: string, limite = LIMITE_DESCRIPTION): string {
  const net = texte.replace(/\s+/g, " ").trim();
  if (net.length <= limite) return net;

  const coupe = net.slice(0, limite);
  const finPhrase = Math.max(coupe.lastIndexOf(". "), coupe.lastIndexOf("."));
  if (finPhrase >= limite * 0.4) return coupe.slice(0, finPhrase + 1);

  const finMot = coupe.lastIndexOf(" ");
  return `${coupe.slice(0, finMot > 0 ? finMot : limite - 1).replace(/[\s,;:(–-]+$/, "")}…`;
}
