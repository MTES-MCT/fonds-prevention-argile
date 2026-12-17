# ADR-0060 : Zones RGA importées sans simplification, découpées en morceaux

**Date** : 2026-12-17
**Statut** : Accepté

## Contexte

La zone d'aléa d'une maison décide de son éligibilité. Elle se lit dans la table `rga_zones`, importée du
fichier national de Géorisques (121 399 zones, Lambert 93, précision annoncée au 1/50 000).

Pour tenir dans le disque de Scalingo, la table chargée en staging et en production n'était pas le
fichier, mais une version dont les contours avaient été simplifiés à 0,0001 degré, soit une dizaine de
mètres (`ST_Simplify`). La documentation jugeait l'effet nul en pratique. Il ne l'est pas :

- un contrôle de recette à Châteauroux a relevé deux maisons annoncées en zone forte alors que la carte,
  générée depuis le fichier non simplifié, les montre en zone moyenne. Autour d'elles, le contour de la
  zone forte en base s'écarte de celui de Géorisques jusqu'à 8,8 m ;
- sur les 13 581 maisons de la commune, la zone lue au point diffère de celle de Géorisques pour 20
  d'entre elles : 7 en zone forte à tort, 13 que la zone forte manque ;
- avec la règle de la parcelle (ADR-0057), l'écart touche 47 des 24 004 parcelles
  bâties de cinq communes des départements pilotes : 8 en zone forte à tort, 38 manquées.

La carte était donc juste et le verdict faux. Les deux maisons ont été rejouées sur staging ; la
production a été chargée par la même procédure.

La simplification laissait aussi 833 polygones invalides, qui font échouer les croisements de polygones
(`ST_Intersects`, `ST_Intersection`).

## Décision

> Nous importons les zones de Géorisques sans déplacer aucun contour : chaque zone est découpée en
> morceaux de 256 sommets au plus (`ST_Subdivide`), et la table porte une ligne par morceau.

- **Aucune simplification.** Un morceau garde le niveau d'aléa de sa zone ; la réunion des morceaux
  redonne la zone.
- **Réparation avant découpe.** Le fichier est valide en Lambert 93, mais la conversion en
  latitude/longitude rend 295 très gros polygones invalides, ce que `ST_Subdivide` refuse. Ils sont
  réparés par `ST_MakeValid`.
- **Contrôles bloquants dans le script.** L'import s'arrête, sans toucher à la table en service, sur un
  niveau d'aléa inconnu, une zone sans morceau, une surface de zone qui ne se retrouve pas dans la somme
  de ses morceaux, ou une géométrie invalide.
- **Échange sans coupure.** La nouvelle table est chargée à côté de l'ancienne puis échangée par
  renommage, en une transaction. L'ancienne reste disponible pour un retour arrière.

Le code applicatif ne change pas : les requêtes prennent déjà l'aléa le plus fort parmi les lignes
touchées.

## Options envisagées

Mesures faites en local (PostgreSQL 16, PostGIS 3.4) sur les 24 004 parcelles bâties de cinq communes,
la table non simplifiée servant de référence. Elle donne à Châteauroux les mêmes verdicts que le service
cartographique de Géorisques.

| Table                           | Taille | Polygones invalides | Verdicts différents | Durée des 24 004 lectures |
| ------------------------------- | ------ | ------------------- | ------------------- | ------------------------- |
| Simplifiée à 0,0001° (actuelle) | 167 Mo | 833                 | 47                  | 93 s                      |
| Non simplifiée                  | 446 Mo | 295                 | référence           | 261 s                     |
| Simplifiée à 0,00001°           | 431 Mo | 428                 | 0                   | 252 s                     |
| Non simplifiée, découpée        | 472 Mo | 0                   | 0                   | 1,2 s                     |

### Option A — Non simplifiée, découpée en morceaux (retenue)

- Avantages : contours de Géorisques, aucun polygone invalide, lecture deux cents fois plus rapide que sur
  les zones entières (un morceau a 256 sommets au plus, une zone entière jusqu'à 219 084).
- Inconvénients : table presque trois fois plus lourde que l'actuelle ; une ligne n'est plus une zone.

### Option B — Non simplifiée, zones entières

- Avantages : contours de Géorisques, une ligne par zone.
- Inconvénients : 295 polygones invalides, et la lecture la plus lente des quatre.

### Option C — Simplification dix fois plus fine

- Avantages : aucun verdict différent sur l'échantillon.
- Inconvénients : aucun gain de taille, des polygones invalides, et des contours qui restent déplacés :
  l'absence d'écart sur cinq communes ne vaut pas pour toute la France.

## Conséquences

### Positives

- La zone lue en base est celle du fichier de Géorisques, pour la règle du point comme pour celle de la
  parcelle.
- Les croisements de polygones ne lèvent plus d'erreur de topologie : la table n'a plus de polygone
  invalide.
- Un import raté ne vide plus la table : l'ancienne reste servie jusqu'à l'échange.
- Un niveau inconnu dans le fichier arrête l'import, au lieu d'être rangé en aléa faible.

### Négatives / Risques

- La table passe de 167 à 472 Mo en local, 509 Mo sur Scalingo. Son chargement a écrit 458 Mo de
  journaux de transaction (WAL) en local. Répété sur staging le 17 décembre 2026 : le disque est resté
  à 2,08 Go sur 10 Go avec les deux tables présentes, loin de la saturation qui avait motivé la
  simplification.
- La découpe n'est pas exacte au sens mathématique : les sommets ajoutés sur les traits de coupe sont
  arrondis. Mesuré sur toute la France, l'écart reste sous le nanomètre et sous 20 mm² par zone.
- La précision reste celle de la source, au 1/50 000 : la table ne dit rien de plus que Géorisques.
- Compter les lignes de `rga_zones` par aléa compte des morceaux, plus des zones.
- Les simulations enregistrées et les annotations « zone d'aléa » déjà écrites dans Démarches Numériques
  ne sont pas recalculées (`docs/SUJETS-A-TRAITER.md`).

### Migration

1. En local : `pnpm rga:import <fichier.shp>`.
2. Sur staging puis en production : la procédure de `docs/ops/import-rga-zones.md` (chargement à
   côté, contrôle, échange, retour arrière possible). Staging est fait depuis le 17 décembre 2026 : les
   deux maisons de Châteauroux y sont repassées en zone moyenne.

## Liens

- Script et procédure : `scripts/import/rga-zones/import-rga-zones.ts`, `scripts/import/rga-zones/sql/`,
  `scripts/import/rga-zones/README.md`, `docs/ops/import-rga-zones.md`
- Lecture de l'aléa : `src/shared/database/repositories/rga-zones.repository.ts`
- ADR-0057 (aléa le plus fort de la parcelle)
- Source : [fichier national Géorisques](https://www.georisques.gouv.fr/donnees/bases-de-donnees/retrait-gonflement-des-argiles-version-2026)
