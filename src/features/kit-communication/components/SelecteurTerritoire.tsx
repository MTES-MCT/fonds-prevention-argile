"use client";

import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { ChampSuggestions } from "@/shared/components/ChampSuggestions";

import { territoireNomme } from "../domain/index-territoires";
import { urlKitTerritoire, urlOutilKit } from "../domain/kit-routes";
import { libelleTerritoire, type TerritoireKit } from "../domain/territoire";
import {
  LONGUEUR_MIN_RECHERCHE,
  prechargerTerritoires,
  rechercherTerritoires,
} from "../services/recherche-territoires.service";

export interface TextesSelecteurTerritoire {
  placeholder: string;
  cta: string;
  exemples_label: string;
  exemples: { nom: string; code: string }[];
  propositions_label: string;
  recherche_en_cours: string;
  aucun_resultat: string;
  indisponible: string;
}

interface SelecteurTerritoireProps {
  id: string;
  label: string;
  textes: TextesSelecteurTerritoire;
  /** Présentation de la modale : libellé courant, ni loupe ni exemples, liste rendue dans le flux pour ne pas être rognée. */
  compact?: boolean;
  /** Loupe dans le champ ; par défaut, absente de la présentation compacte seulement. */
  loupe?: boolean;
  /** Outil affiché : le territoire choisi ouvre ce même outil plutôt que la page de son kit. */
  outil?: string;
  onChoisi?: () => void;
}

interface Propositions {
  territoires: TerritoireKit[];
  etat: "recherche" | "resultats" | "indisponible";
}

const DELAI_SAISIE_MS = 100;
const DELAI_AFFICHAGE_PARTIEL_MS = 300;
const DELAI_PRECHARGEMENT_MS = 1000;

const MESSAGES = {
  recherche: "recherche_en_cours",
  resultats: "aucun_resultat",
  indisponible: "indisponible",
} as const;

const cleTerritoire = ({ type, code }: TerritoireKit) => `${type}-${code}`;

export function SelecteurTerritoire({
  id,
  label,
  textes,
  compact = false,
  loupe = !compact,
  outil,
  onChoisi,
}: SelecteurTerritoireProps) {
  const router = useRouter();
  const [saisie, setSaisie] = useState("");
  const [propositions, setPropositions] = useState<Propositions | null>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requete = useRef<AbortController | null>(null);

  const territoires = propositions?.territoires ?? [];

  const annulerRecherche = () => {
    if (minuteur.current) clearTimeout(minuteur.current);
    requete.current?.abort();
  };

  useEffect(() => annulerRecherche, []);

  // Le référentiel se charge peu après l'affichage : la première recherche n'a pas à l'attendre.
  useEffect(() => {
    const amorce = setTimeout(prechargerTerritoires, DELAI_PRECHARGEMENT_MS);
    return () => clearTimeout(amorce);
  }, []);

  const fermer = () => {
    annulerRecherche();
    setPropositions(null);
  };

  const rechercher = (valeur: string, delai: number) => {
    annulerRecherche();
    if (valeur.trim().length < LONGUEUR_MIN_RECHERCHE) {
      fermer();
      return;
    }
    minuteur.current = setTimeout(async () => {
      const controle = new AbortController();
      requete.current = controle;
      const { departements, suite } = rechercherTerritoires(valeur);
      if (!suite) {
        setPropositions({ territoires: departements, etat: "resultats" });
        return;
      }

      // Les départements s'affichent seuls tant que le référentiel se charge ; une fois chargé, ce passage est évité.
      const attente = setTimeout(
        () => setPropositions({ territoires: departements, etat: "recherche" }),
        DELAI_AFFICHAGE_PARTIEL_MS
      );
      try {
        const complets = await suite;
        if (controle.signal.aborted) return;
        setPropositions({ territoires: complets, etat: "resultats" });
      } catch {
        if (controle.signal.aborted) return;
        setPropositions({ territoires: departements, etat: "indisponible" });
      } finally {
        clearTimeout(attente);
      }
    }, delai);
  };

  const ouvrirKit = (territoire?: TerritoireKit) => {
    onChoisi?.();
    router.push(outil ? urlOutilKit(outil, territoire) : urlKitTerritoire(territoire));
  };

  const choisir = (territoire: TerritoireKit) => {
    setSaisie(libelleTerritoire(territoire));
    fermer();
    ouvrirKit(territoire);
  };

  const valider = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (territoires.length > 0) {
      // La liste est triée par nom : le territoire que la saisie nomme n'y est pas toujours en tête.
      choisir(territoireNomme(territoires, saisie) ?? territoires[0]);
    } else if (saisie.trim().length >= LONGUEUR_MIN_RECHERCHE && !propositions) {
      rechercher(saisie, 0);
    } else if (saisie.trim() === "") {
      ouvrirKit();
    }
  };

  const message =
    propositions && (propositions.etat !== "resultats" || territoires.length === 0)
      ? textes[MESSAGES[propositions.etat]]
      : undefined;

  return (
    <form
      className={`max-w-[37rem] ${compact ? "fr-mt-3w" : "fr-mt-4w"}`}
      role="search"
      autoComplete="off"
      onSubmit={valider}>
      <label className={`fr-label ${compact ? "fr-mb-1w" : "fr-mb-2w"}`} htmlFor={id}>
        {compact ? label : <span className="fr-h5 fr-mb-0 block">{label}</span>}
      </label>
      <ChampSuggestions
        id={id}
        name="territoire"
        valeur={saisie}
        placeholder={textes.placeholder}
        suggestions={territoires.map((territoire) => ({
          cle: cleTerritoire(territoire),
          libelle: libelleTerritoire(territoire),
        }))}
        ouverte={propositions !== null}
        libelleListe={textes.propositions_label}
        message={message}
        listeEnLigne={compact}
        loupe={loupe}
        action={
          <button
            type="submit"
            className="fr-btn fr-icon-arrow-right-line fr-btn--icon-right shrink-0 whitespace-nowrap">
            {textes.cta}
          </button>
        }
        onSaisie={(valeur) => {
          setSaisie(valeur);
          rechercher(valeur, DELAI_SAISIE_MS);
        }}
        onChoix={(cle) => {
          const territoire = territoires.find((candidat) => cleTerritoire(candidat) === cle);
          if (territoire) choisir(territoire);
        }}
        onFermeture={fermer}
        onFocus={prechargerTerritoires}
      />
      {!compact && (
        <p className="fr-text--sm fr-mt-1w fr-mb-0 text-(--text-mention-grey)">
          {textes.exemples_label}{" "}
          {textes.exemples.map((exemple, index) => (
            <Fragment key={exemple.code}>
              {index > 0 && ", "}
              <button
                type="button"
                className="fr-link fr-link--sm"
                onClick={() =>
                  choisir({
                    type: "commune",
                    nom: exemple.nom,
                    code: exemple.code,
                    codesDepartement: [exemple.code.slice(0, 2)],
                  })
                }>
                {exemple.nom}
              </button>
            </Fragment>
          ))}
        </p>
      )}
    </form>
  );
}
