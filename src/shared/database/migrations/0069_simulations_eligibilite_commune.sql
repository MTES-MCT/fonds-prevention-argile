ALTER TABLE "simulations_eligibilite" ADD COLUMN "code_commune" varchar(5);--> statement-breakpoint
ALTER TABLE "simulations_eligibilite" ADD COLUMN "nom_commune" varchar(80);--> statement-breakpoint
CREATE INDEX "simulations_eligibilite_code_commune_idx" ON "simulations_eligibilite" USING btree ("code_commune");