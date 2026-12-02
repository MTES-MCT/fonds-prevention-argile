"use client";

import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";

export interface Suggestion {
  cle: string;
  libelle: string;
}

interface ChampSuggestionsProps {
  id: string;
  valeur: string;
  suggestions: Suggestion[];
  ouverte: boolean;
  /** Nom de la liste, lu par les lecteurs d'écran. */
  libelleListe: string;
  /** Ligne d'état sous les suggestions : recherche en cours, aucun résultat. */
  message?: string;
  placeholder?: string;
  name?: string;
  /** Bouton accolé au champ. */
  action?: ReactNode;
  /** Liste rendue dans le flux plutôt qu'en surimpression : une modale rognerait ce qui dépasse. */
  listeEnLigne?: boolean;
  /** Loupe dans le champ ; à retirer quand le bouton accolé suffit à dire ce que fait le champ. */
  loupe?: boolean;
  onSaisie: (valeur: string) => void;
  onChoix: (cle: string) => void;
  onFermeture: () => void;
  onFocus?: () => void;
}

const LISTE =
  "max-h-60 overflow-y-auto rounded-md border border-(--border-default-grey) bg-(--background-default-grey) py-1";
const EN_SURIMPRESSION = "absolute inset-x-0 top-[calc(100%+0.25rem)] z-[1000] [box-shadow:var(--overlap-shadow)]";
const LIGNE = "px-3 py-2";
const OPTION = `${LIGNE} cursor-pointer text-(--text-default-grey) hover:bg-(--background-contrast-grey-hover) aria-selected:bg-(--background-contrast-grey-hover)`;
// Le champ n'est plus l'enfant direct du groupe accolé : il reprend à la main son angle droit et son filet bleu.
const CHAMP_ACCOLE = "rounded-tr-none! [box-shadow:inset_0_-2px_0_0_var(--border-action-high-blue-france)]!";

/** Champ de saisie et sa liste de suggestions, sur le modèle du champ « Territoire » d'Aides-territoires. */
export function ChampSuggestions({
  id,
  valeur,
  suggestions,
  ouverte,
  libelleListe,
  message,
  placeholder,
  name,
  action,
  listeEnLigne = false,
  loupe = true,
  onSaisie,
  onChoix,
  onFermeture,
  onFocus,
}: ChampSuggestionsProps) {
  const [cleActive, setCleActive] = useState<string | null>(null);

  const idListe = `${id}-suggestions`;
  const actif = ouverte ? suggestions.findIndex(({ cle }) => cle === cleActive) : -1;
  const idActif = actif >= 0 ? `${idListe}-${actif}` : undefined;

  // La liste défile avec le clavier : l'option active reste visible.
  useEffect(() => {
    if (idActif) document.getElementById(idActif)?.scrollIntoView?.({ block: "nearest" });
  }, [idActif]);

  const activer = (rang: number) => setCleActive(suggestions[rang]?.cle ?? null);

  const naviguerAuClavier = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!ouverte) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      activer(Math.min(actif + 1, suggestions.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      activer(Math.max(actif - 1, 0));
    } else if (event.key === "Enter" && actif >= 0) {
      // Sans option active, Entrée revient au formulaire, qui décide.
      event.preventDefault();
      onChoix(suggestions[actif].cle);
    } else if (event.key === "Escape") {
      onFermeture();
    }
  };

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onFermeture();
      }}>
      <div className={action ? "fr-input-wrap fr-input-wrap--addon" : undefined}>
        <div className={`fr-input-wrap grow ${loupe ? "fr-icon-search-line" : ""}`}>
          <input
            className={`fr-input ${action ? CHAMP_ACCOLE : ""}`}
            type="text"
            id={id}
            name={name}
            role="combobox"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={ouverte}
            aria-controls={idListe}
            aria-activedescendant={idActif}
            placeholder={placeholder}
            value={valeur}
            onChange={(event) => {
              setCleActive(null);
              onSaisie(event.target.value);
            }}
            onFocus={onFocus}
            onKeyDown={naviguerAuClavier}
          />
        </div>
        {action}
      </div>
      <div
        id={idListe}
        role="listbox"
        aria-label={libelleListe}
        hidden={!ouverte}
        className={`${LISTE} ${listeEnLigne ? "fr-mt-1v" : EN_SURIMPRESSION}`}>
        {suggestions.map((suggestion, rang) => (
          <div
            key={suggestion.cle}
            id={`${idListe}-${rang}`}
            role="option"
            aria-selected={rang === actif}
            className={OPTION}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChoix(suggestion.cle)}>
            {suggestion.libelle}
          </div>
        ))}
        {message && (
          <div
            role="option"
            aria-selected="false"
            aria-disabled="true"
            className={`${LIGNE} text-(--text-mention-grey)`}>
            {message}
          </div>
        )}
      </div>
    </div>
  );
}
