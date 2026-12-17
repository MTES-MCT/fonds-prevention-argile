# Réimporter les zones d'aléa RGA sur Scalingo

La table `rga_zones` donne la zone d'aléa d'une maison, donc son éligibilité. Elle se prépare en local
depuis le fichier national de Géorisques, **sans simplifier les contours**
([ADR-0060](../adr/0060-zones-rga-sans-simplification.md)), puis se charge sur Scalingo par cette
procédure : la nouvelle table est chargée **à côté** de celle en service, contrôlée, puis échangée avec
elle en une transaction. Le site ne voit jamais de table vide, et l'ancienne table reste disponible pour
un retour arrière jusqu'à l'étape 12.

Procédure suivie sur staging puis en production le 17 décembre 2026. Compter un
quart d'heure, dont moins de cinq minutes de commandes.

> **Staging d'abord, toujours.** Rejouer la procédure sur staging avant la production à chaque nouveau
> fichier de Géorisques.

> **Le rôle de la base peut écrire**, en production comme sur staging (cf. [scalingo.md](scalingo.md)) :
> ne lancer que les commandes de cette fiche.

## Ce qu'il faut avoir

- `psql` et le client `scalingo`, connecté, avec une clé SSH déclarée (`scalingo keys-add`).
- Le dépôt à jour, ouvert à sa racine : les commandes lisent `scripts/import/rga-zones/sql/`.
- Le fichier national de Géorisques (`AleaRG_2025_Fxx_L93.shp`), cf.
  [le guide de l'import](../../scripts/import/rga-zones/README.md).
- Deux terminaux : le premier garde le tunnel ouvert, le second lance les commandes.

## Choisir l'environnement

Dans **chacun des deux terminaux**, poser les trois variables de l'environnement visé. Toutes les
commandes de la fiche s'en servent, elles sont donc les mêmes pour staging et pour la production.

Staging :

```bash
export APP=fonds-argile-staging REGION=osc-fr1 SITE=https://staging.fonds-prevention-argile.beta.gouv.fr
```

Production :

```bash
export APP=fonds-argile REGION=osc-secnum-fr1 SITE=https://fonds-prevention-argile.beta.gouv.fr
```

## 1. Préparer le fichier à charger (en local)

Importer le fichier de Géorisques dans la base locale, puis exporter la table obtenue :

```bash
pnpm rga:import /tmp/rga-2025/AleaRG_2025_Fxx_L93.shp
```

→ environ 3 minutes. Le script s'arrête de lui-même si un contrôle échoue ; il doit finir par
« Import termine », avec 121 399 zones et les trois comptes de l'étape 7.

```bash
PGPASSWORD=fonds_argile_password psql -h localhost -p 5433 -U fonds_argile_user -d fonds_argile -c "\copy (SELECT alea, geom FROM rga_zones ORDER BY id) TO '/tmp/rga_zones.copy'"
```

→ « COPY 309552 », fichier de 836 Mo. Le même fichier sert pour staging puis pour la production : s'il
est exporté ailleurs que dans `/tmp`, vidé au redémarrage du poste, reprendre son chemin à l'étape 6.

## 2. Relever le disque

Sur le tableau de bord Scalingo de la base (Vue générale → Disque), noter l'occupation. Il faut au
moins 1,5 Go libre : la nouvelle table pèse 509 Mo et cohabite avec l'ancienne jusqu'à l'étape 12.

En production, vérifier aussi dans l'onglet Backups que la sauvegarde de la nuit a réussi.

## 3. Ouvrir le tunnel (terminal 1)

```bash
scalingo --app $APP --region $REGION db-tunnel SCALINGO_POSTGRESQL_URL -p 10000 -i ~/.ssh/id_ed25519
```

→ attendre « You can access your database on: 127.0.0.1:10000 ». Ne plus rien taper dans ce terminal.

## 4. Préparer la connexion (terminal 2)

```bash
export BASE_RGA=$(scalingo --app $APP --region $REGION env-get SCALINGO_POSTGRESQL_URL | sed -E 's#@[^/]+/#@127.0.0.1:10000/#')
```

→ aucune sortie. La variable porte le mot de passe de la base : ne pas l'afficher, et fermer ce
terminal à la fin.

## 5. Relever l'état de départ

```bash
psql "$BASE_RGA" -c "SELECT pg_size_pretty(pg_database_size(current_database())) AS base, pg_size_pretty(pg_total_relation_size('rga_zones')) AS rga_zones, (SELECT count(*) FROM rga_zones) AS lignes"
```

→ avec l'ancienne table simplifiée : `rga_zones` à 167 Mo, 121 399 lignes. Noter la taille de la base.

## 6. Créer la table et charger le fichier

```bash
psql "$BASE_RGA" -v ON_ERROR_STOP=1 -f scripts/import/rga-zones/sql/1-creer-table-nouvelle.sql
```

→ « DROP TABLE » (avec un avis « does not exist, skipping », normal) puis « CREATE TABLE ».

```bash
psql "$BASE_RGA" -v ON_ERROR_STOP=1 -c "\copy rga_zones_nouvelle (alea, geom) FROM '/tmp/rga_zones.copy'"
```

→ « COPY 309552 », en moins d'une minute. Rien ne s'affiche avant la fin. Le site lit toujours
l'ancienne table.

## 7. Indexer et contrôler

```bash
psql "$BASE_RGA" -v ON_ERROR_STOP=1 -f scripts/import/rga-zones/sql/2-indexer-et-controler.sql
```

→ deux « CREATE INDEX », « ANALYZE », « DO », puis :

| alea   | morceaux |
| ------ | -------- |
| faible | 86 813   |
| fort   | 61 653   |
| moyen  | 161 086  |

Le fichier s'arrête en erreur si la table est vide, porte un aléa inconnu ou une géométrie invalide.
**Ne pas passer à l'échange si la sortie diffère.**

## 8. Relever les tailles au plus fort

```bash
psql "$BASE_RGA" -c "SELECT pg_size_pretty(pg_database_size(current_database())) AS base, pg_size_pretty(pg_total_relation_size('rga_zones_nouvelle')) AS nouvelle"
```

→ nouvelle table autour de 509 Mo, base grossie d'autant. Relever aussi le disque sur le tableau de
bord : c'est le moment où il est le plus rempli.

## 9. Échanger les tables

```bash
psql "$BASE_RGA" -v ON_ERROR_STOP=1 -f scripts/import/rga-zones/sql/3-echanger-tables.sql
```

→ « BEGIN », « SET », « DROP TABLE », dix « ALTER … », puis « COMMIT ».

L'échange est une seule transaction : sans « COMMIT » en dernière ligne, rien n'a changé. Il attend au
plus cinq secondes la fin des lectures en cours ; s'il échoue sur ce délai, le relancer.

## 10. Vérifier

```bash
psql "$BASE_RGA" -c "SELECT alea, count(*) FROM rga_zones GROUP BY alea ORDER BY alea"
```

→ les trois comptes de l'étape 7.

```bash
curl "$SITE/api/rga/alea?lat=44.2&lon=0.62"
```

→ `"alea":"moyen"`.

```bash
curl "$SITE/api/rga/alea?lat=48.86&lon=2.35"
```

→ `"alea":null` (Paris, hors zone).

Puis, dans le simulateur (`$SITE/simulateur`, écran « Où se situe votre logement ? »), la carte sous
les yeux :

- [ ] les deux maisons de Châteauroux du contrôle de recette (adresses hors dépôt) → « ALÉA MOYEN »,
      sans alerte de parcelle ; elles sortaient en zone forte avec la table simplifiée
- [ ] une maison dont la parcelle touche réellement une zone forte → reste « ALÉA FORT »

## 11. Retour arrière (seulement si l'étape 10 échoue)

```bash
psql "$BASE_RGA" -v ON_ERROR_STOP=1 -f scripts/import/rga-zones/sql/retour-arriere.sql
```

→ l'ancienne table reprend du service, la nouvelle redevient `rga_zones_nouvelle`. Possible tant que
l'étape 12 n'est pas faite.

## 12. Supprimer l'ancienne table

```bash
psql "$BASE_RGA" -c "DROP TABLE rga_zones_ancienne"
```

→ « DROP TABLE ». Après cette commande, revenir en arrière demande de recharger un fichier.

## 13. Relever l'état final et fermer

```bash
psql "$BASE_RGA" -c "SELECT pg_size_pretty(pg_database_size(current_database())) AS base, pg_size_pretty(pg_total_relation_size('rga_zones')) AS rga_zones, (SELECT count(*) FROM rga_zones) AS lignes"
```

→ `rga_zones` à 509 Mo, 309 552 lignes.

Fermer le tunnel (Ctrl+C dans le terminal 1), puis le terminal 2.

## Mesures relevées

| Environnement | Date       | Base avant | Au plus fort | Base après | Disque au plus fort |
| ------------- | ---------- | ---------- | ------------ | ---------- | ------------------- |
| Staging       | 2026-12-17 | 559 Mo     | 1 068 Mo     | 901 Mo     | 2,08 Go sur 10 Go   |
| Production    | 2026-12-17 | 212 Mo     | 721 Mo       | 553 Mo     | 1,30 Go sur 10 Go   |

Chargement à travers le tunnel en 31 secondes sur staging et 33 en production ; indexation et contrôle
en 44 secondes, puis 1 min 6 s. Ajouter une ligne à chaque passage.

## Si quelque chose se passe mal

- **Le chargement échoue ou le tunnel tombe (étape 6)** : le site lit toujours l'ancienne table.
  Rouvrir le tunnel et reprendre à l'étape 6, dont le premier fichier supprime la table incomplète.
- **Le contrôle échoue (étape 7)** : ne pas échanger. Supprimer la table
  (`DROP TABLE rga_zones_nouvelle`) et repartir de l'étape 1, le fichier exporté étant en cause.
- **« No space left on device »** : supprimer la table incomplète, le site continue sur l'ancienne.
  Agrandir le disque de la base ; ne jamais revenir à une simplification des contours pour gagner de
  la place (ADR-0060).
- **L'échange échoue (étape 9)** : la transaction est annulée, rien n'a changé. Lire le message : un
  nom d'index ou de séquence qui diffère de ceux de la migration `0026` fait échouer le renommage.
