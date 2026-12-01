import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";

import contenuAccueil from "@/app/(main)/kit-de-communication/content/content.json";
import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { titreTerritoire, type EtatKit } from "../domain/etat-kit";
import { KIT_ACCES_URL } from "../domain/kit-routes";
import type { TerritoireKit } from "../domain/territoire";
import { BoutonCopier } from "./BoutonCopier";
import { ChangerTerritoire } from "./ChangerTerritoire";
import { FilArianeKit } from "./FilArianeKit";
import { SelecteurTerritoire } from "./SelecteurTerritoire";

interface PageKitProps {
  territoire: TerritoireKit | null;
  etat: EtatKit;
}

interface BlocFaq {
  text?: string;
  liste?: string[];
  lien?: { label: string; href: string };
  pour?: string[];
}

const A_COMPLETER = "bg-(--background-contrast-warning) text-(--text-default-warning) px-0.5 rounded-sm";
const LIEN_FLECHE = "fr-link fr-icon-arrow-right-line fr-link--icon-right";

/** Surligne les champs entre crochets, que la collectivité doit compléter avant de publier. */
function TexteACompleter({ texte }: { texte: string }) {
  return (
    <>
      {texte.split(/(\[[^\]]+\])/).map((morceau, index) =>
        morceau.startsWith("[") ? (
          <span key={index} className={A_COMPLETER}>
            {morceau}
          </span>
        ) : (
          <Fragment key={index}>{morceau}</Fragment>
        )
      )}
    </>
  );
}

function EnTete({ territoire, etat }: PageKitProps) {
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
              textes={contenuAccueil.selecteur}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fr-pb-6w">
      <h1>{entete.title}</h1>
      <p className="fr-h5 fr-mb-2w">{entete.territoire_label}</p>
      <p className="fr-h1 fr-mb-1w text-(--text-title-blue-france)!">{titreTerritoire(territoire)}</p>
      <ul className="fr-badges-group fr-mb-1w">
        <li>
          <p className={`fr-badge ${etat === "pilote" ? "fr-badge--success" : "fr-badge--info"}`}>
            {etat === "pilote" ? entete.badge_pilote : entete.badge_hors}
          </p>
        </li>
      </ul>
      <ChangerTerritoire textes={entete} selecteur={contenuAccueil.selecteur} />
      {etat === "hors" && (
        <div className="fr-grid-row fr-mt-3w">
          <div className="fr-col-12 fr-col-lg-8">
            <div className="fr-alert fr-alert--info">
              <h2 className="fr-alert__title fr-h6">{entete.alerte_hors.title}</h2>
              <p>{entete.alerte_hors.text}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Messages() {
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
          <div id={`message-${canal.id}`} className="fr-p-3w fr-mb-2w bg-(--background-contrast-grey)">
            {canal.paragraphes.map((paragraphe, rang) => (
              <p key={rang} className={`whitespace-pre-line ${rang === canal.paragraphes.length - 1 ? "fr-mb-0" : ""}`}>
                <TexteACompleter texte={paragraphe} />
              </p>
            ))}
          </div>
          <BoutonCopier cibleId={`message-${canal.id}`} label={commencer.copier} labelCopie={commencer.copie} />
          <p className="fr-mt-4w fr-mb-0">
            <Link className={LIEN_FLECHE} href={KIT_ACCES_URL}>
              {commencer.tous_les_messages}
            </Link>
          </p>
        </div>
      ))}
    </div>
  );
}

function Affiche({ etat }: { etat: EtatKit }) {
  const { affiche } = content.commencer;

  return (
    <>
      <h3 className="fr-h3">{etat === "pilote" ? affiche.title_personnalisee : affiche.title_generique}</h3>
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
        {etat !== "hors" && <p className="fr-text--lg font-bold fr-mb-2w">{affiche.aide}</p>}
        <div className="flex gap-4 items-center border-t border-(--border-default-grey) fr-pt-2w">
          <Image alt="" height={80} src={affiche.qr_code} width={80} />
          <p className="fr-text--xs fr-mb-0">
            {etat === "hors" ? affiche.pied_hors : affiche.pied_eligible}
            <br />
            <strong>{affiche.site}</strong>
          </p>
        </div>
      </div>
    </>
  );
}

function FaqHabitants({ etat }: { etat: EtatKit }) {
  const { faq } = content;

  return (
    <section className="fr-pb-8w">
      <div className="fr-container">
        <div className="fr-grid-row fr-grid-row--gutters">
          <div className="fr-col-12 fr-col-lg-4">
            <h2 className="fr-h3">{faq.title}</h2>
            <p>
              <Link className={LIEN_FLECHE} href={KIT_ACCES_URL}>
                {faq.tous_les_elements}
              </Link>
            </p>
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
                    {(item.blocs as BlocFaq[])
                      .filter((bloc) => !bloc.pour || bloc.pour.includes(etat))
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
                          <Link href={KIT_ACCES_URL}>{outil.title}</Link>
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

export function PageKit({ territoire, etat }: PageKitProps) {
  const { commencer, fil_ariane } = content;

  return (
    <>
      <div className="fr-container">
        <FilArianeKit id="fil-ariane-kit-territoire" kit={fil_ariane.kit} page={fil_ariane.page} />
        <EnTete territoire={territoire} etat={etat} />
      </div>

      <section className="fr-py-8w">
        <div className="fr-container">
          <h2 className="fr-mb-1w">{commencer.title}</h2>
          <p>{commencer.text}</p>
          <p className={`inline-flex gap-1 fr-text--xs fr-mb-4w px-2 py-0.5 rounded-sm ${A_COMPLETER}`}>
            <span className="fr-icon-warning-fill fr-icon--sm" aria-hidden="true" />
            {commencer.legende_a_completer}
          </p>
          <div className="fr-grid-row fr-grid-row--gutters">
            <div className="fr-col-12 fr-col-lg-7">
              <h3 className="fr-h3">{commencer.messages_title}</h3>
              <Messages />
            </div>
            <div className="fr-col-12 fr-col-lg-5">
              <Affiche etat={etat} />
            </div>
          </div>
        </div>
      </section>

      <FaqHabitants etat={etat} />
      <Outils />
    </>
  );
}
