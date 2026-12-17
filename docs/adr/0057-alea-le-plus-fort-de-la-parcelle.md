# ADR-0057 : L'aléa d'un logement est le plus fort de sa parcelle

**Date** : 2026-12-10
**Statut** : Accepté

## Contexte

L'éligibilité exige une zone d'exposition forte. L'aléa était lu sous **le point cliqué** sur le
bâtiment (`ST_Intersects` d'un point sur `rga_zones`). Or la carte d'exposition est établie au
1/50 000 : ses frontières n'ont pas la précision d'un terrain, et certaines parcelles sont à cheval sur
deux zones. Sur ces parcelles, déplacer le clic de quelques mètres changeait le verdict d'éligibilité.

Mesure du 10 décembre 2026 sur 24 619 maisons individuelles de cinq communes (Yzeure, Châteauroux, Le
Poinçonnet, Le Passage, Saint-Juéry) : 819 parcelles (3,3 %) sont à cheval sur deux zones, et 431
maisons lues hors zone forte au point ont une parcelle qui touche une zone forte (11 714 maisons en
zone forte au point, 12 145 à la parcelle).

Le métier a tranché en faveur du demandeur : une parcelle à cheval sur une zone forte et une zone
moyenne est en zone forte.

## Décision

> L'aléa d'un logement est celui de la zone la plus contraignante parmi celles qui recouvrent la
> parcelle cadastrale contenant le point, sans seuil de surface. Sans parcelle, l'aléa du point fait foi.

- Le contour de la parcelle vient du module cadastre de l'API Carto de l'IGN
  (`shared/adapters/cadastre`), interrogé côté serveur.
- Les zones viennent de notre table `rga_zones`, comme avant : `findAleaByParcelle` remplace le point
  par le contour.
- `releverAlea` (`shared/services/rga`) retient le plus fort de l'aléa du point et de celui de la
  parcelle : la règle ne peut que relever un aléa, jamais l'abaisser.
- La même fonction sert au simulateur (`/api/rga/alea`) et à l'annotation « Vérification de la zone
  d'aléa » écrite dans Démarches Numériques, pour que la DDT lise la zone qui a fondé l'éligibilité.
- La carte dessine le contour de la parcelle lue (`useRgaParcelle`), avec un bouton pour le masquer :
  la route le renvoie avec l'aléa. Il n'est ni enregistré dans la simulation ni envoyé à DN.

## Options envisagées

### Option A — Parcelle de l'IGN croisée avec nos polygones (retenue)

- Avantages : aucune nouvelle source pour l'aléa, donc carte affichée et calcul restent issus du même
  fichier ; pas de jeton ; un appel de 0,1 s ; le repli sur le point garde le comportement d'avant.
- Inconvénients : une dépendance de plus sur le chemin du simulateur ; nos polygones sont simplifiés
  d'environ 10 m.

### Option B — API Géorisques v2 (`/api/v2/rga` par `codesParcelle` ou géométrie)

- Avantages : calcul fait par le producteur de la donnée, sur les polygones d'origine.
- Inconvénients : jeton obligatoire, service externe sur le critère décisif de l'éligibilité (ce que
  l'import de `rga_zones` avait justement supprimé), et il faut quand même le cadastre pour obtenir le
  code de la parcelle. L'API v1, sans jeton, ne répond qu'au point.

### Option C — Tampon autour du point

- Avantages : aucun appel externe.
- Inconvénients : un rayon arbitraire, qui déborde chez le voisin en lotissement et ne couvre pas un
  grand terrain. La parcelle est la seule limite que le demandeur et la DDT reconnaissent.

### Option D — Seuil de surface en zone forte

- Écartée par le métier : sur les 431 maisons relevées, 29 ont moins de 1 % de leur parcelle en zone
  forte, mais tout seuil recrée une frontière arbitraire sur une carte qui n'a pas cette précision.

## Conséquences

### Positives

- Le verdict ne dépend plus de l'endroit du clic sur une même parcelle.
- Simulateur et contrôle DN appliquent une seule règle, en un seul point du code.

### Négatives / Risques

- **La carte peut contredire le badge** : bâtiment sur fond orange, badge « aléa fort ». L'écran
  d'adresse des deux simulateurs l'explique dans une alerte qui nomme la zone du bâtiment et celle de
  la parcelle (`AlerteAleaReleve`), et le contour dessiné montre la parcelle qui atteint la zone.
- **Grande parcelle** : une maison peut être loin de la zone forte qui touche son terrain (10 % des
  parcelles relevées dépassent 3 300 m²). Assumé.
- **Une seule parcelle** : celle sous le point. Une propriété faite de plusieurs parcelles n'est pas
  réunie. Cas relevé en recette le 16 décembre 2026 à Blanzat (63) : une maison cadastrée sur sa
  seule emprise (19 m², à 20 m de la zone forte) reste hors zone, alors que le terrain qui l'entoure,
  une autre parcelle de 1 012 m², est à 35 % en zone forte. La limite ne fait que manquer un
  relèvement, jamais abaisser un aléa ; la suite est dans `docs/SUJETS-A-TRAITER.md`.
- **Indisponibilité de l'API Carto** : le simulateur se replie en silence sur le point après 3 s au
  plus ; le même logement peut alors recevoir deux aléas à deux moments. Tracé par un `console.warn`,
  sans coordonnées. Le contrôle DN, lui, n'écrit pas une zone lue au point faute de cadastre (sauf
  forte) et refait le contrôle au passage suivant : une zone écrite dans DN ne se corrige que si les
  champs du dossier bougent. Le bilan des synchros compte ces zones en attente.
- **Polygones invalides** : 833 des 121 399 polygones de `rga_zones` s'auto-intersectent depuis la
  simplification de l'import, et GEOS lève dessus dès qu'on les croise avec un polygone. La requête
  passe donc par `ST_DWithin(geom, parcelle, 0)`, calculé par PostGIS sans GEOS (résultat identique au
  calcul sur polygones réparés, vérifié sur 731 parcelles ; environ 5 ms par parcelle). ADR-0060
  réimporte la table sans simplification ni polygone invalide ; `ST_DWithin` est conservé.
- Les coordonnées du logement partent vers l'IGN, en `POST` pour rester hors des URL. Elles partaient
  déjà vers la BAN et la BDNB.

### Migration

Aucune migration de données. Les simulations déjà enregistrées gardent leur zone : le recalcul des
dossiers refusés pour zone non forte est reporté (`docs/SUJETS-A-TRAITER.md`). Les annotations
« Vérification de la zone d'aléa » déjà écrites dans DN se mettent à jour par
`pnpm ds:controler-avis-impot --tous` (simulation, puis `--apply`) après le déploiement.

## Liens

- `src/shared/adapters/cadastre/`, `src/shared/services/rga/rga-alea.service.ts`,
  `src/shared/database/repositories/rga-zones.repository.ts`
- `src/app/api/rga/alea/route.ts`, `src/features/parcours/dossiers-ds/services/adresse-maison.service.ts`
- `src/features/rga-map/hooks/useRgaParcelle.ts`, `src/features/rga-map/components/RgaMap.tsx`
- [Import des zones d'aléa](../../scripts/import/rga-zones/ARCHITECTURE.md),
  [FLOW-AND-SYNC § 2.6.3](../parcours/FLOW-AND-SYNC.md)
- API Carto cadastre : https://apicarto.ign.fr/api/doc/cadastre
