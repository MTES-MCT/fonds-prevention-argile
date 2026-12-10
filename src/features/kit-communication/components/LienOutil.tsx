import Link from "next/link";

import { quitteLeSite, urlOutilKit } from "../domain/kit-routes";
import type { TerritoireKit } from "../domain/territoire";

const LIEN = "fr-link fr-link--icon-right";

interface LienOutilProps {
  outil: string;
  territoire?: TerritoireKit | null;
  children: string;
  /** Classes du lien ; sans elles, un lien suivi d'une flèche, ou du pictogramme de sortie vers Notion. */
  className?: string;
  /** Outil de la page affichée, dans un menu. */
  courant?: boolean;
}

/** Lien vers un outil : sa page si elle est livrée, sinon sa fiche Notion, ouverte dans un nouvel onglet. */
export function LienOutil({ outil, territoire, children, className, courant }: LienOutilProps) {
  const href = urlOutilKit(outil, territoire);

  if (quitteLeSite(href)) {
    return (
      <a
        className={className ?? `${LIEN} fr-icon-external-link-line`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={`${children} – nouvelle fenêtre`}>
        {children}
      </a>
    );
  }

  return (
    <Link
      className={className ?? `${LIEN} fr-icon-arrow-right-line`}
      href={href}
      aria-current={courant ? "page" : undefined}>
      {children}
    </Link>
  );
}
