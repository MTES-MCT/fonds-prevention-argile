import { Fragment } from "react";
import Image from "next/image";

import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import type { ParagrapheMessage } from "../domain/contenu-outil";
import type { StructureLocale } from "../domain/structure-locale";

const A_COMPLETER = "bg-(--background-contrast-warning) text-(--text-default-warning) px-0.5 rounded-sm";
const COMPLETE = "bg-(--background-contrast-info) px-0.5 rounded-sm";
const LEGENDE = "inline-flex gap-1 fr-text--xs fr-mb-1w px-2 py-0.5 rounded-sm";
const CHAMP = /(\[[^\]]+\])/;
const GRAS = /\*\*(.+?)\*\*/;
// Un intertitre reste un paragraphe dans la page, pour ne pas bousculer ses titres ; la copie en fait un vrai titre.
const INTERTITRES = [
  { marque: "## ", balise: "h3", classe: "fr-text--bold" },
  { marque: "# ", balise: "h2", classe: "fr-text--lg fr-text--bold" },
] as const;

/** Champs entre crochets cités par des textes, à comparer aux valeurs connues du territoire. */
export function champsDe(paragraphes: ParagrapheMessage[]): string[] {
  const textes = paragraphes.filter((paragraphe) => typeof paragraphe === "string");
  return textes.join(" ").match(new RegExp(CHAMP, "g")) ?? [];
}

/** Remplace les champs entre crochets par les valeurs du territoire, en bleu ; ceux qui restent à compléter, en orange. */
export function TexteACompleter({ texte, valeurs }: { texte: string; valeurs: Record<string, string> }) {
  // Avec un seul groupe capturant, les morceaux de rang impair sont ceux entre `**`.
  return (
    <>
      {texte.split(GRAS).map((morceau, rang) =>
        rang % 2 === 1 ? (
          <strong key={rang}>
            <ChampsACompleter texte={morceau} valeurs={valeurs} />
          </strong>
        ) : (
          <ChampsACompleter key={rang} texte={morceau} valeurs={valeurs} />
        )
      )}
    </>
  );
}

function ChampsACompleter({ texte, valeurs }: { texte: string; valeurs: Record<string, string> }) {
  return (
    <>
      {texte.split(CHAMP).map((morceau, index) =>
        morceau.startsWith("[") ? (
          <span key={index} className={valeurs[morceau] ? COMPLETE : A_COMPLETER}>
            {valeurs[morceau] ?? morceau}
          </span>
        ) : (
          <Fragment key={index}>{morceau}</Fragment>
        )
      )}
    </>
  );
}

/** Coordonnées de la structure qui couvre seule le territoire : une ligne par information connue. */
function ContactStructure({ structure }: { structure: StructureLocale }) {
  const { contact } = content.commencer;
  const lignes = [
    [contact.email, structure.email],
    [contact.telephone, structure.telephone],
    [contact.adresse, structure.adresse],
    [contact.horaires, structure.horaires],
  ].filter((ligne): ligne is [string, string] => Boolean(ligne[1]));

  return (
    <>
      <strong className={COMPLETE}>{structure.nom}</strong>
      {lignes.map(([pictogramme, valeur]) => (
        <Fragment key={pictogramme}>
          {"\n"}
          {pictogramme} <span className={COMPLETE}>{valeur}</span>
        </Fragment>
      ))}
    </>
  );
}

export function BoiteMessage({
  id,
  paragraphes,
  valeurs = {},
  contact = false,
  structure,
}: {
  id: string;
  paragraphes: ParagrapheMessage[];
  valeurs?: Record<string, string>;
  /** Le message se termine par les coordonnées de la structure locale. */
  contact?: boolean;
  /** Structure qui couvre seule le territoire ; absente, les coordonnées restent à compléter. */
  structure?: StructureLocale;
}) {
  return (
    <div id={id} className="fr-p-3w fr-mb-2w bg-(--background-contrast-grey)">
      {paragraphes.map((paragraphe, rang) => (
        <Paragraphe
          key={rang}
          paragraphe={paragraphe}
          valeurs={valeurs}
          dernier={!contact && rang === paragraphes.length - 1}
        />
      ))}
      {contact && (
        <p className="whitespace-pre-line fr-mb-0">
          {structure ? (
            <ContactStructure structure={structure} />
          ) : (
            <TexteACompleter texte={content.commencer.contact.generique} valeurs={valeurs} />
          )}
        </p>
      )}
    </div>
  );
}

function Paragraphe({
  paragraphe,
  valeurs,
  dernier,
}: {
  paragraphe: ParagrapheMessage;
  valeurs: Record<string, string>;
  dernier: boolean;
}) {
  const marge = dernier ? "fr-mb-0" : "";
  if (typeof paragraphe !== "string") {
    return (
      <p className={marge}>
        <Image
          alt={paragraphe.alt}
          height={paragraphe.hauteur}
          src={paragraphe.image}
          unoptimized
          width={paragraphe.largeur}
        />
      </p>
    );
  }

  const intertitre = INTERTITRES.find(({ marque }) => paragraphe.startsWith(marque));
  return (
    <p className={`whitespace-pre-line ${intertitre?.classe ?? ""} ${marge}`} data-copie={intertitre?.balise}>
      <TexteACompleter texte={intertitre ? paragraphe.slice(intertitre.marque.length) : paragraphe} valeurs={valeurs} />
    </p>
  );
}

/** Rappel des deux surlignages : en bleu ce qui vient du territoire, en orange ce qui reste à compléter. */
export function LegendesChamps({ complete, aCompleter }: { complete: boolean; aCompleter: boolean }) {
  const { commencer } = content;

  return (
    <div className="flex flex-col items-start fr-mb-3w">
      {complete && (
        <p className={`${LEGENDE} bg-(--background-contrast-info) text-(--text-default-info)`}>
          <span className="fr-icon-info-fill fr-icon--sm" aria-hidden="true" />
          {commencer.legende_complete}
        </p>
      )}
      {aCompleter && (
        <p className={`${LEGENDE} ${A_COMPLETER}`}>
          <span className="fr-icon-warning-fill fr-icon--sm" aria-hidden="true" />
          {commencer.legende_a_completer}
        </p>
      )}
    </div>
  );
}
