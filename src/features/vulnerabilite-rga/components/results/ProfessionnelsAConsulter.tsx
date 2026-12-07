import {
  PROFESSIONNELS_TITRE,
  PROFESSIONNELS_INTRO,
  PROFESSIONNELS_ITEMS,
  libelleProfessionnel,
} from "../../domain/value-objects/resultat-content.const";

// Texte partagé avec le PDF téléchargeable (`resultat-content.const.ts`).
export function ProfessionnelsAConsulter() {
  return (
    <section className="fr-mt-6w fr-pt-2w border-t-4 border-(--border-default-grey)">
      <h2 className="fr-h4 fr-mb-2w">{PROFESSIONNELS_TITRE}</h2>
      <p className="fr-mb-2w">{PROFESSIONNELS_INTRO}</p>
      <ul className="fr-mb-0">
        {PROFESSIONNELS_ITEMS.map((item) => (
          <li key={item.label}>{libelleProfessionnel(item)}</li>
        ))}
      </ul>
    </section>
  );
}
