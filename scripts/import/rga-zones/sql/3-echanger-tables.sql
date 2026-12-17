-- Échange rga_zones et rga_zones_nouvelle en une transaction : aucune requête ne voit de table vide.
-- L'ancienne table reste sous le nom rga_zones_ancienne, pour le retour arrière (retour-arriere.sql).
BEGIN;

-- Un renommage attend la fin des lectures en cours : au-delà, mieux vaut échouer et relancer.
SET LOCAL lock_timeout = '5s';

DROP TABLE IF EXISTS rga_zones_ancienne;

ALTER TABLE rga_zones RENAME TO rga_zones_ancienne;
ALTER SEQUENCE rga_zones_id_seq RENAME TO rga_zones_ancienne_id_seq;
ALTER INDEX rga_zones_pkey RENAME TO rga_zones_ancienne_pkey;
ALTER INDEX idx_rga_zones_geom RENAME TO idx_rga_zones_ancienne_geom;
ALTER INDEX idx_rga_zones_alea RENAME TO idx_rga_zones_ancienne_alea;

ALTER TABLE rga_zones_nouvelle RENAME TO rga_zones;
ALTER SEQUENCE rga_zones_nouvelle_id_seq RENAME TO rga_zones_id_seq;
ALTER INDEX rga_zones_nouvelle_pkey RENAME TO rga_zones_pkey;
ALTER INDEX idx_rga_zones_nouvelle_geom RENAME TO idx_rga_zones_geom;
ALTER INDEX idx_rga_zones_nouvelle_alea RENAME TO idx_rga_zones_alea;

COMMIT;
