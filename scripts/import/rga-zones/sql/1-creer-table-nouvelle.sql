-- Table chargée à côté de rga_zones : l'ancienne reste servie jusqu'à l'échange (3-echanger-tables.sql).
-- Même structure que la migration 0026, sans contrainte de plus : le schéma ne doit pas dériver.
DROP TABLE IF EXISTS rga_zones_nouvelle;

CREATE TABLE rga_zones_nouvelle (
  id serial PRIMARY KEY,
  alea text NOT NULL,
  geom geometry(MultiPolygon, 4326) NOT NULL
);
