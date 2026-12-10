import { NavigationPublique } from "@/shared/components/NavigationPublique";
import { LIEN_AIDE_SIMULATEUR } from "@/shared/constants/aide.constants";
import { BoutonAideMobile } from "./BoutonAideMobile";
import { HeaderMarque } from "./HeaderMarque";

const ID_MENU = "menu-modal-tunnel";
const ID_BOUTON_MENU = "menu-tunnel";

/** Header du tunnel simulateur : ni connexion ni compte, seulement l'aide et le menu principal du site. */
export function HeaderTunnel() {
  return (
    <header role="banner" className="fr-header">
      <div className="fr-header__body">
        <div className="fr-container">
          <div className="fr-header__body-row">
            <HeaderMarque
              navbar={
                <>
                  <BoutonAideMobile />
                  <button
                    data-fr-opened="false"
                    aria-controls={ID_MENU}
                    title="Menu"
                    type="button"
                    id={ID_BOUTON_MENU}
                    className="fr-btn--menu fr-btn">
                    Menu
                  </button>
                </>
              }
            />
            {/* Pas de fr-header__tools-links : le JS DSFR recopierait l'aide dans le menu mobile, où elle a déjà son bouton. */}
            <div className="fr-header__tools max-[62em]:hidden!">
              <a
                href={LIEN_AIDE_SIMULATEUR}
                className="fr-btn fr-btn--tertiary-no-outline fr-icon-question-fill fr-btn--icon-left">
                Besoin d&apos;aide ?
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="fr-header__menu fr-modal" id={ID_MENU} aria-labelledby={ID_BOUTON_MENU}>
        <div className="fr-container">
          <button aria-controls={ID_MENU} title="Fermer" type="button" className="fr-btn--close fr-btn">
            Fermer
          </button>
          <NavigationPublique />
        </div>
      </div>
    </header>
  );
}
