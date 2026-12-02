"use client";

import { useRef } from "react";

import { SelecteurTerritoire, type TextesSelecteurTerritoire } from "./SelecteurTerritoire";

interface ChangerTerritoireProps {
  textes: {
    changer: string;
    modale_text: string;
    modale_label: string;
    territoire_placeholder: string;
    fermer: string;
  };
  selecteur: TextesSelecteurTerritoire;
  /** Outil affiché : le territoire choisi ouvre ce même outil. */
  outil?: string;
}

const ID_MODALE = "modale-territoire";

export function ChangerTerritoire({ textes, selecteur, outil }: ChangerTerritoireProps) {
  const modale = useRef<HTMLDialogElement>(null);

  // La page suivante garde la même modale dans le DOM : sans la refermer, elle resterait ouverte sur le nouveau kit.
  const fermer = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).dsfr?.(modale.current)?.modal?.conceal();
  };

  return (
    <>
      <button
        type="button"
        className="fr-btn fr-btn--tertiary-no-outline fr-icon-map-pin-2-line fr-btn--icon-left -ml-3"
        data-fr-opened="false"
        aria-controls={ID_MODALE}>
        {textes.changer}
      </button>
      <dialog ref={modale} id={ID_MODALE} className="fr-modal" aria-labelledby={`${ID_MODALE}-titre`}>
        <div className="fr-container fr-container--fluid fr-container-md">
          <div className="fr-grid-row fr-grid-row--center">
            <div className="fr-col-12 fr-col-md-8 fr-col-lg-6">
              <div className="fr-modal__body">
                <div className="fr-modal__header">
                  <button
                    type="button"
                    className="fr-btn--close fr-btn"
                    aria-controls={ID_MODALE}
                    title={textes.fermer}>
                    {textes.fermer}
                  </button>
                </div>
                <div className="fr-modal__content">
                  <h2 id={`${ID_MODALE}-titre`} className="fr-modal__title">
                    {textes.changer}
                  </h2>
                  <p>{textes.modale_text}</p>
                  <SelecteurTerritoire
                    id="territoire-modale"
                    label={textes.modale_label}
                    textes={{ ...selecteur, placeholder: textes.territoire_placeholder }}
                    compact
                    outil={outil}
                    onChoisi={fermer}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
