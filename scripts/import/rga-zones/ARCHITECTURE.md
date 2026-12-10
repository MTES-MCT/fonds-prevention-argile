# RGA 2026 — Comment ca marche

## Vue d'ensemble

```
Shapefile Georisques (source officielle)
        |
        |--- ogr2ogr ---> PostgreSQL/PostGIS (121 399 polygones)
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

La table `rga_zones` contient les 121 399 polygones de zones d'alea argile de toute la France.
Chaque polygone a un niveau : `fort`, `moyen` ou `faible`.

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

**Polygones invalides.** 833 des 121 399 polygones s'auto-intersectent depuis la simplification
(section 4). Un point contre un polygone ne pose pas de probleme, mais GEOS leve une
`TopologyException` des qu'on croise ces zones avec un autre polygone (`ST_Intersects`,
`ST_Intersection`). La requete a la parcelle passe donc par `ST_DWithin(geom, parcelle, 0)`,
que PostGIS calcule sans GEOS. Les reparer en base (`ST_MakeValid`) prend plus de dix minutes :
a faire au prochain import plutot que par une migration.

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

## 4. La simplification des geometries

Les polygones bruts de Georisques sont tres detailles (precis au metre).
En base, ca represente 430 Mo. Sur Scalingo, l'import direct fait exploser le disque
a cause des logs de transaction (WAL) de PostgreSQL.

On a simplifie les frontieres entre zones d'environ 10 metres (`ST_Simplify`).
Ca reduit la taille a 162 Mo, sans perdre aucun des 121 399 polygones.

Impact : une frontiere entre deux zones peut etre decalee d'une dizaine de metres.
Depuis ADR-0057 l'alea est lu sur toute la parcelle et non plus sous un point :
une parcelle proche d'une frontiere peut donc etre lue a cheval, ou ne plus l'etre,
a cause de ce decalage. La carte d'origine est etablie au 1/50 000 : l'ecart reste
tres en dessous de sa precision.

## 5. Les fichiers cles dans le code

| Fichier                                                    | Role                                            |
| ---------------------------------------------------------- | ----------------------------------------------- |
| `src/app/api/rga/alea/route.ts`                            | Route API publique `/api/rga/alea?lat=X&lon=Y`  |
| `src/shared/services/rga/rga-alea.service.ts`              | Parcelle puis alea le plus fort, repli au point |
| `src/shared/adapters/cadastre/cadastre.adapter.ts`         | Contour de la parcelle (API Carto, IGN)         |
| `src/shared/database/repositories/rga-zones.repository.ts` | Requetes spatiales PostGIS (point et parcelle)  |
| `src/shared/services/bdnb/bdnb.service.ts`                 | Appel BDNB + override avec le resultat PostGIS  |
| `scripts/import/rga-zones/import-rga-zones.ts`             | Script d'import du shapefile en local           |
| `scripts/import/rga-zones/README.md`                       | Procedures d'import local et Scalingo           |
| `public/map/style-carte-argile.json`                       | Style MapLibre avec URL du PMTiles              |
