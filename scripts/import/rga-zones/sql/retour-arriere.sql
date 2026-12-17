-- Remet en service la table d'avant l'échange, tant que rga_zones_ancienne n'a pas été supprimée.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE rga_zones RENAME TO rga_zones_nouvelle;
ALTER SEQUENCE rga_zones_id_seq RENAME TO rga_zones_nouvelle_id_seq;
ALTER INDEX rga_zones_pkey RENAME TO rga_zones_nouvelle_pkey;
ALTER INDEX idx_rga_zones_geom RENAME TO idx_rga_zones_nouvelle_geom;
ALTER INDEX idx_rga_zones_alea RENAME TO idx_rga_zones_nouvelle_alea;

ALTER TABLE rga_zones_ancienne RENAME TO rga_zones;
ALTER SEQUENCE rga_zones_ancienne_id_seq RENAME TO rga_zones_id_seq;
ALTER INDEX rga_zones_ancienne_pkey RENAME TO rga_zones_pkey;
ALTER INDEX idx_rga_zones_ancienne_geom RENAME TO idx_rga_zones_geom;
ALTER INDEX idx_rga_zones_ancienne_alea RENAME TO idx_rga_zones_alea;

COMMIT;
