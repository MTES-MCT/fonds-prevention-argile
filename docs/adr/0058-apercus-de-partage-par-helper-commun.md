# ADR-0058 : Aperçus de partage construits par un helper commun, images servies par `/og`

**Date** : 2026-12-15
**Statut** : Accepté

## Contexte

L'audit des balises Open Graph (voir [`docs/seo/OPENGRAPH.md`](../seo/OPENGRAPH.md)) a montré qu'un lien partagé
donnait rarement un bon aperçu :

- Next remplace `openGraph` et `twitter` **en bloc** d'un segment à l'autre, sans fusion champ par champ. Une page qui
  déclarait son `openGraph` sans `images` perdait l'image ; une page qui n'en déclarait pas héritait du titre, de la
  description et de l'`og:url` **de l'accueil**. Les 17 pages « signes à surveiller » et « travaux éligibles », les pages
  légales, le simulateur et la connexion partageaient donc l'aperçu de l'accueil.
- L'image par défaut annonçait 1200 × 630 pour un fichier de 729 × 564, et aucune page n'avait d'image propre.
- Le nom du site s'écrivait de deux façons, le suffixe de titre était recopié à la main, des titres de travaux
  atteignaient 150 caractères et une description avait une faute (« logments »).

## Décision

> Toute page publique construit ses métadonnées par `construireMetadata`, qui pose titre, description, canonique,
> `og:url`, `twitter` et **toujours** une image explicite. Les images sont générées par une route unique, `/og`.

- **`src/shared/seo/metadata.ts`** : `construireMetadata`, `titreAvecSite` (le nom du site n'est jamais doublé),
  `imagePartage`. Aucun `openGraph` écrit à la main dans les pages : `app/garde-opengraph.test.ts` l'interdit.
- **`/og/[...image]`** : route `GET` publique, 1200 × 630 en PNG, rendue par `next/og` avec Marianne. Elle ne résout
  qu'une **table fermée** (`resoudreImagePartage`) : images de rubrique et pages département, commune et EPCI. Un chemin
  inconnu répond 404 sans rendre le moindre texte venu de l'adresse. Plafond `lecture` (ADR-0054).
- **Une image par rubrique, pas par page** : le titre propre à la page s'affiche déjà sous l'image sur toutes les
  plateformes. Seuls les territoires portent leur nom dans l'image.
- **URL versionnées** (`/og/…?v=1`) : l'image est servie en cache longue durée, un changement de design incrémente la
  version dans `metadata.ts`.
- **Poids visé sous 300 Ko**, d'où des visuels peu texturés : WhatsApp peut renoncer à l'aperçu au-delà (seuil usuel, non documenté par lui).
- **Un outil d'audit, `/administration/audit-pages`**, relit les balises de chaque page publique et affiche la carte
  obtenue avec ses écarts. Réservé au super-administrateur, il sert en recette comme en production. Une première
  version publique, limitée au local et à staging, a été retirée : une page d'outil n'a pas sa place sur le site.
- **Le test méta** refuse une page publique sans métadonnées, un `openGraph` écrit à la main, un titre de plus de 60
  caractères et une clé d'image que la route ne sait pas rendre.

## Options envisagées

### Option A — Helper commun et route `/og` (retenue)

- Avantages : une seule règle, vérifiable par test ; URL d'image prévisible ; un seul point de rendu.
- Inconvénients : le helper doit être appelé partout, d'où le test méta.

### Option B — Fichiers `opengraph-image.tsx` par segment

- Écartée. Next suffixe d'un hash les routes d'image situées dans un groupe de routes (`(main)`), donc l'URL n'est pas
  prévisible : seul l'auto-référencement les retrouve, or il est **écarté** dès qu'un segment enfant définit `openGraph`.
  Il aurait fallu un fichier par page.

### Option C — Images statiques dans `public/`

- Écartée : une image par commune ou département n'est pas maintenable à la main, et les rubriques changeraient en
  même temps que les visuels du site.

### Option D — Route avec titre en paramètre (`/og?titre=…`)

- Écartée : un texte arbitraire rendu sur le domaine de l'État, de l'habillage de désinformation à bas coût.

## Conséquences

### Positives

- Chaque page publique a son titre, sa description, son canonique et une image à la bonne taille.
- Un oubli est attrapé en CI.

### Négatives / Risques

- Les aperçus déjà mis en cache par les réseaux sociaux ne se rafraîchissent pas seuls : voir le guide, § « Forcer le
  rafraîchissement ».
- Une image de territoire est rendue à la première demande (quelques centaines de millisecondes), puis mise en cache.
- Satori ne lit pas le WebP : les illustrations d'image doivent être en PNG ou en JPEG.

## Liens

- [Guide Open Graph](../seo/OPENGRAPH.md)
- [ADR-0054](0054-limitation-de-debit-en-memoire.md) pour le plafond d'appels
