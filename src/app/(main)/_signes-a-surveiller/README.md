# Pages « signes à surveiller » (retirées du site)

Les huit pages `/signes-a-surveiller/…` ne sont plus servies depuis décembre 2026. Leur code reste ici : un dossier
préfixé par `_` est privé pour Next, il n'ouvre aucune route, mais il reste compilé, linté et testé avec le reste.

Ce qui les remplace : `next.config.ts` redirige `/signes-a-surveiller/…` vers la section « signes précurseurs » de
l'accueil (308), ce qui les sort de l'index des moteurs sans laisser de lien mort.

## Les remettre en ligne

1. Renommer le dossier en `signes-a-surveiller`.
2. Retirer la redirection de `next.config.ts` et le test `retrait.test.ts`.
3. Remettre les huit chemins dans `src/features/seo/services/pages-a-controler.ts` (audit des pages) et la ligne de
   `docs/seo/OPENGRAPH.md` ; l'image de partage `signes-a-surveiller` est restée dans `image-partage.service.ts`.
4. Les ajouter à `src/app/sitemap.ts` : elles n'y ont jamais figuré.

À corriger avant de les rouvrir, relevé à l'audit du 15 décembre 2026 :

- `fissures-verticales-angles-batiment` et `microfissures-horizontales-verticales` portent le même titre et le même
  contenu : fusionner, ou donner un contenu propre à la seconde ;
- chaque page porte cinq `h1` (un par section) au lieu d'un seul.
