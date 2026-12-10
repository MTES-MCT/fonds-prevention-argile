import contenuAccueil from "@/app/(main)/kit-de-communication/content/content.json";
import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { afficheDuTerritoire } from "../domain/affiches";
import type { ContenuOutil } from "../domain/contenu-outil";
import { titreTerritoire, type EtatKit } from "../domain/etat-kit";
import { urlKitTerritoire } from "../domain/kit-routes";
import { trouverOutil, valeursDuTerritoire } from "../domain/outils-kit";
import type { StructureLocale } from "../domain/structure-locale";
import type { TerritoireKit } from "../domain/territoire";
import { BlocsOutil } from "./BlocsOutil";
import { BoutonCopier } from "./BoutonCopier";
import { ChangerTerritoire } from "./ChangerTerritoire";
import { FilArianeKit } from "./FilArianeKit";
import { LienOutil } from "./LienOutil";
import { MenuOutils } from "./MenuOutils";
import { BoiteMessage, LegendesChamps, champsDe } from "./MessageKit";
import { Affiche } from "./PageKit";

interface PageOutilProps {
  outil: string;
  contenu: ContenuOutil;
  territoire: TerritoireKit | null;
  etat: EtatKit;
  structures?: StructureLocale[];
}

export function PageOutil({ outil, contenu, territoire, etat, structures = [] }: PageOutilProps) {
  const { entete, fil_ariane, commencer, page_outil: textes } = content;
  const catalogue = trouverOutil(outil);
  if (!catalogue) return null;

  const valeurs = valeursDuTerritoire(territoire, etat, structures);
  // Seule sur le territoire, la structure donne ses coordonnées aux messages ; à plusieurs, la collectivité choisit.
  const structure = structures.length === 1 ? structures[0] : undefined;
  const champs = champsDe(
    contenu.messages.flatMap((message) => [
      ...message.paragraphes,
      ...(message.contact && !structure ? [commencer.contact.generique] : []),
    ])
  );
  const kit = urlKitTerritoire(territoire ?? undefined);

  return (
    <section className="fr-container-fluid">
      <div className="fr-container">
        <div className="fr-grid-row">
          <div className="fr-col-12 fr-col-md-4 fr-col-lg-3">
            <MenuOutils outil={outil} territoire={territoire} />
          </div>
          <div className="fr-col-12 fr-col-md-8 fr-col-lg-9 fr-pb-10w">
            <FilArianeKit
              id="fil-ariane-outil"
              kit={fil_ariane.kit}
              niveaux={[
                { label: territoire?.nom ?? textes.retour_kit, href: kit },
                { label: catalogue.categorie.title, href: `${kit}#outils` },
              ]}
              page={catalogue.outil.title}
            />
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 fr-mb-3w">
              <div className="max-w-[38rem]">
                <h1>{catalogue.outil.title}</h1>
                <p className="fr-text--lead fr-mb-0">{contenu.lead}</p>
              </div>
              <div>
                {territoire && (
                  <>
                    <p className="fr-text--lg fr-text--bold fr-mb-1v">{titreTerritoire(territoire)}</p>
                    <p className="fr-badge fr-badge--success fr-badge--sm fr-mb-1w">{entete.badge_pilote}</p>
                  </>
                )}
                <div>
                  <ChangerTerritoire
                    textes={territoire ? entete : { ...entete, changer: textes.personnaliser }}
                    selecteur={contenuAccueil.selecteur}
                    outil={outil}
                  />
                </div>
              </div>
            </div>
            {contenu.blocs && (
              <BlocsOutil
                blocs={contenu.blocs}
                territoire={territoire}
                affiche={
                  <Affiche
                    etat={etat}
                    affichePdf={afficheDuTerritoire(territoire)}
                    territoire={territoire}
                    structures={structures}
                    niveauTitre="h2"
                  />
                }
              />
            )}
            <LegendesChamps
              complete={
                champs.some((champ) => valeurs[champ]) ||
                (Boolean(structure) && contenu.messages.some((message) => message.contact))
              }
              aCompleter={champs.some((champ) => !valeurs[champ])}
            />
            {contenu.messages.map((message) => (
              <div key={message.id} className="fr-mb-6w">
                <h2 className="fr-h3 fr-mb-3w">{message.title}</h2>
                {message.note && (
                  <p className="fr-text--sm fr-mb-2w">
                    <em>{message.note}</em>
                  </p>
                )}
                <BoiteMessage
                  id={`message-${message.id}`}
                  paragraphes={message.paragraphes}
                  valeurs={valeurs}
                  contact={message.contact}
                  structure={structure}
                />
                <BoutonCopier cibleId={`message-${message.id}`} label={commencer.copier} labelCopie={commencer.copie} />
              </div>
            ))}
            {contenu.suite && (
              <>
                <h2 className="fr-h4">{contenu.suite.title}</h2>
                <ul>
                  {contenu.suite.liens.map((lien) => (
                    <li key={lien.outil}>
                      {lien.texte}{" "}
                      <LienOutil outil={lien.outil} territoire={territoire}>
                        {trouverOutil(lien.outil)?.outil.title ?? lien.outil}
                      </LienOutil>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="fr-mt-8w fr-p-3w fr-p-md-6w bg-(--background-alt-blue-france)">
              <h2 className="fr-h3 fr-mb-3w">{textes.aide.title}</h2>
              <p className="fr-text--lg fr-mb-0">
                {textes.aide.text}
                <br />
                <a href={`mailto:${textes.aide.email}`}>{textes.aide.email}</a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
