import { pgTable, uuid, timestamp, varchar, boolean, smallint, index } from "drizzle-orm/pg-core";

// Table sans identité (ADR-0059) : ni compte, ni adresse, ni revenu, seulement la commune et les réponses.
export const simulationsEligibilite = pgTable(
  "simulations_eligibilite",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),

    codeDepartement: varchar("code_departement", { length: 3 }),
    // Quasi-identifiant dans une petite commune : jamais restitué hors des administrateurs (ADR-0059 amendé).
    codeCommune: varchar("code_commune", { length: 5 }),
    nomCommune: varchar("nom_commune", { length: 80 }),
    partenaire: varchar("partenaire", { length: 50 }),
    connecte: boolean("connecte").notNull().default(false),

    // Verdict calculé par le serveur et figé : les règles et les plafonds changent chaque année.
    eligible: boolean("eligible").notNull(),
    raison: varchar("raison", { length: 32 }),
    etapeSortie: varchar("etape_sortie", { length: 32 }).notNull(),

    // Une colonne par réponse ; NULL quand la sortie anticipée n'a pas posé la question.
    typeLogement: varchar("type_logement", { length: 16 }),
    zoneExposition: varchar("zone_exposition", { length: 8 }),
    anneeConstruction: smallint("annee_construction"),
    niveaux: smallint("niveaux"),
    etatMaison: varchar("etat_maison", { length: 24 }),
    mitoyen: boolean("mitoyen"),
    indemnise: boolean("indemnise"),
    demandeCatnatEnCours: boolean("demande_catnat_en_cours"),
    assure: boolean("assure"),
    proprietaireOccupant: boolean("proprietaire_occupant"),
    trancheRevenu: varchar("tranche_revenu", { length: 16 }),
    personnes: smallint("personnes"),
  },
  (table) => ({
    createdAtIdx: index("simulations_eligibilite_created_at_idx").on(table.createdAt),
    codeDepartementIdx: index("simulations_eligibilite_code_departement_idx").on(table.codeDepartement),
    codeCommuneIdx: index("simulations_eligibilite_code_commune_idx").on(table.codeCommune),
  })
);

export type SimulationEligibilite = typeof simulationsEligibilite.$inferSelect;
export type NewSimulationEligibilite = typeof simulationsEligibilite.$inferInsert;
