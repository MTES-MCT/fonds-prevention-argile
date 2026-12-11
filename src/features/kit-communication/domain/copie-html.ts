// La ponctuation qui suit une adresse dans une phrase n'en fait pas partie.
const ADRESSE = /https?:\/\/[^\s<>"]*[^\s<>".,;:!?)»]/g;

function echapper(texte: string): string {
  return texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function lierAdresses(ligne: string): string {
  let html = "";
  let fin = 0;
  for (const trouve of ligne.matchAll(ADRESSE)) {
    const adresse = echapper(trouve[0]);
    html += `${echapper(ligne.slice(fin, trouve.index))}<a href="${adresse}">${adresse}</a>`;
    fin = trouve.index + trouve[0].length;
  }
  return html + echapper(ligne.slice(fin));
}

/** Version HTML d'un message copié, pour qu'un traitement de texte, un e-mail ou un site en garde les liens cliquables. */
export function htmlDepuisTexte(texte: string): string {
  return texte
    .split(/\n{2,}/)
    .map((paragraphe) => paragraphe.trim())
    .filter(Boolean)
    .map((paragraphe) => `<p>${paragraphe.split("\n").map(lierAdresses).join("<br>")}</p>`)
    .join("");
}
