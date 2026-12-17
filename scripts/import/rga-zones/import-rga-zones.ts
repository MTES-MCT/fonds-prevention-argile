/**
 * Script d'import des zones d'alea RGA dans PostGIS
 *
 * Usage:
 *   pnpm rga:import <chemin-vers-shapefile.shp>
 *
 * Prerequis:
 *   - PostgreSQL avec extension PostGIS (docker-compose up -d postgres)
 *   - Migration 0026_postgis_rga_zones.sql appliquee
 *   - ogr2ogr installe (brew install gdal / apt install gdal-bin)
 *
 * Le shapefile (Georisques 2025/2026) est en Lambert 93 (EPSG:2154) avec un champ
 * `niveau` numerique (1=Faible, 2=Moyen, 3=Fort). Le script le reprojette en WGS84, decoupe
 * chaque zone en morceaux sans deplacer aucun contour (ADR-0060), controle que rien n'est
 * perdu, puis echange la nouvelle table avec l'ancienne sans interruption.
 */

import { execSync } from "child_process";
import { existsSync } from "fs";
import path from "path";
import { rawClient } from "@/shared/database/client";

const DOSSIER_SQL = path.join(__dirname, "sql");

// Au-dela, la somme des morceaux ne redonne plus la surface de la zone : la decoupe a perdu quelque chose.
const ECART_SURFACE_MAX = 1e-9;

// Garde-fou grossier : la surface d'un polygone invalide est mal definie, l'ecart mesure est de l'ordre de 1e-6.
const ECART_REPARATION_MAX = 1e-4;

async function main() {
  const shapefilePath = process.argv[2];

  if (!shapefilePath) {
    console.error("Usage: pnpm rga:import <chemin-vers-shapefile.shp>");
    process.exit(1);
  }

  if (!existsSync(shapefilePath)) {
    console.error(`Fichier introuvable: ${shapefilePath}`);
    process.exit(1);
  }

  // Construire la chaine de connexion PostgreSQL pour ogr2ogr
  const pgConnection = buildPgConnectionString();

  console.log("=== Import des zones RGA ===");
  console.log(`Shapefile: ${shapefilePath}`);
  console.log(`Base cible: ${decrireCible(pgConnection)}`);

  // Etape 1: Importer le shapefile dans une table de travail
  // ogr2ogr cree ses propres colonnes (ogc_fid, niveau, geom)
  console.log("\n1/7 - Import du shapefile via ogr2ogr (table de travail)...");
  console.log("   (reprojection Lambert 93 -> WGS84, 121k polygones)");

  const ogr2ogrCmd = [
    "ogr2ogr",
    "-f",
    "PostgreSQL",
    `"PG:${pgConnection}"`,
    `"${shapefilePath}"`,
    "-nln",
    "rga_zones_import",
    "-nlt",
    "PROMOTE_TO_MULTI",
    "-t_srs",
    "EPSG:4326",
    "-lco",
    "GEOMETRY_NAME=geom",
    "-lco",
    "SPATIAL_INDEX=NONE",
    "-select",
    "niveau",
    "-overwrite",
    "-progress",
  ].join(" ");

  try {
    execSync(ogr2ogrCmd, { stdio: "inherit", shell: "/bin/bash" });
  } catch {
    console.error("Erreur lors de l'import ogr2ogr. Verifiez que gdal/ogr2ogr est installe.");
    console.error("Installation: brew install gdal (macOS) ou apt install gdal-bin (Linux)");
    process.exit(1);
  }

  // Un niveau inconnu range en « faible » fausserait l'eligibilite sans rien signaler.
  const [{ inconnus }] = await rawClient<{ inconnus: number }[]>`
    SELECT count(*)::int AS inconnus FROM rga_zones_import WHERE niveau IS NULL OR niveau NOT IN (1, 2, 3)
  `;
  if (inconnus > 0) {
    throw new Error(`${inconnus} zones ont un niveau inconnu (attendu : 1, 2 ou 3). Import abandonne.`);
  }

  // Etape 2: Reparer les polygones que la reprojection a rendus invalides (ST_Subdivide l'exige)
  console.log("\n2/7 - Reparation des polygones invalides...");
  const [reparation] = await rawClient.begin(async (sql) => {
    // ST_IsValid emet un avis par polygone invalide : inutile ici, on les compte.
    await sql`SET LOCAL client_min_messages = warning`;
    return sql<{ repares: number; vides: number; ecart_max: number | null }[]>`
      WITH repares AS (
        UPDATE rga_zones_import
        SET geom = ST_Multi(ST_CollectionExtract(ST_MakeValid(geom), 3))
        WHERE NOT ST_IsValid(geom)
        RETURNING ogc_fid, geom
      )
      SELECT
        count(*)::int AS repares,
        (count(*) FILTER (WHERE ST_IsEmpty(r.geom)))::int AS vides,
        max(abs(ST_Area(r.geom) - ST_Area(avant.geom)) / NULLIF(ST_Area(avant.geom), 0)) AS ecart_max
      FROM repares r
      JOIN rga_zones_import avant USING (ogc_fid)
    `;
  });
  console.log(`   ${reparation.repares} polygones repares, ecart de surface maximal : ${reparation.ecart_max}`);
  if (reparation.vides > 0 || (reparation.ecart_max ?? 0) > ECART_REPARATION_MAX) {
    throw new Error("La reparation a change la surface d'une zone au-dela du seuil. Import abandonne.");
  }

  // Etape 3: Decouper chaque zone en morceaux de 256 sommets au plus, rattaches a leur zone (ADR-0060)
  console.log("\n3/7 - Decoupe des zones en morceaux de 256 sommets au plus...");
  await rawClient`DROP TABLE IF EXISTS rga_zones_morceaux`;
  await rawClient`
    CREATE TABLE rga_zones_morceaux AS
    SELECT
      ogc_fid AS zone_id,
      CASE niveau WHEN 3 THEN 'fort' WHEN 2 THEN 'moyen' WHEN 1 THEN 'faible' END AS alea,
      ST_Multi(ST_Subdivide(geom, 256)) AS geom
    FROM rga_zones_import
  `;
  await rawClient`CREATE INDEX ON rga_zones_morceaux (zone_id)`;

  // Etape 4: Controler que la decoupe couvre exactement les zones d'origine
  console.log("\n4/7 - Controle de la couverture, zone par zone...");
  const [controle] = await rawClient<{ zones: number; sans_morceau: number; ecart_max: number | null }[]>`
    SELECT
      count(*)::int AS zones,
      (count(*) FILTER (WHERE m.surface IS NULL))::int AS sans_morceau,
      max(abs(m.surface - ST_Area(z.geom)) / NULLIF(ST_Area(z.geom), 0)) AS ecart_max
    FROM rga_zones_import z
    LEFT JOIN (
      SELECT zone_id, sum(ST_Area(geom)) AS surface FROM rga_zones_morceaux GROUP BY zone_id
    ) m ON m.zone_id = z.ogc_fid
  `;
  console.log(`   ${controle.zones} zones, ecart de surface maximal : ${controle.ecart_max}`);
  if (controle.sans_morceau > 0) {
    throw new Error(`${controle.sans_morceau} zones n'ont aucun morceau. Import abandonne, rga_zones est intacte.`);
  }
  if (controle.ecart_max === null || controle.ecart_max > ECART_SURFACE_MAX) {
    throw new Error(`Ecart de surface ${controle.ecart_max} au-dela de ${ECART_SURFACE_MAX}. Import abandonne.`);
  }

  // Etape 5: Charger la nouvelle table, a cote de celle en service
  // Tries par zone : les morceaux voisins restent voisins sur le disque.
  console.log("\n5/7 - Chargement de rga_zones_nouvelle...");
  await rawClient.file(path.join(DOSSIER_SQL, "1-creer-table-nouvelle.sql"));
  await rawClient`
    INSERT INTO rga_zones_nouvelle (alea, geom)
    SELECT alea, geom FROM rga_zones_morceaux ORDER BY zone_id
  `;
  await rawClient.file(path.join(DOSSIER_SQL, "2-indexer-et-controler.sql"));

  // Etape 6: Echanger les tables, puis nettoyer
  console.log("\n6/7 - Echange avec rga_zones et nettoyage...");
  // Le fichier ouvre sa propre transaction : postgres.js l'exige sur une connexion reservee.
  const connexion = await rawClient.reserve();
  try {
    await connexion.file(path.join(DOSSIER_SQL, "3-echanger-tables.sql"));
  } finally {
    connexion.release();
  }
  await rawClient`DROP TABLE IF EXISTS rga_zones_ancienne, rga_zones_import, rga_zones_morceaux`;
  await rawClient`ANALYZE rga_zones`;

  // Etape 7: Statistiques
  console.log("\n7/7 - Statistiques...");
  const statsResult = await rawClient`SELECT alea, COUNT(*) as count FROM rga_zones GROUP BY alea ORDER BY alea`;
  const [{ taille }] = await rawClient`SELECT pg_size_pretty(pg_total_relation_size('rga_zones')) AS taille`;

  console.log(`   ${controle.zones} zones importees, table de ${taille}`);
  for (const row of statsResult) {
    console.log(`   - ${row.alea}: ${row.count} morceaux`);
  }

  console.log("\n=== Import termine ===");
  process.exit(0);
}

// Hote et base seulement : la chaine de connexion porte le mot de passe.
function decrireCible(connexion: string): string {
  return connexion.replace(/\s*password=\S+/, "");
}

// GDAL 3.12 refuse une URL postgres:// : ogr2ogr recoit toujours la forme cle=valeur.
function depuisUrl(url: string): string {
  const { hostname, port, pathname, username, password, searchParams } = new URL(url);
  const sslmode = searchParams.get("sslmode");
  return [
    `host=${hostname}`,
    `port=${port || "5432"}`,
    `dbname=${decodeURIComponent(pathname.slice(1))}`,
    `user=${decodeURIComponent(username)}`,
    `password=${decodeURIComponent(password)}`,
    ...(sslmode ? [`sslmode=${sslmode}`] : []),
  ].join(" ");
}

function buildPgConnectionString(): string {
  // Priorite 1: Scalingo
  if (process.env.SCALINGO_POSTGRESQL_URL) {
    return depuisUrl(process.env.SCALINGO_POSTGRESQL_URL);
  }

  // Priorite 2: DATABASE_URL
  if (process.env.DATABASE_URL) {
    return depuisUrl(process.env.DATABASE_URL);
  }

  // Priorite 3: Variables individuelles
  const host = process.env.DB_HOST ?? "localhost";
  const port = process.env.DB_PORT ?? "5433";
  const user = process.env.DB_USER ?? "fonds_argile_user";
  const password = process.env.DB_PASSWORD ?? "fonds_argile_password";
  const database = process.env.DB_NAME ?? "fonds_argile";

  return `host=${host} port=${port} dbname=${database} user=${user} password=${password}`;
}

main().catch((err) => {
  console.error("Erreur fatale:", err);
  process.exit(1);
});
