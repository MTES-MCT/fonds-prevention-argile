# Aperçus de partage (Open Graph)

Ce que voit quelqu'un qui reçoit un lien du site sur WhatsApp, LinkedIn, X, Facebook, Slack ou par email : un titre, un
texte, une image. Décision et alternatives : [ADR-0058](../adr/0058-apercus-de-partage-par-helper-commun.md).

## Règle

Toute page publique (`(main)` et `(tunnel)`) exporte `metadata` ou `generateMetadata` construit par
`construireMetadata` (`src/shared/seo/metadata.ts`) :

```ts
export const metadata = construireMetadata({
  titre: "Statistiques", // sans le nom du site, ajouté une seule fois
  description: "Chiffres clés du fonds de prévention argile depuis son lancement.",
  chemin: "/stats", // canonique : sert aussi d'og:url
  image: imagePartage("rga", "Texte alternatif"), // facultatif : sinon l'image du site
});
```

Pourquoi un helper : Next **remplace** `openGraph` et `twitter` en bloc d'un segment à l'autre. Un `openGraph` partiel
perd l'image héritée, une page sans `openGraph` reprend le titre et l'adresse de l'accueil. Le helper pose donc tout,
toujours.

Pages dispensées, avec leur raison, dans `SANS_APERCU` (`app/garde-opengraph.test.ts`) : liens à jeton, espace
personnel, redirection. L'accueil, composant client, porte ses métadonnées dans `(main)/(home)/layout.tsx`.

## Écrire un bon aperçu

| Élément     | Consigne                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Titre       | 60 caractères au plus, sans le nom du site (test méta). Une page dont le titre est une phrase en écrit un court.      |
| Description | 110 à 160 caractères, une promesse concrète. `resumer()` coupe un texte existant à la dernière phrase entière.        |
| Chemin      | Le canonique, sans domaine ni paramètre. Une variante d'une page (kit d'un territoire) pointe vers sa page générique. |
| Type        | `website` par défaut, `article` pour un retour d'expérience.                                                          |
| Indexation  | `robots` seulement pour exclure (`noindex`) : une page sans cette option est indexable.                               |

## Images

Servies par `GET /og/<clé>` (`src/app/og/[...image]/route.ts`), 1200 × 630 en PNG, Marianne, bandeau bleu France.
La résolution est une table fermée (`features/seo/services/image-partage.service.ts`) :

| Clé                                     | Utilisée par                     | Contenu                                 |
| --------------------------------------- | -------------------------------- | --------------------------------------- |
| `defaut`                                | accueil, pages sans image propre | Dessin de la maison, accroche du fonds  |
| `signes-a-surveiller`                   | 8 pages « signes à surveiller »  | Photo de fissure en escalier            |
| `travaux-eligibles`                     | 9 pages « travaux éligibles »    | Dessin de la maison                     |
| `kit-de-communication`                  | toutes les pages du kit          | Aperçu du kit                           |
| `rga`                                   | `/rga`                           | Dessin de la maison                     |
| `rga/{departement,commune,epci}/<slug>` | pages territoire                 | Nom du territoire et de son département |

Contraintes : visuel en **PNG ou JPEG** (Satori ne lit pas le WebP), image finale **sous 300 Ko** (WhatsApp peut
renoncer à l'aperçu au-delà, seuil usuel non documenté), d'où des visuels peu texturés et un panneau photo étroit. Ajouter une image : une entrée dans `IMAGES_FIXES`,
un appel à `imagePartage("<clé>", "<alt>")`, rien d'autre. Le test méta refuse une clé inconnue.

**Version** : l'URL porte `?v=1` (`VERSION_IMAGES`, `metadata.ts`) car la route est servie en cache longue durée.
Changer un visuel ou un texte d'image impose d'incrémenter la version.

## Vérifier

### La page « Audit des pages », en recette

`/audit-pages` (« Audit des pages ») affiche, pour chaque page publique, la carte telle qu'un réseau social la montrerait, et la contrôle.
Lien « Audit des pages (recette) » dans le pied de page. Elle n'existe qu'en local et sur staging
(`estAuditPagesActif`, liste d'autorisation sur `NEXT_PUBLIC_APP_ENV`) : en production elle répond 404 et le lien
disparaît.

- Les balises sont **relues depuis la page servie**, dans le navigateur, pas recalculées : ce qui s'affiche est ce qu'un
  robot de partage reçoit.
- Contrôles (`features/seo/domain/apercu-partage.ts`) : titre, description et image présents, longueurs, dimensions
  1200 × 630, texte alternatif, `og:url` égal au canonique, carte X, poids de l'image sous 300 Ko.
- Trois niveaux : « À corriger » (un élément manque ou se contredit), « À revoir » (longueur, poids), « À savoir »
  (page hors moteurs, aperçu qui renvoie volontairement vers une autre page).
- Chaque carte s'ouvre sur le nom de la page et son lien, qui l'ouvre dans un nouvel onglet.
- Un menu latéral liste les pages par rubrique. « Toutes les pages » donne la vue d'ensemble ; une page choisie
  s'affiche seule, avec un bouton pour l'ouvrir, et son adresse (`?page=…`) se partage.
- Les pages de territoire sortent d'un même gabarit : un exemple de chaque est lu d'office. Le menu propose les autres
  départements, lus une fois choisis.
- La vue d'une page ajoute un bloc « Référencement », relevé sur le même HTML (`features/seo/domain/audit-seo.ts`) :
  aperçu dans un moteur de recherche, longueur du titre et de la meta description, h1 unique et sauts de niveau,
  indexation croisée avec le sitemap, canonique, langue, images sans texte alternatif, données structurées, poids et
  temps de réponse. Les seuils (60 et 160 caractères) sont des usages, pas des règles ; la vue d'ensemble ne compte que
  les écarts de partage.
- La liste vit dans `features/seo/services/pages-a-controler.ts` ; le test méta échoue si une page publique à
  adresse fixe y manque.

L'image affichée est toujours celle de l'environnement visité, même si la balise annonce le domaine de production.

### En production, depuis l'administration

Le même outil vit sous `/administration/audit-pages`, onglet « Audit des pages », réservé au super-administrateur
(garde et tests : [RBAC-ROLES](../security/RBAC-ROLES.md) § 3.1). Il lit le site réellement en ligne, ce que staging ne
montre pas : domaine définitif dans les balises, fonctionnalités désactivées en production. Les pages sont lues sans
cookies, comme par un robot.

### Avec les outils des plateformes, après mise en production

- [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/),
  [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/), et un envoi réel à soi-même sur WhatsApp, qui
  garde un cache sévère. Ces outils ne lisent qu'une adresse publique : ils ne remplacent pas la page de recette avant
  mise en ligne, et inversement.
- **Forcer le rafraîchissement** d'un aperçu déjà vu : Facebook et LinkedIn, bouton « scrape again » de leur outil ;
  WhatsApp et X, ajouter un paramètre à l'adresse partagée (`?v=2`) ; Slack, attendre ou « unfurl » de nouveau.

## Constats de l'audit du 15 décembre 2026 (avant correction)

| Constat                                                                                                      | Pages touchées | Traitement                                  |
| ------------------------------------------------------------------------------------------------------------ | -------------- | ------------------------------------------- |
| Aucun `og:image` : l'`openGraph` d'une page écrasait celui du layout, image comprise                         | 11             | Image toujours posée par le helper          |
| Titre, description et `og:url` de l'accueil repris tels quels par les pages sans `openGraph`                 | ~30            | Métadonnées propres à chaque page publique  |
| Image par défaut déclarée en 1200 × 630, fichier de 729 × 564, texte alternatif « Vérifier mon éligibilité » | toutes         | Image générée à la bonne taille             |
| `twitter:*` hérité de l'accueil sur toutes les pages qui définissaient `openGraph`                           | 11             | `twitter` construit avec la page            |
| Nom du site écrit « Fonds prévention argile » et « Fonds Prévention Argile », suffixe recopié à la main      | toutes         | `titreAvecSite`, une seule graphie          |
| Titres de 150 caractères (travaux éligibles), description trop longue (`/rga`)                               | 10             | Titres courts écrits à la main, `resumer()` |
| Faute dans une description : « logments » (`/carte-exposition-2026`)                                         | 1              | Corrigée                                    |
| Aperçu du retour d'expérience Puy-de-Dôme : titre d'aperçu et titre d'onglet différents                      | 1              | Un seul titre court                         |
| Aucun contrôle : une page nouvelle sortait sans métadonnées                                                  | —              | `app/garde-opengraph.test.ts`               |

Restes, non traités ici : voir [SUJETS-A-TRAITER](../SUJETS-A-TRAITER.md).
