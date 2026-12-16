"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  adresseLocale,
  controlerApercu,
  controlerPoidsImage,
  extraireApercu,
  nomDePage,
  type AlerteApercu,
  type ApercuPartage,
} from "../domain/apercu-partage";
import { cheminsDuSitemap, extraireAuditSeo, type AuditSeo, type MesureReponse } from "../domain/audit-seo";
import { AuditSeoPage } from "./AuditSeoPage";
import { BADGES, LIBELLES } from "./etats-apercu";
import { MenuApercus, type GroupeApercus } from "./MenuApercus";

type Resultat =
  | { etat: "chargement" }
  | { etat: "echec"; message: string }
  | { etat: "pret"; apercu: ApercuPartage; alertes: AlerteApercu[]; seo: AuditSeo; mesure: MesureReponse };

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

// Lu une fois pour toutes les pages ; null s'il ne répond pas.
let sitemapLu: Promise<Set<string> | null> | undefined;

function lireSitemap(): Promise<Set<string> | null> {
  sitemapLu ??= fetch("/sitemap.xml")
    .then((reponse) => (reponse.ok ? reponse.text() : null))
    .then((xml) => (xml ? cheminsDuSitemap(xml) : null))
    .catch(() => null);
  return sitemapLu;
}

async function controlerPage(chemin: string): Promise<Resultat> {
  try {
    const depart = performance.now();
    // Sans cookies : la page est lue comme par un robot, pas avec la session de qui consulte l'outil.
    const reponse = await fetch(chemin, { credentials: "omit", headers: { accept: "text/html" } });
    if (!reponse.ok) return { etat: "echec", message: `La page répond ${reponse.status}` };

    const html = await reponse.text();
    const mesure = {
      statut: reponse.status,
      octets: new Blob([html]).size,
      millisecondes: performance.now() - depart,
    };
    const apercu = extraireApercu(html);
    const alertes = controlerApercu(apercu, chemin);
    const image = apercu.image ? adresseLocale(apercu.image) : null;
    const poids = image ? await peserImage(image) : null;
    if (image && poids === null) alertes.push({ niveau: "erreur", message: "L'image de partage ne se charge pas" });
    if (poids !== null) alertes.push(...controlerPoidsImage(poids));

    return { etat: "pret", apercu, alertes, seo: extraireAuditSeo(html), mesure };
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

function AuditDeLaPage(props: {
  chemin: string;
  resultat: Resultat | undefined;
  sitemap: Set<string> | null | undefined;
}) {
  const { chemin, resultat, sitemap } = props;
  if (resultat?.etat !== "pret") return null;
  return (
    <AuditSeoPage
      apercu={resultat.apercu}
      chemin={chemin}
      mesure={resultat.mesure}
      seo={resultat.seo}
      sitemap={sitemap}
    />
  );
}

interface Props {
  /** Pages lues d'office à l'ouverture. */
  groupes: GroupeApercus[];
  /** Pages proposées dans le menu, lues une fois choisies. */
  aLaDemande: GroupeApercus[];
}

const PARAMETRE = "page";

function estAReprendre(resultat: Resultat | undefined): boolean {
  if (!resultat || resultat.etat === "chargement") return false;
  return resultat.etat === "echec" || !resultat.alertes.every((alerte) => alerte.niveau === "info");
}

// En attendant le titre de la page : la fin de son chemin, plus courte dans le menu.
function nomProvisoire(chemin: string): string {
  return chemin === "/" ? "Accueil" : (chemin.split("/").pop() ?? chemin);
}

export function AuditPages({ groupes, aLaDemande }: Props) {
  const [resultats, setResultats] = useState<Record<string, Resultat>>({});
  const demandes = useRef(new Set<string>());
  const [sitemap, setSitemap] = useState<Set<string> | null>();
  const adresse = usePathname();
  const demande = useSearchParams().get(PARAMETRE);

  // Le paramètre ne désigne qu'une page de la liste : l'outil ne lit rien d'autre.
  const tous = [...groupes, ...aLaDemande];
  const choix = demande && tous.some((groupe) => groupe.chemins.includes(demande)) ? demande : null;

  // Quelques pages à la fois : la lecture ne doit pas ressembler à une rafale pour le serveur.
  const lire = useCallback((chemins: string[]) => {
    const file = chemins.filter((chemin) => !demandes.current.has(chemin));
    file.forEach((chemin) => demandes.current.add(chemin));

    async function vider() {
      for (let chemin = file.shift(); chemin !== undefined; chemin = file.shift()) {
        const resultat = await controlerPage(chemin);
        setResultats((precedents) => ({ ...precedents, [chemin as string]: resultat }));
      }
    }
    void Promise.all(Array.from({ length: EN_PARALLELE }, vider));
  }, []);

  useEffect(() => {
    lire([...(choix ? [choix] : []), ...groupes.flatMap((groupe) => groupe.chemins)]);
  }, [choix, groupes, lire]);

  useEffect(() => {
    if (choix) void lireSitemap().then(setSitemap);
  }, [choix]);

  const dOffice = groupes.flatMap((groupe) => groupe.chemins);
  const lus = dOffice.flatMap((chemin) => resultats[chemin] ?? []);
  const nomDe = (chemin: string) => nomConnu(resultats[chemin]) ?? nomProvisoire(chemin);

  return (
    <div className="fr-grid-row fr-grid-row--gutters">
      <div className="fr-col-12 fr-col-md-4 fr-col-lg-3">
        <MenuApercus
          aReprendre={(chemin) => estAReprendre(resultats[chemin])}
          choix={choix}
          groupes={tous}
          lienVers={(chemin) => (chemin ? `${adresse}?${PARAMETRE}=${encodeURIComponent(chemin)}` : adresse)}
          nomDe={nomDe}
        />
      </div>

      <div className="fr-col-12 fr-col-md-8 fr-col-lg-9">
        {choix ? (
          <>
            <h2 className="fr-h3">{nomDe(choix)}</h2>
            <p>
              <a
                className="fr-btn fr-btn--secondary"
                href={choix}
                rel="noopener noreferrer"
                target="_blank"
                title={`Ouvrir ${choix} - nouvelle fenêtre`}>
                Ouvrir la page
              </a>
            </p>
            <h3 className="fr-h5">Aperçu sur un réseau social</h3>
            <div className="fr-grid-row">
              <div className="fr-col-12 fr-col-lg-8">
                <Carte chemin={choix} resultat={resultats[choix] ?? EN_CHARGEMENT} />
              </div>
            </div>
            <AuditDeLaPage chemin={choix} resultat={resultats[choix]} sitemap={sitemap} />
          </>
        ) : (
          <>
            <p aria-live="polite" className="fr-text--lead">
              {lus.length} page{lus.length > 1 ? "s" : ""} lue{lus.length > 1 ? "s" : ""} sur {dOffice.length},{" "}
              {lus.filter(estAReprendre).length} à reprendre.
            </p>
            {groupes.map((groupe) => (
              <section className="fr-mb-6w" key={groupe.titre}>
                <h2 className="fr-h4">{groupe.titre}</h2>
                <div className="fr-grid-row fr-grid-row--gutters">
                  {groupe.chemins.map((chemin) => (
                    <div className="fr-col-12 fr-col-lg-6" key={chemin}>
                      <Carte chemin={chemin} resultat={resultats[chemin] ?? EN_CHARGEMENT} />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
