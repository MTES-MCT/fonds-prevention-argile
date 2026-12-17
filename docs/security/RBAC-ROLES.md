# RBAC — rôles, permissions et espaces

Document de référence sur le contrôle d'accès : qui peut se connecter, avec quel
fournisseur d'identité, et à quoi chaque rôle a accès.

> À lire pour toute évolution touchant aux rôles, aux gardes de route, au
> back-office ou au périmètre de données d'un agent. Voir aussi
> [ADR-0005](../adr/0005-auth-oidc-franceconnect-proconnect.md).

---

## 1. Les deux mondes d'authentification

| Population   | Fournisseur d'identité | Méthode (`authMethod`) | Rôle attribué             |
| ------------ | ---------------------- | ---------------------- | ------------------------- |
| Demandeurs   | FranceConnect          | `franceconnect`        | `PARTICULIER` (fixe)      |
| Agents/admin | ProConnect             | `proconnect`           | un des rôles agent (RBAC) |

Le `middleware.ts` aiguille selon la route demandée : `/mon-compte`,
`/mes-dossiers`, `/mes-demandes` → connexion FranceConnect ; `/administration/*`,
`/espace-agent/*` → connexion ProConnect. L'accès agent vérifie donc **deux
choses** : `checkProConnectAccess()` (bonne méthode d'auth) **et** le rôle.

> **Double authentification obligatoire (ADR-0047).** Tout agent doit se connecter avec un
> second facteur : la requête `/authorize` exige un `acr` parmi `eidas0-mfa`, `eidas1-mfa`,
> `eidas2`, `eidas3` (paramètre `claims`), et le callback refuse toute autre valeur **avant**
> d'écrire quoi que ce soit en base, sur un `id_token` dont la signature, l'émetteur,
> l'audience et le nonce ont été vérifiés. Forcé dans tous les environnements. Voir §2.2.

> `AUTH_METHODS.PASSWORD` existe encore dans les constantes mais n'est pas utilisé
> en production (fallback legacy/test). Une session de cette méthode est refusée par
> `getSession` (aucune preuve MFA). La dépendance `argon2` a été retirée : aucun code
> applicatif ne hashait de mot de passe.

> **Se connecter en agent hors production** passe donc toujours par ProConnect — en local et sur
> staging, par son **bac à sable**. Le mot de passe vit chez l'IdP, pas chez nous. Deux étages
> doivent être satisfaits : l'identité doit exister côté bac à sable, **et** une ligne `agents`
> doit porter le même email (l'app ne crée jamais d'agent à la volée). Comptes de test et
> diagnostic des échecs : voir « Se connecter en tant qu'agent en local » dans le
> [README](../../README.md).

Source : `src/middleware.ts`, `src/features/auth/domain/value-objects/constants.ts`.

---

## 2. Les rôles

Enum : `src/shared/domain/value-objects/user-role.enum.ts`.

| Rôle                   | Catégorie | Résumé                                                                 |
| ---------------------- | --------- | ---------------------------------------------------------------------- |
| `PARTICULIER`          | Demandeur | Propriétaire authentifié FranceConnect, suit son propre parcours       |
| `SUPER_ADMINISTRATEUR` | Admin     | Accès total (toutes permissions)                                       |
| `ADMINISTRATEUR`       | Admin     | Back-office complet sauf gestion des agents                            |
| `ANALYSTE`             | Agent     | Bimode : national (stats) sans département, ou suivi DDT départemental |
| `AMO`                  | Agent     | Dossiers de son entreprise AMO                                         |
| `ALLERS_VERS`          | Agent     | Prospects de son territoire (dossiers sans AMO)                        |
| `AMO_ET_ALLERS_VERS`   | Agent     | Cumul AMO + Allers-Vers (union des périmètres)                         |

Helpers : `isAgentRole`, `isAdminRole`, `isSuperAdminRole`, `isValidRole`.
Groupes : `ADMIN_ROLES` (super-admin + admin), `AGENT_ROLES` (tous sauf
`PARTICULIER`).

> **Les rôles AMO et Aller-vers viennent de la structure (ADR-0051).** Un agent est soit un compte
> **plateforme** (`SUPER_ADMINISTRATEUR`, `ADMINISTRATEUR`, `ANALYSTE`, rôle stocké sur l'agent),
> soit **membre d'une structure** : il en hérite `AMO`, `ALLERS_VERS` ou `AMO_ET_ALLERS_VERS`
> selon que la structure a une ligne `entreprises_amo`, une ligne `allers_vers`, ou les deux
> (`resoudreRoleAgent`). Une structure sans habilitation, ou un rôle de structure stocké sans
> structure, ne donne **aucun rôle** : `getCurrentUser` renvoie `null`, la connexion ProConnect est
> refusée sans écriture. Les anciennes colonnes `role` / `entreprise_amo_id` / `allers_vers_id`
> d'un membre de structure ne sont plus lues.
>
> Les structures se gèrent sur `/administration/structures` : une liste et une fiche par structure
> (identité, habilitations, agents), ouvertes à l'`ADMINISTRATEUR` et au `SUPER_ADMINISTRATEUR`
> (ADR-0053). Une structure est d'**accompagnement** (AMO et/ou Aller-vers, seule à recevoir des
> agents) ou **expert** (expertise seule, aucun rôle) ; elle naît avec sa première habilitation et ne
> s'en retrouve jamais dépourvue. Ajouter ou retirer une habilitation AMO ou Aller-vers à une structure **qui a des
> agents** change leurs droits à la requête suivante : réservé au super-administrateur, à l'écran
> comme à l'import. Gardes : `checkRoleAccess` (rôle relu en base) puis la permission de
> l'habilitation (`AMO_*`, `ALLERS_VERS_*`, `EXPERTS_WRITE`) dans chaque action, validation Zod,
> verrou exclusif sur la structure. Les noms et emails des agents ne sont renvoyés qu'au
> super-administrateur ; l'administrateur n'en reçoit que le nombre.

### 2.1 Agent désactivé — accès révoqué, historique conservé (ADR-0029)

Un agent parti n'est plus supprimé mais **désactivé** : `agents.desactive_at` non nul
(+ `desactive_par`, `desactive_raison`). Le rôle reste inchangé — **c'est la désactivation,
pas le rôle, qui coupe l'accès**. Motif : la suppression rendait anonymes « archivé par »,
« créé par », « qualifié par » et « simulation modifiée par », et échouait carrément dès que
l'agent avait qualifié un prospect. Voir
[ADR-0029](../adr/0029-desactivation-agent-plutot-que-suppression.md).

Deux points de coupure, et un seul suffit pour tout le back-office :

- **`getCurrentUser`** (`auth/services/user.service.ts`) retourne `null` si
  `agent.desactiveAt`, si l'agent n'existe plus en base, ou s'il n'a plus de rôle (structure sans
  habilitation, ADR-0051). Toutes les gardes
  (`checkProConnectAccess`, `checkAgentAccess`, `checkRoleAccess`, `checkAdminAccess`,
  `checkBackofficePermission`) passent par `checkUserAccess` → `getCurrentUser`, layouts,
  pages et Server Actions compris, et le rôle qu'elles testent est **celui de la base**.
  Conséquence voulue : **une session déjà ouverte tombe au rendu suivant**, sans attendre
  l'expiration du JWT ; le layout espace-agent renvoie vers `/connexion/agent`. Un agent
  rétrogradé perd de même ses droits à la requête suivante.
- **Les pages de connexion ne renvoient vers l'espace qu'un utilisateur que `getCurrentUser`
  accepte** (`destinationSiDejaConnecte`, rôle relu en base). Le middleware le faisait sur la
  seule foi du jeton : un agent désactivé, supprimé ou sans rôle, dont la session reste bien
  signée, bouclait entre `/connexion/agent` et l'espace jusqu'à l'expiration du cookie
  (décembre 2026). Il voit désormais la page de connexion, où ProConnect le refuse.

> **Le rôle du JWT ne fait jamais foi** (novembre 2026). Il est figé à la connexion. La gestion
> des agents (`agents.actions.ts`), les actions de démarches DN (`demarches-admin.actions.ts`)
> et la liste des AMO de l'administration (`getAllAmos`) testaient `session.role` : un
> super-admin désactivé ou rétrogradé y gardait la main jusqu'à 8 h, et `getCurrentUser`
> reprenait ce même rôle quand l'agent avait disparu de la base. Elles passent désormais par
> `checkRoleAccess` / `checkAdminAccess`, et un test méta refuse tout `session.role` dans un
> fichier `"use server"`. Le JWT ne sert plus qu'aux redirections du middleware et au choix de
> la durée de session.

- **`authenticateFromProConnect`** (`agents.repository.ts`) refuse en tête de fonction, avant
  les branches `sub` et `email` : un agent désactivé est traité comme un agent inconnu
  (`return null`), **sans aucune écriture** — ni `lastLogin`, ni rafraîchissement ProConnect.
  Un `console.warn` trace le refus avec le seul `agentId`, jamais l'email.

> `findBySub` / `findByEmail` ne filtrent **pas** les désactivés, volontairement :
> `isEmailTaken` s'en sert à la création d'agent, et masquer un désactivé ferait croire
> l'email libre avant de violer la contrainte d'unicité.

**Suppression conservée, mais gardée.** `deleteAgent` (service, donc valable pour tout
appelant) compte les traces via `countTraces` — `parcours_actions`,
`prospect_qualifications` et les trois colonnes agent de `parcours_prevention`
(`agent_permissions` exclu : configuration en cascade). Zéro trace → suppression réelle ;
au moins une → refus explicite orientant vers la désactivation. La modale d'administration
anticipe ce verdict, mais la barrière est côté service.

**Actions et périmètre** : `desactiverAgentAction` / `reactiverAgentAction` /
`getAgentTracesAction` / `getAgentListesDiffusionAction` sont réservées au
`SUPER_ADMINISTRATEUR`, et un super-admin ne peut pas se désactiver lui-même.

**Envois groupés.** Le bouton « Copier les emails » de `/administration/agents` exclut
toujours les agents désactivés, même sous le filtre « Tous ». Les listes de diffusion des
structures (`entreprises_amo.emails`, `allers_vers.emails`) vivent hors de la table `agents`
et ne sont synchronisées par rien : la désactivation y retire l'adresse explicitement, dans
la même transaction — sauf si c'est la **dernière** de la structure, auquel cas elle est
conservée et signalée (une liste vide couperait tous les mails de la structure en silence).

### 2.2 Session sans preuve de double authentification — refusée partout (ADR-0047)

L'`acr` validé au callback est écrit, signé, dans le JWT de session (`proConnectAcr`).
`getSession` (`auth/services/session.service.ts`) le contrôle par `estSessionConforme`
(`auth/domain/value-objects/session-mfa.ts`) : une session dont la méthode n'est pas
FranceConnect, ou dont le rôle est agent, sans `acr` MFA vaut **absence de session**. Toutes
les gardes — layouts, pages, `generateMetadata`, Server Actions — passent par ce point, via
`getCurrentUser` → `checkUserAccess` ou directement. Conséquence voulue : les sessions ouvertes
avant la 2FA tombent au **déploiement**, sans attendre leurs 8 h.

- Le **middleware** vérifie la signature de la session (`verifierSessionEdge`, HS256 en
  WebCrypto par `jose`, même verdict que `verifyToken`) pour écarter et effacer une session
  mal signée, expirée ou non conforme ; il n'en autorise aucune, le rôle relu en base restant
  seul juge, et ne renvoie plus une page de connexion vers l'espace (cf. § 2.1). Sans lui, une
  ancienne session bouclait entre `/connexion/agent` et l'espace agent.
  Jusqu'en décembre 2026 il se contentait de **décoder** le jeton : après une rotation de
  `JWT_SECRET`, une session signée avec l'ancien secret passait pour valide sur `/connexion`
  (renvoi vers l'espace) alors que la page la refusait (renvoi vers `/connexion`), en boucle
  pendant toute la durée de vie du cookie (24 h demandeur, 8 h agent). Elle est désormais
  effacée au premier passage.
- La **déconnexion** ProConnect lit la session signée **sans** juger sa conformité
  (`lireSessionSignee`) : une ancienne session doit pouvoir se fermer chez ProConnect.
- La MFA **ne remplace aucune autorisation** : rôle, périmètre et propriété restent vérifiés
  ensuite, inchangés.

---

## 3. Rôle → espace accessible

Deux grands espaces back-office, gardés au niveau des `layout.tsx` / `page.tsx`.

| Espace / route                                  | Rôles autorisés                                                                                                                            | Espace de repli                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `/mon-compte`, `/mes-dossiers`, `/mes-demandes` | `PARTICULIER` (FranceConnect)                                                                                                              | `/connexion`                                                                     |
| `/administration/*`                             | `SUPER_ADMINISTRATEUR`, `ADMINISTRATEUR`, `ANALYSTE`, **`AMO` / `ALLERS_VERS` / `AMO_ET_ALLERS_VERS`** (onglets stats seulement, ADR-0017) | non connecté → `/connexion/agent` ; `PARTICULIER` → écran « Accès non autorisé » |
| `/espace-agent/*`                               | `AMO`, `ALLERS_VERS`, `AMO_ET_ALLERS_VERS`, `ANALYSTE` (départemental), `SUPER_ADMINISTRATEUR`                                             | analyste national → `/administration` ; `ADMINISTRATEUR` → refus (404)           |

Redirection par défaut après connexion (selon rôle) : admins/analystes →
`/administration` ; `AMO` / `ALLERS_VERS` / `AMO_ET_ALLERS_VERS` → `/espace-agent`
(qui redirige aussitôt vers `/espace-agent/dossiers`, la page dossiers) ; particulier
→ `/mon-compte`. L'aiguillage se fait dans le callback ProConnect
(`api/auth/pc/callback`) via `getDefaultRedirect(role)` — une URL intentionnelle
sauvegardée reste prioritaire. Avant, le callback envoyait **tout** agent vers
`/administration` quel que soit son rôle.

> Un `ANALYSTE` avec au moins un département (mode « suivi DDT ») accède aussi à
> l'espace agent pour consulter les dossiers de son territoire et y ajouter des
> messages. Un `ANALYSTE` sans département (national) reste cantonné aux stats :
> la garde du layout espace-agent le renvoie vers `/administration`.

Gardes principales :

- Espace agent : `exigerAccesEspaceAgent()` **en tête de chaque page et de chaque `generateMetadata`**
  (`espace-agent/shared/services/acces-espace-agent.service.ts`). Le layout lit le même
  verdict (`evaluerAccesEspaceAgent`, mis en cache par requête) mais ne fait qu'**afficher**
  l'écran de refus : Next rend la page en parallèle du layout et sérialise son RSC dans le
  HTML même quand le layout ne rend pas `children`. Une garde de layout seule laissait ainsi
  un `ADMINISTRATEUR` (refusé par le layout, national pour les services) recevoir le détail
  complet d'un dossier dans le payload, derrière l'écran « accès non autorisé ». Un test méta
  (`espace-agent/garde-pages.test.ts`) échoue si une page oublie la garde.
- Server actions de l'espace agent : même verdict, appliqué **en première instruction** de
  chaque action exportée (`refusAccesEspaceAgent()`, ou `resolveEspaceAgentAccess()` qui s'y
  adosse désormais). Une action est un endpoint POST joignable sans passer par la page :
  sans cette garde, `calculateAgentScope` donnait à un `ADMINISTRATEUR` une portée nationale
  sur les dossiers, commentaires et qualifications. Seul appelant hors espace agent :
  `rattacherDossierDnAction` depuis les diagnostics, réservés au super-admin, qui reste admis.
  Test méta : `espace-agent/garde-actions.test.ts`.
- Administration : `src/app/(backoffice)/administration/page.tsx`
  (`checkAgentAccess` ; tout agent rend le tableau de bord depuis ADR-0017, les
  onglets sensibles restant gardés par page). Les sous-pages sensibles gardent leur
  propre garde de rôle (`isAdminRole` / `isSuperAdminRole`).
- Garde entreprise AMO : `src/app/(backoffice)/components/AmoGuard.tsx` — bloque
  un `AMO` / `AMO_ET_ALLERS_VERS` sans entreprise rattachée.
- Routes : `src/features/auth/domain/value-objects/configs/routes.config.ts`.
- Test de vulnérabilité fait **par l'agent** pour le demandeur : `enregistrerTestVulnerabiliteAgentAction` et la page
  `/espace-agent/vulnerabilite/[id]`, réservés à `AMO` / `ALLERS_VERS` / `AMO_ET_ALLERS_VERS` dans le périmètre de
  l'édition de simulation (ownership entreprise, ou territoire sans AMO). Super-administrateur, administrateur et
  analyste sont refusés : aucune nouvelle exception au read-only.
- Test de vulnérabilité du demandeur : `/mon-compte/vulnerabilite` et `getEtatMaVulnerabiliteAction` relisent
  le résultat rattaché au **parcours de la session** (`PARTICULIER` seulement, aucun identifiant accepté du client,
  [ADR-0032](../adr/0032-rattachement-simulation-vulnerabilite-compte.md)). Ils ne renvoient que des catégories, sans
  adresse ni donnée d'un autre demandeur ; tant que la feature est inactive (production,
  `isVulnerabiliteRgaActive`), la page répond 404.

### 3.1 Navigation backoffice (deux rangées, pilotées par rôle) — ADR-0015

La barre de navigation backoffice est unifiée : deux rangées empilées dont la
visibilité dépend du **rôle** (capacités), pas de l'URL. Rangée 1 = Pilotage
(`/administration`), Rangée 2 = Suivi des dossiers (`/espace-agent`). La barre ne rend
que sur les préfixes backoffice (garde de chemin, car le `Header` est partagé avec le
site public). La nav n'est qu'un affichage : la barrière reste les gardes de layout /
page / Server Actions.

> Depuis ADR-0017, la Rangée 2 n'a plus qu'un onglet **Dossiers** : l'ancienne page
> « Statistiques » de l'espace agent (scopée à l'entreprise) est supprimée, remplacée
> par les stats **nationales** de la Rangée 1 (Tableau de bord / Acquisition / Demandeurs),
> désormais ouvertes aux agents AMO / Allers-Vers.

| Rôle                     | Rangée 1 — Pilotage                                                                                                      | Rangée 2 — Dossiers |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| `SUPER_ADMINISTRATEUR`   | Tableau de bord, Acquisition, Demandeurs, Structures, Agents, Notes, Activité, Synchros, Diagnostics DN, Audit des pages | Dossiers, Experts   |
| `ADMINISTRATEUR`         | Tableau de bord, Acquisition, Demandeurs, Activité, Structures (experts en lecture)                                      | —                   |
| `ANALYSTE` national      | Tableau de bord, Acquisition, Demandeurs, Activité                                                                       | —                   |
| `ANALYSTE` départemental | Tableau de bord, Acquisition, Demandeurs, Activité                                                                       | Dossiers, Experts   |
| `AMO`                    | Tableau de bord, Acquisition, Demandeurs, Activité                                                                       | Dossiers, Experts   |
| `ALLERS_VERS`            | Tableau de bord, Acquisition, Demandeurs, Activité                                                                       | Dossiers, Experts   |
| `AMO_ET_ALLERS_VERS`     | Tableau de bord, Acquisition, Demandeurs, Activité                                                                       | Dossiers, Experts   |

- Quatre onglets réservés au super-administrateur (Notes, Synchros, Diagnostics DN, Audit des pages) sont rangés
  dans un menu déroulant « Outils », absent pour les autres rôles (ADR-0015 amendé) ; « Agents » reste à plat. Simple rangement :
  l'accès reste gardé par chaque page.
- `canAccessAdministration` = `SUPER_ADMINISTRATEUR` / `ADMINISTRATEUR` / `ANALYSTE` /
  **`AMO` / `ALLERS_VERS` / `AMO_ET_ALLERS_VERS`** (ADR-0017). Le filtrage par onglet de
  la rangée 1 reste celui de `ADMIN_NAV_TABS.minRoles` : les AMO/AV n'y voient que les
  quatre onglets stats (Tableau de bord, Acquisition, Demandeurs, Activité, ouvert comme
  Acquisition depuis #315), les onglets sensibles restant masqués.
- **Audit des pages** (`/administration/audit-pages`, ADR-0058) est réservé au `SUPER_ADMINISTRATEUR` : la page teste
  le rôle relu en base (`isSuperAdminRole`) avant de rendre l'outil. Aucune action serveur, aucune donnée protégée :
  le navigateur relit des pages publiques **sans cookies** (`credentials: "omit"`), donc comme un visiteur anonyme,
  et n'accepte que les chemins de sa liste.
- **Satisfaction** (`/administration/satisfaction`, ADR-0055) est ouverte à tout agent (`checkAgentAccess`) pour ses
  agrégats : réponses et notes par sujet. Les **commentaires** des demandeurs, texte libre, ne sont chargés et
  rendus que pour l'`ADMINISTRATEUR` et le `SUPER_ADMINISTRATEUR` ; la page est rendue côté serveur, sans action.
- **Simulations** (`/administration/simulations`, ADR-0059) est ouverte à tout agent (`checkAgentAccess`), comme les
  onglets stats : agrégats sans donnée nominative, lus par `getSimulationsEligibiliteStatsAction` sous `STATS_READ`,
  filtres validés par Zod. Le **détail par commune** (`getSimulationsParCommuneAction`) est réservé à l'`ADMINISTRATEUR`
  et au `SUPER_ADMINISTRATEUR` par `checkRoleAccess` : dans une petite commune, une ligne peut ne décrire qu'un foyer.
  La page ne passe le tableau qu'à ces deux rôles, la barrière restant l'action. L'écriture de cette table est une action **publique** (`enregistrerSimulationAnonymeAction`),
  appelée par le simulateur sans compte : charge validée par un schéma strict, verdict recalculé par le serveur,
  plafond d'appels par adresse, et rien n'est renvoyé à l'appelant.
- Un onglet peut en outre être masqué par **disponibilité de la feature**
  (`ADMIN_NAV_TABS.estDisponible`), indépendamment du rôle. Seul cas aujourd'hui :
  **Vulnérabilité** (`/administration/vulnerabilite`, agrégats anonymes, ouvert à tous les
  rôles ci-dessus au même titre que les quatre onglets stats) — masqué et en 404 en
  production, la feature n'y étant pas déployée. Voir
  [le guide du simulateur](../vulnerabilite/SIMULATEUR-VULNERABILITE-RGA.md) et l'amendement
  d'[ADR-0030](../adr/0030-simulateur-vulnerabilite-rga.md).
- `canAccessEspaceAgent` = `SUPER_ADMINISTRATEUR` / `AMO` / `ALLERS_VERS` /
  `AMO_ET_ALLERS_VERS`, **ou** `ANALYSTE` avec au moins un département. Aligné sur la
  garde du layout espace-agent. Les deux booléens sont calculés côté serveur et exposés
  via `/api/auth/check` (le statut départemental d'un analyste vit en base, pas dans le
  rôle).

---

## 4. Permissions fines et onglets

Le détail des permissions par rôle est dans la matrice
`src/features/auth/permissions/domain/value-objects/rbac-permissions.ts`
(`ROLE_PERMISSIONS`, `TAB_PERMISSIONS`). Vérifications :

- `checkBackofficePermission(permission)` — une permission précise (ex.
  `AMO_WRITE`, `STATS_READ`).
- `checkTabAccess(tabKey)` / `canAccessTab(role, tabKey)` — accès à un onglet
  back-office (logique OR : au moins une permission requise par l'onglet).

Service : `src/features/auth/permissions/services/permissions.service.ts` et
`rbac.service.ts`.

Repères de permissions par rôle :

- **SUPER_ADMINISTRATEUR** : toutes en lecture ; en écriture, seulement les commentaires/actions
  de suivi sur un dossier (portée nationale, propres commentaires modifiables/supprimables) —
  voir [§6.1.2](#612-commentairesactions-ouverts-au-super-admin-deuxième-exception-au-read-only).
  Le reste de l'espace agent reste en lecture seule (`assertNotSuperAdminReadOnly`), à
  l'exception de la ré-ouverture d'une demande refusée ([§6.1](#61-ré-ouverture-dune-demande-refusée-garde-élargie)).
- **ADMINISTRATEUR** : stats, users, structures AMO et Aller-vers (R/W/import/delete — l'import
  ne supprime rien, cf. [import-structures](../ops/import-structures.md)), étapes (éligibilité/diagnostic/devis/factures en lecture),
  commentaires (lecture globale). Pas la gestion des agents. La matrice lui donne aussi
  `ELIGIBILITE_WRITE`, que rien ne lit : elle reste sans effet, l'éligibilité se gérant dans
  l'espace agent, qui lui est fermé.
- **ANALYSTE** : lecture stats (national ou départemental, voir §5). En mode
  départemental (suivi DDT), peut aussi ajouter/éditer ses propres messages
  (`COMMENTAIRES_*`) sur les dossiers de son territoire, et **lire** le détail d'une
  demande d'accompagnement (« vérifier l'éligibilité ») de son territoire en
  **lecture seule** — `getDemandeDetail` ouvre cette lecture via
  `verifyProspectTerritoryAccess` (comme le détail dossier), hors territoire = 404.
  Ne gère pas l'éligibilité (`ELIGIBILITE_WRITE`) et ne crée pas de dossier
  (`DOSSIERS_CREATE`). La gestion d'éligibilité (`accepterAccompagnement` /
  `refuserDemandeNonEligible`) est en outre gardée par `verifyAmoOwnership` :
  l'analyste n'étant jamais propriétaire AMO de la demande, l'action échoue côté
  serveur (« Accès réservé aux AMO »). Le composant UI peut s'afficher mais reste
  inerte pour lui — la garde est au niveau de l'action, pas par masquage. Voir
  [ADR-0014](../adr/0014-perimetre-donnees-role-analyste.md).
- **AMO** : dossiers AMO (lecture + stats), création de dossier, commentaires
  (création + édition/suppression des siens). **+ stats NATIONALES** (`STATS_READ`,
  `USERS_STATS_READ`) : Tableau de bord, Acquisition, Demandeurs et Activité agrégés à l'échelle
  nationale (ADR-0017) — jamais la liste nominative (`USERS_READ`/`USERS_DETAIL_READ`).
- **ALLERS_VERS** : prospects (vue + détail + stats), création de dossier,
  commentaires. **+ stats NATIONALES** (idem AMO, ADR-0017).
- **AMO_ET_ALLERS_VERS** : union AMO + Allers-Vers, **+ stats NATIONALES** (idem).

> **Scope stats ≠ scope dossiers (ADR-0017).** L'ouverture des stats aux agents ne
> touche PAS leur périmètre de dossiers (toujours territorial / par entreprise). Un
> **scope stats** national dédié (`getStatsScopeFilters`) est utilisé par les surfaces
> statistiques ; il ne renvoie jamais de filtre par entreprise. La page Demandeurs leur
> sert une **projection anonymisée** (`toStatsProjection`) : ni nom/prénom, ni email/tél,
> ni adresse/coordonnées, ni token AMO, ni identifiants DS.

---

## 5. Périmètre de données (scope) par rôle

Au-delà du « peut accéder à la page », un agent ne voit qu'un sous-ensemble des
données. Calculé dans
`src/features/auth/permissions/services/agent-scope.service.ts`.

| Rôle                | Voit tout | Par entreprise AMO | Dossiers sans AMO | Périmètre                                       |
| ------------------- | --------- | ------------------ | ----------------- | ----------------------------------------------- |
| SUPER_ADMIN / ADMIN | oui       | oui                | oui               | national                                        |
| AMO                 | non       | oui                | non               | son entreprise AMO                              |
| ALLERS_VERS         | non       | non                | oui               | ses départements / EPCI                         |
| AMO_ET_ALLERS_VERS  | non       | oui                | oui               | union entreprise AMO + territoire AV            |
| ANALYSTE            | non       | non                | non               | national (stats) si aucun dept, sinon ses depts |

> « Son entreprise AMO » et « son territoire » sont la ligne AMO et la ligne Aller-vers **de sa
> structure** (ADR-0051) : un agent ne choisit plus ses rattachements un à un.

> La colonne « Périmètre » décrit le scope **dossiers**. Le scope **stats** est
> distinct (ADR-0017) : national pour AMO / ALLERS_VERS / AMO_ET_ALLERS_VERS et
> l'analyste national, territorial pour l'analyste départemental. Voir §4.

> **Le listing ne filtre que par territoire, et « aucun territoire » ne vaut plus « tout ».**
> `getParcoursByTerritoire` reçoit un périmètre explicite (`perimetreListing` :
> `national` / `territoire` / `aucun`) et refuse par défaut. Avant, des listes vides
> signifiaient « pas de filtre » : un AMO sans entreprise — ou rattaché à une entreprise sans
> territoire — gardait `canViewDossiersByEntreprise` et recevait **toute la base**, PII
> comprises. Un AMO / `AMO_ET_ALLERS_VERS` sans entreprise est en outre refusé à l'entrée de
> l'espace agent (`amo_non_configure`), en plus de l'écran d'`AmoGuard`.

Distinctions clés :

- **ANALYSTE bimode (stats vs dossiers)** : sans département affecté, l'`ANALYSTE`
  est national mais ne voit que les **statistiques** — aucun dossier individuel
  (`canViewAllDossiers = false`, la garde du layout espace-agent le renvoie vers
  `/administration`). Avec un ou plusieurs départements (mode « suivi DDT »), il
  accède aux **dossiers de ces territoires** et peut y ajouter des messages.
  C'est `canViewAllDossiers` (réservé aux admins) — et non `isNational` (stats) —
  qui ouvre le détail d'un dossier hors territoire.
- **Données individuelles scopées, agrégats nationaux ouverts** : pour l'analyste
  départemental, les **données individuelles** sont strictement territoriales —
  dossiers (listing + détail), demandeurs (`getUsersWithParcours` filtré par
  département), compteur de dossiers. En revanche, les **compteurs agrégés
  nationaux** du Tableau de bord **et de l'Acquisition** `/administration` (visiteurs,
  simulations, comptes créés, funnels…) restent consultables : ce sont des agrégats
  non nominatifs et le pilotage national fait partie du rôle. Décision assumée, voir
  [ADR-0014](../adr/0014-perimetre-donnees-role-analyste.md) (Acquisition réaligné en
  national, [ADR-0015](../adr/0015-navigation-backoffice-unifiee.md) — la vue
  départementale forcée a été retirée ; le territorial vit dans l'onglet Dossiers).
- **ALLERS_VERS vs AMO_ET_ALLERS_VERS** : l'allers-vers seul ne voit que les
  dossiers sans AMO de son territoire ; la version fusionnée cumule aussi les
  dossiers de son entreprise AMO. La version fusionnée requiert une entreprise AMO
  ET un identifiant allers-vers.

---

## 6. Cohérence listing ↔ détail (résolution territoriale)

> **Règle** : le contrôle d'accès au **détail** d'un dossier/prospect doit
> s'aligner exactement sur la **visibilité du listing**. Un dossier visible dans
> la liste d'un agent doit être ouvrable par cet agent — et inversement. Toute
> divergence produit un « visible en liste mais 404 au détail » (ou l'inverse,
> une fuite).

Un parcours a **deux sources de localisation** : la simulation du demandeur
(`rgaSimulationData`) et celle saisie par l'agent (`rgaSimulationDataAgent`, ex.
flux _av-add-dossier_). Deux conventions de résolution coexistent :

- **USER-first** (`getDemandeurFirstSimulation` = `rgaSimulationData ?? rgaSimulationDataAgent`) :
  utilisée pour le **filtrage territorial** (listing) et le **contrôle d'accès**.
- **AGENT-first** (`getEffectiveRGAData` = `rgaSimulationDataAgent ?? rgaSimulationData`) :
  réservée à l'**affichage** du détail (l'adresse BAN-stricte de l'agent prime)
  et aux **stats de référence**.

Le prédicat unique de territorialité est
`matchesTerritoire(getDemandeurFirstSimulation(parcours), departements, epcis)`
(union département ∪ EPCI), partagé par le listing
(`parcoursPreventionRepository.getParcoursByTerritoire`) et par le contrôle
d'accès (`verifyProspectTerritoryAccess`).

### Permalien parcours sur le détail dossier (ADR-0025)

`/espace-agent/dossiers/[id]` accepte **deux formes d'identifiant** : l'id de validation
AMO (cas normal, lien interne) et, en repli, un **id de parcours** — le permalien utilisé
par les systèmes externes qui ne peuvent pas être mis à jour après coup (annotations DN,
attributs Brevo). Quand le segment n'est pas une validation consultable, la page appelle
`resolveEspaceAgentPath(parcoursId)` et **redirige** vers la cible réelle (dossier, demande
ou prospect), résolue au clic.

Impact RBAC : **aucun élargissement**. La résolution ne renvoie qu'un chemin, jamais une
donnée de dossier ; l'autorisation reste intégralement portée par la page cible
(`getDossierDetail` / `getProspectDetail` → `verifyProspectTerritoryAccess`). Un agent hors
territoire suivant un permalien est donc redirigé puis refusé, exactement comme s'il avait
tapé l'URL du dossier. Seul effet de bord assumé : un agent authentifié peut distinguer
« cet uuid est un parcours » (redirection) de « uuid inconnu » (404).

### Bug corrigé (novembre 2026) — dossiers invisibles dans les départements 01 à 09

**Symptôme** : un dossier suivi par Soliha 03 avait disparu de sa liste et répondait « pas dans
votre territoire » au détail, alors que le tableau la désignait comme responsable. Ne le retrouvant
plus, l'AMO a recréé le dossier et le demandeur s'est retrouvé avec deux comptes (ADR-0050).

**Cause** : les simulations de 2025 stockent le département en nombre (`3`), et
`matchesTerritoire` comparait `String(3)` à « 03 ». Le prédicat étant partagé, listing, détail,
ré-ouverture et périmètre statistique de l'analyste échouaient ensemble. **Correctif** : les deux
côtés sont comparés au format officiel (`toOfficialCodeDepartement`), et `pnpm fix:codes-geo`
remet les données existantes au format. Aucun élargissement : un dossier n'entre que dans le
territoire auquel il appartenait déjà. Mesuré en production le 2 novembre 2026 : 11 dossiers actifs
concernés (6 dans le 03, 5 dans le 04), issus de simulations faites entre novembre 2025 et janvier 2026.

### Bug corrigé (juin 2026) — 404 sur les dossiers sans AMO

**Symptôme** : des dossiers « en attente d'AV » / « en formulaire d'éligibilité »
visibles dans le listing renvoyaient un **404** à l'ouverture, y compris pour un
`SUPER_ADMINISTRATEUR` (accès national).

**Cause principale (statut `SANS_AMO`)** : ces dossiers sont des parcours **sans
accompagnement AMO** — la validation a le statut `SANS_AMO` (responsable =
Aller-vers territorial) tout en progressant dans le parcours (éligibilité,
diagnostic…). Le routing les envoie vers `/espace-agent/dossiers/[validationId]`,
mais `STATUTS_CONSULTABLES` n'incluait que SUIVIS + REFUSES, **pas `SANS_AMO`** :
`getDossierDetail` retournait « non consultable » → `notFound()` → 404 pour tout
le monde (super-admin compris, car le filtre statut s'applique avant tout contrôle
de rôle). **Correctif** : `SANS_AMO` ajouté à `STATUTS_CONSULTABLES`
(`amo-dossiers.types.ts`). À noter : une validation `SANS_AMO` a `valideeAt = null`
(`suiviDepuis` est donc nullable).

**Cause secondaire (résolution territoriale, agents scoppés)** : indépendamment du
statut, `verifyProspectTerritoryAccess` résolvait la localisation en **AGENT-first**
(`getEffectiveRGAData`) alors que le listing filtre en **USER-first**. Quand les
deux simulations divergeaient sur le département/EPCI, un agent scoppé (AMO / AV /
hybride) voyait le dossier en liste mais était rejeté au détail. **Correctif** :
`verifyProspectTerritoryAccess` utilise désormais le même prédicat
`matchesTerritoire(getDemandeurFirstSimulation(...))` que le listing ; un agent sans
périmètre territorial (non-national) est refusé, comme dans le listing. Un rôle
national (`scope.isNational`) court-circuite ce contrôle et n'était donc pas
concerné par cette cause secondaire.

---

### Demandeur déjà connu à la création d'un dossier (ADR-0050)

`verifierEmailDemandeurAction` et `createDossierAllerVersAction` refusent un email qui a déjà un
compte ou une invitation, et alertent sur un logement déjà connu. Mêmes gardes que la création
(`refusAccesEspaceAgent`, `DOSSIERS_CREATE`). **Aucun élargissement** : le lien vers le dossier
existant n'est donné que s'il passe `verifyProspectTerritoryAccess`. Effet de bord assumé : un agent
apprend qu'un email a déjà un compte, même hors de son périmètre, sans rien voir du dossier.

### Responsable d'un dossier Aller-vers : l'Aller-vers retenu, pas tout le département

Agir au titre du responsable (onglet « Mes dossiers », qualification, archivage, arrêt — tout ce
qui passe par `assertCanActAsResponsable`) est réservé, pour un dossier sans AMO, aux Aller-vers
**retenus pour le territoire du logement** : ceux de son EPCI, à défaut ceux de son département
(`findByEpciWithDepartementFallback`, la règle qui nomme le responsable). Plusieurs Aller-vers
retenus à égalité peuvent tous agir (`Responsable.allersVersIds`).

> **Bug corrigé (novembre 2026).** `canActAsResponsable` laissait agir tout Aller-vers qui
> **déclarait le département** du dossier. Or dans les départements découpés par EPCI (54, 59),
> chaque Aller-vers déclare aussi le département : Alohé (Grand Nancy) voyait dans « Mes dossiers »
> et pouvait qualifier ou archiver les dossiers relevant de Soliha 54, et inversement. L'onglet
> « Tous les dossiers » reste la vue du territoire (départements ∪ EPCI), en lecture.

> **Page prospect (décembre 2026).** « Archiver » et « Désarchiver » n'y sont affichés qu'à l'agent qui
> passe cette garde (`peutAgirCommeResponsable`, calculé par `assertCanActAsResponsable` dans
> `getProspectDetail`) ; les autres lisent, sur un prospect archivé, que seule la structure
> responsable peut le désarchiver. Masquage de confort : la barrière reste la server action.

## 6.1 Ré-ouverture d'une demande refusée (garde élargie)

L'action « Ré-ouvrir la demande » (demande refusée par l'AMO → `en_attente`, cf.
[ADR-0016](../adr/0016-reouverture-demande-refusee.md)) utilise une garde **volontairement
plus large** que la visibilité standard : `canReopenRefusedDemande` autorise le **super-admin**
(national, exception assumée au read-only), l'**AMO de l'entreprise rattachée** et l'**Aller-vers
couvrant le territoire** — y compris quand la demande porte une AMO (cas où `canAccessDossier`
refuserait normalement l'AV). `ANALYSTE` et `ADMINISTRATEUR` sont exclus. Garde
(`reouvrirDemandeAction`) = rôle habilité **+** `canReopenRefusedDemande(scope, …)` ; l'audit
QUI/QUAND est écrit dans `parcours_actions` (type `dossier_reouvert`).

### 6.1.0 Qualification d'un Aller-vers valant validation AMO (ADR-0038)

Là où l'aller-vers **est** l'AMO du territoire, sa qualification « éligible » écrit
directement `logement_eligible` sans repasser par le lien email de validation. La garde
s'ajoute à celle de la qualification (rôle, structure, responsable du dossier) et exige
**trois** conditions cumulatives : département reconnaissant le cumul, agent portant la
casquette AMO **par son rôle** (`AMO` / `AMO_ET_ALLERS_VERS`), et entreprise de l'agent
parmi les AMO proposées pour le territoire. L'entreprise rattachée est celle de l'agent, issue du contexte serveur.

> **AMO désignée par l'agent (ADR-0042).** Quand plusieurs AMO couvrent le territoire, l'agent
> choisit celle à solliciter (`entrepriseAmoIdChoisie`, uuid validé par Zod). Le choix n'élargit
> rien : il doit figurer parmi les AMO proposées pour le territoire du dossier, revérifié côté
> service, et il passe après les gardes de qualification. Le rattachement super-admin, lui, est
> refusé dans ce cas plutôt que de choisir à la place du demandeur.

> La seule présence d'un `entreprise_amo_id` en base **ne suffit pas** : sans le contrôle de
> rôle, un `ALLERS_VERS` rattaché à une entreprise validerait au nom d'une AMO qui n'a rien
> dit. À l'inverse, un agent hybride hors de son territoire retombe sur la sollicitation
> normale de l'AMO — jamais sur un refus muet.

Même écran, garde voisine : la **décision d'accompagnement** en département à AMO facultatif
(`accompagnement_souhaite`) n'écrase jamais un choix déjà exprimé — l'écriture est un
`onConflictDoNothing` — et refuse sur un dossier archivé.

### 6.1.1 Arrêt de l'accompagnement (garde stricte, à l'inverse)

L'action « Ne plus accompagner » ([ADR-0018](../adr/0018-arret-accompagnement-amo.md))
utilise au contraire la garde **standard** `assertCanActAsResponsable` : seul l'**AMO
responsable courant** du dossier peut arrêter son propre accompagnement (`ROLES_ARRET_ACCOMPAGNEMENT`
= `AMO`, `AMO_ET_ALLERS_VERS`). `ALLERS_VERS`, `ANALYSTE`, `ADMINISTRATEUR` et le
super-admin en lecture seule sont **exclus** — contrairement à la ré-ouverture, aucun
élargissement n'est justifié ici. Même garde pour le refus d'une demande d'arrêt.

> Effet de bord : le détachement pose `entreprise_amo_id = NULL`, donc l'AMO **perd
> l'accès** au dossier juste après son action (`canAccessDossier` refuse un dossier sans
> entreprise) et l'aller-vers du territoire en devient responsable.

> **Pas d'autonomie en AMO obligatoire (septembre 2026).** À la garde de rôle s'ajoute une
> garde **territoriale** : `arreterAccompagnementAction` refuse dans un département où l'AMO
> est obligatoire, la sortie de l'AMO y étant l'archivage. Même prédicat
> (`peutPasserEnAutonomie`) que l'annulation côté demandeur, dont la version précédente se
> sautait quand seule la simulation agent portait la commune. Voir
> [ADR-0037](../adr/0037-pas-d-autonomie-en-amo-obligatoire.md).

> **L'obligation d'AMO ne se déduit plus du cumul aller-vers/AMO (septembre 2026).** Les deux
> règles départementales sont devenues indépendantes : `peutPasserEnAutonomie` lit
> `estAmoObligatoire` seul, si bien qu'un département où l'aller-vers est aussi l'AMO **sans
> l'imposer** (le Gers) conserve le droit à l'autonomie. Voir
> [ADR-0038](../adr/0038-qualification-aller-vers-pivot-accompagnement.md).

> **Le refus d'accompagnement emprunte les mêmes gardes quand il mène à l'autonomie
> (septembre 2026).** `refuserAccompagnementEligible` détache l'AMO — au lieu d'archiver — quand
> l'AMO retient la raison « le demandeur souhaite poursuivre sans accompagnement ». Ce chemin
> revérifie donc `peutPasserEnAutonomie` **et** `estDossierChezLaDdt`, sinon il serait une porte
> dérobée à « Ne plus accompagner ». Sa garde de rôle reste la sienne (`verifyAmoOwnership` +
> `assertNotSuperAdminReadOnly`), et non `assertCanActAsResponsable` : c'est une réponse à une
> demande, pas une action sur un dossier suivi. La sous-liste est masquée là où l'AMO est imposé,
> la barrière restant la server action. Voir
> [ADR-0022](../adr/0022-refus-accompagnement-demandeur-eligible.md).

> **Gel entre dépôt et décision DDT (septembre 2026).** À la garde de rôle s'ajoute une garde
> d'**état** : `arreterAccompagnementAction` refuse tant que le formulaire d'éligibilité est
> déposé sans décision rendue (`estDossierChezLaDdt`), y compris pour l'AMO responsable. Même
> gel côté demandeur pour l'annulation et pour la demande d'accompagnement après autonomie.
> Le **refus** d'une demande d'arrêt n'est pas gelé. Voir §2.7.1 de
> [FLOW-AND-SYNC.md](../parcours/FLOW-AND-SYNC.md) et l'amendement d'[ADR-0018](../adr/0018-arret-accompagnement-amo.md).

Côté demandeur, l'annulation n'a pas de garde de rôle : l'action résout le parcours via
`userId` de session (modèle `skipAmoStepForUser`), elle est donc scopée par construction.

### 6.1.2 Commentaires/actions ouverts au super-admin (deuxième exception au read-only)

Comme la ré-ouverture (§6.1), la création/édition/suppression de commentaires
(`createActionAction` / `updateActionAction` / `deleteActionAction`,
`espace-agent/shared/actions/dossier-actions.actions.ts`) **n'appelle pas**
`assertNotSuperAdminReadOnly` : le super-admin peut désormais logguer des actions sur
n'importe quel dossier (portée nationale, `COMMENTAIRES_READ_ALL`), au même titre qu'un
`ANALYSTE` départemental sur son territoire. La permission `COMMENTAIRES_*` était déjà
présente dans `ROLE_PERMISSIONS[SUPER_ADMINISTRATEUR]` (= toutes les permissions) ; seul
le garde-fou applicatif bloquait l'écriture. L'édition/suppression restent limitées à ses
**propres** commentaires via `canEditAction` (`agentId` de l'auteur), comme pour tout
agent — aucun traitement de faveur au-delà de l'ouverture de la création.

> **Actions système en lecture seule (ADR-0028).** L'ownership `canEditAction` ne suffit plus :
> les actions écrites automatiquement par l'application (décisions d'éligibilité, qualification
> Aller-vers, arrêt d'accompagnement, ré-ouverture, (dés)archivage — cf. `ACTION_TYPES_SYSTEME`)
> sont **ni modifiables ni supprimables**, y compris par leur auteur et par le super-admin.
> Garde côté service (`ActionsService.updateAction` / `deleteAction`), menu masqué côté UI
> (`ActionItem`). Motif : ces actions constituent la piste d'audit du dossier et alimentent les
> indicateurs de délai — les laisser réécrivables les rendait inexploitables.

**Ce qui reste bloqué** (`assertNotSuperAdminReadOnly` toujours appelé, DENY) : gestion de
l'éligibilité (accepter/refuser une demande, refuser un accompagnement éligible), arrêt/refus
d'accompagnement, archivage/désarchivage, création de dossier, qualification prospect, édition
des données de simulation. Le super-admin ne gère donc que le **suivi** (commentaires/actions),
jamais les décisions structurantes du dossier.

### 6.1.3 Rattachement d'un dossier DN ouvert au super-admin (troisième exception)

Le rattachement manuel d'un dossier Démarches Numériques par son numéro
(`rattacherDossierDnAction`, [ADR-0027](../adr/0027-tentative-prefill-vs-dossier-confirme.md))
n'appelle **pas** `assertNotSuperAdminReadOnly`. Rôles habilités : `SUPER_ADMINISTRATEUR`,
`AMO`, `ALLERS_VERS`, `AMO_ET_ALLERS_VERS`, avec le périmètre du détail dossier (ownership
entreprise si le dossier a une AMO, contrôle territorial sinon). L'exception est assumée :
sans elle, réparer un dossier créé hors du lien FPA imposerait une intervention SQL en
production. L'audit QUI/QUAND est écrit dans `parcours_actions` (type `dossier_dn_rattache`).

La **réinitialisation du formulaire DN** (`reinitialiserDossierDnAction`, ADR-0026 amendé)
partage exactement cette garde : mêmes rôles, même périmètre, même exception au read-only,
audit `dossier_dn_reinitialise`. Les deux actions passent désormais par le prédicat commun
`verifierAccesDossierDn` (`espace-agent/shared/services/dossier-dn-permissions.service.ts`),
pour que le rattachement et la réinitialisation ne puissent pas diverger. Les entrées de menu
correspondantes sont masquées aux rôles non habilités (`peutAgirSurDossierDn`) — masquage de
confort, la barrière restant la garde de l'action.

### 6.1.4 Initiation du formulaire de diagnostic par l'AMO mandataire financier (ADR-0044)

`initierFormulaireDiagnosticAction` crée le formulaire DN de l'étape diagnostic à la place du
demandeur. Garde **plus étroite** que celle des autres actions sur le dossier DN (§6.1.3) :

- rôle `AMO` ou `AMO_ET_ALLERS_VERS` (`ROLES_INITIATION_FORMULAIRE`) ;
- agent rattaché à **l'entreprise AMO du dossier** — vérifié avant tout autre motif, pour qu'un
  agent d'une autre structure n'apprenne rien de l'état du dossier ;
- AMO **mandataire financier** d'une validation `logement_eligible`, parcours à l'étape
  diagnostic et non archivé (`estFormulaireConfieAAmo`, revérifié dans le service).

`ALLERS_VERS`, `ANALYSTE`, `ADMINISTRATEUR` et le **super-admin** sont exclus : pas de nouvelle
exception à son read-only, le dossier DN créé appartenant au compte de celui qui l'ouvre.

Le lien de préremplissage vaut capacité — qui l'ouvre devient propriétaire du dossier DN. La
page ne le transmet donc qu'aux agents de l'entreprise rattachée, et `createDiagnosticDossier`
refuse de le rendre au demandeur.

> Symétrique côté demandeur : `envoyerDossierDiagnostic` et `recreerFormulaireAction` refusent
> dès que le formulaire est géré par l'AMO. Le parcours y vient de la session, aucun
> identifiant n'entre par le client.

## 6.1.5 Annuaire des experts (ADR-0052)

Les experts RGA validés par la DHUP sont une habilitation de structure **qui ne donne aucun rôle** :
une structure qui n'est qu'un expert n'est pas proposée dans le formulaire agent. Deux permissions :

- **`EXPERTS_WRITE`** (super-administrateur seulement) : créer, modifier, désactiver, réactiver, importer.
  Chaque action passe par `checkBackofficePermission(EXPERTS_WRITE)` et valide sa charge par Zod.
- **`EXPERTS_READ`** : administrateur (fiche structure, en lecture), AMO, Aller-vers,
  AMO + Aller-vers (tous les départements, leur territoire par défaut), analyste (**son territoire
  seulement**, aucun pour un analyste national).

Le serveur ne renvoie à chacun que ses champs, par projection : `ExpertAnnuaire` (raison sociale, SIRET,
date de validation DHUP, départements, contact de réservation, expert sur place et forfaits HT) pour les
agents et l'administrateur, `ExpertGestion` (plus le contact interne et la désactivation) pour le
super-administrateur seul. Rien n'est masqué dans l'interface : un champ absent de la réponse ne peut
pas fuiter.

Les structures de l'administration, experts compris, sont réservées au super-administrateur et à
l'administrateur par `checkRoleAccess` : un analyste, qui a `EXPERTS_READ`, n'y lirait sinon des
départements hors de son territoire. Un expert désactivé n'existe que pour le super-administrateur. Côté espace agent, la page `/espace-agent/experts`
et l'encart du détail dossier ramènent l'analyste sur son territoire (`perimetreExperts`), quel que soit
le département demandé dans l'URL ; sa vue « tous » se borne à ses départements.

## 6.1.6 Demandeurs proches sur la fiche dossier

La fiche d'un dossier suivi (`/espace-agent/dossiers/[id]`) montre sur une carte et dans une liste les cinq
dossiers les plus proches, à la même étape ou à l'étape d'avant, pour regrouper les visites. **Aucun
élargissement** : les voisins sont pris dans le listing de l'agent.

- **AMO, Aller-vers, AMO + Aller-vers** : l'onglet « Mes dossiers », par le même calcul que le listing
  (`filtrerMesDossiers`). Une AMO ne voit donc jamais un dossier d'une autre AMO du même territoire, ce que
  « Tous les dossiers » lui montre, ni un Aller-vers un dossier suivi par une AMO.
- **Analyste départemental, super-administrateur** : tout leur listing, territorial ou national, faute de
  dossiers dont ils soient responsables.
- Calculé dans la page, sous `exigerAccesEspaceAgent()` : aucune server action.
- Le navigateur reçoit par voisin le nom, la commune, l'étape, la distance, le point GPS du logement et le
  lien vers sa fiche, qui refait son propre contrôle d'accès. Ni email, ni téléphone, ni adresse. Un dossier
  sans point GPS n'est pas proposé.

## 6.2 Édition des données de simulation alignée sur le détail dossier

Le bouton « Vérifier son éligibilité » (édition du formulaire de simulation, page
`/espace-agent/edition-donnees-simulation/[id]`) doit suivre **la même règle d'accès que le
détail dossier** (§6). `getDossierSimulationData` gate donc, pour les non-admins :

- dossier **avec** entreprise AMO → **ownership entreprise** (`entrepriseAmoId` de la validation
  == celui de l'agent) ;
- dossier **sans** entreprise (statut `SANS_AMO`) → **accès territorial** via
  `verifyProspectTerritoryAccess` (Aller-vers / hybride couvrant le territoire) ;
- **vrai prospect sans validation** (chemin fallback par `parcoursId`, lecture **et**
  écriture) → garde propre : rejet si une validation existe (pas de contournement via le
  `parcoursId`), capacité `canViewDossiersWithoutAmo` requise (un AMO pur est exclu, car
  `verifyProspectTerritoryAccess` ne gate pas cette capacité), puis contrôle territorial.
  Voir l'amendement de [ADR-0020](../adr/0020-correction-simulation-agent-post-eligibilite.md).

Les statuts éditables incluent `SANS_AMO` **et `LOGEMENT_NON_ELIGIBLE`** (aligné sur
`STATUTS_CONSULTABLES`, lecture et écriture désormais alignées) : un dossier devenu non
éligible reste corrigeable. L'**écriture** (`updateSimulationDataAction`) applique la même
autorisation que la lecture — ownership entreprise pour un dossier avec AMO, sinon
`verifyProspectTerritoryAccess` — sinon un Aller-vers (sans `entrepriseAmoId`) pouvait
**ouvrir** l'édition d'un dossier `SANS_AMO` mais échouait à la **sauvegarde**. À la sauvegarde,
`updateSimulationDataAction` **recalcule l'éligibilité**, avec deux effets **découplés** :

- **Décision de validation** (flip `LOGEMENT_ELIGIBLE ↔ LOGEMENT_NON_ELIGIBLE` + `valideeAt`)
  → **uniquement pour les dossiers déjà tranchés** (pas `EN_ATTENTE` / `SANS_AMO`, qui ne sont
  pas auto-décidés : l'AMO / l'Aller-vers gardent la main), **sans renvoyer le mail d'invitation**.
- **Archivage / dé-archivage** du parcours → sur **tous les statuts éditables** (`EN_ATTENTE`,
  `SANS_AMO`, `LOGEMENT_*`) **et le chemin prospect** : une simulation devenue inéligible archive
  le dossier (`archivedAt` + note `« Non éligible … »`), honorant la promesse UI (« déplacé dans
  Archivés »). La catégorie « Archivés » est pilotée par `archivedAt` (`getDossierEtat`),
  indépendamment du statut de validation. Le dé-archivage automatique (retour à l'éligibilité)
  ne concerne **que** les dossiers archivés pour inéligibilité (note préfixée `« Non éligible »`,
  `isEligibiliteArchiveReason`) — **jamais** un archivage manuel (abandon, non-réponse, reste à
  charge…). Voir [ADR-0020](../adr/0020-correction-simulation-agent-post-eligibilite.md).

> **Bug corrigé (juillet 2026) — 404 « Vérifier son éligibilité » pour un Aller-vers.** Un dossier
> `SANS_AMO` est **consultable** (le détail s'ouvre) mais l'édition de simulation n'acceptait que
> `EN_ATTENTE`/`LOGEMENT_ELIGIBLE` **et** exigeait une entreprise AMO — qu'un agent `ALLERS_VERS`
> n'a pas. Résultat : chaque dossier sans AMO renvoyait 404 sur « Vérifier son éligibilité » pour
> l'Aller-vers responsable du territoire (`editableStatuts ⊊ STATUTS_CONSULTABLES` + verrou
> entreprise). Correctif : `SANS_AMO` ajouté aux statuts éditables et bascule sur le contrôle
> **territorial** pour les dossiers sans entreprise (`edition-simulation.service.ts`).

## 7. Fichiers clés

| Rôle                                            | Fichier                                                                                                                                                        |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enum des rôles                                  | `src/shared/domain/value-objects/user-role.enum.ts`                                                                                                            |
| Service de permissions                          | `src/features/auth/permissions/services/permissions.service.ts`                                                                                                |
| Matrice permissions / onglets                   | `src/features/auth/permissions/domain/value-objects/rbac-permissions.ts`                                                                                       |
| Périmètre données agent                         | `src/features/auth/permissions/services/agent-scope.service.ts`                                                                                                |
| Scope stats national (ADR-0017)                 | `agent-scope.service.ts` (`getStatsScopeFilters`, `canViewNationalStats`)                                                                                      |
| Projection stats anonymisée                     | `src/features/backoffice/administration/demandeurs/services/users-tracking.service.ts` (`toStatsProjection`)                                                   |
| Service RBAC (onglets)                          | `src/features/auth/permissions/services/rbac.service.ts`                                                                                                       |
| Config des routes / redirections                | `src/features/auth/domain/value-objects/configs/routes.config.ts`                                                                                              |
| Aiguillage auth                                 | `src/middleware.ts`                                                                                                                                            |
| Double authentification ProConnect              | `auth/domain/value-objects/session-mfa.ts` (`estSessionConforme`) + `adapters/proconnect/proconnect-oidc.ts` + `session.service.ts` (`getSession`)             |
| Rôle dérivé de la structure (ADR-0051)          | `shared/domain/value-objects/role-structure.ts` (`resoudreRoleAgent`) + `agents.repository.ts` (lecture résolue)                                               |
| Demandeurs proches (fiche dossier)              | `espace-agent/demandeurs-proches/services/demandeurs-proches.service.ts` + `dossiers/services/dossiers-territoire.service.ts` (`filtrerMesDossiers`)           |
| Annuaire des experts (ADR-0052)                 | `administration/experts/actions/experts-admin.actions.ts` (`EXPERTS_WRITE`) + `espace-agent/experts/services/annuaire-experts.service.ts` (`perimetreExperts`) |
| Structures et habilitations (ADR-0051/0053)     | `administration/structures/actions/structures.actions.ts` (`checkRoleAccess` + permission) + `services/structures-admin.service.ts`                            |
| Coupure d'accès agent désactivé                 | `auth/services/user.service.ts` (`getCurrentUser`) + `agents.repository.ts` (`authenticateFromProConnect`)                                                     |
| Garde-fou suppression d'agent                   | `administration/agents/services/agents-admin.service.ts` (`deleteAgent`) + `agents.repository.ts` (`countTraces`)                                              |
| Retrait des listes de diffusion                 | `administration/agents/services/listes-diffusion.service.ts`                                                                                                   |
| Garde espace agent                              | `espace-agent/shared/services/acces-espace-agent.service.ts` (`exigerAccesEspaceAgent`, appelée par chaque page)                                               |
| Garde administration                            | `src/app/(backoffice)/administration/page.tsx`                                                                                                                 |
| Niveau d'accès de chaque page d'administration  | `src/app/(backoffice)/administration/garde-pages.test.ts` (`NIVEAUX`)                                                                                          |
| Registre des routes d'API et de leur protection | `src/app/registre-routes.ts` + `src/app/garde-routes.test.ts`                                                                                                  |
| Adresse de retour après connexion               | `auth/utils/chemin-interne.utils.ts` (`estCheminInterne`) + `services/deja-connecte.service.ts`                                                                |
| Garde entreprise AMO                            | `src/app/(backoffice)/components/AmoGuard.tsx`                                                                                                                 |
| Garde ré-ouverture demande                      | `agent-scope.service.ts` (`canReopenRefusedDemande`) + `dossiers/actions/reouvrir-demande.actions.ts`                                                          |
| Garde « qualification vaut validation AMO »     | `prospects/services/suite-qualification.service.ts` (`peutValiderCommeAmo`) + rôle AMO dans `qualify-prospect.actions.ts`                                      |
| Garde rattachement d'une AMO                    | `administration/diagnostics/actions/amo-a-rattacher.actions.ts` (`ensureSuperAdmin`) — super-admin seul, file des diagnostics comme entrée du menu Gérer       |
| Garde arrêt d'accompagnement                    | `responsable-permissions.service.ts` (`assertCanActAsResponsable`) + `dossiers/actions/arret-accompagnement.actions.ts`                                        |
| Garde refus accompagnement (éligible)           | `demandes/actions/demande-detail.actions.ts` (`refuserAccompagnementEligible` → `verifyAmoOwnership`)                                                          |
| Garde refus menant à l'autonomie                | `demandes/actions/demande-detail.actions.ts` (`declinerVersAutonomie` → `peutPasserEnAutonomie` + `estDossierChezLaDdt`)                                       |
| Garde initiation du formulaire diagnostic       | `dossiers/actions/initier-formulaire-diagnostic.actions.ts` + `parcours/core/services/diagnostic.service.ts` (`refusInitiateur`)                               |
| Garde rattachement / réinit. DN                 | `espace-agent/shared/services/dossier-dn-permissions.service.ts` (`verifierAccesDossierDn`)                                                                    |
| Garde édition simulation                        | `src/features/backoffice/espace-agent/shared/services/edition-simulation.service.ts` (`getDossierSimulationData`)                                              |
| Test de vulnérabilité fait par l'agent          | `espace-agent/shared/actions/test-vulnerabilite-agent.actions.ts` + `services/test-vulnerabilite-agent.service.ts` (`resoudreDossierTestVulnerabilite`)        |
| Résultat de vulnérabilité du demandeur          | `parcours/core/services/ma-vulnerabilite.service.ts` + `actions/ma-vulnerabilite.actions.ts` (parcours résolu par la session)                                  |
| Résolution du permalien parcours                | `dossiers/services/admin-url-resolver.service.ts` (`resolveEspaceAgentPath`) — chemin seul, aucune donnée                                                      |
