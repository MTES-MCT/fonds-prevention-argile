# RGA 2026 — Comment ca marche

## Vue d'ensemble

```
Shapefile Georisques (source officielle)
        |
        |--- ogr2ogr ---> PostgreSQL/PostGIS (121 399 zones)
        |                       |
        |                       |--> API /api/rga/alea?lat=X&lon=Y
        |                       |       "Quelle est la zone la plus forte de la parcelle
        |                       |        de ce batiment ?" (contour : API Carto, IGN)
        |                       |
        |                       |--> bdnb.service.ts
        |                               Remplace la valeur BDNB (pas encore a jour 2026)
        |
        |--- ogr2ogr + tippecanoe ---> PMTiles (fichier statique)
                                          |
                                          |--> data.gouv.fr (hebergement)
                                          |--> MapLibre (affichage carte coloree)
```

## 1. La base de donnees (PostGIS)

La table `rga_zones` contient les 121 399 zones d'alea argile de toute la France, decoupees en
309 552 morceaux (section 4). Chaque morceau a le niveau de sa zone : `fort`, `moyen` ou `faible`.

Quand un utilisateur selectionne un batiment, le serveur prend ses coordonnees GPS,
demande a l'IGN (API Carto, module cadastre) le contour de la parcelle qui contient ce point,
puis demande a PostGIS : "quelles zones recouvrent cette parcelle ?" (ADR-0057)

- Si la parcelle est dans une seule zone -> on retourne son alea (`fort`, `moyen` ou `faible`)
- Si la parcelle est a cheval sur plusieurs zones -> on prend l'alea le plus eleve, sans seuil de surface
- Si aucune zone ne touche la parcelle -> on retourne `null`
- Si le cadastre ne repond pas (3 s au plus) ou ne connait pas de parcelle a cet endroit ->
  on retombe sur la zone sous le point, comme avant

La reponse porte aussi `aleaAuPoint`, l'alea sous le point seul : l'ecran s'en sert pour dire
a l'usager que sa parcelle a releve l'alea.

Temps de reponse : environ 5 ms cote PostGIS (index spatial GIST), plus 0,1 s pour l'appel a l'IGN.

**Polygones invalides.** La table simplifiée d'avant décembre 2026 en portait 833, sur lesquels GEOS
lève une `TopologyException` dès qu'on les croise avec un autre polygone (`ST_Intersects`,
`ST_Intersection`). La requête à la parcelle passe donc par `ST_DWithin(geom, parcelle, 0)`, que
PostGIS calcule sans GEOS. La table importée sans simplification (section 4) n'en a plus aucun ;
`ST_DWithin` est conservé, il donne le même résultat.

## 2. La carte visuelle (PMTiles)

La carte coloree que l'utilisateur voit sur le site est un fichier PMTiles :
des tuiles vectorielles pre-generees, hebergees sur data.gouv.fr.
MapLibre telecharge ces tuiles et colorie les zones en rouge/orange/jaune.

La carte et PostGIS sont **independantes** :

- La carte = ce que l'utilisateur **voit**
- PostGIS = ce que le simulateur **utilise** pour determiner l'alea d'un batiment

Les deux partent du meme shapefile source, donc elles sont coherentes.

## 3. Le lien avec la BDNB

La BDNB (Base de Donnees Nationale des Batiments) fournit les infos d'un batiment :
annee de construction, surface, nombre de niveaux, DPE, adresse, et normalement l'alea argile.

Probleme : la BDNB n'a pas encore integre les donnees RGA 2026.

Solution : on interroge la BDNB et PostGIS **en parallele**, puis on remplace le champ
`aleaArgiles` de la BDNB par le resultat PostGIS quand il est disponible.
Si PostGIS ne repond pas ou retourne `null`, on garde la valeur BDNB (fallback).

## 4. Des contours non simplifiés, découpés en morceaux

Jusqu'en décembre 2026, la table chargée sur Scalingo était une version dont les contours avaient été
simplifiés d'une dizaine de mètres (`ST_Simplify`), pour tenir dans le disque. L'effet avait été jugé
nul. Il ne l'était pas : près d'une limite de zone, la base donnait un autre aléa que Géorisques, et que
la carte affichée, générée depuis le fichier non simplifié (20 maisons sur les 13 581 de Châteauroux).

L'import ne déplace donc plus aucun contour. Pour que les requêtes restent rapides, chaque zone est
découpée en morceaux de 256 sommets au plus (`ST_Subdivide`) : la table porte 309 552 lignes pour
121 399 zones, et pèse environ 500 Mo. Un morceau garde l'aléa de sa zone, et la réunion des morceaux redonne
la zone. Voir [ADR-0060](../../../docs/adr/0060-zones-rga-sans-simplification.md).

La précision reste celle de la source : Géorisques publie cette carte au 1/50 000.

## 5. Les fichiers cles dans le code

| Fichier                                                    | Role                                            |
| ---------------------------------------------------------- | ----------------------------------------------- |
| `src/app/api/rga/alea/route.ts`                            | Route API publique `/api/rga/alea?lat=X&lon=Y`  |
| `src/shared/services/rga/rga-alea.service.ts`              | Parcelle puis alea le plus fort, repli au point |
| `src/shared/adapters/cadastre/cadastre.adapter.ts`         | Contour de la parcelle (API Carto, IGN)         |
| `src/shared/database/repositories/rga-zones.repository.ts` | Requetes spatiales PostGIS (point et parcelle)  |
| `src/shared/services/bdnb/bdnb.service.ts`                 | Appel BDNB + override avec le resultat PostGIS  |
| `scripts/import/rga-zones/import-rga-zones.ts`             | Script d'import du shapefile en local           |
| `scripts/import/rga-zones/sql/`                            | Chargement a cote, echange et retour arriere    |
| `scripts/import/rga-zones/README.md`                       | Import local, carte PMTiles                     |
| `docs/ops/import-rga-zones.md`                             | Procedure de reimport sur Scalingo              |
| `public/map/style-carte-argile.json`                       | Style MapLibre avec URL du PMTiles              |
