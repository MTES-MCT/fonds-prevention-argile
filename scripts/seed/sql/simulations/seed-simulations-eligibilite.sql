-- Simulations d'éligibilité anonymes fictives (ADR-0059), pour que l'onglet « Simulations » ait de quoi montrer.
-- 6 000 lignes sur 400 jours, de plus en plus denses vers aujourd'hui, creux le week-end : toutes les périodes
-- du filtre ont des chiffres et une variation. Les dates partent de now() : rejouer l'étape les rafraîchit.
-- Ne supprime que ses propres lignes, reconnues à leur préfixe d'id : les simulations faites à la main
-- pendant une recette restent. Ne touche aucune autre table : jouable seule sur une base restaurée.
DELETE FROM simulations_eligibilite WHERE id::text LIKE '5e5e5e5e-5e5e-4e5e-8e5e-%';

-- Chaque question est tirée pour toutes les lignes, puis `sortie` désigne le premier critère qui élimine,
-- dans l'ordre du simulateur (step-flow.rules.ts) : les réponses aux questions suivantes restent NULL.
WITH tirages AS MATERIALIZED (
  SELECT n,
    random() AS r_age, random() AS r_weekend, random() AS r_dep, random() AS r_partenaire, random() AS r_connecte,
    random() AS r_type, random() AS r_zone, random() AS r_annee, random() AS r_niveaux, random() AS r_etat,
    random() AS r_mitoyen, random() AS r_indemnise, random() AS r_catnat, random() AS r_assure,
    random() AS r_proprietaire, random() AS r_tranche, random() AS r_personnes,
    random() AS r_commune, random() AS r_sans_commune
  FROM generate_series(1, 6000) AS n
),
-- Les onze départements pilotes pèsent 70 % ; le reste donne le motif « département hors expérimentation ».
departements (code, pilote, poids) AS (
  VALUES
    ('59', true, 18), ('54', true, 9), ('63', true, 8), ('24', true, 7), ('81', true, 7), ('36', true, 6),
    ('47', true, 5), ('03', true, 4), ('82', true, 3), ('32', true, 2), ('04', true, 1),
    ('75', false, 5), ('33', false, 4), ('31', false, 4), ('13', false, 3), ('69', false, 3), ('44', false, 2),
    ('45', false, 2), ('86', false, 2), ('18', false, 2), ('37', false, 1), ('2A', false, 1), ('974', false, 1)
),
departements_cumules AS (
  SELECT code, pilote,
    sum(poids) OVER (ORDER BY code)::float / sum(poids) OVER () AS seuil
  FROM departements
),
-- Quelques communes réelles par département : la préfecture pèse le plus, les petites communes ont une poignée de lignes.
communes (dep, code, nom, poids) AS (
  VALUES
    ('59', '59350', 'Lille', 30), ('59', '59512', 'Roubaix', 14), ('59', '59599', 'Tourcoing', 12),
    ('59', '59183', 'Dunkerque', 12), ('59', '59606', 'Valenciennes', 10), ('59', '59122', 'Cambrai', 8),
    ('54', '54395', 'Nancy', 30), ('54', '54329', 'Lunéville', 10), ('54', '54528', 'Toul', 8),
    ('63', '63113', 'Clermont-Ferrand', 30), ('63', '63300', 'Riom', 10), ('63', '63178', 'Issoire', 8),
    ('24', '24322', 'Périgueux', 20), ('24', '24037', 'Bergerac', 14),
    ('81', '81004', 'Albi', 20), ('81', '81065', 'Castres', 16),
    ('36', '36044', 'Châteauroux', 30), ('36', '36088', 'Issoudun', 10), ('36', '36063', 'Déols', 6),
    ('36', '36159', 'Le Poinçonnet', 3), ('36', '36005', 'Ardentes', 1),
    ('47', '47001', 'Agen', 20), ('47', '47323', 'Villeneuve-sur-Lot', 10), ('47', '47157', 'Marmande', 8),
    ('03', '03190', 'Moulins', 12), ('03', '03185', 'Montluçon', 14), ('03', '03310', 'Vichy', 12),
    ('82', '82121', 'Montauban', 1), ('32', '32013', 'Auch', 1),
    ('04', '04070', 'Digne-les-Bains', 2), ('04', '04112', 'Manosque', 3),
    ('75', '75056', 'Paris', 1), ('33', '33063', 'Bordeaux', 1), ('31', '31555', 'Toulouse', 1),
    ('13', '13055', 'Marseille', 1), ('69', '69123', 'Lyon', 1), ('44', '44109', 'Nantes', 1),
    ('45', '45234', 'Orléans', 1), ('86', '86194', 'Poitiers', 1), ('18', '18033', 'Bourges', 1),
    ('37', '37261', 'Tours', 1), ('2A', '2A004', 'Ajaccio', 1), ('974', '97411', 'Saint-Denis', 1)
),
communes_cumulees AS (
  SELECT dep, code, nom,
    sum(poids) OVER (PARTITION BY dep ORDER BY code)::float / sum(poids) OVER (PARTITION BY dep) AS seuil
  FROM communes
),
reponses AS (
  SELECT t.n,
    (now() AT TIME ZONE 'UTC') - (400 * (1 - power(t.r_age, 1.0 / 3))) * interval '1 day' AS date_brute,
    t.r_weekend,
    d.code AS code_departement,
    d.pilote,
    -- 3 % sans commune, comme les lignes enregistrées avant la colonne.
    CASE WHEN t.r_sans_commune >= 0.03 THEN c.code END AS code_commune,
    CASE WHEN t.r_sans_commune >= 0.03 THEN c.nom END AS nom_commune,
    CASE WHEN t.r_partenaire < 0.09 THEN 'maif' WHEN t.r_partenaire < 0.15 THEN 'maisons-sans-fissures' END AS partenaire,
    t.r_connecte < 0.06 AS connecte,
    CASE WHEN t.r_type < 0.12 THEN 'appartement' ELSE 'maison' END AS type_logement,
    -- L'aléa fort est plus fréquent dans les départements pilotes, choisis pour lui.
    CASE
      WHEN t.r_zone < (CASE WHEN d.pilote THEN 0.55 ELSE 0.30 END) THEN 'fort'
      WHEN t.r_zone < (CASE WHEN d.pilote THEN 0.83 ELSE 0.70 END) THEN 'moyen'
      WHEN t.r_zone < (CASE WHEN d.pilote THEN 0.95 ELSE 0.90 END) THEN 'faible'
      ELSE 'aucune'
    END AS zone_exposition,
    -- 8 % de maisons de moins de 15 ans, le reste étalé de 1900 à 2011.
    (CASE WHEN t.r_annee < 0.08 THEN 2012 + floor(t.r_annee / 0.08 * 14) ELSE 1900 + floor((t.r_annee - 0.08) / 0.92 * 112) END)::smallint
      AS annee_construction,
    (CASE WHEN t.r_niveaux < 0.38 THEN 1 WHEN t.r_niveaux < 0.84 THEN 2 WHEN t.r_niveaux < 0.96 THEN 3
          WHEN t.r_niveaux < 0.99 THEN 4 WHEN t.r_niveaux < 0.997 THEN 5 ELSE 6 END)::smallint
      AS niveaux,
    CASE
      WHEN t.r_etat < 0.35 THEN 'saine'
      WHEN t.r_etat < 0.70 THEN 'très peu endommagée'
      WHEN t.r_etat < 0.92 THEN 'endommagée'
      ELSE 'très endommagée'
    END AS etat_maison,
    t.r_mitoyen < 0.15 AS mitoyen,
    -- Une indemnisation passée n'élimine pas toujours : un tiers reste compatible avec le dispositif.
    t.r_indemnise < 0.09 AS indemnise,
    t.r_indemnise < 0.06 AS indemnisation_bloquante,
    t.r_catnat < 0.04 AS demande_catnat_en_cours,
    t.r_assure >= 0.03 AS assure,
    t.r_proprietaire >= 0.07 AS proprietaire_occupant,
    CASE
      WHEN t.r_tranche < 0.30 THEN 'très modeste'
      WHEN t.r_tranche < 0.55 THEN 'modeste'
      WHEN t.r_tranche < 0.82 THEN 'intermédiaire'
      ELSE 'supérieure'
    END AS tranche_revenu,
    (CASE
      WHEN t.r_personnes < 0.24 THEN 1 WHEN t.r_personnes < 0.58 THEN 2 WHEN t.r_personnes < 0.76 THEN 3
      WHEN t.r_personnes < 0.92 THEN 4 WHEN t.r_personnes < 0.98 THEN 5 ELSE 6
    END)::smallint AS personnes
  FROM tirages t
  CROSS JOIN LATERAL (
    SELECT c.code, c.pilote FROM departements_cumules c WHERE c.seuil > t.r_dep ORDER BY c.seuil LIMIT 1
  ) d
  LEFT JOIN LATERAL (
    SELECT cc.code, cc.nom FROM communes_cumulees cc WHERE cc.dep = d.code AND cc.seuil > t.r_commune ORDER BY cc.seuil LIMIT 1
  ) c ON true
),
verdicts AS (
  SELECT r.*,
    CASE
      WHEN r.type_logement = 'appartement' THEN 1
      WHEN NOT r.pilote THEN 2
      WHEN r.zone_exposition <> 'fort' THEN 3
      WHEN r.annee_construction > 2011 THEN 4
      WHEN r.niveaux > 3 THEN 5
      WHEN r.etat_maison = 'très endommagée' THEN 6
      WHEN r.mitoyen THEN 7
      WHEN r.indemnisation_bloquante THEN 8
      WHEN r.demande_catnat_en_cours THEN 9
      WHEN NOT r.assure THEN 10
      WHEN NOT r.proprietaire_occupant THEN 11
      WHEN r.tranche_revenu = 'supérieure' THEN 12
      ELSE 13
    END AS sortie
  FROM reponses r
)
INSERT INTO simulations_eligibilite (
  id, created_at, code_departement, code_commune, nom_commune, partenaire, connecte, eligible, raison, etape_sortie,
  type_logement, zone_exposition, annee_construction, niveaux, etat_maison, mitoyen, indemnise,
  demande_catnat_en_cours, assure, proprietaire_occupant, tranche_revenu, personnes
)
SELECT
  ('5e5e5e5e-5e5e-4e5e-8e5e-' || lpad(to_hex(v.n), 12, '0'))::uuid,
  -- Près d'une simulation du week-end sur deux est reculée de deux jours : samedi vers jeudi, dimanche vers vendredi.
  CASE WHEN extract(isodow FROM v.date_brute) >= 6 AND v.r_weekend < 0.45 THEN v.date_brute - interval '2 days' ELSE v.date_brute END,
  v.code_departement,
  v.code_commune,
  v.nom_commune,
  v.partenaire,
  v.connecte,
  v.sortie = 13,
  (ARRAY['appartement', 'departement_non_eligible', 'zone_non_forte', 'construction_recente', 'trop_de_niveaux',
    'maison_trop_endommagee', 'maison_mitoyenne', 'deja_indemnise', 'demande_catnat_en_cours', 'non_assure',
    'non_proprietaire_occupant', 'revenus_trop_eleves'])[v.sortie],
  (ARRAY['type_logement', 'adresse', 'adresse', 'caracteristiques', 'caracteristiques', 'etat_maison', 'mitoyennete',
    'indemnisation', 'catastrophes_naturelles', 'assurance', 'proprietaire', 'revenus', 'resultat'])[v.sortie],
  v.type_logement,
  -- L'adresse est demandée même à un appartement (sortie différée, ADR-0034) : département et zone sont toujours là.
  v.zone_exposition,
  CASE WHEN v.sortie >= 4 THEN v.annee_construction END,
  CASE WHEN v.sortie >= 4 THEN v.niveaux END,
  CASE WHEN v.sortie >= 6 THEN v.etat_maison END,
  CASE WHEN v.sortie >= 7 THEN v.mitoyen END,
  CASE WHEN v.sortie >= 8 THEN v.indemnise END,
  CASE WHEN v.sortie >= 9 THEN v.demande_catnat_en_cours END,
  CASE WHEN v.sortie >= 10 THEN v.assure END,
  CASE WHEN v.sortie >= 11 THEN v.proprietaire_occupant END,
  CASE WHEN v.sortie >= 12 THEN v.tranche_revenu END,
  CASE WHEN v.sortie >= 12 THEN v.personnes END
FROM verdicts v;
