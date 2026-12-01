"use client";

import { Fragment, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { KIT_ACCES_URL } from "../domain/kit-routes";

export interface TextesSelecteurTerritoire {
  placeholder: string;
  cta: string;
  exemples_label: string;
  exemples: string[];
}

interface SelecteurTerritoireProps {
  id: string;
  label: string;
  textes: TextesSelecteurTerritoire;
  /** Libellé en gros caractères, pour le haut de page. */
  misEnAvant?: boolean;
}

export function SelecteurTerritoire({ id, label, textes, misEnAvant = false }: SelecteurTerritoireProps) {
  const router = useRouter();
  const [territoire, setTerritoire] = useState("");

  // Le territoire saisi ne change pas encore la destination : les kits par territoire ne sont pas livrés.
  const accederAuKit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(KIT_ACCES_URL);
  };

  return (
    <form onSubmit={accederAuKit}>
      <label className={`fr-label font-bold ${misEnAvant ? "fr-text--lg" : ""}`} htmlFor={id}>
        {label}
      </label>
      <div className="fr-input-wrap fr-input-wrap--addon fr-mt-1w">
        <input
          className="fr-input"
          type="text"
          id={id}
          name="territoire"
          autoComplete="off"
          placeholder={textes.placeholder}
          value={territoire}
          onChange={(event) => setTerritoire(event.target.value)}
        />
        <button type="submit" className="fr-btn fr-icon-arrow-right-line fr-btn--icon-right shrink-0 whitespace-nowrap">
          {textes.cta}
        </button>
      </div>
      <p className="fr-text--sm fr-mt-1w fr-mb-0 text-(--text-mention-grey)">
        {textes.exemples_label}{" "}
        {textes.exemples.map((exemple, index) => (
          <Fragment key={exemple}>
            {index > 0 && ", "}
            <button type="button" className="fr-link fr-link--sm" onClick={() => setTerritoire(exemple)}>
              {exemple}
            </button>
          </Fragment>
        ))}
      </p>
    </form>
  );
}
