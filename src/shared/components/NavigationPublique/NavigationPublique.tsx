"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BACKOFFICE_PREFIXES } from "@/shared/components/BackofficeNavigation";

import { NAVIGATION_PUBLIQUE } from "./navigation-publique.config";

/** Menu principal du site public ; le backoffice a ses propres rangées (ADR-0015). */
export function NavigationPublique() {
  const pathname = usePathname();

  if (BACKOFFICE_PREFIXES.some((prefixe) => pathname.startsWith(prefixe))) {
    return null;
  }

  const entrees = NAVIGATION_PUBLIQUE.filter((entree) => !entree.estDisponible || entree.estDisponible());

  return (
    <nav className="fr-nav" id="navigation-publique" role="navigation" aria-label="Menu principal">
      <ul className="fr-nav__list">
        {entrees.map((entree) => {
          const active = pathname.startsWith(entree.prefixe);

          if (entree.href) {
            return (
              <li key={entree.id} className="fr-nav__item">
                <Link href={entree.href} className="fr-nav__link" aria-current={active ? "page" : undefined}>
                  {entree.label}
                </Link>
              </li>
            );
          }

          const idMenu = `menu-${entree.id}`;
          return (
            <li key={entree.id} className="fr-nav__item">
              <button
                type="button"
                className="fr-nav__btn"
                aria-expanded="false"
                aria-controls={idMenu}
                aria-current={active ? "true" : undefined}>
                {entree.label}
              </button>
              <div className="fr-collapse fr-menu" id={idMenu}>
                <ul className="fr-menu__list">
                  {entree.liens?.map((lien) => (
                    <li key={lien.href}>
                      <Link
                        href={lien.href}
                        className="fr-nav__link"
                        aria-current={pathname === lien.href ? "page" : undefined}>
                        {lien.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
