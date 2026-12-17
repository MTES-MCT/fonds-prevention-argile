import type { ApercuPartage } from "../domain/apercu-partage";
import {
  auditerSeo,
  couperPourRecherche,
  DESCRIPTION_SEO_MAX,
  TITRE_SEO_MAX,
  type AuditSeo,
  type MesureReponse,
} from "../domain/audit-seo";
import { BADGES, LIBELLES } from "./etats-apercu";

interface AuditSeoPageProps {
  chemin: string;
  apercu: ApercuPartage;
  seo: AuditSeo;
  mesure: MesureReponse;
  /** undefined pendant la lecture, null si le sitemap n'a pas répondu. */
  sitemap: Set<string> | null | undefined;
}

const RETRAITS = ["", "", "fr-pl-2w", "fr-pl-4w", "fr-pl-6w", "fr-pl-8w", "fr-pl-10w"];

function filDAriane(adresse: string): string {
  const { host, pathname } = new URL(adresse, window.location.origin);
  return [host, ...pathname.split("/").filter(Boolean)].join(" › ");
}

/** Ce qu'un moteur de recherche lit de la page, à côté de ce que montre un réseau social. */
export function AuditSeoPage({ chemin, apercu, seo, mesure, sitemap }: AuditSeoPageProps) {
  const lignes = auditerSeo(seo, { chemin, apercu, sitemap: sitemap ?? null, mesure });
  const aReprendre = lignes.filter((ligne) => ligne.etat === "erreur" || ligne.etat === "avertissement").length;

  return (
    <>
      <h3 className="fr-h5 fr-mt-6w">Aperçu dans un moteur de recherche</h3>
      <div className="fr-p-2w max-w-2xl border border-(--border-default-grey) bg-(--background-default-grey)">
        <p className="fr-text--xs fr-mb-1v text-(--text-mention-grey) break-all">
          {filDAriane(seo.canonique ?? chemin)}
        </p>
        <p className="fr-text--lg fr-mb-1v text-(--text-action-high-blue-france)">
          {seo.titre ? couperPourRecherche(seo.titre, TITRE_SEO_MAX) : "Sans titre"}
        </p>
        <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
          {seo.description ? couperPourRecherche(seo.description, DESCRIPTION_SEO_MAX) : "Sans description"}
        </p>
      </div>

      <h3 className="fr-h5 fr-mt-6w">Référencement</h3>
      <p className="fr-text--sm">
        {aReprendre === 0 ? "Rien à reprendre." : `${aReprendre} point${aReprendre > 1 ? "s" : ""} à reprendre.`} Relevé
        sur le HTML servi, ce qu'un robot reçoit avant tout script.
      </p>
      <div className="fr-table fr-table--sm fr-table--bordered">
        <div className="fr-table__wrapper">
          <div className="fr-table__container">
            <div className="fr-table__content">
              <table>
                <caption className="fr-sr-only">Contrôles de référencement de la page</caption>
                <thead>
                  <tr>
                    <th scope="col">Élément</th>
                    <th scope="col">Relevé</th>
                    <th scope="col">État</th>
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((ligne) => (
                    <tr key={ligne.element}>
                      <th className="whitespace-nowrap" scope="row">
                        {ligne.element}
                      </th>
                      <td className="fr-cell--multiline">
                        {ligne.element === "Sitemap" && sitemap === undefined ? "Lecture du sitemap…" : ligne.valeur}
                        {ligne.remarque ? (
                          <span className="fr-hint-text fr-mt-1v break-words">{ligne.remarque}</span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap">
                        <span className={BADGES[ligne.etat]}>{LIBELLES[ligne.etat]}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {seo.titres.length > 0 ? (
        <details className="fr-mb-4w">
          <summary className="fr-text--sm fr-text--bold cursor-pointer">Plan des titres de la page</summary>
          <ul className="fr-text--sm fr-mt-1w fr-pl-0 list-none">
            {seo.titres.map((titre, rang) => (
              <li className={RETRAITS[titre.niveau]} key={`${rang}-${titre.texte}`}>
                <span className="text-(--text-mention-grey)">h{titre.niveau}</span> {titre.texte}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
