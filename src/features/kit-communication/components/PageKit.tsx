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

import {
  afficheDuTerritoire,
  formaterPoids,
  FOND_AFFICHE_GENERIQUE,
  HAUTEUR_BANDEAU_AFFICHE,
  type AfficheKit,
} from "../domain/affiches";
import {
  bandeauAffiche,
  MARGE_CADRE_LOGO,
  miseEnPageBandeau,
  PAGE_AFFICHE,
  type BandeauAffiche,
} from "../domain/bandeau-affiche";
import { titreTerritoire, type EtatKit } from "../domain/etat-kit";
import { phraseSecheresses, type RisqueTerritoire } from "../domain/risque-territoire";
import { structureQuiSigne, valeursDesChamps, type StructureLocale } from "../domain/structure-locale";
import type { TerritoireKit } from "../domain/territoire";
import { slugTerritoire } from "../domain/territoire-slug";
import { BoutonCopier } from "./BoutonCopier";
import { ChangerTerritoire } from "./ChangerTerritoire";
import { FilArianeKit } from "./FilArianeKit";
import { LienOutil } from "./LienOutil";
import { BoiteMessage, LegendesChamps, champsDe } from "./MessageKit";
import { RisqueArgile } from "./RisqueArgile";
import { SelecteurTerritoire } from "./SelecteurTerritoire";
import { TelechargerAffiche } from "./TelechargerAffiche";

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

/** Bouton posé sans action : hors expérimentation, aucune affiche n'est encore livrée. */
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

function Messages({
  valeurs,
  structure,
  territoire,
}: {
  valeurs: Record<string, string>;
  structure?: StructureLocale;
  territoire: TerritoireKit | null;
}) {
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
            <LienOutil outil={canal.id} territoire={territoire}>
              {commencer.tous_les_messages}
            </LienOutil>
          </p>
        </div>
      ))}
    </div>
  );
}

const enCqw = (points: number) => `${(points / PAGE_AFFICHE.largeur) * 100}cqw`;

/** Bandeau de la structure posé sur l'aperçu, aux mesures du PDF ramenées à la largeur de l'image. */
function BandeauApercu({ bandeau }: { bandeau: BandeauAffiche }) {
  const mise = miseEnPageBandeau(bandeau);

  return (
    <div
      className="absolute inset-x-0 bottom-0 flex items-center justify-center text-center font-bold uppercase leading-tight text-(--text-inverted-grey)"
      style={{ height: `${HAUTEUR_BANDEAU_AFFICHE * 100}%`, paddingInline: enCqw(mise.marge) }}>
      <div className="grow">
        <span className="block" style={{ fontSize: enCqw(mise.tailleTitre) }}>
          {bandeau.titre}
        </span>
        <span className="block" style={{ fontSize: enCqw(mise.tailleContact), marginTop: enCqw(5) }}>
          {bandeau.contact}
        </span>
      </div>
      {bandeau.logo && (
        <span
          className="block shrink-0 rounded-[1cqw] bg-(--background-default-grey)"
          style={{
            width: enCqw(mise.largeurLogo),
            height: enCqw(mise.hauteurLogo),
            marginLeft: enCqw(mise.espaceLogo),
            padding: enCqw(MARGE_CADRE_LOGO),
          }}>
          <span className="relative block size-full">
            <Image alt="" className="object-contain" fill sizes="8rem" src={bandeau.logo.url} />
          </span>
        </span>
      )}
    </div>
  );
}

/** Affiche livrée en PDF : son aperçu en image, bien plus léger que le fichier, et le lien de téléchargement. */
function AffichePdf({
  affiche,
  bandeau,
  territoire,
}: {
  affiche: AfficheKit;
  bandeau: BandeauAffiche;
  territoire: TerritoireKit | null;
}) {
  const libelles = content.commencer.affiche;
  const { codeDepartement } = affiche;
  const classesBouton = "fr-btn fr-btn--secondary fr-btn--icon-left fr-icon-file-pdf-line fr-mt-3w";

  return (
    <>
      <div className="@container relative w-full max-w-[26rem] border border-(--border-default-grey) [filter:drop-shadow(var(--raised-shadow))]">
        <Image
          alt={
            codeDepartement
              ? libelles.apercu_pdf_alt.replace("{departement}", getDepartementName(codeDepartement))
              : libelles.apercu_pdf_generique_alt
          }
          className="block w-full h-auto"
          height={affiche.hauteur}
          quality={50}
          sizes="(min-width: 28rem) 26rem, 100vw"
          src={affiche.apercu}
          width={affiche.largeur}
        />
        {!codeDepartement && <BandeauApercu bandeau={bandeau} />}
      </div>
      {codeDepartement ? (
        <a
          className={classesBouton}
          download={`affiche-fonds-prevention-argile-${codeDepartement}.pdf`}
          href={affiche.pdf}>
          {libelles.telecharger}
        </a>
      ) : (
        <TelechargerAffiche
          pdfSansBandeau={affiche.pdf}
          fond={FOND_AFFICHE_GENERIQUE}
          bandeau={bandeau}
          nomFichier={`affiche-fonds-prevention-argile${territoire ? `-${slugTerritoire(territoire)}` : ""}.pdf`}
          titrePdf={libelles.titre_pdf}
          libelles={{
            telecharger: libelles.telecharger,
            preparation: libelles.preparation,
            erreur: libelles.erreur,
            sansBandeau: libelles.telecharger_sans_bandeau,
          }}
        />
      )}
      <p className="fr-text--xs fr-mt-1w fr-mb-0 text-(--text-mention-grey)">
        {libelles.format_pdf.replace(
          "{poids}",
          formaterPoids(codeDepartement ? affiche.poids : (affiche.poidsImpression ?? affiche.poids))
        )}
      </p>
    </>
  );
}

export function Affiche({
  etat,
  affichePdf,
  territoire = null,
  structures = [],
  secheresses,
  niveauTitre: Titre = "h3",
}: {
  etat: EtatKit;
  affichePdf?: AfficheKit | null;
  territoire?: TerritoireKit | null;
  structures?: StructureLocale[];
  secheresses?: string | null;
  /** Seule sous le titre de la page, l'affiche prend un h2 pour ne pas sauter de niveau. */
  niveauTitre?: "h2" | "h3";
}) {
  const { affiche } = content.commencer;
  const hors = content.hors.affiche;
  const titres = { pilote: affiche.title_personnalisee, generique: affiche.title_generique, hors: hors.title };

  if (affichePdf) {
    // Personnalisée : l'affiche du département, ou la générique signée par une structure du territoire.
    const signataire = structureQuiSigne(structures, territoire?.code ?? "");
    const personnalisee = Boolean(affichePdf.codeDepartement) || signataire !== null;

    return (
      <>
        <Titre className="fr-h3">{personnalisee ? titres[etat] : affiche.title_generique}</Titre>
        <AffichePdf
          affiche={affichePdf}
          bandeau={bandeauAffiche(signataire, affiche.bandeau)}
          territoire={territoire}
        />
      </>
    );
  }

  return (
    <>
      <Titre className="fr-h3">{titres[etat]}</Titre>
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

/** Téléphone et e-mail d'une structure, cliquables : la mairie les transmet ou appelle sans les recopier. */
function CoordonneesStructure({ structure }: { structure: StructureLocale }) {
  const { telephone, email } = structure;
  if (!telephone && !email) return null;

  return (
    <>
      {" : "}
      {telephone && <a href={`tel:${telephone.replace(/[^+\d]/g, "")}`}>{telephone}</a>}
      {telephone && email && " · "}
      {email && <a href={`mailto:${email}`}>{email}</a>}
    </>
  );
}

/** Lien d'une réponse : une page du site s'ouvre sur place, un site tiers par un lien ordinaire. */
function LienFaq({ lien }: { lien: NonNullable<BlocFaq["lien"]> }) {
  return lien.href.startsWith("/") ? <Link href={lien.href}>{lien.label}</Link> : <a href={lien.href}>{lien.label}</a>;
}

function FaqHabitants({
  territoire,
  etat,
  testEnLigne,
  structures,
}: Omit<VarianteProps, "structures"> & { structures: StructureLocale[] }) {
  const { faq } = content;

  return (
    <section className="fr-pb-8w">
      <div className="fr-container">
        <div className="fr-grid-row fr-grid-row--gutters">
          <div className="fr-col-12 fr-col-lg-4">
            <h2 className="fr-h3">{faq.title}</h2>
            {etat !== "hors" && (
              <p>
                <LienOutil outil="langage" territoire={territoire}>
                  {faq.tous_les_elements}
                </LienOutil>
              </p>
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
                              <CoordonneesStructure structure={structure} />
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
                                <LienFaq lien={bloc.lien} />.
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

function Outils({ territoire }: { territoire: TerritoireKit | null }) {
  const { outils } = content;

  return (
    <section id="outils" className="fr-py-8w bg-(--background-alt-blue-france) section-anchor">
      <div className="fr-container">
        <h2 className="fr-mb-1w">{outils.title}</h2>
        <p>{outils.text}</p>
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
                          <LienOutil outil={outil.id} territoire={territoire} className="">
                            {outil.title}
                          </LienOutil>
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
  const resteACompleter = champsDe(textes).some((champ) => !valeurs[champ]);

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
            <LegendesChamps complete={Object.keys(valeurs).length > 0} aCompleter={resteACompleter} />
            <div className="fr-grid-row fr-grid-row--gutters">
              <div className="fr-col-12 fr-col-lg-7">
                <h3 className="fr-h3">{commencer.messages_title}</h3>
                <Messages valeurs={valeurs} structure={structure} territoire={territoire} />
              </div>
              <div className="fr-col-12 fr-col-lg-5">
                <Affiche
                  etat={etat}
                  affichePdf={afficheDuTerritoire(territoire)}
                  territoire={territoire}
                  structures={structures}
                  secheresses={territoire && phraseSecheresses(territoire, risque, commencer.affiche.secheresses)}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      <FaqHabitants territoire={territoire} etat={etat} testEnLigne={testEnLigne} structures={structures} />
      {etat !== "hors" && <Outils territoire={territoire} />}
    </>
  );
}
