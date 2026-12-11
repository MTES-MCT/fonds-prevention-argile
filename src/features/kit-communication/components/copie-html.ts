// La ponctuation qui suit une adresse dans une phrase n'en fait pas partie.
const ADRESSE = /https?:\/\/[^\s<>"]*[^\s<>".,;:!?)»]/g;

const BALISES: Record<string, string> = { P: "p", STRONG: "strong", B: "strong", EM: "em", I: "em" };
const BALISES_MARQUEES = new Set(["h2", "h3"]);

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

function serialiser(noeud: Node, origine: string): string {
  if (noeud.nodeType === Node.TEXT_NODE) {
    return (noeud.textContent ?? "").split("\n").map(lierAdresses).join("<br>");
  }
  if (!(noeud instanceof HTMLElement)) return "";
  if (noeud.tagName === "BR") return "<br>";
  if (noeud.tagName === "IMG") {
    const source = echapper(new URL(noeud.getAttribute("src") ?? "", origine).href);
    const dimensions = ["width", "height"]
      .filter((attribut) => noeud.hasAttribute(attribut))
      .map((attribut) => ` ${attribut}="${echapper(noeud.getAttribute(attribut) ?? "")}"`)
      .join("");
    return `<img src="${source}" alt="${echapper(noeud.getAttribute("alt") ?? "")}"${dimensions}>`;
  }

  const contenu = [...noeud.childNodes].map((enfant) => serialiser(enfant, origine)).join("");
  const marquee = noeud.dataset.copie;
  const balise = marquee && BALISES_MARQUEES.has(marquee) ? marquee : BALISES[noeud.tagName];
  // Surlignages et conteneurs disparaissent : seul leur contenu se colle.
  return balise ? `<${balise}>${contenu}</${balise}>` : contenu;
}

/** Version HTML d'un message affiché : un traitement de texte, un e-mail ou un site en garde la mise en forme et les liens. */
export function htmlDepuisElement(element: HTMLElement, origine: string): string {
  return [...element.childNodes].map((enfant) => serialiser(enfant, origine)).join("");
}
