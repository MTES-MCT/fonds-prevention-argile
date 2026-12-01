"use client";

import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";

import { territoireNomme } from "../domain/index-territoires";
import { urlKitTerritoire } from "../domain/kit-routes";
import { grouperTerritoires, libelleChamp, precisionTerritoire, type TerritoireKit } from "../domain/territoire";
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
  groupes: { departements: string; autres: string };
  recherche_en_cours: string;
  aucun_resultat: string;
  indisponible: string;
}

interface SelecteurTerritoireProps {
  id: string;
  label: string;
  textes: TextesSelecteurTerritoire;
  icone?: "fleche" | "recherche";
  /** Liste rendue dans le flux plutôt qu'en surimpression : une modale rognerait ce qui dépasse. */
  listeEnLigne?: boolean;
  onChoisi?: () => void;
}

interface Propositions {
  territoires: TerritoireKit[];
  etat: "recherche" | "resultats" | "indisponible";
}

const DELAI_SAISIE_MS = 100;
const DELAI_AFFICHAGE_PARTIEL_MS = 300;
const DELAI_PRECHARGEMENT_MS = 1000;

const ICONES = {
  fleche: "fr-icon-arrow-right-line fr-btn--icon-right",
  recherche: "fr-icon-search-line fr-btn--icon-left",
};

const MESSAGES = {
  recherche: "recherche_en_cours",
  resultats: "aucun_resultat",
  indisponible: "indisponible",
} as const;

const OPTION = "fr-px-2w fr-py-3v border-b border-(--border-default-grey)";
const TITRE_GROUPE =
  "fr-text--xs fr-mb-0 fr-px-2w fr-py-1v font-bold uppercase bg-(--background-alt-grey) text-(--text-mention-grey)";

export function SelecteurTerritoire({
  id,
  label,
  textes,
  icone = "fleche",
  listeEnLigne = false,
  onChoisi,
}: SelecteurTerritoireProps) {
  const router = useRouter();
  const [saisie, setSaisie] = useState("");
  const [propositions, setPropositions] = useState<Propositions | null>(null);
  const [actif, setActif] = useState(-1);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requete = useRef<AbortController | null>(null);

  const idListe = `${id}-propositions`;
  // Les titres de groupe n'apparaissent que si la liste mêle départements et communes ou intercommunalités.
  const groupes = grouperTerritoires(propositions?.territoires ?? []);
  const territoires = groupes.flatMap((groupe) => groupe.territoires);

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
    setActif(-1);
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
      setActif(-1);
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
    router.push(urlKitTerritoire(territoire));
  };

  const choisir = (territoire: TerritoireKit) => {
    setSaisie(libelleChamp(territoire));
    fermer();
    ouvrirKit(territoire);
  };

  const valider = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (territoires.length > 0) {
      choisir(actif >= 0 ? territoires[actif] : (territoireNomme(territoires, saisie) ?? territoires[0]));
    } else if (saisie.trim().length >= LONGUEUR_MIN_RECHERCHE && !propositions) {
      rechercher(saisie, 0);
    } else if (saisie.trim() === "") {
      ouvrirKit();
    }
  };

  const naviguerAuClavier = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!propositions) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActif(Math.min(actif + 1, territoires.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActif(Math.max(actif - 1, 0));
    } else if (event.key === "Escape") {
      fermer();
    }
  };

  return (
    <form className="fr-mt-4w max-w-[37rem]" role="search" autoComplete="off" onSubmit={valider}>
      <label className="fr-label fr-mb-2w" htmlFor={id}>
        <span className="fr-h5 fr-mb-0 block">{label}</span>
      </label>
      <div
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) fermer();
        }}>
        <div className="fr-input-wrap fr-input-wrap--addon">
          <input
            className="fr-input"
            type="search"
            id={id}
            name="territoire"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={propositions !== null}
            aria-controls={idListe}
            aria-activedescendant={actif >= 0 ? `${idListe}-${actif}` : undefined}
            placeholder={textes.placeholder}
            value={saisie}
            onChange={(event) => {
              setSaisie(event.target.value);
              rechercher(event.target.value, DELAI_SAISIE_MS);
            }}
            onFocus={prechargerTerritoires}
            onKeyDown={naviguerAuClavier}
          />
          <button type="submit" className={`fr-btn ${ICONES[icone]} shrink-0 whitespace-nowrap`}>
            {textes.cta}
          </button>
        </div>
        <div
          id={idListe}
          role="listbox"
          aria-label={textes.propositions_label}
          hidden={!propositions}
          className={
            listeEnLigne
              ? "fr-mt-1v max-h-80 overflow-auto border border-(--border-default-grey)"
              : "absolute z-[1000] inset-x-0 top-full max-h-80 overflow-auto bg-(--background-default-grey) [filter:drop-shadow(var(--overlap-shadow))]"
          }>
          {groupes.map((groupe) => {
            const debut = territoires.indexOf(groupe.territoires[0]);
            const options = groupe.territoires.map((territoire, rang) => (
              <div
                key={`${territoire.type}-${territoire.code}`}
                id={`${idListe}-${debut + rang}`}
                role="option"
                aria-selected={debut + rang === actif}
                className={`${OPTION} cursor-pointer hover:bg-(--background-contrast-grey-hover) aria-selected:bg-(--background-contrast-grey-hover)`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choisir(territoire)}>
                {territoire.nom}
                <span className="block fr-text--xs fr-mb-0 text-(--text-mention-grey)">
                  {precisionTerritoire(territoire)}
                </span>
              </div>
            ));

            if (groupes.length === 1) return options;

            const idTitre = `${idListe}-${groupe.cle}`;
            return (
              <div key={groupe.cle} role="group" aria-labelledby={idTitre}>
                <p id={idTitre} className={TITRE_GROUPE}>
                  {textes.groupes[groupe.cle]}
                </p>
                {options}
              </div>
            );
          })}
          {propositions && (propositions.etat !== "resultats" || territoires.length === 0) && (
            <div
              role="option"
              aria-selected="false"
              aria-disabled="true"
              className={`${OPTION} text-(--text-mention-grey)`}>
              {textes[MESSAGES[propositions.etat]]}
            </div>
          )}
        </div>
      </div>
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
    </form>
  );
}
