import { Fragment, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import contenuAccueil from "@/app/(main)/kit-de-communication/content/content.json";
import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { CategorieBadge } from "@/features/vulnerabilite-rga/components/shared/CategorieBadge";
import type { CategorieReponse } from "@/features/vulnerabilite-rga/domain/value-objects/grille-categorisation";
import { isVulnerabiliteRgaActive } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite";
import { VULNERABILITE_RGA_URL } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-routes";
import { getDepartementName } from "@/shared/constants/departements.constants";

import { titreTerritoire, type EtatKit } from "../domain/etat-kit";
import { urlOutilKit } from "../domain/kit-routes";
import { phraseSecheresses, type RisqueTerritoire } from "../domain/risque-territoire";
import { valeursDesChamps, type StructureLocale } from "../domain/structure-locale";
import type { TerritoireKit } from "../domain/territoire";
import { BoutonCopier } from "./BoutonCopier";
import { ChangerTerritoire } from "./ChangerTerritoire";
import { FilArianeKit } from "./FilArianeKit";
import { RisqueArgile } from "./RisqueArgile";
import { SelecteurTerritoire } from "./SelecteurTerritoire";

interface PageKitProps {
  territoire: TerritoireKit | null;
  etat: EtatKit;
  /** Structures qui répondent aux habitants du territoire ; une seule, et ses coordonnées complètent les messages. */
  structures?: StructureLocale[];
  /** Adresse de la page d'information des habitants du territoire, quand le site en publie une. */
  pageHabitants?: string | null;
  /** Carte et sécheresses classées du territoire, quand le site a ses données. */
  risque?: RisqueTerritoire | null;
}

interface VarianteProps extends PageKitProps {
  /** Le test de vulnérabilité n'est pas en production (ADR-0030) : sans lui, rien ne doit y renvoyer. */
  testEnLigne: boolean;
}

interface BlocFaq {
  text?: string;
  liste?: string[];
  lien?: { label: string; href: string };
  pour?: string[];
  test_vulnerabilite?: boolean;
}

const A_COMPLETER = "bg-(--background-contrast-warning) text-(--text-default-warning) px-0.5 rounded-sm";
const COMPLETE = "bg-(--background-contrast-info) px-0.5 rounded-sm";
const LEGENDE = "inline-flex gap-1 fr-text--xs fr-mb-1w px-2 py-0.5 rounded-sm";
const CHAMP = /(\[[^\]]+\])/;
const LIEN_FLECHE = "fr-link fr-icon-arrow-right-line fr-link--icon-right";

/** Remplace les champs entre crochets par les valeurs du territoire, en bleu ; ceux qui restent à compléter, en orange. */
function TexteACompleter({ texte, valeurs }: { texte: string; valeurs: Record<string, string> }) {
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

function ConseillersAContacter({ structures }: { structures: StructureLocale[] }) {
  const { conseiller } = content;
  const plusieurs = structures.length > 1;

  return (
    <div className={plusieurs ? "fr-col-12 fr-col-lg-6" : "fr-col-12 fr-col-md-6 fr-col-lg-3"}>
      <div className="h-full fr-p-2w border border-(--border-default-grey) bg-(--background-default-grey)">
        <h2 className="fr-text--lg fr-text--bold fr-mb-3w">
          {plusieurs ? conseiller.title_plusieurs : conseiller.title_un}
        </h2>
        <ul className={`fr-raw-list grid gap-x-6 gap-y-4 ${plusieurs ? "sm:grid-cols-2" : ""}`}>
          {structures.map((structure) => (
            <li
              key={structure.nom + structure.zone}
              className="fr-text--sm fr-mb-0 break-words text-(--text-mention-grey)">
              <p className="fr-text--lg fr-mb-0 text-(--text-default-grey)">{structure.nom}</p>
              {plusieurs && structure.zone && <p className="fr-text--xs fr-mb-0">{structure.zone}</p>}
              {structure.email && (
                <p className="fr-text--sm fr-mb-0">
                  <a href={`mailto:${structure.email}`}>{structure.email}</a>
                </p>
              )}
              {structure.telephone && <p className="fr-text--sm fr-mb-0">{structure.telephone}</p>}
              {structure.adresse && <p className="fr-text--sm fr-mb-0">{structure.adresse}</p>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PageHabitants({ nom, url }: { nom: string; url: string }) {
  const { page_habitants } = content;

  return (
    <div className="fr-col-12 fr-col-md-6">
      <div className="h-full fr-p-2w border border-(--border-default-grey) bg-(--background-default-grey)">
        <h2 className="fr-text--lg fr-text--bold fr-mb-0">
          {page_habitants.title_avant} {nom} {page_habitants.title_apres}
        </h2>
        <p className="fr-mb-1w">{page_habitants.text}</p>
        <p
          id="lien-page-habitants"
          className="fr-p-2w fr-mb-1w font-mono [overflow-wrap:anywhere] bg-(--background-contrast-grey) text-(--text-mention-grey)">
          {url}
        </p>
        <div className="flex flex-wrap gap-2">
          <BoutonCopier cibleId="lien-page-habitants" label={page_habitants.copier} labelCopie={page_habitants.copie} />
          <a
            className="fr-btn fr-btn--tertiary"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={`${page_habitants.ouvrir} - ${page_habitants.nouvelle_fenetre}`}>
            {page_habitants.ouvrir}
          </a>
        </div>
      </div>
    </div>
  );
}

/** Bouton posé sans action : le format de l'affiche, de la fiche mémo et de l'archive reste à définir en équipe. */
function BoutonAVenir({ className, children }: { className: string; children: ReactNode }) {
  return (
    <button type="button" className={`fr-btn fr-btn--icon-left ${className}`}>
      {children}
    </button>
  );
}

function EnTete({ territoire, etat, testEnLigne, structures = [], pageHabitants }: VarianteProps) {
  const { entete } = content;

  if (!territoire) {
    return (
      <div className="fr-pb-6w">
        <h1>{entete.title}</h1>
        <div className="fr-grid-row">
          <div className="fr-col-12 fr-col-lg-7">
            <SelecteurTerritoire
              id="territoire-kit"
              label={entete.territoire_label}
              textes={{ ...contenuAccueil.selecteur, placeholder: entete.territoire_placeholder }}
              loupe={false}
            />
          </div>
        </div>
      </div>
    );
  }

  const hors = etat === "hors";
  const departements = territoire.codesDepartement.map(getDepartementName).join(", ");

  return (
    <div className="fr-pb-6w">
      <p className="fr-h4 fr-mb-1w">{entete.title}</p>
      <h1 className="fr-mb-1w text-(--text-title-blue-france)!">{titreTerritoire(territoire)}</h1>
      <ul className="fr-badges-group fr-mb-1w">
        <li>
          <p className={`fr-badge ${hors ? "fr-badge--info" : "fr-badge--success"}`}>
            {hors ? entete.badge_hors : entete.badge_pilote}
          </p>
        </li>
      </ul>
      <ChangerTerritoire textes={entete} selecteur={contenuAccueil.selecteur} />
      {hors && (
        <div className="fr-grid-row fr-mt-2w">
          <div className="fr-col-12 fr-col-lg-7">
            <div className="fr-alert fr-alert--info">
              <h2 className="fr-alert__title fr-h6">{entete.alerte_hors.title}</h2>
              <p>
                {entete.alerte_hors.avant_departement} ({departements}) {entete.alerte_hors.apres_departement}{" "}
                {testEnLigne ? entete.alerte_hors.informer_et_orienter : entete.alerte_hors.informer}
              </p>
            </div>
          </div>
        </div>
      )}
      {!hors && (structures.length > 0 || pageHabitants) && (
        <div className="fr-grid-row fr-grid-row--gutters fr-mt-2w">
          {structures.length > 0 && <ConseillersAContacter structures={structures} />}
          {pageHabitants && <PageHabitants nom={territoire.nom} url={pageHabitants} />}
        </div>
      )}
    </div>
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

function BoiteMessage({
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

function Messages({ valeurs, structure }: { valeurs: Record<string, string>; structure?: StructureLocale }) {
  const { commencer } = content;

  return (
    <div className="fr-tabs">
      <ul className="fr-tabs__list" role="tablist" aria-label={commencer.onglets_label}>
        {commencer.canaux.map((canal, index) => (
          <li key={canal.id} role="presentation">
            <button
              type="button"
              id={`onglet-${canal.id}`}
              className="fr-tabs__tab"
              tabIndex={index === 0 ? 0 : -1}
              role="tab"
              aria-selected={index === 0}
              aria-controls={`panneau-${canal.id}`}>
              {canal.onglet}
            </button>
          </li>
        ))}
      </ul>
      {commencer.canaux.map((canal, index) => (
        <div
          key={canal.id}
          id={`panneau-${canal.id}`}
          className={`fr-tabs__panel ${index === 0 ? "fr-tabs__panel--selected" : ""}`}
          role="tabpanel"
          aria-labelledby={`onglet-${canal.id}`}
          tabIndex={0}>
          <h4 className="fr-h5 fr-mb-2w">{canal.title}</h4>
          <BoiteMessage
            id={`message-${canal.id}`}
            paragraphes={canal.paragraphes}
            valeurs={valeurs}
            contact={"contact" in canal}
            structure={structure}
          />
          <BoutonCopier cibleId={`message-${canal.id}`} label={commencer.copier} labelCopie={commencer.copie} />
          <p className="fr-mt-4w fr-mb-0">
            <Link className={LIEN_FLECHE} href={urlOutilKit(canal.id)}>
              {commencer.tous_les_messages}
            </Link>
          </p>
        </div>
      ))}
    </div>
  );
}

function Affiche({ etat, secheresses }: { etat: EtatKit; secheresses?: string | null }) {
  const { affiche } = content.commencer;
  const hors = content.hors.affiche;
  const titres = { pilote: affiche.title_personnalisee, generique: affiche.title_generique, hors: hors.title };

  return (
    <>
      <h3 className="fr-h3">{titres[etat]}</h3>
      <div
        role="img"
        aria-label={affiche.apercu_label}
        className="max-w-[30rem] p-8 bg-(--background-default-grey) border border-(--border-default-grey) [filter:drop-shadow(var(--raised-shadow))]">
        <div className="flex justify-between items-start gap-4 fr-mb-3w">
          <p className="fr-logo text-[0.7rem]!">
            Ministère
            <br />
            de la transition
            <br />
            écologique
          </p>
          <div className="text-right">
            <p className="fr-mb-0 font-bold">{affiche.service}</p>
            <p className="fr-text--xs fr-mb-0 text-(--text-mention-grey)">
              {affiche.baseline[0]}
              <br />
              {affiche.baseline[1]}
            </p>
          </div>
        </div>
        <p className="fr-h3 fr-mb-2w text-(--text-title-blue-france)!">{affiche.title}</p>
        <Image
          alt=""
          className="block w-full h-44 object-cover rounded-lg"
          height={affiche.image.height}
          sizes="420px"
          src={affiche.image.src}
          width={affiche.image.width}
        />
        <p className="fr-my-2w">{affiche.text}</p>
        {secheresses && (
          <p className="fr-mb-2w px-4 py-3 font-bold bg-(--background-contrast-error) text-(--text-default-error)">
            {secheresses}
          </p>
        )}
        <p className="fr-text--lg font-bold fr-mb-2w">{etat === "hors" ? hors.accroche : affiche.aide}</p>
        <div className="flex gap-4 items-center border-t border-(--border-default-grey) fr-pt-2w">
          <Image alt="" height={80} src={affiche.qr_code} width={80} />
          <p className="fr-text--xs fr-mb-0">
            {etat === "hors" ? hors.pied : affiche.pied_eligible}
            <br />
            <strong>{etat === "hors" ? hors.url : affiche.site}</strong>
          </p>
        </div>
      </div>
      <BoutonAVenir className="fr-btn--secondary fr-icon-file-pdf-line fr-mt-3w">{affiche.telecharger}</BoutonAVenir>
    </>
  );
}

function FaqHabitants({
  etat,
  testEnLigne,
  structures,
}: Omit<VarianteProps, "territoire" | "structures"> & { structures: StructureLocale[] }) {
  const { faq } = content;

  return (
    <section className="fr-pb-8w">
      <div className="fr-container">
        <div className="fr-grid-row fr-grid-row--gutters">
          <div className="fr-col-12 fr-col-lg-4">
            <h2 className="fr-h3">{faq.title}</h2>
            {etat !== "hors" && (
              <p>
                <Link className={LIEN_FLECHE} href={urlOutilKit("langage")}>
                  {faq.tous_les_elements}
                </Link>
              </p>
            )}
            {etat !== "hors" && (
              <BoutonAVenir className="fr-btn--tertiary fr-icon-printer-line">{faq.fiche_memo}</BoutonAVenir>
            )}
          </div>
          <div className="fr-col-12 fr-col-lg-8">
            <div className="fr-accordions-group">
              {faq.questions.map((item, index) => (
                <section key={item.question} className="fr-accordion">
                  <h3 className="fr-accordion__title">
                    <button
                      type="button"
                      className="fr-accordion__btn"
                      aria-expanded="false"
                      aria-controls={`faq-habitants-${index}`}>
                      {item.question}
                    </button>
                  </h3>
                  <div className="fr-collapse" id={`faq-habitants-${index}`}>
                    {item.conseillers && structures.length > 0 && (
                      <>
                        <p>{faq.conseillers_intro}</p>
                        <ul>
                          {structures.map((structure) => (
                            <li key={structure.nom + structure.zone}>
                              <strong>{structure.nom}</strong>
                              {structure.zone && structures.length > 1 ? ` (${structure.zone})` : ""}
                              {[structure.telephone, structure.email].filter(Boolean).length > 0 &&
                                ` : ${[structure.telephone, structure.email].filter(Boolean).join(" · ")}`}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    {(item.blocs as BlocFaq[])
                      .filter(() => !(item.conseillers && structures.length > 0))
                      .filter((bloc) => !bloc.pour || bloc.pour.includes(etat))
                      .filter((bloc) => testEnLigne || !bloc.test_vulnerabilite)
                      .map((bloc, rang) =>
                        bloc.liste ? (
                          <ul key={rang}>
                            {bloc.liste.map((ligne) => (
                              <li key={ligne}>{ligne}</li>
                            ))}
                          </ul>
                        ) : (
                          <p key={rang}>
                            {bloc.text}
                            {bloc.lien && (
                              <>
                                {" "}
                                <a href={bloc.lien.href}>{bloc.lien.label}</a>.
                              </>
                            )}
                          </p>
                        )
                      )}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Outils() {
  const { outils } = content;

  return (
    <section className="fr-py-8w bg-(--background-alt-blue-france)">
      <div className="fr-container">
        <div className="flex flex-wrap items-start justify-between gap-x-6">
          <div>
            <h2 className="fr-mb-1w">{outils.title}</h2>
            <p>{outils.text}</p>
          </div>
          <BoutonAVenir className="fr-btn--secondary fr-btn--sm fr-icon-download-line fr-mb-3w">
            {outils.telecharger}
          </BoutonAVenir>
        </div>
        {outils.categories.map((categorie) => (
          <Fragment key={categorie.title}>
            <h3 className="fr-h4 fr-mt-6w fr-mb-1w">{categorie.title}</h3>
            <p className="fr-mb-3w">{categorie.text}</p>
            <ul className="fr-grid-row fr-grid-row--gutters fr-raw-list">
              {categorie.outils.map((outil) => (
                <li key={outil.id} className="fr-col-12 fr-col-md-6 fr-col-lg-4">
                  <div className="fr-tile fr-tile--horizontal fr-enlarge-link">
                    <div className="fr-tile__body">
                      <div className="fr-tile__content">
                        <h4 className="fr-tile__title">
                          <Link href={urlOutilKit(outil.id)}>{outil.title}</Link>
                        </h4>
                        <p className="fr-tile__desc">{outil.text}</p>
                      </div>
                    </div>
                    <div className="fr-tile__header">
                      <div className="fr-tile__pictogram flex items-center justify-center">
                        <span
                          className={`${outil.icon} text-(--text-title-blue-france) before:[--icon-size:3rem]!`}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Fragment>
        ))}
      </div>
    </section>
  );
}

function TestVulnerabilite() {
  const { vulnerabilite } = content.hors;

  return (
    <section className="fr-py-8w bg-(--background-alt-blue-france)">
      <div className="fr-container">
        <div className="fr-grid-row fr-grid-row--gutters">
          <div className="fr-col-12 fr-col-lg-6">
            <h2>{vulnerabilite.title}</h2>
            <p>{vulnerabilite.text}</p>
            <ol className="fr-raw-list fr-mb-3w">
              {vulnerabilite.etapes.map((etape, index) => (
                <li key={etape} className="flex gap-3 fr-mb-2w">
                  <span
                    className="shrink-0 flex items-center justify-center w-5 h-5 mt-0.5 rounded-full text-xs font-bold bg-(--background-action-high-blue-france) text-(--text-inverted-blue-france)"
                    aria-hidden="true">
                    {index + 1}
                  </span>
                  {etape}
                </li>
              ))}
            </ol>
            <a
              className="fr-btn fr-btn--secondary fr-icon-external-link-line fr-btn--icon-right"
              href={VULNERABILITE_RGA_URL}
              target="_blank"
              rel="noopener noreferrer"
              title={`${vulnerabilite.cta} – nouvelle fenêtre`}>
              {vulnerabilite.cta}
            </a>
            <p className="fr-text--xs fr-mt-1w fr-mb-0 text-(--text-mention-grey)">{vulnerabilite.mention}</p>
          </div>
          <div className="fr-col-12 fr-col-lg-5 fr-col-offset-lg-1">
            <div className="fr-p-3w bg-(--background-default-grey) border border-(--border-default-grey)">
              <h3 className="fr-h6 fr-mb-2w">{vulnerabilite.exemple.title}</h3>
              <p className="flex flex-wrap gap-2 fr-mb-2w">
                {vulnerabilite.exemple.decompte.map((total) => (
                  <CategorieBadge
                    key={total.label}
                    categorie={total.categorie as CategorieReponse}
                    inline={false}
                    libelle={total.label}
                  />
                ))}
              </p>
              <ul className="fr-raw-list">
                {vulnerabilite.exemple.points.map((point) => (
                  <li
                    key={point.text}
                    className="flex justify-between items-center gap-4 py-2 border-b border-(--border-default-grey) last:border-b-0">
                    {point.text}
                    <span className="shrink-0">
                      <CategorieBadge categorie={point.categorie as CategorieReponse} inline={false} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Hors expérimentation : un seul message, tourné vers le test de vulnérabilité, et l'affiche qui va avec. */
function CommuniquerHors() {
  const { communiquer } = content.hors;
  const { commencer } = content;

  return (
    <section className="fr-py-8w">
      <div className="fr-container">
        <h2 className="fr-mb-1w">{communiquer.title}</h2>
        <p className="fr-mb-4w">{communiquer.text}</p>
        <div className="fr-grid-row fr-grid-row--gutters">
          <div className="fr-col-12 fr-col-lg-7">
            <h3 className="fr-h3 fr-mb-1w">{communiquer.messages_title}</h3>
            <p className="fr-text--sm">{communiquer.messages_text}</p>
            <h4 className="fr-h5 fr-mb-2w">{communiquer.message.title}</h4>
            <BoiteMessage id="message-vulnerabilite" paragraphes={communiquer.message.paragraphes} />
            <BoutonCopier cibleId="message-vulnerabilite" label={commencer.copier} labelCopie={commencer.copie} />
          </div>
          <div className="fr-col-12 fr-col-lg-5">
            <Affiche etat="hors" />
          </div>
        </div>
      </div>
    </section>
  );
}

export function PageKit({ territoire, etat, structures = [], pageHabitants, risque }: PageKitProps) {
  const { commencer, fil_ariane } = content;
  const testEnLigne = isVulnerabiliteRgaActive();
  const valeurs = valeursDesChamps(structures);
  // Seule sur le territoire, la structure donne ses coordonnées aux messages ; à plusieurs, la collectivité choisit.
  const structure = structures.length === 1 ? structures[0] : undefined;
  const textes = commencer.canaux.flatMap((canal) => [
    ...canal.paragraphes,
    ...("contact" in canal && !structure ? [commencer.contact.generique] : []),
  ]);
  const champs = textes.join(" ").match(new RegExp(CHAMP, "g")) ?? [];
  const resteACompleter = champs.some((champ) => !valeurs[champ]);

  return (
    <>
      <div className="fr-container">
        <FilArianeKit id="fil-ariane-kit-territoire" kit={fil_ariane.kit} page={territoire?.nom ?? fil_ariane.page} />
        <EnTete
          territoire={territoire}
          etat={etat}
          testEnLigne={testEnLigne}
          structures={structures}
          pageHabitants={pageHabitants}
        />
      </div>

      {territoire && etat === "pilote" && risque && <RisqueArgile territoire={territoire} risque={risque} />}

      {etat === "hors" ? (
        testEnLigne && (
          <>
            <TestVulnerabilite />
            <CommuniquerHors />
          </>
        )
      ) : (
        <section className="fr-py-8w">
          <div className="fr-container">
            <h2 className="fr-mb-1w">{commencer.title}</h2>
            <p>{commencer.text}</p>
            <div className="flex flex-col items-start fr-mb-3w">
              {Object.keys(valeurs).length > 0 && (
                <p className={`${LEGENDE} bg-(--background-contrast-info) text-(--text-default-info)`}>
                  <span className="fr-icon-info-fill fr-icon--sm" aria-hidden="true" />
                  {commencer.legende_complete}
                </p>
              )}
              {resteACompleter && (
                <p className={`${LEGENDE} ${A_COMPLETER}`}>
                  <span className="fr-icon-warning-fill fr-icon--sm" aria-hidden="true" />
                  {commencer.legende_a_completer}
                </p>
              )}
            </div>
            <div className="fr-grid-row fr-grid-row--gutters">
              <div className="fr-col-12 fr-col-lg-7">
                <h3 className="fr-h3">{commencer.messages_title}</h3>
                <Messages valeurs={valeurs} structure={structure} />
              </div>
              <div className="fr-col-12 fr-col-lg-5">
                <Affiche
                  etat={etat}
                  secheresses={territoire && phraseSecheresses(territoire, risque, commencer.affiche.secheresses)}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      <FaqHabitants etat={etat} testEnLigne={testEnLigne} structures={structures} />
      {etat !== "hors" && <Outils />}
    </>
  );
}
