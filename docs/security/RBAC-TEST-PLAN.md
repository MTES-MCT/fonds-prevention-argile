# Plan de couverture RBAC — anti-fuite / anti-accès non désiré

Méthode pour identifier et garantir, **rôle par rôle**, qu'aucune surface n'expose
de données hors périmètre ni n'autorise un accès non souhaité.

> À relire/dérouler à chaque évolution touchant aux rôles, aux gardes de route, au
> scope de données ou à une nouvelle Server Action lisant des données protégées.
> Voir aussi [RBAC-ROLES.md](RBAC-ROLES.md) et [ADR-0014](../adr/0014-perimetre-donnees-role-analyste.md).

Constat fondateur : les fuites observées (demandeurs au national pour un analyste
départemental, compteur de dossiers non scopé, barre d'onglets débordant sur
`/administration`) vivaient toutes sur des surfaces **non testées en négatif**.
L'objectif est de rendre cet angle mort systématique.

---

## 1. Profils à tester explicitement

| Profil                   | Particularité                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------- |
| Non authentifié          | Doit être redirigé vers la connexion                                                |
| Mauvaise méthode d'auth  | FranceConnect sur route agent (et inversement)                                      |
| `PARTICULIER`            | Son propre parcours uniquement                                                      |
| `SUPER_ADMINISTRATEUR`   | Accès global (lecture en espace agent)                                              |
| `ADMINISTRATEUR`         | Back-office complet sauf agents                                                     |
| `ANALYSTE` national      | Stats nationales, **aucune donnée individuelle**                                    |
| `ANALYSTE` départemental | Données individuelles **scopées au territoire**                                     |
| `AMO`                    | Son entreprise AMO                                                                  |
| `ALLERS_VERS`            | Dossiers sans AMO de son territoire                                                 |
| `AMO_ET_ALLERS_VERS`     | Union entreprise AMO + territoire                                                   |
| **Agent désactivé**      | `desactive_at` non nul — **DENY partout**, quel que soit son rôle                   |
| **Agent sans 2FA**       | `acr` hors MFA, ou session antérieure à la 2FA — **DENY partout**                   |
| **Agent sans rôle**      | structure sans habilitation, ou rôle de structure sans structure — **DENY partout** |

---

## 2. Légende des verdicts attendus (par cellule rôle × surface)

- `ALLOW` — accès plein autorisé.
- `DENY` — doit être refusé (403 / redirection / liste vide).
- `SCOPE:territoire` — autorisé mais filtré aux départements/EPCI de l'agent.
- `SCOPE:entreprise` — autorisé mais filtré à l'entreprise AMO.
- `SCOPE:owner` — autorisé seulement si l'agent est propriétaire de la ressource
  (ex. éligibilité gardée par `verifyAmoOwnership`).

Les cellules **négatives** (`DENY` / `SCOPE:*`) sont la cible du plan : c'est là que
naissent les fuites.

---

## 3. Étapes

### Étape 1 — Inventaire de la surface d'accès

Recenser mécaniquement les points d'entrée lisant/écrivant des données protégées :

- Server actions : `rg -l "use server" src` → chaque `*.actions.ts`.
- Gardes de route : `layout.tsx` / `page.tsx` sous `src/app/(backoffice)`,
  `src/middleware.ts`, `AmoGuard`.
- Services scopés : appels à `calculateAgentScope`, `getScopeFilters`,
  `verifyProspectTerritoryAccess`, `verifyAmoOwnership`.
- Composants nav/menu conditionnés au rôle : `BackofficeNavigation`, `Header`.

Classer chaque surface par **sensibilité de la donnée exposée** :
`PII/individuelle > dossier > agrégat > aucune`.

### Étape 2 — Matrice `rôle × surface × attendu`

Pour chaque surface, fixer le verdict attendu (§2) pour chacun des profils (§1).

### Étape 3 — Confrontation à la couverture existante

Pour chaque cellule, repérer un test existant (`rg -l "<garde>" --glob '*.test.ts'`)
et marquer **couverte / non couverte**. Les cellules **négatives non couvertes** =
backlog prioritaire.

---

## 4. Patterns de test (3 niveaux)

1. **Contrat RBAC table-driven** (par surface) : test paramétré bouclant sur tous les
   profils, assertant `ALLOW` / `DENY`. Mock de session/rôle (`createMockAuthUser`).
   Couvre rapidement les cellules `DENY`.
2. **Filtrage de scope** (par service de données) : asserter que les lignes hors
   périmètre sont exclues (cf. `users-tracking.service.test.ts`,
   `agent-scope.service.test.ts`). Couvre les cellules `SCOPE:*`.
3. **Cohérence listing ↔ détail** (par ressource) : « visible en liste ⇔ ouvrable au
   détail » via le même prédicat `matchesTerritoire` (cf. RBAC-ROLES §6).

---

## 5. Garde-fou anti-régression

Une nouvelle surface non gardée = fuite potentielle. Deux tests méta l'attrapent :

- **`auth/permissions/garde-server-actions.test.ts`** : toute fonction exportée d'un fichier
  `"use server"` de `src/` (le nom du fichier ne compte pas, il y a des `*.action.ts`) doit
  contenir une garde reconnue. Sous `features/backoffice/`, il faut une garde
  **d'autorisation** (rôle, permission, périmètre, propriété) : une session seule laisse
  passer n'importe quel agent. Ailleurs, la session suffit, l'action ne lisant que le
  parcours du demandeur connecté. Le même test refuse tout `session.role` dans un fichier
  `"use server"` : le rôle du JWT, figé à la connexion, survit à une désactivation ou à une
  rétrogradation, seul celui relu en base fait foi.
- **`espace-agent/garde-actions.test.ts`**, plus strict : dans l'espace agent, la garde doit
  être la **première instruction**, et l'instruction suivante doit **tester son résultat**
  (un `await refusAccesEspaceAgent()` jeté ne refuse rien).
- **`espace-agent/garde-pages.test.ts`** : même exigence pour le composant de chaque page
  **et pour son `generateMetadata`**, rendu séparément.
- **`app/garde-routes.test.ts`** : toute méthode HTTP exportée d'un `route.ts` doit être déclarée dans
  `src/app/registre-routes.ts` avec sa protection (secret, session, retour OIDC, jeton ou publique
  justifiée), et appeler la garde de cette protection. Un secret se vérifie en première instruction.
- **`administration/garde-pages.test.ts`** : chaque page de l'administration déclare son niveau
  (tout agent, administrateur, super-administrateur, simple redirection) et porte le test de rôle
  correspondant.

Les trois lisent le code par l'**AST TypeScript** (`shared/testing/server-exports.ts`) : une
regex manquait les exports fléchés (`export const x = async …`) et les fichiers dont la
directive `"use server"` suit un commentaire. Une réexportation, dont le corps n'est pas
lisible, échoue au lieu de passer.

Les exceptions vivent dans une `ALLOWLIST` justifiée entrée par entrée (référentiels publics,
jeton de validation AMO, chiffrement du simulateur en iframe, avis de satisfaction sans compte). Une entrée devenue inutile
fait échouer le test, pour que la liste ne s'élargisse pas en silence.

Heuristique assumée pour le test global : il reconnaît un **nom** de garde dans le corps, il ne prouve pas
qu'elle est correcte, ni qu'elle est appliquée à la bonne ressource. Une garde déléguée à
un service n'est pas vue : la remonter dans l'action, ou justifier l'exception. La présence
d'un fichier de test frère n'est **pas** acceptée comme alternative : elle ne dit rien de ce
que le test vérifie.

> Première trouvaille (septembre 2026) : les quatre helpers d'envoi d'email de
> `shared/email/actions/` étaient des fichiers `"use server"`, donc des endpoints POST
> acceptant destinataire et contenu en paramètres, sans aucune garde. Next 15 ne publie pas
> l'identifiant d'une action qu'aucun composant client n'importe, ce qui rendait l'appel
> difficile en pratique, mais rien ne l'interdisait. La directive est retirée : ce sont des
> fonctions serveur appelées par des services.

---

## 6. Priorisation

1. Surfaces **PII / individuelles** non scopées (demandeurs, dossiers, détail,
   exports) — gravité maximale.
2. Cellules `DENY` de route (un rôle atteignant une page interdite).
3. Agrégats — gravité moindre (cf. [ADR-0014](../adr/0014-perimetre-donnees-role-analyste.md) :
   les agrégats nationaux sont assumés pour l'analyste).

---

## 7. Matrice de couverture (générée)

> Section alimentée par l'inventaire automatisé (cf. §3). Liste les surfaces, leur
> verdict attendu par rôle, et les cellules non couvertes à traiter.

Inventaire généré le 2026-06-23 (audit multi-agents, 4 zones, 63 surfaces). **51
cellules négatives** recensées. Les agrégats nationaux consultables par l'`ANALYSTE`
(ADR-0014) sont exclus des gaps.

> Ouverture des stats aux agents (2026-07-06, ADR-0017) : `STATS_READ` +
> `USERS_STATS_READ` accordés à `AMO` / `ALLERS_VERS` / `AMO_ET_ALLERS_VERS`. Un audit
> préalable a révélé que `getUsersForStats` **fuitait** (token AMO, adresse/coordonnées,
> fcId, contacts entreprise, identifiants DS) — corrigé par une projection anonymisée
> `toStatsProjection`. Nouvelles cellules négatives **couvertes par tests** :
> `getUsersForStats` → AMO reçoit une projection **sans** PII/token/adresse/DS
> (`users-tracking.actions.test.ts`) + cas nuls (`users-tracking.service.test.ts`) ;
> `getAutresDemandesArchiveesAction` → **AMO/AV avec territoire → liste vide**
> (anti-fuite nominative, `tableau-de-bord.actions.test.ts`) ; `getStatsScopeFilters`
> → AMO/AV **national, jamais scopé entreprise** (`agent-scope.service.test.ts`) ;
> `canAccessAdministration` → AMO/AV **ALLOW** (`backoffice-access.service.test.ts`) ;
> garde page `/administration` → AMO/AV rendent le tableau de bord (`administration/page.test.tsx`) ;
> `canAccessTab` / `hasPermission` → AMO/AV ont les stats mais **jamais** `USERS_READ`/
> `USERS_DETAIL_READ` (`rbac.service.test.ts`). Les sous-pages sensibles
> (`agents`/`structures`/`synchronisations`/`diagnostics`/`commentaires`) restent
> **DENY** pour AMO/AV via leur garde de rôle propre (`isAdminRole`/`isSuperAdminRole`) ;
> `amo`, `allers-vers` et `experts` ne sont plus que des redirections vers `structures`.

> Avancement (2026-06-23, post-traitement HIGH) : la fuite nominative est corrigée
> et **9 surfaces HIGH** désormais couvertes par des tests négatifs (détail demande
> AMO action + service, création dossier, diagnostics super-admin, garde
> `/administration`, layout espace-agent dont rejet FranceConnect, middleware,
> autres demandes archivées). Reste en **PARTIEL** : les gardes des sous-pages
> `/administration/*` (pattern `/administration` testé, à décliner) et les gardes
> _page_ super-admin synchronisations. Le garde-fou meta (§5) est en place depuis septembre 2026,
> il attrape les futures server actions non gardées.

> Mise au point post-audit (2026-06-23) : la fuite nominative
> `getAutresDemandesArchiveesAction` est **corrigée** (scope territorial + test,
> voir ci-dessous). En revanche `getEligibiliteStatsAction` a été **sur-classé** par
> l'audit : son type de retour (`EligibiliteStats`) ne contient **que des agrégats**
> (compteurs, tranches, tops département/commune) — **aucun champ nominatif**. Elle
> tombe donc sous l'exception agrégats de l'ADR-0014 (un agrégat départemental est a
> fortiori ouvert si le national l'est) et **n'est pas une fuite**. Seule
> `getAutresDemandesArchiveesDetail` (qui renvoie `demandeur: "Prénom Nom"`, agent,
> structure AMO) exposait du nominatif non scopé.

### HIGH — PII/individuel non scopé ou DENY de route non testé

| Surface                                                                        | Fichier                                                                                                                                                 | Sensibilité | Cellules négatives                                                                                                                                                                                                                                                                                                          | Couvert ?                                                                                                                                   |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Détail demande AMO (lecture) + Accepter/Refuser (écriture)                     | `espace-agent/demandes/{services/demande-detail.service.ts,actions/demande-detail.actions.ts}`                                                          | individual  | ANALYSTE → lecture SCOPE:territoire, écriture DENY ; ALLERS_VERS → DENY                                                                                                                                                                                                                                                     | OUI (action + service)                                                                                                                      |
| Détail demande AMO (propriété)                                                 | `espace-agent/demandes/actions/demande-detail.actions.ts` (`verifyAmoOwnership`)                                                                        | individual  | AMO mauvais entrepriseAmoId → SCOPE:owner                                                                                                                                                                                                                                                                                   | OUI (testé)                                                                                                                                 |
| Création dossier                                                               | `espace-agent/creation-dossier/actions/create-dossier-aller-vers.action.ts`                                                                             | individual  | ANALYSTE / SUPER_ADMIN(RO) / AMO_ET_AV(av sans allersVersId) → DENY                                                                                                                                                                                                                                                         | OUI (testé)                                                                                                                                 |
| Doublon à la création (email, logement)                                        | `espace-agent/creation-dossier/actions/verifier-doublon-demandeur.action.ts`, `create-dossier-aller-vers.action.ts`                                     | individual  | hors espace agent / ANALYSTE → DENY sans recherche ; lien vers le dossier existant seulement dans le périmètre (`verifyProspectTerritoryAccess`)                                                                                                                                                                            | OUI (`verifier-doublon-demandeur.action.test.ts`, `create-dossier-aller-vers.action.test.ts`)                                               |
| Édition simulation (dossier sans AMO)                                          | `espace-agent/shared/services/edition-simulation.service.ts` (`getDossierSimulationData`)                                                               | individual  | AV hors territoire / autre entreprise / analyste → DENY ; AV territoire → SCOPE:territoire                                                                                                                                                                                                                                  | OUI (`edition-simulation.service.test.ts`)                                                                                                  |
| Listing demandes AMO (page)                                                    | `espace-agent/demandes/page.tsx`                                                                                                                        | individual  | ANALYSTE / ALLERS_VERS → DENY                                                                                                                                                                                                                                                                                               | INDIRECT (wrapper : garde layout + action détail testées)                                                                                   |
| Autres demandes archivées détail (nominatif)                                   | `administration/tableau-de-bord/actions/tableau-de-bord.actions.ts` (`getAutresDemandesArchiveesAction`)                                                | individual  | ANALYSTE-départemental → SCOPE:territoire ; ANALYSTE national → DENY                                                                                                                                                                                                                                                        | OUI (corrigé + testé)                                                                                                                       |
| ~~Stats éligibilité~~ (agrégat, pas un gap)                                    | `administration/tableau-de-bord/actions/tableau-de-bord.actions.ts` (`getEligibiliteStatsAction`)                                                       | aggregate   | agrégat national ouvert à l'ANALYSTE (ADR-0014) → hors gaps                                                                                                                                                                                                                                                                 | N/A                                                                                                                                         |
| Diagnostics List/Detail                                                        | `administration/diagnostics/actions/diagnostics.actions.ts`                                                                                             | individual  | ADMINISTRATEUR / ANALYSTE / non-auth → DENY                                                                                                                                                                                                                                                                                 | OUI (testé)                                                                                                                                 |
| Activité (nombre d'actions par type)                                           | `administration/activite/actions/activite.actions.ts`                                                                                                   | aggregate   | sans `STATS_READ` (demandeur, non-auth) → DENY ; ouverte à tout agent depuis #315, comme Acquisition                                                                                                                                                                                                                        | OUI (`activite.actions.test.ts`)                                                                                                            |
| Route /administration (guard)                                                  | `app/(backoffice)/administration/page.tsx`                                                                                                              | none        | non-auth → `/connexion/agent` ; PARTICULIER → DENY (écran 403) ; AMO / ALLERS_VERS / AMO_ET_AV → **ALLOW** (tableau de bord agrégé, ADR-0017)                                                                                                                                                                               | OUI (testé)                                                                                                                                 |
| Pages de l'administration, niveau par page                                     | `app/(backoffice)/administration/**/page.tsx`                                                                                                           | none        | page réservée aux administrateurs ou au super-administrateur ouverte à un autre agent → DENY ; page sans niveau déclaré → test en échec                                                                                                                                                                                     | OUI (`administration/garde-pages.test.ts` méta, plus `page.test.tsx` des pages agents, structures et racine)                                |
| Pages super-administrateur (agents, synchros, diagnostics, audit des pages)    | `app/(backoffice)/administration/{agents,synchronisations,diagnostics,audit-pages}/**/page.tsx`                                                         | none        | ADMINISTRATEUR / ANALYSTE / AMO / ALLERS_VERS → DENY                                                                                                                                                                                                                                                                        | OUI (`administration/garde-pages.test.ts` méta, `audit-pages/page.test.tsx`)                                                                |
| EspaceAgent Layout — rejet FranceConnect                                       | `app/(backoffice)/espace-agent/layout.tsx`                                                                                                              | individual  | FranceConnect (mauvaise méthode) → DENY                                                                                                                                                                                                                                                                                     | OUI (testé)                                                                                                                                 |
| Pages espace agent — garde propre (hors layout)                                | `app/(backoffice)/espace-agent/**/page.tsx` + `acces-espace-agent.service.ts`                                                                           | individual  | ADMINISTRATEUR / FranceConnect / agent inconnu → 404 sans charger de donnée                                                                                                                                                                                                                                                 | OUI (service + `garde-pages.test.ts` méta + `dossiers/[id]/page.test.tsx`)                                                                  |
| Server actions espace agent — verdict d'accès                                  | `espace-agent/**/actions/*.ts` + `resolveEspaceAgentAccess`                                                                                             | individual  | ADMINISTRATEUR / ANALYSTE national / non-auth → refus avant toute lecture                                                                                                                                                                                                                                                   | OUI (service, `super-admin-access.test.ts`, `garde-actions.test.ts` méta, actions de lecture)                                               |
| Listing / compteur dossiers — AMO sans territoire                              | `dossiers-territoire.service.ts`, `get-nombre-dossiers.action.ts`, `getParcoursByTerritoire`                                                            | individual  | AMO sans entreprise / entreprise sans territoire → liste vide, badge 0, aucune requête                                                                                                                                                                                                                                      | OUI (`perimetre-listing.test.ts`, service, compteur, repository, garde `amo_non_configure`)                                                 |
| Middleware auth & redirection                                                  | `src/middleware.ts`                                                                                                                                     | none        | AMO→/espace-agent ; non-auth→/connexion/agent → DENY                                                                                                                                                                                                                                                                        | OUI (testé)                                                                                                                                 |
| Routes d'API (`route.ts`), registre et protection                              | `src/app/registre-routes.ts` + chaque `route.ts`                                                                                                        | individual  | route ou méthode non déclarée → test en échec ; secret absent, faux ou mal formé → 401 sans traitement ; jeton d'invitation inconnu → aucun cookie ; callback sans `code` ou `state` → aucun échange de jeton ; sans session → aucune lecture en base                                                                       | OUI (`app/garde-routes.test.ts` méta, plus un `route.test.ts` par route)                                                                    |
| Adresse de retour après connexion                                              | `auth/utils/chemin-interne.utils.ts`, `session.service.ts` (`getAndClearRedirectUrl`), `deja-connecte.service.ts`                                       | none        | cookie `redirectTo` pointant hors du site (`https://…`, `//hôte`, `/\hôte`) → redirection par défaut, jamais vers l'extérieur                                                                                                                                                                                               | OUI (`chemin-interne.utils.test.ts`, `session.service.test.ts`, `deja-connecte.service.test.ts`, `fc/callback/route.test.ts`)               |
| Plafond d'appels des routes publiques (ADR-0054)                               | `shared/services/limitation-debit/limitation-debit.ts` + chaque `route.ts` concerné                                                                     | none        | au-delà de 120 lectures ou 60 étapes de connexion par minute et par adresse → 429 sans traitement ; adresse annoncée par le client dans `X-Forwarded-For` → ignorée ; route publique sans plafond ni raison écrite → test en échec                                                                                          | OUI (`limitation-debit.test.ts`, `garde-routes.test.ts` méta, `rga/alea/route.test.ts`, `fc/login/route.test.ts`, `pc/login/route.test.ts`) |
| Ré-ouverture demande refusée                                                   | `dossiers/actions/reouvrir-demande.actions.ts`                                                                                                          | individual  | ANALYSTE / non-auth / AMO autre entreprise / AV hors territoire → DENY                                                                                                                                                                                                                                                      | OUI (action + prédicat `canReopenRefusedDemande`)                                                                                           |
| Responsable d'un dossier Aller-vers (« Mes dossiers », actions du responsable) | `auth/permissions/services/responsable-permissions.service.ts` (`canActAsResponsable`) + `dossiers/services/responsable-resolver.service.ts`            | individual  | Aller-vers qui déclare le département mais n'est pas retenu par l'EPCI du logement → DENY (cas du 54 : Alohé / Soliha) ; Aller-vers retenus à égalité → ALLOW                                                                                                                                                               | OUI (`responsable-permissions.service.test.ts`, `responsable-resolver.service.test.ts`)                                                     |
| Permalien parcours sur le détail dossier (ADR-0025)                            | `espace-agent/dossiers/[id]/page.tsx` + `services/admin-url-resolver.service.ts`                                                                        | none        | non-auth → DENY ; accès refusé sur un id de validation → 404, jamais de redirection                                                                                                                                                                                                                                         | OUI (`page.test.tsx`, `admin-url-resolver.service.test.ts`)                                                                                 |
| Initiation du formulaire diagnostic par l'AMO (ADR-0044)                       | `espace-agent/dossiers/actions/initier-formulaire-diagnostic.actions.ts`                                                                                | individual  | AV / ANALYSTE / admins → DENY ; AMO autre entreprise → SCOPE:owner ; demandeur → DENY                                                                                                                                                                                                                                       | OUI (`initier-formulaire-diagnostic.actions.test.ts`, `diagnostic.service.test.ts`)                                                         |
| Double authentification ProConnect (ADR-0047)                                  | `adapters/proconnect/proconnect.service.ts`, `proconnect-oidc.ts`, `session.service.ts` (`getSession`), `middleware.ts`                                 | individual  | `acr` absent / non MFA / id_token mal signé → DENY sans écriture ; session sans preuve MFA → DENY partout, cookies effacés                                                                                                                                                                                                  | OUI (`proconnect.service.test.ts`, `proconnect-oidc.test.ts`, `session-mfa.test.ts`, `session-mfa.chaine.test.ts`, `middleware.test.ts`)    |
| Session refusée par les pages (ancien secret, agent refusé en base)            | `middleware.ts`, `jwt-edge.utils.ts`, `deja-connecte.service.ts`                                                                                        | individual  | cookie signé avec un autre secret, altéré, expiré ou `alg: none` → effacé par le middleware ; agent refusé en base avec une session bien signée → page de connexion affichée ; dans les deux cas aucun renvoi vers l'espace (pas de boucle)                                                                                 | OUI (`jwt-edge.utils.test.ts`, `middleware.boucle-connexion.test.ts`, `deja-connecte.service.test.ts`)                                      |
| Rôle porté par la structure (ADR-0051)                                         | `role-structure.ts`, `agents.repository.ts`, `user.service.ts`, `entreprises-amo.repository.ts` (`delete`)                                              | individual  | structure sans habilitation / rôle de structure sans structure → DENY, session ouverte comprise et connexion refusée sans écriture ; suppression d'une habilitation qui laisserait des agents sans rôle → DENY                                                                                                              | OUI (`role-structure.test.ts`, `agents.repository.test.ts`, `user.service.test.ts`, `entreprises-amo.repository.test.ts`)                   |
| Demandeurs proches sur la fiche dossier                                        | `espace-agent/demandeurs-proches/services/demandeurs-proches.service.ts`                                                                                | individual  | AMO → jamais un dossier d'une autre AMO du même territoire ; AV → jamais un dossier suivi par une AMO ni hors de son territoire ; agent sans périmètre → aucune requête ; dossier refusé ou archivé → jamais proposé                                                                                                        | OUI (`demandeurs-proches.service.test.ts`)                                                                                                  |
| Annuaire des experts (ADR-0052)                                                | `administration/experts/actions/experts-admin.actions.ts`, `espace-agent/experts/services/annuaire-experts.service.ts`, `domain/projections-experts.ts` | individual  | AMO / AV / ANALYSTE / ADMINISTRATEUR / PARTICULIER → écriture DENY sans appel au dépôt ; agent ou administrateur → jamais le contact interne (réponse du serveur) ; ANALYSTE → annuaire complet DENY, espace agent ramené à son territoire ; analyste national → aucun expert                                               | OUI (`experts-admin.actions.test.ts`, `annuaire-experts.service.test.ts`, `projections-experts.test.ts`, `rbac.service.test.ts`)            |
| Structures et habilitations (ADR-0051/0053)                                    | `administration/structures/actions/structures.actions.ts`                                                                                               | individual  | ANALYSTE / AMO / ALLERS_VERS / AMO_ET_AV / PARTICULIER / non-auth → DENY sans appel au service ; ADMINISTRATEUR → ajout ou retrait AMO / Aller-vers sur une structure qui a des agents DENY, création, ajout ou suppression d'une structure expert DENY, ni noms d'agents ni expert désactivé ; identifiant non uuid → DENY | OUI (`structures.actions.test.ts`, `structures-admin.service.test.ts`, `regles-structures.test.ts`)                                         |
| Coupure d'accès agent désactivé (ADR-0029)                                     | `auth/services/user.service.ts`, `agents.repository.ts` (`authenticateFromProConnect`)                                                                  | individual  | agent désactivé, supprimé ou rétrogradé → DENY même session ouverte ; connexion ProConnect → DENY sans écriture                                                                                                                                                                                                             | OUI (`user.service.test.ts`, `agents.repository.test.ts`, `agents.actions.chaine.test.ts`)                                                  |
| Désactivation / réactivation / comptage de traces (ADR-0029)                   | `administration/agents/actions/agents.actions.ts`                                                                                                       | individual  | ADMINISTRATEUR / non-auth → DENY ; super-admin sur lui-même → DENY                                                                                                                                                                                                                                                          | OUI (`agents.actions.test.ts`)                                                                                                              |
| Suppression d'agent avec historique (ADR-0029)                                 | `administration/agents/services/agents-admin.service.ts` (`deleteAgent`)                                                                                | individual  | ≥ 1 trace → DENY (bascule désactivation), `repository.delete` jamais appelé                                                                                                                                                                                                                                                 | OUI (`agents-admin.service.test.ts`)                                                                                                        |

### MEDIUM — scope individuel partiel / DENY admin partiel

| Surface                                                               | Fichier                                                                                                                                                                               | Sensibilité | Cellules négatives                                                                                                                                                                                                                                                                                                | Couvert ?                                                                                                                                                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accepter/Refuser accompagnement (lecture seule)                       | `espace-agent/demandes/actions/demande-detail.actions.ts` (`assertNotSuperAdminReadOnly` dans `accepterAccompagnement`, `refuserDemandeNonEligible`, `refuserAccompagnementEligible`) | individual  | SUPER_ADMINISTRATEUR → DENY (RO)                                                                                                                                                                                                                                                                                  | OUI (testé)                                                                                                                                                                |
| Commentaires create/update/delete                                     | `espace-agent/shared/actions/dossier-actions.actions.ts` (`createActionAction`, `updateActionAction`, `deleteActionAction`)                                                           | individual  | SUPER_ADMINISTRATEUR → **ALLOW** (portée nationale, propres commentaires — exception assumée, §6.1.2) ; édition/suppression d'un commentaire d'autrui → DENY (`canEditAction`)                                                                                                                                    | OUI (testé)                                                                                                                                                                |
| Agents CRUD                                                           | `administration/agents/actions/agents.actions.ts`                                                                                                                                     | individual  | PARTICULIER / AMO / ALLERS_VERS / AMO_ET_AV / ANALYSTE / ADMINISTRATEUR → DENY sur les dix actions, sans appel au service                                                                                                                                                                                         | OUI (`agents.actions.test.ts`)                                                                                                                                             |
| Import des structures (ADR-0053)                                      | `administration/structures/actions/import-structures.actions.ts`                                                                                                                      | aggregate   | ANALYSTE / AMO / ALLERS_VERS / AMO_ET_AV / PARTICULIER → DENY sans lecture du fichier ; ADMINISTRATEUR → import experts DENY, ajout d'AMO ou d'Aller-vers à une structure qui a des agents refusé, ligne listée                                                                                                   | OUI (`import-structures.actions.test.ts`, `import-structures.service.test.ts`)                                                                                             |
| Synchronisations List/Trigger                                         | `administration/synchronisations/actions/sync-runs.actions.ts`                                                                                                                        | aggregate   | ADMINISTRATEUR / ANALYSTE / AMO / ALLERS_VERS / AMO_ET_AV / PARTICULIER / non-auth → DENY, ni lecture ni synchronisation                                                                                                                                                                                          | OUI (`sync-runs.actions.test.ts`)                                                                                                                                          |
| AmoGuard — entreprise non configurée                                  | `app/(backoffice)/components/AmoGuard.tsx`                                                                                                                                            | individual  | AMO / AMO_ET_AV sans entrepriseAmoId → DENY, contenu non rendu                                                                                                                                                                                                                                                    | OUI (`AmoGuard.test.tsx`)                                                                                                                                                  |
| Départements non couverts (ADR-0034)                                  | `administration/demandeurs/actions/couverture-territoriale.actions.ts`                                                                                                                | aggregate   | sans `USERS_READ` → DENY, sans requête base                                                                                                                                                                                                                                                                       | OUI (testé)                                                                                                                                                                |
| Test de vulnérabilité fait par l'agent (écriture, ADR-0032)           | `espace-agent/shared/actions/test-vulnerabilite-agent.actions.ts`, `services/test-vulnerabilite-agent.service.ts`                                                                     | individual  | SUPER_ADMIN / ADMIN / ANALYSTE → DENY ; AMO autre entreprise / AV hors territoire → DENY sans écriture ; feature inactive → DENY ; charge utile hors grille → DENY                                                                                                                                                | OUI (`test-vulnerabilite-agent.actions.test.ts`, `test-vulnerabilite-agent.service.test.ts`, `VulnerabiliteDossier.test.tsx`)                                              |
| Test de vulnérabilité du demandeur (lecture, ADR-0032)                | `parcours/core/services/ma-vulnerabilite.service.ts`, `actions/ma-vulnerabilite.actions.ts`, `app/(main)/mon-compte/vulnerabilite/page.tsx`                                           | individual  | non-auth → DENY, sans lecture ; parcours et simulation résolus par la **session**, aucun id accepté du client (pas d'IDOR) ; hors production → 404                                                                                                                                                                | OUI (`ma-vulnerabilite.service.test.ts`, `ma-vulnerabilite.actions.test.ts`)                                                                                               |
| Simulation du demandeur (lecture + écriture, ADR-0036)                | `parcours/core/services/ma-simulation.service.ts`, `actions/enregistrer-simulation-demandeur.actions.ts`                                                                              | individual  | non-auth → DENY ; parcours résolu par la **session**, aucun id accepté du client (pas d'IDOR) ; correction agent **complète**, décision AMO rendue ou formulaire DN commencé (jusqu'à la décision DDT) → écriture DENY                                                                                            | OUI (`ma-simulation.service.test.ts`, `enregistrer-simulation-demandeur.actions.test.ts`)                                                                                  |
| Inéligibilité affichée au demandeur (ADR-0034/0036)                   | `parcours/core/actions/eligibilite-query.actions.ts`                                                                                                                                  | individual  | non-auth → DENY ; parcours résolu par la session ; ne lit que l'archivage du parcours, jamais la validation AMO (une décision positive ne doit pas ressortir en inéligibilité)                                                                                                                                    | OUI (`eligibilite-query.actions.test.ts`)                                                                                                                                  |
| Carte des demandeurs (centres de communes, contour du département)    | `administration/demandeurs/actions/carte-demandeurs.actions.ts`                                                                                                                       | aggregate   | sans `USERS_STATS_READ` → DENY, sans appel à l'API Geo ni lecture des contours ; charge utile hors codes INSEE ou département → DENY. Aucune adresse ni coordonnée de logement ne sort : le point est le centre de la commune                                                                                     | OUI (`carte-demandeurs.actions.test.ts`)                                                                                                                                   |
| Satisfaction (avis et commentaires des demandeurs, ADR-0055)          | `app/(backoffice)/administration/satisfaction/page.tsx`, `administration/satisfaction/services/satisfaction.service.ts`                                                               | individual  | non-auth → `/connexion/agent` ; PARTICULIER → DENY sans lecture ; AMO / ALLERS_VERS / AMO_ET_AV / ANALYSTE → agrégats seulement, commentaires jamais chargés                                                                                                                                                      | OUI (`satisfaction/page.test.tsx`, `satisfaction.service.test.ts`)                                                                                                         |
| Simulations d'éligibilité (agrégats anonymes, ADR-0059)               | `administration/simulations/actions/simulations-stats.actions.ts`, `app/(backoffice)/administration/simulations/page.tsx`                                                             | aggregate   | sans `STATS_READ` (demandeur, non-auth) → DENY, sans lecture en base ; période, département ou partenaire hors format → DENY ; non-auth sur la page → `/connexion/agent`, PARTICULIER → écran de refus                                                                                                            | OUI (`simulations-stats.actions.test.ts`, `simulations/page.test.tsx`, `garde-pages.test.ts` méta)                                                                         |
| Simulations par commune (quasi-identifiant, ADR-0059)                 | `administration/simulations/actions/simulations-stats.actions.ts` (`getSimulationsParCommuneAction`), `app/(backoffice)/administration/simulations/page.tsx`                          | individual  | AMO / ALLERS_VERS / AMO_ET_AV / ANALYSTE / PARTICULIER / non-auth → DENY sans lecture en base, `STATS_READ` ne suffit pas ; filtres hors format → DENY ; la page ne rend le tableau qu'aux deux rôles administrateurs                                                                                             | OUI (`simulations-stats.actions.test.ts`, `simulations/page.test.tsx`, `SimulationsPanel.test.tsx`)                                                                        |
| Enregistrement anonyme d'une simulation (écriture publique, ADR-0059) | `simulateur/actions/enregistrer-simulation-anonyme.actions.ts`, `services/enregistrer-simulation-anonyme.service.ts`                                                                  | none        | charge utile avec une clé inconnue (adresse, coordonnées) ou une valeur hors liste → rien n'est écrit ; commune d'un autre département → non gardée ; verdict fourni par le client → ignoré, recalculé ; au-delà de 30 appels par minute et par adresse → rien n'est écrit ; revenu → jamais écrit, tranche seule | OUI (`simulation-anonyme-payload.test.ts`, `enregistrer-simulation-anonyme.service.test.ts`, `enregistrer-simulation-anonyme.actions.test.ts`, `limitation-debit.test.ts`) |
| Évolution mensuelle des simulations (Acquisition)                     | `administration/acquisition/actions/get-evolution-simulations.action.ts`                                                                                                              | aggregate   | sans `STATS_READ` (demandeur, non-auth) → DENY, sans appel à Matomo ; département ou partenaire hors format → DENY, rien n'entre dans le segment Matomo                                                                                                                                                           | OUI (`get-evolution-simulations.action.test.ts`)                                                                                                                           |

### Cellules négatives déjà couvertes (référence)

`get-nombre-dossiers.action.test.ts` (analyste national → 0), `acces-espace-agent.service.test.ts`
(AMO sans entreprise → `amo_non_configure`), `BackofficeNavigation.test.tsx`, `rbac.service.test.ts`,
`users-tracking.actions.test.ts` (+ scope territoire), `agents.actions.test.ts`,
`structures.actions.test.ts` et `import-structures.actions.test.ts` (ex-`amo-admin.actions.test.ts`),
`get-statistiques.action.test.ts` (sans `STATS_READ` → DENY ; son cas « AMO refusé » simule un refus
que la matrice ne produit plus depuis ADR-0017), `espace-agent/page.test.ts`.

Ajoutés le 2026-06-23 (traitement HIGH) : `tableau-de-bord.actions.test.ts` (fuite
nominative scopée : admin national / analyste départemental / analyste national → vide),
`demande-detail.actions.test.ts` (+ cas ANALYSTE/ALLERS_VERS/owner/super-admin RO),
`demande-detail.service.test.ts` (garde de lecture), `create-dossier-aller-vers.action.test.ts`,
`diagnostics.actions.test.ts` (réservé super-admin), `espace-agent/layout.test.tsx`
(rejet FranceConnect + rôles), `administration/page.test.tsx` (garde de route),
`middleware.test.ts` (redirection non-auth + AMO hors `/administration`).
