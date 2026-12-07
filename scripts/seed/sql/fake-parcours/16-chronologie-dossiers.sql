-- =============================================================================
-- 16 - Chronologie des dossiers DN
-- =============================================================================
-- Les fichiers précédents déposent l'éligibilité avant la validation de l'AMO et ne datent
-- aucune instruction ni décision de la DDT : « Instruction éligibilité » et « Diag. » des délais
-- moyens par étape restaient vides, et les courbes d'acceptation aussi.
--
-- Chaque parcours voit ses dossiers répartis entre l'ouverture de l'éligibilité (validation de
-- l'AMO, sinon choix de l'autonomie) et aujourd'hui, ou son archivage : une tranche par dossier,
-- avec dans l'ordre création, dépôt, prise en instruction et décision selon son statut.
--
-- Joué en dernier : il réécrit les dates de tous les dossiers créés avant lui. Idempotent.
-- =============================================================================

WITH rangs AS (
  SELECT
    d.id,
    d.ds_status,
    d.submitted_at IS NOT NULL AS depose,
    COALESCE(CASE WHEN v.statut = 'logement_eligible' THEN v.validee_at END, v.choisie_at, p.created_at) AS debut,
    COALESCE(p.archived_at, NOW()) AS fin,
    ROW_NUMBER() OVER (
      PARTITION BY d.parcours_id
      ORDER BY CASE d.step WHEN 'eligibilite' THEN 1 WHEN 'diagnostic' THEN 2 WHEN 'devis' THEN 3 ELSE 4 END
    ) - 1 AS rang,
    COUNT(*) OVER (PARTITION BY d.parcours_id) AS nb
  FROM dossiers_demarches_simplifiees d
  JOIN parcours_prevention p ON p.id = d.parcours_id
  LEFT JOIN parcours_amo_validations v ON v.parcours_id = p.id
),
tranches AS (
  SELECT id, ds_status, depose, debut, rang, (fin - debut) / nb AS tranche
  FROM rangs
  WHERE fin > debut
)
UPDATE dossiers_demarches_simplifiees d
SET
  created_at = t.debut + t.tranche * (t.rang + 0.05),
  submitted_at = CASE WHEN t.depose THEN t.debut + t.tranche * (t.rang + 0.50) END,
  instructed_at = CASE
    WHEN t.depose AND t.ds_status IN ('en_instruction', 'accepte', 'refuse', 'classe_sans_suite')
      THEN t.debut + t.tranche * (t.rang + 0.60)
  END,
  processed_at = CASE
    WHEN t.depose AND t.ds_status IN ('accepte', 'refuse', 'classe_sans_suite')
      THEN t.debut + t.tranche * (t.rang + 0.70)
  END
FROM tranches t
WHERE d.id = t.id;
