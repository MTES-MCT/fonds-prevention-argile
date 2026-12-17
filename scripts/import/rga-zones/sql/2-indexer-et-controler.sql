-- Index créés après le chargement : les maintenir pendant le COPY le ralentit et gonfle les WAL.
CREATE INDEX idx_rga_zones_nouvelle_geom ON rga_zones_nouvelle USING GIST (geom);
CREATE INDEX idx_rga_zones_nouvelle_alea ON rga_zones_nouvelle (alea);
ANALYZE rga_zones_nouvelle;

-- Une table vide ou abîmée ne doit pas pouvoir remplacer l'ancienne.
DO $$
DECLARE
  morceaux bigint;
  invalides bigint;
  aleas_inconnus bigint;
BEGIN
  SELECT
    count(*),
    count(*) FILTER (WHERE NOT ST_IsValid(geom) OR ST_IsEmpty(geom)),
    count(*) FILTER (WHERE alea NOT IN ('faible', 'moyen', 'fort'))
  INTO morceaux, invalides, aleas_inconnus
  FROM rga_zones_nouvelle;

  IF morceaux = 0 THEN
    RAISE EXCEPTION 'rga_zones_nouvelle est vide';
  END IF;
  IF aleas_inconnus > 0 THEN
    RAISE EXCEPTION 'rga_zones_nouvelle contient % lignes d''aléa inconnu', aleas_inconnus;
  END IF;
  IF invalides > 0 THEN
    RAISE EXCEPTION 'rga_zones_nouvelle contient % géométries invalides ou vides', invalides;
  END IF;
END $$;

SELECT alea, count(*) AS morceaux FROM rga_zones_nouvelle GROUP BY alea ORDER BY alea;
