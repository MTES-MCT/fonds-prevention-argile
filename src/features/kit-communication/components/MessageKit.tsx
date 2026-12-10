import { Fragment } from "react";

import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import type { StructureLocale } from "../domain/structure-locale";

const A_COMPLETER = "bg-(--background-contrast-warning) text-(--text-default-warning) px-0.5 rounded-sm";
const COMPLETE = "bg-(--background-contrast-info) px-0.5 rounded-sm";
const LEGENDE = "inline-flex gap-1 fr-text--xs fr-mb-1w px-2 py-0.5 rounded-sm";
const CHAMP = /(\[[^\]]+\])/;

/** Champs entre crochets cités par des textes, à comparer aux valeurs connues du territoire. */
export function champsDe(textes: string[]): string[] {
  return textes.join(" ").match(new RegExp(CHAMP, "g")) ?? [];
}

/** Remplace les champs entre crochets par les valeurs du territoire, en bleu ; ceux qui restent à compléter, en orange. */
export function TexteACompleter({ texte, valeurs }: { texte: string; valeurs: Record<string, string> }) {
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
  paragraphes: string[];
  valeurs?: Record<string, string>;
  /** Le message se termine par les coordonnées de la structure locale. */
  contact?: boolean;
  /** Structure qui couvre seule le territoire ; absente, les coordonnées restent à compléter. */
  structure?: StructureLocale;
}) {
  return (
    <div id={id} className="fr-p-3w fr-mb-2w bg-(--background-contrast-grey)">
      {paragraphes.map((paragraphe, rang) => (
        <p key={rang} className={`whitespace-pre-line ${!contact && rang === paragraphes.length - 1 ? "fr-mb-0" : ""}`}>
          <TexteACompleter texte={paragraphe} valeurs={valeurs} />
        </p>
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
