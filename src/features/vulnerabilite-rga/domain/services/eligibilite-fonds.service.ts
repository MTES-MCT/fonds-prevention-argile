import {
  checkDepartementEligible,
  checkEtatMaison,
  checkNonMitoyen,
  checkZoneForte,
} from "@/features/simulateur/domain/rules/eligibility";
import type { EtatSinistre } from "@/features/simulateur/domain/value-objects/simulation-constants";
import type {
  PartialVulnerabiliteReponses,
  ReponseAleaRga,
  ReponseEtatMaison,
} from "../types/vulnerabilite-reponses.types";

const ETAT_SINISTRE: Record<ReponseEtatMaison, EtatSinistre> = {
  saine: "saine",
  tres_peu_endommagee: "très peu endommagée",
  endommagee: "endommagée",
  tres_endommagee: "très endommagée",
};

interface ElementsEligibiliteFonds {
  codeDepartement?: string | null;
  aleaRga?: ReponseAleaRga;
  mitoyennete?: string;
  etatMaison?: string;
}

/**
 * Le logement remplit-il les critères d'éligibilité au fonds que ce simulateur connaît
 * (département, aléa fort, maison non mitoyenne, état) ? Les règles sont celles du simulateur
 * d'éligibilité, jamais recodées ici.
 */
export function remplitCriteresEligibiliteFondsDepuis({
  codeDepartement,
  aleaRga,
  mitoyennete,
  etatMaison,
}: ElementsEligibiliteFonds): boolean {
  const mitoyen = mitoyennete === undefined ? undefined : mitoyennete !== "pas_mitoyen";
  // Une simulation antérieure à la question n'a pas d'état : elle n'en est pas exclue.
  const etat = etatMaison === undefined ? undefined : ETAT_SINISTRE[etatMaison as ReponseEtatMaison];

  return (
    checkDepartementEligible(codeDepartement ?? undefined).passed &&
    checkZoneForte(aleaRga).passed &&
    checkNonMitoyen(mitoyen).passed &&
    (etat === undefined || checkEtatMaison(etat).passed)
  );
}

export function remplitCriteresEligibiliteFonds(answers: PartialVulnerabiliteReponses): boolean {
  return remplitCriteresEligibiliteFondsDepuis({
    codeDepartement: answers.adresse?.codeDepartement,
    aleaRga: answers.adresse?.aleaRga,
    mitoyennete: answers.divers?.mitoyennete,
    etatMaison: answers.maison?.etat_maison,
  });
}
