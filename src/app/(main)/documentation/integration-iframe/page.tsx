import { Metadata } from "next";
import Link from "next/link";
import { isVulnerabiliteRgaActive } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite";
import { construireMetadata } from "@/shared/seo/metadata";

export const metadata: Metadata = construireMetadata({
  titre: "Documentation - Intégration iframe",
  description: "Guide d'intégration de notre simulateur d'éligibilité sur votre site partenaire",
  chemin: "/documentation/integration-iframe",
  robots: "noindex, nofollow",
});

export default function DocumentationIntegrationPage() {
  const iframeCode = `<iframe 
  src="https://fonds-prevention-argile.beta.gouv.fr/embed-simulateur"
  title="Simulateur d'éligibilité au Fonds prévention argile"
  style="width: 100%; height: 800px; border: none;"
  referrerpolicy="no-referrer-when-downgrade"
></iframe>`;

  const iframeCodeStyled = `<iframe 
  src="https://fonds-prevention-argile.beta.gouv.fr/embed-simulateur"
  title="Simulateur d'éligibilité au Fonds prévention argile"
  style="width: 100%; 
         height: 800px; 
         border: none; 
         border-radius: 8px;
         box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
         display: block;
         margin: 2rem auto;
         max-width: 1200px;"
  referrerpolicy="no-referrer-when-downgrade"
></iframe>`;

  const iframeCodeAdresse = `<iframe
  src="https://fonds-prevention-argile.beta.gouv.fr/embed-simulateur#adresse=97%20rue%20de%20Notz%2036000%20Ch%C3%A2teauroux"
  title="Simulateur d'éligibilité au Fonds prévention argile"
  style="width: 100%; height: 800px; border: none;"
  referrerpolicy="no-referrer-when-downgrade"
></iframe>`;

  const iframeCodeAdresseJs = `const adresse = "97 rue de Notz 36000 Châteauroux";
iframe.src =
  "https://fonds-prevention-argile.beta.gouv.fr/embed-simulateur#adresse=" +
  encodeURIComponent(adresse);`;

  const iframeCodeVulnerabilite = `<iframe
  src="https://fonds-prevention-argile.beta.gouv.fr/embed-vulnerabilite-rga"
  title="Simulateur de vulnérabilité au retrait-gonflement des argiles"
  style="width: 100%; height: 800px; border: none;"
  referrerpolicy="no-referrer-when-downgrade"
></iframe>`;

  // Hors des environnements actifs, l'URL embarquée répond 404 : ne pas la donner aux partenaires.
  const vulnerabiliteActive = isVulnerabiliteRgaActive();

  return (
    <div className="fr-container fr-py-6w">
      {/* Breadcrumb */}
      <nav role="navigation" className="fr-breadcrumb" aria-label="vous êtes ici :">
        <button className="fr-breadcrumb__button" aria-expanded="false" aria-controls="breadcrumb-integration">
          Voir le fil d'Ariane
        </button>
        <div className="fr-collapse" id="breadcrumb-integration">
          <ol className="fr-breadcrumb__list">
            <li>
              <Link className="fr-breadcrumb__link" href="/">
                Accueil
              </Link>
            </li>
            <li>
              <Link className="fr-breadcrumb__link" href="#">
                Partenaires
              </Link>
            </li>
            <li>
              <a className="fr-breadcrumb__link" aria-current="page">
                Intégration iframe
              </a>
            </li>
          </ol>
        </div>
      </nav>

      {/* Titre principal */}
      <h1 className="fr-mt-4w">Intégrer le simulateur sur votre site</h1>
      <p className="fr-text--lead">Simulateur d'éligibilité au Fonds prévention argile</p>

      {/* Introduction */}
      <div className="fr-callout fr-mt-6w">
        <h2 className="fr-callout__title">Un service public à disposition de vos utilisateurs</h2>
        <p className="fr-callout__text">
          Le Fonds prévention argile est un service public qui aide les propriétaires à prévenir les risques liés au
          retrait-gonflement des argiles. En intégrant notre simulateur d'éligibilité directement sur votre site, vous
          permettez à vos visiteurs de vérifier leurs droits aux aides sans quitter votre plateforme.
        </p>
      </div>

      {/* Démonstration */}
      <h2 className="fr-mt-8w">Démonstration</h2>
      <p>
        Voici à quoi ressemble le simulateur intégré sur votre site. Les utilisateurs peuvent remplir le formulaire et,
        s'ils sont éligibles, seront redirigés vers la plateforme officielle pour finaliser leur demande.
      </p>

      <div className="fr-mt-4w">
        <iframe
          src="https://staging.fonds-prevention-argile.beta.gouv.fr/embed-simulateur"
          title="Simulateur d'éligibilité au Fonds prévention argile - Démonstration"
          style={{
            width: "100%",
            height: "650px",
          }}
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>

      {/* Code d'intégration */}
      <h2 className="fr-mt-8w">Code d'intégration</h2>
      <p>Voici le code à intégrer dans votre HTML ou votre système de gestion de contenu (Wordpress, Drupal, etc.) :</p>

      <h3 className="fr-mt-4w fr-h6">Version simple</h3>
      <div className="fr-highlight">
        <pre>
          <code>{iframeCode}</code>
        </pre>
      </div>

      <h3 className="fr-mt-4w fr-h6">Version avec styles personnalisés</h3>
      <p>
        Vous pouvez personnaliser l'apparence avec des ombres portées, des bordures arrondies et un centrage automatique
        :
      </p>
      <div className="fr-highlight">
        <pre>
          <code>{iframeCodeStyled}</code>
        </pre>
      </div>

      {/* Notes importantes */}
      <div className="fr-alert fr-alert--info fr-mt-4w">
        <h3 className="fr-alert__title">Points d'attention</h3>
        <ul>
          <li>
            La hauteur minimale recommandée est de <strong>800px</strong> pour afficher correctement le simulateur
          </li>
          <li>
            Gardez une <strong>hauteur fixe</strong> : le bouton « Suivant » reste alors visible en bas du cadre. Un
            cadre étiré à la hauteur du contenu obligerait l&apos;usager à faire défiler votre page pour le trouver.
          </li>
          <li>L'iframe est responsive et s'adapte automatiquement à la largeur disponible</li>
          <li>
            À la fin de la simulation, une nouvelle fenêtre s'ouvre automatiquement vers la page de connexion
            (comportement normal pour les iframes)
          </li>
        </ul>
      </div>

      {/* Préremplissage de l'adresse */}
      <h2 className="fr-mt-8w">Préremplir l&apos;adresse du logement (facultatif)</h2>
      <p>
        Si votre site connaît déjà l&apos;adresse du logement de l&apos;utilisateur, vous pouvez la transmettre au
        simulateur : il la retrouve et centre la carte dessus, l&apos;utilisateur n&apos;a plus qu&apos;à désigner son
        bâtiment. Ajoutez-la à la fin de l&apos;URL de l&apos;iframe, après un <code>#</code>, en texte et encodée (
        <code>encodeURIComponent</code>) :
      </p>
      <div className="fr-highlight">
        <pre>
          <code>{iframeCodeAdresse}</code>
        </pre>
      </div>
      <p>
        Si l&apos;adresse est connue au moment du chargement de la page, vous pouvez aussi l&apos;ajouter en JavaScript
        :
      </p>
      <div className="fr-highlight">
        <pre>
          <code>{iframeCodeAdresseJs}</code>
        </pre>
      </div>
      <div className="fr-alert fr-alert--info fr-mt-4w">
        <h3 className="fr-alert__title">Ce qu&apos;il faut savoir</h3>
        <ul>
          <li>
            Utilisez le{" "}
            <strong>
              fragment (<code>#</code>)
            </strong>{" "}
            et non un paramètre <code>?</code> : le fragment n&apos;est envoyé à aucun serveur, ni le nôtre, ni dans le{" "}
            <code>Referer</code> ni dans nos statistiques. Une adresse est une donnée personnelle.
          </li>
          <li>
            Écrivez l&apos;adresse complète (numéro, rue, code postal, commune). Si une seule adresse correspond, elle
            est sélectionnée ; sinon l&apos;utilisateur choisit parmi les propositions. Il peut toujours la modifier.
          </li>
          <li>
            Facultatif : si vous connaissez l&apos;identifiant du bâtiment dans le{" "}
            <a href="https://rnb.beta.gouv.fr" target="_blank" rel="noopener noreferrer">
              Référentiel National des Bâtiments
            </a>
            , ajoutez-le avec <code>&amp;rnb=XXXX-XXXX-XXXX</code> pour présélectionner directement le bâtiment.
          </li>
          <li>
            L&apos;adresse n&apos;est ni stockée ni conservée par le simulateur avant que l&apos;utilisateur ne la
            valide.
          </li>
        </ul>
      </div>

      {/* Simulateur de vulnérabilité */}
      {vulnerabiliteActive && (
        <>
          <h2 className="fr-mt-8w">Intégrer le simulateur de vulnérabilité</h2>
          <p>
            Le Fonds prévention argile propose un second simulateur : en quelques questions sur la maison et son
            terrain, il indique au propriétaire les points de vulnérabilité de son logement face au retrait-gonflement
            des argiles, avec des recommandations pour agir. Son intégration est identique à celle du simulateur
            d&apos;éligibilité : seule l&apos;adresse de l&apos;iframe change.
          </p>
          <div className="fr-highlight">
            <pre>
              <code>{iframeCodeVulnerabilite}</code>
            </pre>
          </div>
          <p className="fr-mt-3w">
            Tout ce qui précède s&apos;applique sans changement : hauteur fixe de 800px, styles personnalisés et
            préremplissage de l&apos;adresse après un <code>#</code>. Le résultat s&apos;affiche directement dans le
            cadre. Quand le logement peut relever du Fonds prévention argile, un bouton propose à l&apos;utilisateur de
            vérifier son éligibilité : le simulateur d&apos;éligibilité prend alors la suite dans la même iframe, sans
            autre intégration de votre part.
          </p>
          <p>
            Le renvoi existe aussi dans l&apos;autre sens : quand une maison n&apos;est pas éligible, le simulateur
            d&apos;éligibilité propose à son propriétaire de tester sa vulnérabilité, toujours dans la même iframe. Le
            résultat de vulnérabilité est plus long que celui d&apos;éligibilité : avec une hauteur fixe, il défile à
            l&apos;intérieur du cadre. Pour ne pas proposer ce renvoi, ajoutez <code>?vulnerabilite=0</code> à
            l&apos;adresse de <code>/embed-simulateur</code>.
          </p>

          <h3 className="fr-mt-4w fr-h6">Démonstration</h3>
          <div className="fr-mt-2w">
            <iframe
              src="https://staging.fonds-prevention-argile.beta.gouv.fr/embed-vulnerabilite-rga"
              title="Simulateur de vulnérabilité au retrait-gonflement des argiles - Démonstration"
              style={{
                width: "100%",
                height: "650px",
              }}
              referrerPolicy="no-referrer-when-downgrade"
              loading="lazy"
            />
          </div>
        </>
      )}

      {/* Checklist d'intégration */}
      <h2 className="fr-mt-8w">Checklist d'intégration</h2>

      <div className="fr-accordions-group">
        <section className="fr-accordion">
          <h3 className="fr-accordion__title">
            <button className="fr-accordion__btn" aria-expanded="false" aria-controls="accordion-1">
              1. Préparer l'espace sur votre site
            </button>
          </h3>
          <div className="fr-collapse" id="accordion-1">
            <ul>
              <li>Identifier la page ou la section où intégrer le simulateur</li>
              <li>Prévoir une hauteur minimale de 800px pour l'affichage optimal</li>
              <li>S'assurer que la largeur disponible est d'au moins 400px (pour mobile)</li>
            </ul>
          </div>
        </section>

        <section className="fr-accordion">
          <h3 className="fr-accordion__title">
            <button className="fr-accordion__btn" aria-expanded="false" aria-controls="accordion-2">
              2. Intégrer le code
            </button>
          </h3>
          <div className="fr-collapse" id="accordion-2">
            <ul>
              <li>Copier le code HTML fourni ci-dessus</li>
              <li>Coller le code dans votre page HTML ou votre éditeur de contenu</li>
              <li>Adapter les styles CSS selon votre charte graphique si besoin</li>
              <li>Vérifier que l'iframe s'affiche correctement</li>
            </ul>
          </div>
        </section>

        <section className="fr-accordion">
          <h3 className="fr-accordion__title">
            <button className="fr-accordion__btn" aria-expanded="false" aria-controls="accordion-3">
              3. Tester le parcours utilisateur
            </button>
          </h3>
          <div className="fr-collapse" id="accordion-3">
            <ul>
              <li>Tester la simulation complète depuis votre site en version desktop</li>
              <li>Vérifier l'affichage responsive sur mobile et tablette</li>
              <li>Confirmer que la redirection vers la page de connexion fonctionne</li>
              <li>S'assurer que les popups ne sont pas bloqués par défaut</li>
            </ul>
          </div>
        </section>

        <section className="fr-accordion">
          <h3 className="fr-accordion__title">
            <button className="fr-accordion__btn" aria-expanded="false" aria-controls="accordion-4">
              4. Communiquer auprès de vos utilisateurs
            </button>
          </h3>
          <div className="fr-collapse" id="accordion-4">
            <ul>
              <li>Informer vos visiteurs de la disponibilité du simulateur</li>
              <li>Expliquer que le service est fourni par le gouvernement français</li>
              <li>Mentionner la gratuité et l'absence d'engagement du test d'éligibilité</li>
            </ul>
          </div>
        </section>
      </div>

      {/* Support */}
      <h2 className="fr-mt-8w">Besoin d'aide ?</h2>
      <div className="fr-callout fr-callout--brown-caramel">
        <h3 className="fr-callout__title">Support technique</h3>
        <p className="fr-callout__text">
          Notre équipe est disponible pour vous accompagner dans l'intégration du simulateur sur votre site.
        </p>
        <p>
          <strong>Contact :</strong>{" "}
          <a href="mailto:contact@fonds-prevention-argile.beta.gouv.fr">contact@fonds-prevention-argile.beta.gouv.fr</a>
        </p>
        <p className="fr-text--sm">Délai de réponse moyen : 48 heures ouvrées</p>
      </div>

      {/* Retour à l'accueil */}
      <div className="fr-mt-8w fr-mb-6w">
        <Link className="fr-btn fr-btn--secondary" href="/">
          ← Retour à l'accueil
        </Link>
      </div>
    </div>
  );
}
