import { Fragment, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import type { BlocOutil, LienBloc } from "../domain/contenu-outil";
import type { TerritoireKit } from "../domain/territoire";
import { LienOutil } from "./LienOutil";

/** Sur un territoire, seuls les liens de ses départements ; sans territoire, ou si aucun ne le concerne, tous. */
export function liensDuTerritoire(liens: LienBloc[], territoire: TerritoireKit | null): LienBloc[] {
  const codes = territoire?.codesDepartement ?? [];
  const retenus = liens.filter((lien) => !lien.departement || codes.includes(lien.departement));
  return retenus.length > 0 ? retenus : liens;
}

function Lien({ lien, territoire }: { lien: LienBloc; territoire: TerritoireKit | null }) {
  if ("outil" in lien) {
    return (
      <LienOutil outil={lien.outil} territoire={territoire}>
        {lien.label}
      </LienOutil>
    );
  }
  if (lien.href.startsWith("/")) {
    return (
      <Link className="fr-link fr-link--icon-right fr-icon-arrow-right-line" href={lien.href}>
        {lien.label}
      </Link>
    );
  }
  return (
    <a
      className="fr-link fr-link--icon-right fr-icon-external-link-line"
      href={lien.href}
      target="_blank"
      rel="noopener noreferrer"
      title={`${lien.label} – nouvelle fenêtre`}>
      {lien.label}
    </a>
  );
}

function Bloc({
  bloc,
  territoire,
  affiche,
}: {
  bloc: BlocOutil;
  territoire: TerritoireKit | null;
  affiche?: ReactNode;
}) {
  switch (bloc.type) {
    case "texte":
      return <p className={`whitespace-pre-line ${bloc.gras ? "fr-text--bold" : ""}`}>{bloc.texte}</p>;
    case "titre":
      return <h2 className="fr-h3 fr-mt-6w">{bloc.texte}</h2>;
    case "sous-titre":
      return <h3 className="fr-h5 fr-mt-4w">{bloc.texte}</h3>;
    case "liste":
      return (
        <ul>
          {bloc.elements.map((element) => (
            <li key={element}>{element}</li>
          ))}
        </ul>
      );
    case "astuce":
      return (
        <div className="fr-callout fr-icon-lightbulb-line fr-mb-4w">
          <p className="fr-callout__text whitespace-pre-line">{bloc.texte}</p>
        </div>
      );
    case "citation":
      return (
        <figure className="fr-quote fr-mb-4w">
          <blockquote>
            <p className="whitespace-pre-line">{bloc.texte}</p>
          </blockquote>
          {bloc.auteur && (
            <figcaption>
              <p className="fr-quote__author">{bloc.auteur}</p>
            </figcaption>
          )}
        </figure>
      );
    case "tableau":
      return (
        <div className="fr-table fr-table--bordered">
          <div className="fr-table__wrapper">
            <div className="fr-table__container">
              <div className="fr-table__content">
                <table>
                  <caption className="fr-sr-only">{bloc.legende}</caption>
                  <thead>
                    <tr>
                      {bloc.entetes.map((entete) => (
                        <th key={entete} scope="col">
                          {entete}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bloc.lignes.map((ligne) => (
                      <tr key={ligne.join("|")}>
                        {ligne.map((cellule, rang) => (
                          // Le DSFR interdit le retour à la ligne dans une cellule, et ignore les sauts de ligne du texte.
                          <td key={rang} className="fr-cell--multiline">
                            {cellule.split("\n").map((morceau, rangMorceau) => (
                              <Fragment key={rangMorceau}>
                                {rangMorceau > 0 && <br />}
                                {morceau}
                              </Fragment>
                            ))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      );
    case "liens":
      return (
        <ul className="fr-mb-4w">
          {liensDuTerritoire(bloc.liens, territoire).map((lien) => (
            <li key={lien.label}>
              <Lien lien={lien} territoire={territoire} />
            </li>
          ))}
        </ul>
      );
    case "image":
      return (
        // Jamais au-delà de sa taille réelle : un QR code agrandi devient flou.
        <figure className="fr-mb-4w" style={{ maxWidth: `min(30rem, ${bloc.largeur}px)` }}>
          <Image
            alt={bloc.alt}
            className="block w-full h-auto border border-(--border-default-grey)"
            height={bloc.hauteur}
            sizes="(min-width: 32rem) 30rem, 100vw"
            src={bloc.src}
            width={bloc.largeur}
          />
          {bloc.legende && <figcaption className="fr-text--sm fr-mt-1w fr-mb-0">{bloc.legende}</figcaption>}
          {bloc.telecharger && (
            <a className="fr-link fr-link--download fr-mt-1w" download href={bloc.src}>
              {bloc.telecharger}
            </a>
          )}
        </figure>
      );
    case "affiche":
      return <div className="fr-mb-6w">{affiche}</div>;
  }
}

/** Contenu rédactionnel d'un outil, avant ses messages à copier. */
export function BlocsOutil({
  blocs,
  territoire,
  affiche,
}: {
  blocs: BlocOutil[];
  territoire: TerritoireKit | null;
  /** Affiche du territoire, posée à la place du bloc « affiche ». */
  affiche?: ReactNode;
}) {
  return (
    <>
      {blocs.map((bloc, rang) => (
        <Bloc key={rang} bloc={bloc} territoire={territoire} affiche={affiche} />
      ))}
    </>
  );
}
