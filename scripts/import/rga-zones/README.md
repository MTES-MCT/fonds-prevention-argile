# Import des zones RGA (PostGIS)

Import des polygones d'alea retrait-gonflement des argiles dans PostGIS pour requete spatiale.

Source : [Georisques - Carte d'exposition RGA 2026](https://www.georisques.gouv.fr/donnees/bases-de-donnees/retrait-gonflement-des-argiles-version-2026)

Le shapefile Georisques utilise un champ `niveau` numerique (1=Faible, 2=Moyen, 3=Fort).
Le script d'import convertit automatiquement en texte (`faible`, `moyen`, `fort`) dans la colonne `alea`,
et s'arrête sur toute autre valeur.

Les contours ne sont **jamais simplifiés** : la zone d'aléa décide de l'éligibilité d'une maison, et une
simplification à une dizaine de mètres a donné des verdicts faux près des limites de zone
([ADR-0060](../../../docs/adr/0060-zones-rga-sans-simplification.md)). Chaque zone est découpée en
morceaux de 256 sommets au plus, sans déplacer aucun contour : `rga_zones` porte une ligne par morceau
(309 552 pour 121 399 zones).

## Prerequis

- `ogr2ogr` installe localement (`brew install gdal` sur macOS, `apt install gdal-bin` sur Linux)
- `psql` installe localement (`brew install libpq` sur macOS)
- `tippecanoe` pour la generation PMTiles (`brew install tippecanoe` sur macOS)
- Le shapefile telecharge et dezippe

```bash
# Telecharger le shapefile national
curl -o /tmp/AleaRG_2025_Fxx_L93.zip https://files.georisques.fr/argiles/2025/AleaRG_2025_Fxx_L93.zip
unzip /tmp/AleaRG_2025_Fxx_L93.zip -d /tmp/rga-2025/

# Verifier que le shapefile est bien present
ls /tmp/rga-2025/AleaRG_2025_Fxx_L93.shp
```

## Import en local

```bash
# Demarrer PostgreSQL PostGIS + appliquer les migrations
pnpm db:start
pnpm db:migrate

# Importer le shapefile (121 399 zones, environ 3 min)
pnpm rga:import /tmp/rga-2025/AleaRG_2025_Fxx_L93.shp

# Tester l'API (demarrer le serveur avant avec pnpm start:dev)
curl "http://localhost:3000/api/rga/alea?lat=44.2&lon=0.62"
# -> {"alea":"moyen"}
```

Le script affiche la base visée avant de commencer. Il enchaîne :

1. l'import du shapefile dans une table de travail (`rga_zones_import`), reprojeté en WGS84 ;
2. la réparation des polygones que la reprojection rend invalides (295 sur le fichier 2025, tous valides
   en Lambert 93) ;
3. la découpe de chaque zone en morceaux (`rga_zones_morceaux`) ;
4. le contrôle de la couverture : chaque zone a ses morceaux, et la somme de leurs surfaces redonne la
   sienne ;
5. le chargement de `rga_zones_nouvelle`, ses index et ses contrôles (`sql/1-…` et `sql/2-…`) ;
6. l'échange avec `rga_zones` en une transaction (`sql/3-…`), puis la suppression des tables de travail.

`rga_zones` reste servie pendant tout l'import, et n'est pas touchée si un contrôle échoue.

## Import sur Scalingo (staging / production)

La table se prépare en local, s'exporte dans un fichier, puis se charge **à côté** de la table en
service avant d'être échangée avec elle : le site ne voit jamais de table vide, et l'ancienne table
reste disponible pour un retour arrière.

La procédure pas à pas, avec chaque commande, sa sortie attendue et les mesures relevées sur staging,
est dans [docs/ops/import-rga-zones.md](../../../docs/ops/import-rga-zones.md). Elle joue, dans l'ordre :

| Fichier                          | Rôle                                                                |
| -------------------------------- | ------------------------------------------------------------------- |
| `sql/1-creer-table-nouvelle.sql` | crée `rga_zones_nouvelle`, vide, à la structure de la migration     |
| `sql/2-indexer-et-controler.sql` | pose les index, refuse une table vide, un aléa inconnu, un invalide |
| `sql/3-echanger-tables.sql`      | échange les deux tables en une transaction                          |
| `sql/retour-arriere.sql`         | remet l'ancienne table en service, tant qu'elle n'est pas supprimée |

Toujours répéter sur staging avant la production.

## Mise a jour de la carte visuelle (PMTiles)

La carte MapLibre affiche les zones d'alea via un fichier PMTiles heberge sur data.gouv.fr.
Pour que le visuel corresponde aux donnees PostGIS, il faut regenerer ce fichier a partir du meme shapefile.

```bash
# 1. Convertir le shapefile en GeoJSON (WGS84) avec mapping niveau -> ALEA
#    Le style MapLibre attend une propriete "ALEA" avec "Fort"/"Moyen"/"Faible"
ogr2ogr -f GeoJSON /tmp/rga-2026.geojson \
  /tmp/rga-2025/AleaRG_2025_Fxx_L93.shp \
  -t_srs EPSG:4326 \
  -sql "SELECT CASE niveau WHEN 3 THEN 'Fort' WHEN 2 THEN 'Moyen' ELSE 'Faible' END AS ALEA, geometry FROM AleaRG_2025_Fxx_L93" \
  -dialect SQLite

# 2. Generer le PMTiles
#    -l rga   : nom du layer (doit rester "rga" pour le style existant)
#    -z12 -Z4 : zoom min 4, zoom max 12
tippecanoe -o /tmp/argile-2026.pmtiles \
  -l rga \
  -z12 -Z4 \
  /tmp/rga-2026.geojson

# 3. Publier sur data.gouv.fr
#    Uploader argile-2026.pmtiles sur le dataset :
#    https://www.data.gouv.fr/datasets/carte-des-risques-retrait-gonflement-des-argiles-2026
#    Recuperer l'URL statique du fichier uploade.

# 4. Mettre a jour l'URL dans le code
#    Fichier : public/map/style-carte-argile.json (ligne 27)
#    Remplacer l'ancienne URL par la nouvelle :
#    "url": "pmtiles://https://static.data.gouv.fr/resources/.../argile-2026.pmtiles"
```

Le style MapLibre (`style-carte-argile.json`) n'a pas besoin d'etre modifie :
le layer reste `rga`, la propriete `ALEA` est recree avec les valeurs "Fort", "Moyen", "Faible"
par la commande `ogr2ogr` ci-dessus (mapping depuis `niveau` 1/2/3).

## Troubleshooting

### "No space left on device" pendant le chargement

Le chargement écrit autant de journaux de transaction (WAL) que de données : 458 Mo mesurés en local
pour la table de 472 Mo, auxquels s'ajoute l'ancienne table tant qu'elle n'est pas supprimée. Sur
staging, le disque est resté à 2,08 Go sur 10 Go au plus fort.

Si le disque sature : supprimer la table incomplète (`DROP TABLE rga_zones_nouvelle;`), le site
continue de lire l'ancienne. Ne **pas** revenir à une simplification des contours pour gagner de la
place (ADR-0060) : agrandir le disque de la base.

### Tunnel db-tunnel qui tombe

Si le tunnel se ferme apres une erreur PostgreSQL (PANIC), attendre quelques minutes
que PostgreSQL redemarre, puis relancer :

```bash
scalingo -a <app-name> -region <region> db-tunnel SCALINGO_POSTGRESQL_URL -p 10000 -i ~/.ssh/id_ed25519
```

Si la DB ne revient pas, un changement de plan (upgrade puis downgrade) force un restart.

### "VACUUM cannot run inside a transaction block"

`psql` met les commandes dans une transaction implicite quand on enchaine avec `;`.
Lancer VACUUM dans une commande separee :

```bash
PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> -c "VACUUM;"
```

## Notes techniques

- Le shapefile est en Lambert 93 (EPSG:2154), `ogr2ogr` le reprojette en WGS84 (EPSG:4326)
- Le champ `niveau` numerique (1/2/3) est converti en texte (`faible`/`moyen`/`fort`) lors de l'import
- L'index spatial GIST garantit des requetes < 10ms
- Une ligne de `rga_zones` est un morceau de zone, pas une zone : un point ou une parcelle peut toucher
  plusieurs lignes de la même zone, les requêtes retiennent l'aléa le plus fort
- La table n'a aucun polygone invalide : `ST_Subdivide` les refuse, le script les répare avant la découpe
- La précision reste celle de Géorisques (carte au 1/50 000) : ne pas déplacer les contours ne les rend
  pas plus justes que la source
- Si la table `rga_zones` est vide ou absente, l'API retourne `null` et le fallback BDNB s'applique
