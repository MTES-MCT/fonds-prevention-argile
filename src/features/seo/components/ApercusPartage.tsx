"use client";

import { useEffect, useState } from "react";

import {
  adresseLocale,
  controlerApercu,
  controlerPoidsImage,
  extraireApercu,
  nomDePage,
  type AlerteApercu,
  type ApercuPartage,
  type NiveauAlerte,
} from "../domain/apercu-partage";

export interface GroupeApercus {
  titre: string;
  chemins: string[];
}

type Resultat =
  | { etat: "chargement" }
  | { etat: "echec"; message: string }
  | { etat: "pret"; apercu: ApercuPartage; alertes: AlerteApercu[] };

const BADGES: Record<NiveauAlerte, string> = {
  erreur: "fr-badge fr-badge--sm fr-badge--error",
  avertissement: "fr-badge fr-badge--sm fr-badge--warning",
  info: "fr-badge fr-badge--sm fr-badge--info",
};
const LIBELLES: Record<NiveauAlerte, string> = { erreur: "À corriger", avertissement: "À revoir", info: "À savoir" };

const EN_PARALLELE = 4;
const EN_CHARGEMENT: Resultat = { etat: "chargement" };

// Une image sert à plusieurs pages : son poids n'est mesuré qu'une fois.
const poidsDesImages = new Map<string, Promise<number | null>>();

function peserImage(adresse: string): Promise<number | null> {
  const connu = poidsDesImages.get(adresse);
  if (connu) return connu;
  const mesure = fetch(adresse)
    .then((reponse) => (reponse.ok ? reponse.blob() : null))
    .then((image) => image?.size ?? null)
    .catch(() => null);
  poidsDesImages.set(adresse, mesure);
  return mesure;
}

async function controlerPage(chemin: string): Promise<Resultat> {
  try {
    const reponse = await fetch(chemin, { headers: { accept: "text/html" } });
    if (!reponse.ok) return { etat: "echec", message: `La page répond ${reponse.status}` };

    const apercu = extraireApercu(await reponse.text());
    const alertes = controlerApercu(apercu, chemin);
    const image = apercu.image ? adresseLocale(apercu.image) : null;
    const poids = image ? await peserImage(image) : null;
    if (image && poids === null) alertes.push({ niveau: "erreur", message: "L'image de partage ne se charge pas" });
    if (poids !== null) alertes.push(...controlerPoidsImage(poids));

    return { etat: "pret", apercu, alertes };
  } catch {
    return { etat: "echec", message: "La page n'a pas pu être lue" };
  }
}

function nomConnu(resultat: Resultat | undefined): string | null {
  return resultat?.etat === "pret" ? nomDePage(resultat.apercu.titrePage) : null;
}

function Carte({ chemin, resultat }: { chemin: string; resultat: Resultat }) {
  const nom = nomConnu(resultat);
  const apercu = resultat.etat === "pret" ? resultat.apercu : null;
  const alertes = resultat.etat === "pret" ? resultat.alertes : [];
  const image = apercu?.image ? adresseLocale(apercu.image) : null;
  const conforme = resultat.etat === "pret" && alertes.every((alerte) => alerte.niveau === "info");

  return (
    <article className="h-full flex flex-col border border-(--border-default-grey) bg-(--background-default-grey)">
      <header className="fr-p-2w border-b border-(--border-default-grey) bg-(--background-alt-grey)">
        {nom ? <h3 className="fr-text--md fr-text--bold fr-mb-1v">{nom}</h3> : null}
        <a
          className="fr-link fr-link--sm break-all"
          href={chemin}
          rel="noopener noreferrer"
          target="_blank"
          title={`${nom ?? chemin} - nouvelle fenêtre`}>
          {chemin}
        </a>
      </header>

      {resultat.etat === "chargement" ? (
        <p className="fr-p-2w fr-text--sm fr-mb-0 text-(--text-mention-grey)">Lecture de la page…</p>
      ) : null}
      {resultat.etat === "echec" ? (
        <p className="fr-p-2w fr-text--sm fr-mb-0">
          <span className={BADGES.erreur}>{LIBELLES.erreur}</span> {resultat.message}
        </p>
      ) : null}

      {apercu ? (
        <>
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- image générée, déjà à la taille d'affichage
            <img
              alt={apercu.imageAlt ?? ""}
              className="w-full aspect-[1200/630] object-cover"
              loading="lazy"
              src={image}
            />
          ) : (
            <div className="w-full aspect-[1200/630] flex items-center justify-center bg-(--background-alt-grey)">
              <span className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">Aucune image</span>
            </div>
          )}
          <div className="fr-p-2w flex flex-col grow">
            <p className="fr-text--md fr-text--bold fr-mb-1v">{apercu.titre ?? "Sans titre"}</p>
            <p className="fr-text--sm fr-mb-2w text-(--text-mention-grey)">
              {apercu.description ?? "Sans description"}
            </p>
            {conforme ? (
              <p className="fr-mb-1w">
                <span className="fr-badge fr-badge--sm fr-badge--success">Conforme</span>
              </p>
            ) : null}
            {alertes.length > 0 ? (
              <ul className="fr-text--xs fr-mb-0 fr-pl-0 list-none">
                {alertes.map((alerte) => (
                  <li className="fr-mb-1v" key={alerte.message}>
                    <span className={BADGES[alerte.niveau]}>{LIBELLES[alerte.niveau]}</span> {alerte.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </>
      ) : null}
    </article>
  );
}

interface Props {
  /** Pages lues d'office à l'ouverture. */
  groupes: GroupeApercus[];
  /** Pages proposées dans la liste déroulante, lues une fois choisies. */
  aLaDemande: GroupeApercus[];
}

export function ApercusPartage({ groupes, aLaDemande }: Props) {
  const [resultats, setResultats] = useState<Record<string, Resultat>>({});
  const [choix, setChoix] = useState("");

  useEffect(() => {
    let annule = false;
    const file = groupes.flatMap((groupe) => groupe.chemins);

    // Quelques pages à la fois : la lecture ne doit pas ressembler à une rafale pour le serveur.
    async function vider() {
      for (let chemin = file.shift(); chemin !== undefined && !annule; chemin = file.shift()) {
        const resultat = await controlerPage(chemin);
        if (!annule) setResultats((precedents) => ({ ...precedents, [chemin as string]: resultat }));
      }
    }
    void Promise.all(Array.from({ length: EN_PARALLELE }, vider));

    return () => {
      annule = true;
    };
  }, [groupes]);

  async function choisir(chemin: string) {
    setChoix(chemin);
    const dOffice = groupes.some((groupe) => groupe.chemins.includes(chemin));
    if (!chemin || dOffice || resultats[chemin]) return;
    const resultat = await controlerPage(chemin);
    setResultats((precedents) => ({ ...precedents, [chemin]: resultat }));
  }

  const dOffice = groupes.flatMap((groupe) => groupe.chemins);
  const lus = dOffice.flatMap((chemin) => resultats[chemin] ?? []);
  const aReprendre = lus.filter(
    (resultat) =>
      resultat.etat === "echec" || (resultat.etat === "pret" && !resultat.alertes.every((a) => a.niveau === "info"))
  ).length;
  const libelle = (chemin: string) => {
    const nom = nomConnu(resultats[chemin]);
    return nom ? `${nom} (${chemin})` : chemin;
  };

  return (
    <>
      <p aria-live="polite" className="fr-text--lead">
        {lus.length} page{lus.length > 1 ? "s" : ""} lue{lus.length > 1 ? "s" : ""} sur {dOffice.length}, {aReprendre} à
        reprendre.
      </p>

      <div className="fr-mb-6w flex flex-wrap items-end gap-4">
        <div className="fr-select-group fr-mb-0 grow max-w-3xl">
          <label className="fr-label" htmlFor="page-apercu">
            Page à contrôler
            <span className="fr-hint-text">
              Toutes les pages de la liste, ou une seule. Les autres départements sont lus au moment du choix.
            </span>
          </label>
          <select
            className="fr-select"
            id="page-apercu"
            onChange={(evenement) => void choisir(evenement.target.value)}
            value={choix}>
            <option value="">Toutes les pages</option>
            {[...groupes, ...aLaDemande].map((groupe) => (
              <optgroup key={groupe.titre} label={groupe.titre}>
                {groupe.chemins.map((chemin) => (
                  <option key={chemin} value={chemin}>
                    {libelle(chemin)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        {choix ? (
          <a
            className="fr-btn fr-btn--secondary"
            href={choix}
            rel="noopener noreferrer"
            target="_blank"
            title={`Ouvrir ${choix} - nouvelle fenêtre`}>
            Ouvrir la page
          </a>
        ) : null}
      </div>

      {choix ? (
        <div className="fr-grid-row fr-grid-row--gutters fr-mb-6w">
          <div className="fr-col-12 fr-col-md-8 fr-col-lg-6">
            <Carte chemin={choix} resultat={resultats[choix] ?? EN_CHARGEMENT} />
          </div>
        </div>
      ) : (
        groupes.map((groupe) => (
          <section className="fr-mb-6w" key={groupe.titre}>
            <h2 className="fr-h4">{groupe.titre}</h2>
            <div className="fr-grid-row fr-grid-row--gutters">
              {groupe.chemins.map((chemin) => (
                <div className="fr-col-12 fr-col-md-6 fr-col-lg-4" key={chemin}>
                  <Carte chemin={chemin} resultat={resultats[chemin] ?? EN_CHARGEMENT} />
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </>
  );
}
