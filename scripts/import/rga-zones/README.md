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
service avant d'être échangée avec elle. Les requêtes du site ne voient jamais de table vide, et
l'ancienne table reste disponible pour un retour arrière.

**Toujours répéter sur staging avant la production**, en relevant l'occupation du disque (étape 5) :
la table pèse 472 Mo avec ses index, l'ancienne (167 Mo) cohabite avec elle jusqu'à l'étape 10, et le
chargement a écrit 458 Mo de journaux de transaction (WAL) en local. Ce que Scalingo en garde sur son
disque n'a pas été mesuré.

Dans les commandes `scalingo` ci-dessous, `<app-name>` et `<region>` dependent de l'environnement
(cf. [docs/ops/scalingo.md](../../../docs/ops/scalingo.md)) : `fonds-argile-staging` et `osc-fr1`
en staging, `fonds-argile` et `osc-secnum-fr1` en production. Une commande prod avec `osc-fr1` echoue.

Les commandes `psql` des étapes 5 à 10 se lancent depuis la racine du dépôt.

### Etape 1 : Importer en local

```bash
pnpm db:start && pnpm db:migrate
pnpm rga:import /tmp/rga-2025/AleaRG_2025_Fxx_L93.shp
```

### Etape 2 : Exporter la table dans un fichier

```bash
PGPASSWORD=fonds_argile_password psql -h localhost -p 5433 -U fonds_argile_user -d fonds_argile \
  -c "\copy (SELECT alea, geom FROM rga_zones ORDER BY id) TO '/tmp/rga_zones.copy'"
# -> COPY 309552, fichier de 836 Mo
```

Un export `\copy` plutôt qu'un `pg_dump` : le fichier ne dépend ni de la version de PostgreSQL ni du
nom de la table, et se charge tel quel dans `rga_zones_nouvelle`.

### Etape 3 : Configurer la cle SSH (une seule fois)

```bash
# Verifier si une cle existe
ls ~/.ssh/id_ed25519.pub

# Si non, en generer une
ssh-keygen -t ed25519 -C "ton-email@beta.gouv.fr"

# Ajouter a Scalingo
scalingo keys-add "Mon Mac" ~/.ssh/id_ed25519.pub
```

### Etape 4 : Ouvrir le db-tunnel et recuperer les credentials

Dans un terminal dedie (reste ouvert pendant l'import) :

```bash
scalingo -a <app-name> -region <region> db-tunnel SCALINGO_POSTGRESQL_URL -p 10000 -i ~/.ssh/id_ed25519
```

Attendre le message :

```
Building tunnel to ...
You can access your database on:
127.0.0.1:10000
```

Dans un autre terminal :

```bash
scalingo -a <app-name> -region <region> env | grep SCALINGO_POSTGRESQL_URL
# -> postgres://USER:PASSWORD@host:port/DBNAME
# Noter USER, PASSWORD et DBNAME
```

### Etape 5 : Relever l'etat de depart

```bash
PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> \
  -c "SELECT pg_size_pretty(pg_database_size(current_database())) AS base, pg_size_pretty(pg_total_relation_size('rga_zones')) AS rga_zones, (SELECT count(*) FROM rga_zones) AS lignes;"
```

Noter aussi l'occupation du disque affichée par le tableau de bord Scalingo de la base, pour la comparer
après le chargement.

### Etape 6 : Creer et charger la nouvelle table

```bash
PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> -v ON_ERROR_STOP=1 \
  -f scripts/import/rga-zones/sql/1-creer-table-nouvelle.sql

PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> -v ON_ERROR_STOP=1 \
  -c "\copy rga_zones_nouvelle (alea, geom) FROM '/tmp/rga_zones.copy'"
# Attendre "COPY 309552"
```

A ce stade le site lit toujours l'ancienne table. Si le chargement echoue, relancer cette etape : le
premier fichier supprime la table incomplete.

### Etape 7 : Indexer et controler

```bash
PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> -v ON_ERROR_STOP=1 \
  -f scripts/import/rga-zones/sql/2-indexer-et-controler.sql
# -> faible: 86813, fort: 61653, moyen: 161086
```

Le fichier s'arrête en erreur si la table est vide, porte un aléa inconnu ou une géométrie invalide.
Ne pas passer à l'échange dans ce cas.

### Etape 8 : Echanger les tables

```bash
PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> -v ON_ERROR_STOP=1 \
  -f scripts/import/rga-zones/sql/3-echanger-tables.sql
```

L'échange est une seule transaction : il réussit en entier ou ne change rien. Il attend au plus cinq
secondes la fin des lectures en cours ; s'il échoue sur ce délai, le relancer.

### Etape 9 : Verifier

```bash
# Compter par alea
PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> -c "SELECT alea, COUNT(*) FROM rga_zones GROUP BY alea;"
# -> faible: 86813, fort: 61653, moyen: 161086

# Tester l'API (staging ; en production : https://fonds-prevention-argile.beta.gouv.fr)
curl "https://staging.fonds-prevention-argile.beta.gouv.fr/api/rga/alea?lat=44.2&lon=0.62"
# -> {"alea":"moyen"}

curl "https://staging.fonds-prevention-argile.beta.gouv.fr/api/rga/alea?lat=48.86&lon=2.35"
# -> {"alea":null}  (Paris, hors zones RGA)
```

Rejouer aussi sur le simulateur une adresse proche d'une limite de zone, la carte sous les yeux.

**Retour arriere**, tant que l'étape 10 n'est pas faite :

```bash
PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> -v ON_ERROR_STOP=1 \
  -f scripts/import/rga-zones/sql/retour-arriere.sql
```

### Etape 10 : Supprimer l'ancienne table

Une fois la vérification faite, et l'occupation du disque relevée une seconde fois :

```bash
PGPASSWORD=<password> psql -h localhost -p 10000 -U <user> -d <dbname> -c "DROP TABLE rga_zones_ancienne;"
```

### Etape 11 : Fermer le tunnel

Ctrl+C dans le terminal du tunnel.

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
pour la table de 472 Mo, auxquels s'ajoute l'ancienne table tant qu'elle n'est pas supprimée.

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
