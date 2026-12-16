# Vue d'ensemble de l'architecture

Carte de haut niveau du projet : features métier, code partagé, routes et modèle
de données. Pour les choix structurants et leur justification, voir
[docs/adr/](adr/README.md). Pour les conventions de code, voir `CLAUDE.md`.

---

## 1. Couches

```
src/app/        Routes Next.js (pages + Server Actions + Route Handlers API)
src/features/   Domaines métier (DDD-lite : domain / services / actions / adapters)
src/shared/     Code transverse (database, components, domain, email, config, utils)
```

Voir [ADR-0006](adr/0006-architecture-ddd-lite-par-features.md) pour le découpage
DDD-lite par feature.

---

## 2. Features métier (`src/features/`)

| Feature                | Rôle métier                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`                 | Authentification FranceConnect + ProConnect, sessions, rôles et permissions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `parcours/core`        | Domaine du parcours : étapes, statuts, value-objects, progression                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `parcours/amo`         | Sélection et validation de l'AMO (assistant maîtrise d'ouvrage)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `parcours/dossiers-ds` | Dossiers Démarches Simplifiées : création/préremplissage, sync, suivi d'état                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `simulateur`           | Simulateur RGA (exposition au retrait-gonflement des argiles, éligibilité)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `vulnerabilite-rga`    | Simulateur public de vulnérabilité RGA (`/vulnerabilite-rga`) : grille de catégorisation centralisée, points critiques / de vigilance / à vérifier, recommandations — distinct de `simulateur`, dont il ne reprend que les règles d'éligibilité, **inactif en production** ([guide](vulnerabilite/SIMULATEUR-VULNERABILITE-RGA.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `rga-map`              | Visualisation cartographique des zones RGA                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `seo`                  | Données géographiques et SEO : catastrophes naturelles (catnat), allers-vers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `backoffice`           | Espaces agents : `espace-agent` (suivi dossiers) et `administration`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `public-stats`         | Chiffres clés publics depuis le lancement (`/stats`) : cartes + évolution mensuelle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `avis`                 | Avis de satisfaction par étape et sur les deux simulateurs : note de 1 à 5 et commentaire, page `/avis` ouverte depuis les mails Brevo ([ADR-0055](adr/0055-avis-de-satisfaction-par-lien-commun.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `kit-communication`    | Kit de communication des collectivités (`/kit-de-communication`) : accueil, recherche d'un territoire dans un référentiel local (`pnpm kit:generate-territoires`), kit générique et kit par commune, département ou intercommunalité (`/territoire/[slug]`, variante pilote ou hors expérimentation), article de retour d'expérience. Un territoire éligible affiche son conseiller, sa page habitants, sa carte d'aléa, ses sécheresses classées et une affiche A4 : celle de son département si elle est livrée, sinon l'affiche générique, signée dans le navigateur du nom et des coordonnées de sa structure locale (`pnpm kit:generate-affiches`). Chaque outil a sa page, générique ou par territoire (`/outils/[outil]`), faite de blocs de texte et de messages à copier (`domain/contenu-outil.ts`, validé au chargement) : quinze sont livrées, les flyers, les visuels et le communiqué de presse mènent encore à leur fiche Notion |

Sous-modules notables :

- `parcours/dossiers-ds/` est la feature de référence pour la structure DDD-lite
  (`domain/`, `adapters/graphql` + `adapters/rest`, `services/`, `actions/`,
  `mappers/`, `utils/`).
- `seo/` porte aussi l'audit des pages (aperçus de partage et référencement) : `/audit-pages` en recette,
  `/administration/audit-pages` pour le super-administrateur.
- `backoffice/administration/` (structures et leurs habilitations AMO, Aller-vers et expert, gérées depuis
  `/administration/structures` ; agents, synchronisations, stats) vs `backoffice/espace-agent/` (dossiers/prospects de l'agent connecté, demandeurs proches, annuaire des experts).
- `seo/catnat/` (import et recherche catastrophes naturelles) et
  `seo/allers-vers/` (structures de sensibilisation et leurs territoires).
- `kit-communication/` : **qui signe l'affiche générique** (`structureQuiSigne`, `domain/structure-locale.ts`,
  règle retenue en décembre 2026). Les structures d'un territoire sont celles de son intercommunalité, à
  défaut celles du département. Ensuite :
  - **une seule** : elle signe. C'est aussi le cas là où des structures se sont réparti un département
    (Nord, Meurthe-et-Moselle) : l'intercommunalité de la commune désigne la sienne ;
  - **plusieurs** : elles se partagent les territoires. Triées par nom, celle retenue est au rang « code du
    territoire modulo leur nombre » : toujours la même pour une commune, pour que l'aperçu, le PDF et une
    réimpression ne se contredisent pas. Règle provisoire, à confirmer avec le métier : elle est juste en
    Dordogne, où deux structures couvrent chaque commune, mais elle peut désigner une structure qui ne
    couvre pas le territoire sur une page département du Nord ou de la Meurthe-et-Moselle, et dans une
    commune dont l'intercommunalité n'est rattachée à aucune structure ;
  - **aucune** : personne ne signe, le bandeau renvoie au site.

  La règle ne vaut que pour l'affiche : la page présente toujours toutes les structures, et les messages à
  copier ne sont complétés que pour une structure seule (`valeursDesChamps`).

---

## 3. Code partagé (`src/shared/`)

| Sous-dossier                                                 | Rôle                                                                              |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `database/`                                                  | Drizzle ORM : `schema/`, `repositories/`, migrations, client                      |
| `domain/`                                                    | Value-objects et types métier transverses (Step, Status, DSStatus, rôles)         |
| `components/`                                                | Composants React réutilisables (DSFR, layout, cartes, alertes)                    |
| `email/`                                                     | Templates React Email + service d'envoi (Brevo / Mailhog)                         |
| `config/`                                                    | Configuration d'environnement validée par Zod (`env.config.ts`)                   |
| `utils/`                                                     | Helpers (dates, géo, crypto, async, téléphone, parsing)                           |
| `types/`                                                     | Types TypeScript globaux (`ActionResult`, coordonnées, etc.)                      |
| `stores/`                                                    | Stores client partagés entre features (adresse choisie, ADR-0048)                 |
| `seo/`                                                       | Aperçus de partage : `construireMetadata`, rendu des images Open Graph (ADR-0058) |
| `hooks/`, `constants/`, `services/`, `adapters/`, `testing/` | Divers transverses                                                                |

---

## 4. Routes (`src/app/`)

| Groupe                  | Rôle                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `(main)`                | Site public + parcours demandeur (accueil, parcours, mon-compte et ses données de simulation, pages légales, statistiques publiques `/stats` — [ADR-0035](adr/0035-page-statistiques-publiques.md), avis de satisfaction `/avis`, audit des pages (aperçus de partage et référencement) `/audit-pages` en recette seulement, infographie de sensibilisation `/comprendre-le-rga`, kit de communication des collectivités `/kit-de-communication`) |
| `(tunnel)`              | Simulateurs d'éligibilité (`/simulateur`) et de vulnérabilité (`/vulnerabilite-rga`) : header réduit à l'aide et au menu principal — [ADR-0040](adr/0040-tunnel-simulateur-adresse-en-deux-ecrans.md)                                                                                                                                                                                                                                             |
| `(backoffice)`          | Espaces agents privés ProConnect (`espace-agent`, `administration`)                                                                                                                                                                                                                                                                                                                                                                               |
| `(embed)`               | Pages embarquées pour partenaires (iframes) — voir `docs/partners/`                                                                                                                                                                                                                                                                                                                                                                               |
| `api/auth`              | Login, callbacks et logout FranceConnect / ProConnect ; état de la session (`check`)                                                                                                                                                                                                                                                                                                                                                              |
| `api/cron`              | Jobs récurrents : sync parcours DS (`docs/parcours/FLOW-AND-SYNC.md`), import des arrêtés catnat (`docs/ops/import-catnat.md`)                                                                                                                                                                                                                                                                                                                    |
| `api/webhooks`          | Webhook entrant Brevo (suivi des emails AMO)                                                                                                                                                                                                                                                                                                                                                                                                      |
| `api/ds`                | Proxy des modèles de pièces justificatives DN (`piece-modele`, URL temporaire régénérée à chaque appel)                                                                                                                                                                                                                                                                                                                                           |
| `api/rga`, `api/health` | Requêtes spatiales RGA, healthcheck                                                                                                                                                                                                                                                                                                                                                                                                               |
| `og`                    | Images d'aperçu des liens partagés (`/og/[...image]`, 1200 × 630, table fermée de rubriques et de territoires) — [ADR-0058](adr/0058-apercus-de-partage-par-helper-commun.md)                                                                                                                                                                                                                                                                     |

Le site public porte un menu principal (`shared/components/NavigationPublique`) : prestations éligibles,
simulateur d'éligibilité, simulateur de vulnérabilité là où il est en ligne, conseiller local, collectivités. Le backoffice garde ses
deux rangées (ADR-0015). Le tunnel porte le même menu, sans les boutons de connexion (ADR-0040 amendé). Les pages de
prestations (`/travaux-eligibles/…`) y ajoutent un menu latéral par catégorie, tiré de la même liste.

Le contrôle d'accès aux routes est détaillé dans
[docs/security/RBAC-ROLES.md](security/RBAC-ROLES.md).

---

## 5. Modèle de données

Schémas Drizzle dans `src/shared/database/schema/` (un fichier par table),
repositories dans `src/shared/database/repositories/`.

### Relations clés

```
users (1) ──1:1── parcours_prevention (1) ──1:N── dossiers_demarches_simplifiees
                        │
                        ├──1:1── parcours_amo_validations ──N:1── entreprises_amo
                        │              └──1:N── amo_validation_tokens
                        ├──1:N── parcours_actions ──N:1── agents
                        ├──1:N── prospect_qualifications ──N:1── agents
                        ├──1:N── sync_run_entries ──N:1── sync_runs
                        ├──1:N── avis (un par étape, cf. ADR-0055)
                        └──N:1── vulnerabilite_simulations (pointeur nullable, cf. ADR-0032)

agents ──N:1── structures             structures ──1:0..1── entreprises_amo (habilitation AMO)
                                      structures ──1:0..1── allers_vers     (habilitation Aller-vers)
                                      structures ──1:0..1── experts         (habilitation expert, sans rôle)
                                      experts ──1:N── experts_departements  (code, réservation, expert sur place, forfaits)
                                      entreprises_amo ──1:N── entreprises_amo_communes
                                      entreprises_amo ──1:N── entreprises_amo_epci
                                      allers_vers ──1:N── allers_vers_departements
agent_permissions ──N:1── agents      allers_vers ──1:N── allers_vers_epci

catastrophes_naturelles   (référentiel CATNAT par commune INSEE)
catnat_decisions          (décisions de sécheresse par commune, refus compris — cf. ADR-0056)
rga_zones                 (géométries PostGIS, aléa RGA par zone)
```

### Tables principales

| Domaine           | Tables                                                                                                                                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parcours          | `users`, `parcours_prevention`, `dossiers_demarches_simplifiees`, `dossiers_ds_tentatives`, `parcours_actions`                                                                                                    |
| AMO               | `parcours_amo_validations`, `amo_validation_tokens`, `entreprises_amo`, `entreprises_amo_communes`, `entreprises_amo_epci`                                                                                        |
| Agents            | `agents`, `agent_permissions`, `structures`                                                                                                                                                                       |
| Allers-vers       | `allers_vers`, `allers_vers_departements`, `allers_vers_epci`, `prospect_qualifications`                                                                                                                          |
| Experts           | `experts`, `experts_departements` (habilitation de structure sans rôle, cf. ADR-0052)                                                                                                                             |
| Référentiels géo  | `catastrophes_naturelles`, `catnat_decisions`, `rga_zones` (PostGIS)                                                                                                                                              |
| Synchronisation   | `sync_runs`, `sync_run_entries`, `ds_reconciliation_observations` (constats de la réconciliation DN, cf. ADR-0027)                                                                                                |
| Vulnérabilité RGA | `vulnerabilite_simulations` (table anonyme, sans FK `users` — cf. ADR-0031). Pointeur nullable `parcours_prevention.vulnerabilite_simulation_id` vers la dernière simulation connue d'un demandeur (cf. ADR-0032) |
| Avis              | `avis` (rattaché au parcours pour une étape, anonyme pour un simulateur — cf. ADR-0055)                                                                                                                           |

> `users` (demandeur FranceConnect) et `agents` (ProConnect) sont deux tables
> distinctes : le citoyen et l'agent ne partagent pas la même identité.

> Les rôles AMO et Aller-vers d'un agent viennent de **sa structure** : une ligne
> `entreprises_amo` lui donne le rôle AMO, une ligne `allers_vers` le rôle Aller-vers, les deux
> le rôle cumulé. Contacts et territoires restent sur chaque ligne. La colonne `role` de `agents`
> ne fait foi que pour un compte plateforme (super-administrateur, administrateur, analyste,
> `resoudreRoleAgent`). Pour un membre de structure, ni elle ni `entreprise_amo_id` et
> `allers_vers_id` ne sont lues : elles ne sont écrites que pour garder le retour arrière. Voir
> [ADR-0051](adr/0051-roles-amo-aller-vers-portes-par-la-structure.md).

> Une structure a un **type** : `accompagnement` (AMO et/ou Aller-vers) ou `expert` (expertise seule).
> Son **identité** (nom, SIRET, adresse, téléphone, horaires) est portée par la structure et recopiée
> sur ses lignes d'habilitation par une seule écriture (`structuresRepository.mettreAJourIdentite`) ;
> chaque ligne garde son territoire et ses contacts. Les imports se font par rôle et rattachent par
> SIRET. Voir [ADR-0053](adr/0053-identite-portee-par-la-structure.md).

> Un agent qui quitte ses fonctions est **désactivé** (`agents.desactive_at`), pas supprimé :
> son nom doit survivre sur les actions, qualifications, archivages et dossiers créés qu'il a
> laissés. La suppression reste possible pour un agent sans aucune trace. Voir
> [ADR-0029](adr/0029-desactivation-agent-plutot-que-suppression.md).

> `prospect_qualifications.agent_id` est **nullable** et l'est réellement dans deux cas : un
> agent supprimé (`on delete set null`) et une qualification automatique issue de la simulation
> **du demandeur** — non éligible, elle archive le dossier sans qu'aucun agent n'intervienne.
> Voir [ADR-0034](adr/0034-simulation-non-eligible-demandeur.md).

> `parcours_prevention.rga_simulation_data` porte **une seule** simulation par compte : elle se
> modifie (`/mon-compte/simulation`, même écran que l'édition agent), elle ne se recrée pas.
> `/simulateur` redirige un demandeur qui en a déjà une, et le rattachement d'une simulation
> faite avant connexion passe par un **arbitrage** au lieu d'écraser. Voir
> [ADR-0036](adr/0036-simulation-unique-par-compte.md).

> `dossiers_demarches_simplifiees` est le **pointeur courant** vers le dossier DN d'une étape,
> pas l'historique des dossiers créés. La distinction entre **tentative** (brouillon prérempli,
> plusieurs possibles, jamais autoritaire) et **dossier confirmé** (déposé, unique) est posée
> par [ADR-0027](adr/0027-tentative-prefill-vs-dossier-confirme.md). Le registre
> `dossiers_ds_tentatives` conserve **définitivement** tout numéro DN connu du parcours :
> écrit dans la même transaction que le pointeur, jamais supprimé.

---

## 6. Intégrations externes

| Service                  | Usage                                                                                                    | Adapter / config                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| FranceConnect            | Identité demandeurs                                                                                      | `src/features/auth/adapters/franceconnect/`                                                  |
| ProConnect               | Identité agents, double authentification obligatoire (ADR-0047)                                          | `src/features/auth/adapters/proconnect/`                                                     |
| Démarches Simplifiées    | Dossiers (GraphQL lecture + annotations, REST préremplissage)                                            | `src/features/parcours/dossiers-ds/adapters/`                                                |
| Brevo / Mailhog          | Emails transactionnels (prod / dev)                                                                      | `src/shared/email/`                                                                          |
| Brevo Contacts           | Synchro contacts + évènements (cycle de vie)                                                             | `src/shared/email/brevo/` (voir `docs/emails/BREVO-LIFECYCLE.md`)                            |
| Matomo                   | Analytics                                                                                                | `@socialgouv/matomo-next`                                                                    |
| Géorisques / RGA         | Données risque                                                                                           | `src/features/seo/`, `scripts/import/rga-zones/`                                             |
| API Géo                  | Communes et EPCI (code, nom, départements), contours des départements (Etalab)                           | `src/shared/adapters/geo/`                                                                   |
| Géoplateforme (BAN)      | Géocodage et autocomplétion d'adresse (navigateur), localisation de la maison au contrôle DN (CRON)      | `src/shared/adapters/ban/`                                                                   |
| BDNB                     | Caractéristiques du bâtiment cliqué sur la carte, à partir de son identifiant RNB (navigateur)           | `src/shared/adapters/bdnb/`, `src/shared/services/bdnb/`                                     |
| API Carto cadastre (IGN) | Contour de la parcelle sous un point, pour retenir l'aléa le plus fort du terrain (serveur, ADR-0057)    | `src/shared/adapters/cadastre/`, `src/shared/services/rga/`                                  |
| Tuiles cartographiques   | Aléa argile en PMTiles (`static.data.gouv.fr`), fond OpenMapTiles data.gouv.fr, bâtiments RNB            | `src/features/rga-map/domain/config/rga-map.config.ts`, `public/map/style-carte-argile.json` |
| API de reporting Matomo  | Lecture des statistiques (onglets stats du back-office, `/stats`), jeton `MATOMO_API_TOKEN` côté serveur | `src/features/backoffice/administration/acquisition/adapters/matomo-api.adapter.ts`          |
| La Suite Messages (ANCT) | Widget « Contactez-nous » du site public et du tunnel, désactivé en développement                        | `src/shared/components/LaSuiteMessages/`                                                     |

> Démarches Simplifiées = `demarche.numerique.gouv.fr` (nouveau nom de
> `demarches-simplifiees.fr`, même backend). Une seule instance : les 3 URLs de
> config DS pointent vers le même domaine et le token doit être instructeur de
> chaque démarche. Voir [ADR-0011](adr/0011-instance-unique-ds-et-permissions-token.md).

Voir aussi : [FLOW-AND-SYNC.md](parcours/FLOW-AND-SYNC.md) (parcours et sync DS),
[RBAC-ROLES.md](security/RBAC-ROLES.md) (accès), [adr/](adr/README.md) (décisions).
