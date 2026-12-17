import type { Metadata } from "next";

import Image from "next/image";

import { FilArianeKit } from "@/features/kit-communication/components/FilArianeKit";
import { LienOutil } from "@/features/kit-communication/components/LienOutil";
import { construireMetadata } from "@/shared/seo/metadata";
import { IMAGE_PARTAGE_KIT } from "@/features/kit-communication/domain/image-partage-kit";
import { KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL } from "@/features/kit-communication/domain/kit-routes";

const TITRE = "Puy-de-Dôme : des réunions publiques qui marchent";
const CHAPO =
  "Comment l'ADIL du Puy-de-Dôme a fait venir les habitants, avec l'aide des médias locaux, de l'intercommunalité et des communes.";

export const metadata: Metadata = construireMetadata({
  titre: TITRE,
  description: CHAPO,
  chemin: KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL,
  type: "article",
  image: IMAGE_PARTAGE_KIT,
});

export default function RetourExperiencePuyDeDomePage() {
  return (
    <div className="fr-container fr-pb-8w">
      <FilArianeKit id="fil-ariane-retour-experience" kit="Collectivités" page="Retour d'expérience" />
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-lg-8">
          <ul className="fr-badges-group fr-mb-1w">
            <li>
              <p className="fr-badge fr-badge--purple-glycine">Retour d'expérience</p>
            </li>
          </ul>
          <h1>{TITRE}</h1>
          <p className="fr-text--lead">{CHAPO}</p>

          <div className="fr-highlight fr-mb-4w">
            <p>
              L'ADIL du Puy-de-Dôme a organisé plusieurs réunions publiques sur le risque argile, avec{" "}
              <strong>25 à 50 participants à chaque fois</strong>. Elle s'est appuyée sur les médias locaux, la
              communauté de communes de Mont'Arverne et les communes, dont Lempdes. Merci à Romain et Marie (ADIL 63)
              pour le partage.
            </p>
          </div>

          <p>En pratique, trois ingrédients font la réussite d'une réunion :</p>
          <ul>
            <li>faire venir les habitants,</li>
            <li>leur donner envie d'agir,</li>
            <li>assurer un suivi après la réunion.</li>
          </ul>

          <nav className="fr-summary fr-mb-4w" role="navigation" aria-labelledby="sommaire-puy-de-dome">
            <h2 className="fr-summary__title" id="sommaire-puy-de-dome">
              Sommaire
            </h2>
            <ol>
              <li>
                <a className="fr-summary__link" href="#faire-venir">
                  Faire venir du monde
                </a>
              </li>
              <li>
                <a className="fr-summary__link" href="#presentation">
                  Réaliser une présentation marquante
                </a>
              </li>
              <li>
                <a className="fr-summary__link" href="#suivi">
                  Assurer le suivi des participants
                </a>
              </li>
            </ol>
          </nav>

          <h2 className="fr-h3" id="faire-venir">
            Faire venir du monde
          </h2>
          <p>Pour faire venir du monde aux réunions publiques, on s'appuie sur des relais :</p>
          <ul>
            <li>les médias locaux,</li>
            <li>les communes et intercommunalités.</li>
          </ul>

          <h3 className="fr-h4">1. Un communiqué de presse pour annoncer les réunions publiques</h3>
          <p>
            On a envoyé un communiqué de presse aux médias locaux pour informer sur l'élargissement des critères du
            Fonds (plus de maisons vont pouvoir être protégées), et on en a profité pour annoncer les 4 prochaines
            réunions publiques.
          </p>
          <p>
            Il faut savoir qu'on ne partait pas d'une page blanche car il y avait déjà eu de la communication en amont
            dans les médias locaux régionaux :
          </p>
          <ul>
            <li>télévision : France 3,</li>
            <li>radio : Ici Pays d'Auvergne,</li>
            <li>journaux : La Montagne.</li>
          </ul>
          <p>
            Donc il y a déjà des contacts avec les journalistes, c'est donc plus simple de les informer/relancer sur un
            nouveau sujet.
          </p>

          <h3 className="fr-h4 fr-mt-4w">2. Un flyer d'inscription pour annoncer l'événement</h3>
          <figure
            className="fr-content-media max-w-sm"
            role="group"
            aria-label="Flyer d'inscription réalisé par l'ADIL 63">
            <div className="fr-content-media__img">
              <Image
                alt="Flyer « Sécheresse, sols argileux : anticipez les fissures avant qu'elles n'apparaissent ! » : réunion d'information gratuite à Lempdes, inscription obligatoire par téléphone ou par formulaire."
                // Pas `fr-responsive-img` : dans un média de contenu, le DSFR lui impose un format 16/9 qui étire le flyer.
                className="h-auto w-full"
                height={1279}
                sizes="(min-width: 26rem) 24rem, 100vw"
                src="/images/kit-de-communication/flyer-reunion-publique.jpg"
                width={900}
              />
            </div>
            <figcaption className="fr-content-media__caption">Flyer d'inscription réalisé par l'ADIL 63</figcaption>
          </figure>

          <h3 className="fr-h4 fr-mt-4w">
            3. Un mail à toutes les communes pour leur annoncer les réunions programmées
          </h3>
          <p>
            Plus la commune s'approprie l'événement, plus la participation est importante. Facilitez-lui la tâche en lui
            fournissant des outils prêts à l'emploi : texte pour le site web, post Facebook, affiche, bannière… Le kit
            de communication est à l'adresse : https://fonds-prevention-argile.beta.gouv.fr/kit
          </p>

          <h3 className="fr-h4 fr-mt-4w">4. La collectivité qui reçoit la réunion communique aussi</h3>
          <ul>
            <li>Flyers d'invitation dans les services de proximité</li>
            <li>Série de messages sur PanneauPocket / IntraMuros</li>
            <li>Article d'actualité sur le site web de la mairie</li>
            <li>Post pour leurs réseaux sociaux</li>
          </ul>
          <p>Finalement on se repose beaucoup sur l'intercommunalité, ça ne nous demande pas beaucoup de travail.</p>

          <h4 className="fr-h5">La communication de l'intercommunalité</h4>
          <p>
            Voici les actions de communication qui ont été mises en œuvre par la communauté de communes de Mont'Arverne
            :
          </p>
          <figure className="fr-quote fr-mb-4w">
            <blockquote>
              <p>
                « Côté communauté de communes nous avons relayé l'information sur notre site internet et nos réseaux
                sociaux, ainsi qu'aux communes qui ont fait de même (ainsi que via Panneau Pocket). Etant donné le délai
                d'organisation, il ne me semble pas qu'il y ait eu de l'information papier dans les bulletins municipaux
                (ce qui est habituellement un des meilleurs relais de communication à mon sens). »
              </p>
            </blockquote>
            <figcaption>
              <p className="fr-quote__author">
                Marie-Océane Fontaine, chargée du pilotage de la politique habitat pour Mont'Arverne communauté
              </p>
            </figcaption>
          </figure>

          <h4 className="fr-h5">La communication de la commune</h4>
          <p>
            Ici, vous pouvez voir la communication mise en œuvre par la commune de Lempdes, qui allait accueillir une
            réunion d'information :
          </p>
          <figure className="fr-quote fr-mb-4w">
            <blockquote>
              <p>
                « Nous avons utilisé tous les supports de communication disponibles sauf le magazine communal qui était
                publié trop tardivement : post sur la page Facebook, affiches à l'accueil de la mairie et dans les
                commerces, post sur l'application Intramuros à J-30 et J-7. Le plus difficile reste d'arriver à
                atteindre le public qui n'est pas familier avec les outils numériques, surtout en contexte rural au-delà
                de la seule ville de Lempdes où nous constatons qu'il y a encore un certain nombre de personnes âgées
                qui ont des difficultés à utiliser internet. Pour toucher ces personnes, cela passe souvent par le
                magazine communal. Mais en l'occurrence, sa parution ne coïncidait pas avec la date de la réunion
                publique. Le bouche-à-oreille prend ensuite le relais. Nous avons déjà fait des boîtages de flyers pour
                des réunions publiques qui concernaient un quartier spécifique mais jamais sur toute la commune. »
              </p>
            </blockquote>
            <figcaption>
              <p className="fr-quote__author">William Salabert, responsable du service urbanisme, mairie de Lempdes</p>
            </figcaption>
          </figure>

          <h2 className="fr-h3 fr-mt-6w" id="presentation">
            Réaliser une présentation marquante
          </h2>
          <p>
            On veille à soigner la présentation de la salle. On installe un roll-up de l'ADIL, on prépare les
            questionnaires de satisfaction. Ensuite, on déroule notre support de présentation.
          </p>
          <p>
            À la fin de la réunion, on fait passer un questionnaire de satisfaction avec des questions sur leurs
            attentes, la clarté, les informations apportées, le support de présentation. On leur demande aussi comment
            ils ont entendu parler de la réunion, et on leur propose de nous laisser leur mail pour être prévenu de
            prochaines réunions.
          </p>
          <p>
            Dans l'Allier, Soliha diffuse{" "}
            <a
              href="https://www.youtube.com/watch?v=s5Ixzqrn4W4"
              target="_blank"
              rel="noopener noreferrer"
              title="Vidéo Le monde de Jamy – nouvelle fenêtre">
              une vidéo
            </a>{" "}
            pour introduire de façon accessible le sujet du RGA. Cela permet de rendre concret pourquoi certains travaux
            sont éligibles et pourquoi le fonds de prévention argile existe.
          </p>

          <h2 className="fr-h3 fr-mt-6w" id="suivi">
            Assurer le suivi des participants
          </h2>
          <p>Après la réunion on :</p>
          <ul>
            <li>transmet le support par mail aux personnes qui s'étaient inscrites,</li>
            <li>
              recoupe les personnes présentes à la réunion publique et celles qui ont rempli le questionnaire, puis on
              en sort des statistiques,
            </li>
            <li>
              redirige vers l'expert retenu dans le cadre les personnes non-éligibles qui sont quand même intéressées
              pour avancer.
            </li>
          </ul>
        </div>

        <div className="fr-col-12 fr-col-lg-4">
          <div className="sticky top-6">
            <div className="fr-callout fr-icon-team-line">
              <p className="fr-callout__title fr-h6">Organiser votre réunion</p>
              <p className="fr-callout__text fr-text--sm">
                Modèles de mails aux médias et aux communes, messages d'annonce et support de présentation de l'ADIL 63.
              </p>
              <LienOutil outil="reunion" className="fr-btn fr-btn--sm">
                Voir les modèles
              </LienOutil>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
