"use client";

import { useEffect, useState } from "react";

import {
  adresseLocale,
  controlerApercu,
  controlerPoidsImage,
  extraireApercu,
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

// Chemin du site seulement : l'outil ne va jamais chercher une page ailleurs.
const CHEMIN_INTERNE = /^\/(?!\/)[^\s\\]*$/;
const EN_PARALLELE = 4;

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

function Carte({ chemin, resultat }: { chemin: string; resultat: Resultat }) {
  if (resultat.etat === "chargement") {
    return <p className="fr-text--sm text-(--text-mention-grey)">Lecture de {chemin}…</p>;
  }
  if (resultat.etat === "echec") {
    return (
      <p className="fr-text--sm">
        <span className={BADGES.erreur}>{LIBELLES.erreur}</span> {chemin} : {resultat.message}
      </p>
    );
  }

  const { apercu, alertes } = resultat;
  const image = apercu.image ? adresseLocale(apercu.image) : null;
  const aSignaler = alertes.filter((alerte) => alerte.niveau !== "info").length;

  return (
    <article className="h-full flex flex-col border border-(--border-default-grey) bg-(--background-default-grey)">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- image générée, déjà à la taille d'affichage
        <img alt={apercu.imageAlt ?? ""} className="w-full aspect-[1200/630] object-cover" loading="lazy" src={image} />
      ) : (
        <div className="w-full aspect-[1200/630] flex items-center justify-center bg-(--background-alt-grey)">
          <span className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">Aucune image</span>
        </div>
      )}
      <div className="fr-p-2w flex flex-col grow">
        <p className="fr-text--xs fr-mb-1v text-(--text-mention-grey) break-all">{chemin}</p>
        <p className="fr-text--md fr-text--bold fr-mb-1v">{apercu.titre ?? "Sans titre"}</p>
        <p className="fr-text--sm fr-mb-2w text-(--text-mention-grey)">{apercu.description ?? "Sans description"}</p>
        {aSignaler === 0 ? (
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
    </article>
  );
}

export function ApercusPartage({ groupes }: { groupes: GroupeApercus[] }) {
  const [resultats, setResultats] = useState<Record<string, Resultat>>({});
  const [saisie, setSaisie] = useState("");
  const [libres, setLibres] = useState<string[]>([]);
  const [erreurSaisie, setErreurSaisie] = useState<string | null>(null);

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

  async function ajouter(evenement: React.FormEvent) {
    evenement.preventDefault();
    const chemin = saisie.trim();
    if (!CHEMIN_INTERNE.test(chemin)) {
      setErreurSaisie("Saisir un chemin du site, par exemple /rga/commune/montlucon-03185");
      return;
    }
    setErreurSaisie(null);
    setLibres((precedents) => (precedents.includes(chemin) ? precedents : [chemin, ...precedents]));
    setResultats((precedents) => ({ ...precedents, [chemin]: { etat: "chargement" } }));
    const resultat = await controlerPage(chemin);
    setResultats((precedents) => ({ ...precedents, [chemin]: resultat }));
  }

  const lus = Object.values(resultats).filter((resultat) => resultat.etat !== "chargement");
  const aCorriger = lus.filter(
    (resultat) => resultat.etat === "echec" || resultat.alertes.some((alerte) => alerte.niveau !== "info")
  ).length;
  const total = groupes.reduce((somme, groupe) => somme + groupe.chemins.length, 0) + libres.length;
  const tous = libres.length > 0 ? [{ titre: "Pages ajoutées", chemins: libres }, ...groupes] : groupes;

  return (
    <>
      <p aria-live="polite" className="fr-text--lead">
        {lus.length} page{lus.length > 1 ? "s" : ""} lue{lus.length > 1 ? "s" : ""} sur {total}, {aCorriger} à
        reprendre.
      </p>

      <form className="fr-mb-6w" onSubmit={ajouter}>
        <div className={`fr-input-group ${erreurSaisie ? "fr-input-group--error" : ""}`}>
          <label className="fr-label" htmlFor="chemin-apercu">
            Contrôler une autre page
            <span className="fr-hint-text">Son chemin sur ce site, à partir de la barre oblique</span>
          </label>
          <div className="flex gap-2 fr-mt-1w">
            <input
              aria-describedby={erreurSaisie ? "chemin-apercu-erreur" : undefined}
              className="fr-input"
              id="chemin-apercu"
              onChange={(evenement) => setSaisie(evenement.target.value)}
              type="text"
              value={saisie}
            />
            <button className="fr-btn" type="submit">
              Contrôler
            </button>
          </div>
          {erreurSaisie ? (
            <p className="fr-error-text" id="chemin-apercu-erreur">
              {erreurSaisie}
            </p>
          ) : null}
        </div>
      </form>

      {tous.map((groupe) => (
        <section className="fr-mb-6w" key={groupe.titre}>
          <h2 className="fr-h4">{groupe.titre}</h2>
          <div className="fr-grid-row fr-grid-row--gutters">
            {groupe.chemins.map((chemin) => (
              <div className="fr-col-12 fr-col-md-6 fr-col-lg-4" key={chemin}>
                <Carte chemin={chemin} resultat={resultats[chemin] ?? { etat: "chargement" }} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
