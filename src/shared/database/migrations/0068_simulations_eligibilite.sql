CREATE TABLE "simulations_eligibilite" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"code_departement" varchar(3),
	"partenaire" varchar(50),
	"connecte" boolean DEFAULT false NOT NULL,
	"eligible" boolean NOT NULL,
	"raison" varchar(32),
	"etape_sortie" varchar(32) NOT NULL,
	"type_logement" varchar(16),
	"zone_exposition" varchar(8),
	"annee_construction" smallint,
	"niveaux" smallint,
	"etat_maison" varchar(24),
	"mitoyen" boolean,
	"indemnise" boolean,
	"demande_catnat_en_cours" boolean,
	"assure" boolean,
	"proprietaire_occupant" boolean,
	"tranche_revenu" varchar(16),
	"personnes" smallint
);
--> statement-breakpoint
CREATE INDEX "simulations_eligibilite_created_at_idx" ON "simulations_eligibilite" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "simulations_eligibilite_code_departement_idx" ON "simulations_eligibilite" USING btree ("code_departement");