# Ops — audit, fix, debug, cleanup

Utilitaires pour intervenir sur une BDD existante : audit d'intégrité, correction ponctuelle, debug d'un comportement. Pas de seed ici (cf. [`../seed/`](../seed/README.md)).

> Tous les scripts read-only par défaut. Ceux qui écrivent font un passage à blanc par défaut et n'écrivent qu'avec `--apply`.

## Exécution sur Scalingo

Les scripts tournent dans un conteneur one-off, avec le code déployé et les variables
d'environnement **déjà injectées** (pas de `.env.local` là-bas — `dotenv` ne trouve
rien, c'est normal, les vars sont déjà dans `process.env`).

```bash
# Staging
scalingo -a fonds-argile-staging -region osc-fr1 run bash
# Prod
scalingo -a fonds-argile -region osc-secnum-fr1 run bash

# Puis, dans le conteneur :
pnpm ds:check-permissions
```

Lancer via l'alias `pnpm <script>` (ex. `pnpm ds:check-permissions`). `tsx` est une
dépendance de production, donc disponible dans le conteneur.

> **Gotcha pnpm/Scalingo** : par défaut, pnpm 11 vérifie les deps avant `pnpm <script>`
> et relance un `pnpm install` complet — qui **OOM (SIGKILL)** le conteneur one-off
> (RAM limitée). On désactive ce comportement via `verifyDepsBeforeRun: false` dans
> [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml), ce qui rend `pnpm <script>`
> identique en local et sur Scalingo. En secours, on peut toujours bypasser pnpm :
> `node_modules/.bin/tsx scripts/ops/<cat>/<script>.ts`.

Les scripts **autonomes** (sans import `@/`, comme `check-ds-permissions` et
`fetch-demarche-schema`) sont les plus robustes ; ceux qui importent `@/` nécessitent
`--tsconfig scripts/tsconfig.json`.

## Index

| Script                                                           | Type      | Rôle                                                                                                                                                                                                            | Lancement                                                                             |
| ---------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [`audit-parcours-ds-integrity.ts`](#audit-parcours-ds-integrity) | read-only | Détecte les parcours dont l'état interne n'a pas de dossier DS correspondant                                                                                                                                    | `tsx scripts/ops/audit/audit-parcours-ds-integrity.ts`                                |
| [`audit-dossiers-bloques.ts`](#audit-dossiers-bloques)           | read-only | Parcours bloqués sur le dossier de l'étape courante (en_construction/en_instruction), cross-check DS optionnel                                                                                                  | `pnpm audit:dossiers-bloques`                                                         |
| `securite/chercher-ip-suspectes.sh`                              | read-only | Cherche des adresses IP (incident, fournisseur) dans les journaux Scalingo de l'app et de sa base, depuis le poste ; voir [`incidents/secrets-compromis.md` § 5](../../docs/ops/incidents/secrets-compromis.md) | `bash scripts/ops/securite/chercher-ip-suspectes.sh --env production --ips <fichier>` |
| `verifier-en-tetes.ts`                                           | read-only | Compare les en-têtes de sécurité servis par un site déployé à ceux de `en-tetes-http.ts` (aucun accès base)                                                                                                     | `pnpm audit:en-tetes <https://site>`                                                  |
| [`analyser-ecarts-dn.ts`](#analyser-ecarts-dn)                   | read-only | Explique, dossier par dossier, l'écart entre une démarche DN et les compteurs de `/stats` (déposés, validés)                                                                                                    | `pnpm ds:analyser-ecarts`                                                             |
| [`audit-epci-fallback.ts`](#audit-epci-fallback)                 | read-only | Liste les EPCI des dossiers absents du référentiel SEO (affichés en code brut dans le filtre AMO) et les catégorise via geo.api                                                                                 | `tsx scripts/ops/audit/audit-epci-fallback.ts`                                        |
| [`fix-double-progression-amo.ts`](#fix-double-progression-amo)   | **écrit** | Détecte et corrige les parcours victimes du bug double-progression AMO (régression vers eligibilite/todo)                                                                                                       | `pnpm fix:double-progression`                                                         |
| [`verify-dashboard-stats.ts`](#verify-dashboard-stats)           | read-only | Vérifie que les stats du tableau de bord correspondent aux requêtes SQL équivalentes                                                                                                                            | `tsx scripts/ops/audit/verify-dashboard-stats.ts`                                     |
| [`fix-missing-epci.ts`](#fix-missing-epci)                       | **écrit** | Backfill du code EPCI sur les parcours qui en sont dépourvus (via `geo.api.gouv.fr`)                                                                                                                            | `pnpm fix:epci`                                                                       |
| [`normaliser-codes-geo.ts`](#normaliser-codes-geo)               | **écrit** | Remet au format officiel les codes géo stockés en nombres (département `3` → `03`), qui cachaient les dossiers 01 à 09 aux agents                                                                               | `pnpm fix:codes-geo`                                                                  |
| [`fusionner-dossier-invite.ts`](#fusionner-dossier-invite)       | **écrit** | Fusionne un dossier créé par un agent (jamais réclamé) dans le compte FranceConnect que le demandeur avait déjà : actions et simulation déplacées, stub supprimé ; ou supprime seulement le stub                | `pnpm fix:fusionner-invite`                                                           |
| [`reouvrir-demande.ts`](#reouvrir-demande)                       | **écrit** | Ré-ouvre une demande refusée par l'AMO (changement d'avis) : statut refusé -> en_attente + token frais (+ email)                                                                                                | `pnpm fix:reouvrir-demande`                                                           |
| [`detacher-amo.ts`](#detacher-amo)                               | **écrit** | Détache l'AMO d'un parcours (passage en « sans AMO ») : AMO choisi avant l'arrêté, le demandeur veut continuer seul                                                                                             | `pnpm fix:detacher-amo`                                                               |
| [`purge-comptes-test-fc.ts`](#purge-comptes-test-fc)             | **écrit** | Supprime (cascade) les comptes demandeurs de test FranceConnect du CSV mocké FC low — staging/local uniquement, refus en prod                                                                                   | `pnpm fix:purge-comptes-test-fc`                                                      |
| [`backfill-brevo-attributes.ts`](#backfill-brevo-attributes)     | **écrit** | Recalcule et pousse (upsert, sans rejouer les évènements) l'état complet des attributs Brevo pour tous les contacts                                                                                             | `pnpm fix:backfill-brevo`                                                             |
| [`backfill-actions-audit.ts`](#backfill-actions-audit)           | **écrit** | Rejoue dans `parcours_actions` les réponses Aller-vers et les archivages passés, à leur date d'origine                                                                                                          | `pnpm fix:backfill-actions-audit`                                                     |
| `lier-amo-oblig.ts`                                              | **écrit** | Crée la demande à l'AMO des dossiers qualifiés éligibles par un Aller-vers mais sans validation AMO, en département à AMO imposée                                                                               | `pnpm fix:lier-amo-oblig`                                                             |
| `rattacher-amo.ts`                                               | **écrit** | Rattache de nouveau l'AMO aux parcours détachés à tort (« Ne plus accompagner ») dans un département où elle est obligatoire                                                                                    | `pnpm fix:rattacher-amo`                                                              |
| `mandat-financier.ts`                                            | **écrit** | Passe en mandataire financier les validations éligibles restées sans réponse (antérieures au 20/07/2026) des structures données par SIRET                                                                       | `pnpm fix:mandat-financier --siret=<siret>`                                           |
| `reclasser-source-autre.ts`                                      | **écrit** | Reclasse en « Assurance » ou « Site gouvernemental » les sources d'acquisition « Autre » dont la précision libre contient un mot-clé connu                                                                      | `pnpm fix:reclasser-source-autre`                                                     |
| [`cas-de-test.ts`](#cas-de-test)                                 | read-only | Prépare une session de tests manuels : les cas visibles par un compte donné, par scénario, avec URLs directes                                                                                                   | `pnpm qa:cas-de-test`                                                                 |
| [`debug-matomo-events.ts`](#debug-matomo-events)                 | read-only | Diagnostic des doublons d'événements Matomo (funnel simulateur)                                                                                                                                                 | `tsx scripts/ops/debug/debug-matomo-events.ts`                                        |
| [`mesurer-matomo.ts`](#mesurer-matomo)                           | read-only | Durée et taille des requêtes Matomo des pages de statistiques, sans afficher de chiffre                                                                                                                         | `tsx scripts/ops/debug/mesurer-matomo.ts`                                             |
| [`fetch-demarche-schema.ts`](#fetch-demarche-schema)             | read-only | Dump les champs + annotations d'une démarche DS avec leurs IDs (alimente `ds-field-ids.ts`)                                                                                                                     | `pnpm ds:fetch-schema <numero>`                                                       |
| [`check-ds-permissions.ts`](#check-ds-permissions)               | read-only | Vérifie que le token GraphQL a accès à chaque démarche configurée (sinon synchro KO)                                                                                                                            | `pnpm ds:check-permissions`                                                           |
| `fetch-pieces-justificatives.ts`                                 | read-only | Liste les pièces justificatives de chaque démarche configurée, avec leur modèle, leur catégorie et leur condition (à relancer à chaque évolution d'un formulaire DN)                                            | `pnpm ds:fetch-pieces`                                                                |
| `backfill-processed-at.ts`                                       | **écrit** | Recopie la date de décision DN (`dateTraitement`) dans `processed_at` des dossiers en état final, parcours archivés et complétés compris                                                                        | `pnpm ds:backfill-processed-at`                                                       |
| `rattraper-mandat-financier.ts`                                  | **écrit** | Reprend de DN le mandat « administratif et financier » des parcours archivés ou complétés, que le CRON ne visite pas ; ne remplit que les NULL                                                                  | `pnpm ds:rattraper-mandat-financier`                                                  |
| `controler-avis-impot.ts`                                        | **écrit** | Contrôle l'avis d'imposition de dossiers d'éligibilité et écrit les annotations d'instruction dans DN, comme le CRON (ADR-0043)                                                                                 | `pnpm ds:controler-avis-impot --tous`                                                 |
| `inspecter-avis-impot.ts`                                        | read-only | Montre ce que DN a lu des avis d'imposition d'un dossier, à côté des déclaratifs et du verdict ; valeurs masquées par défaut                                                                                    | `pnpm ds:inspecter-avis-impot --dossier=<n>`                                          |
| `lister-instructeurs.ts`                                         | read-only | Liste les instructeurs d'une démarche, leur id GraphQL et les groupes où chacun manque (choix de `DEMARCHES_SIMPLIFIEES_INSTRUCTEUR_ID`)                                                                        | `pnpm ds:lister-instructeurs <numero>`                                                |
| [`sync-erreurs/`](sync-erreurs/README.md)                        | mixte     | Dossiers DN en erreur de synchro : sonde, relink, réconciliation, registre des tentatives, faux dépôts                                                                                                          | voir son README                                                                       |
| [`extend-expired-tokens.sql`](#extend-expired-tokens)            | **écrit** | Repousse d'un an l'expiration de **tous** les tokens AMO non utilisés, expirés ou non                                                                                                                           | `psql -f scripts/ops/sql/extend-expired-tokens.sql`                                   |
| [`cleanup-staging.sql`](#cleanup-staging)                        | **écrit** | Nettoyage destructif d'une BDD staging : vide l'historique de synchro et supprime tous les `users` (cascade)                                                                                                    | `psql -f scripts/ops/sql/cleanup-staging.sql`                                         |

## Détails

### audit-parcours-ds-integrity

Cible : parcours avec `current_step IN (diagnostic, devis, factures)` mais sans `dossiers_demarches_simplifiees` correspondant. Cherche par email côté DS pour proposer un rattachement manuel.

```bash
tsx scripts/ops/audit/audit-parcours-ds-integrity.ts
tsx scripts/ops/audit/audit-parcours-ds-integrity.ts --csv=rapport.csv
tsx scripts/ops/audit/audit-parcours-ds-integrity.ts --parcours-id=<uuid>
tsx scripts/ops/audit/audit-parcours-ds-integrity.ts --anonymize   # masque les PII
```

**Prérequis** : `.env.local` avec `DATABASE_URL` + `DEMARCHES_SIMPLIFIEES_*`.

### audit-dossiers-bloques

Parcours actifs bloqués sur le dossier de leur **étape courante**. Audite par défaut
les deux statuts : `en_construction` (déposé, en attente d'instruction, cf.
[ADR-0009](../../docs/adr/0009-semantique-statut-ds-depose-vs-brouillon.md)) et
`en_instruction` (déposé mais qui n'avance pas). Un brouillon, sans `ds_status`, n'y figure
pas. Sortie : répartition par étape/statut et par ancienneté. Avec `--check-ds`, croise
chaque dossier avec son vrai statut DS pour séparer **drop-off** (DS aussi en_construction ;
libellé antérieur à ADR-0009, c'est un dépôt en attente, pas un bug) de **désync** (DS plus avancé
que nous = bug) et des cas **DS supprimé/inaccessible** (démarche test/permission, cf.
[ADR-0011](../../docs/adr/0011-instance-unique-ds-et-permissions-token.md)).

```bash
pnpm audit:dossiers-bloques                       # les 2 statuts (défaut)
pnpm audit:dossiers-bloques --check-ds            # + vrai statut DS (drop-off vs désync)
pnpm audit:dossiers-bloques --only=en_instruction # un seul statut
pnpm audit:dossiers-bloques --older-than=30       # bloqués depuis > 30 jours
pnpm audit:dossiers-bloques --check-ds --csv=rapport.csv --anonymize
```

**Prérequis** : `.env.local` avec `DATABASE_URL` (+ `DEMARCHES_SIMPLIFIEES_GRAPHQL_*` si `--check-ds`).

### analyser-ecarts-dn

Rapproche les dossiers d'une démarche DN des compteurs de `/stats`, numéro par numéro, en lecture seule des deux côtés (contrairement à `ds:reconcilier`, qui écrit dans la file d'observations même en dry-run). Le rapport décompose :

- **les déposés** : DN = base − dossiers que DN ne liste plus (supprimés, en corbeille, introuvables, ou pointeurs déposés sans numéro DN) + dossiers que DN compte et pas `/stats`, classés par cause (pointeur sans dépôt enregistré, numéro connu du seul registre, lien FPA vers un parcours perdu ou supprimé, dossier prérempli sans lien, dossier créé directement dans DN) ;
- **les validés** : les acceptés DN absents du graphique (décision du mois en cours, date de décision manquante, état pas encore à jour, hors périmètre) et les validés en base que DN ne dit pas acceptés ;
- **les états divergents** des dossiers connus des deux côtés, avec leur cause probable (classé sans suite dans DN et jamais recopié en base, parcours archivé ou complété hors du CRON, synchro en erreur depuis la dernière lecture réussie, ou ancienne) ;
- **les dates de décision** qui diffèrent de plus d'un jour.

Le bilan se referme : un résidu non nul signale un cas qui échappe au classement. Seule l'annotation du lien FPA est demandée à DN, filtrée par son identifiant ; aucune donnée d'usager ni champ du formulaire. Les erreurs affichées sont réduites à l'opération, la page et un code, jamais au message d'une API ou d'une requête SQL.

```bash
pnpm ds:analyser-ecarts                    # éligibilité, numéros anonymisés, 10 par catégorie
pnpm ds:analyser-ecarts --detail           # listes complètes
pnpm ds:analyser-ecarts --no-anonymize     # numéros DN en clair, pour agir dessus
pnpm ds:analyser-ecarts --step=diagnostic  # autre démarche
```

**Prérequis** : `DATABASE_URL` + `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_*` + `DEMARCHES_SIMPLIFIEES_ID_*` (déjà injectés dans un one-off Scalingo).

### audit-epci-fallback

Le filtre EPCI du listing AMO (espace-agent) affiche le **nom** de l'EPCI quand son SIREN figure dans le référentiel SEO (`src/features/seo/data/generated/epci.json`, ~163 EPCI), sinon retombe sur le **code brut**. Ce script liste les codes EPCI des dossiers absents du référentiel, compte les dossiers concernés, et catégorise chaque cas via `geo.api.gouv.fr` :

- **hors top-300** : EPCI d'un département couvert mais absent du référentiel — le générateur SEO ne récupère que les 300 communes les plus peuplées par département (`COMMUNES_PAR_DEPARTEMENT`), donc les EPCI de petites communes manquent.
- **hors zone** : EPCI d'un département non couvert par le dispositif.
- **code invalide** : SIREN inconnu de geo.api (périmé / fusion d'EPCI).

Sur une copie de prod, le résultat attendu est **0 fallback** (les vrais dossiers sont dans des EPCI référencés). Des fallbacks signalent en général des **données de staging non clean** (EPCI fictifs des seeds `fake-parcours`).

```bash
tsx scripts/ops/audit/audit-epci-fallback.ts
```

**Prérequis** : `.env.local` avec `DATABASE_URL`.

### fix-double-progression-amo

Détecte et corrige les parcours victimes du bug double-progression AMO (cf. [`../../docs/parcours/INCIDENT-double-progression-amo.md`](../../docs/parcours/INCIDENT-double-progression-amo.md)) : parcours en `diagnostic/devis/factures` sans dossier DS d'éligibilité. Le script détecte les cas lui-même (même critère que l'audit), les catégorise, et ramène les parcours concernés à `eligibilite/todo`. Pas de mapping JSON à produire.

Trois catégories, traitées différemment :

| Catégorie          | Critère                                                                                        | Traitement                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **régressable**    | aucun dossier DS                                                                               | régression directe (`--apply`)                                     |
| **cleanup requis** | dossiers downstream uniquement sans `ds_status` (brouillons jamais déposés, ex. cas "Edouard") | suppression des brouillons + régression (`--apply --with-cleanup`) |
| **à reviewer**     | au moins un dossier downstream déposé (`en_construction` depuis ADR-0009, `en_instruction`…)   | jamais touché automatiquement — listé pour intervention humaine    |

Trois niveaux d'engagement croissants :

```bash
pnpm fix:double-progression                          # dry-run : affiche le plan
pnpm fix:double-progression --anonymize              # dry-run, PII masquées (partage)
pnpm fix:double-progression --apply                  # corrige les régressables (cat. 1)
pnpm fix:double-progression --apply --with-cleanup   # corrige aussi les cas "Edouard" (cat. 2)
pnpm fix:double-progression --parcours-id=<uuid>     # cible un seul parcours
```

La régression est un UPDATE conditionnel sur `current_step IN (diagnostic,devis,factures)` (skip si l'état a changé entre la détection et l'apply). La suppression des brouillons est conditionnée sur `ds_status IS NULL`. Suppression et régression vont ensemble par parcours, en transaction : si un brouillon a été déposé ou l'étape modifiée depuis la détection, rien n'est écrit et le parcours est compté en skip.

**Vérification post-fix** : relancer en dry-run doit afficher 0 régressable / 0 cleanup requis. Relancer à J+3 et J+7 pour confirmer qu'aucun nouveau cas n'apparaît (le fix serveur d'idempotence tient).

**Prérequis** : `.env.local` avec `DATABASE_URL` (l'API DS n'est pas sollicitée).

### verify-dashboard-stats

Joue les mêmes requêtes Drizzle que le service `tableau-de-bord` et affiche les résultats avec les SQL équivalents (utile quand un chiffre du dashboard semble suspect).

```bash
tsx scripts/ops/audit/verify-dashboard-stats.ts
tsx scripts/ops/audit/verify-dashboard-stats.ts --periode 30j
tsx scripts/ops/audit/verify-dashboard-stats.ts --periode 30j --departement 24
```

### fix-missing-epci

Backfill du `logement.epci` sur ~10 parcours qui en sont dépourvus (problème historique). Utilise `geo.api.gouv.fr` pour résoudre commune → EPCI.

```bash
pnpm fix:epci                   # dry-run : liste les EPCI trouvés, n'écrit rien
pnpm fix:epci --apply           # écrit l'EPCI dans la simulation
```

### normaliser-codes-geo

Les simulations de novembre 2025 à janvier 2026 stockent les codes géographiques en nombres
(`code_departement: 3`, `commune: 3023` ; 104 en production le 2026-11-02, aucune depuis). Comparé en chaîne, `3` ne retrouve pas `03` : le dossier sortait du
listing, du détail et des stats des agents des départements 01 à 09. `matchesTerritoire`
normalise désormais à la lecture ; le script corrige les données pour les autres lecteurs.
Traite la simulation du demandeur, celle de l'agent et son baseline, sans toucher
`updated_at`. Dry-run par défaut.

```bash
pnpm fix:codes-geo                                # inventaire par champ et par département
pnpm fix:codes-geo --apply                        # relit sous verrou et corrige, en une transaction
pnpm fix:codes-geo --parcours-id=<uuid> --apply   # un seul parcours
```

### fusionner-dossier-invite

Un agent qui ne retrouve pas un demandeur dans sa liste lui crée un dossier et l'invite. Si
le demandeur avait déjà un compte FranceConnect, le rattachement est impossible (un `fc_id`
par compte) : il continue de se connecter sur l'ancien, et le travail de l'agent reste sur un
dossier que personne n'ouvrira. Le script garde le compte FranceConnect, le seul où le
demandeur peut se connecter, y déplace les actions du dossier invité, y copie la simulation de
l'agent (si le compte n'en a pas, et seulement complète si le compte a déjà celle du demandeur :
l'affichage lit l'agent d'abord) et le téléphone saisi (s'il en manque), puis supprime le
stub. La validation AMO n'est pas touchée : l'AMO ré-ouvre ou accepte depuis l'espace agent.

Refuse un stub déjà réclamé ou sorti de l'étape invitation, un compte sans FranceConnect, un
dossier invité portant un formulaire DN ou une qualification, deux adresses différentes
(`--adresses-differentes` après vérification), et un compte cible qui a déjà un formulaire DN quand
la simulation de l'agent devrait y être copiée : le préremplissage ne sait que créer, le formulaire
divergerait. Si le compte n'a aucune simulation, celle de l'agent devient aussi la sienne (même règle
qu'une correction d'agent, FLOW-AND-SYNC § 2.12). En `--apply`, les deux dossiers sont relus et
verrouillés dans la transaction, et ces contrôles refaits : rien n'est écrit si l'état a changé
depuis le dry-run. Lancer `fix:codes-geo` avant, pour que la simulation recopiée en baseline soit
déjà au format officiel.

Deux options, à n'utiliser que sur décision métier, paire par paire :

- `--avec-qualifications` reprend aussi les qualifications Aller-vers du dossier invité, au lieu de
  refuser la fusion.
- `--supprimer-seulement` supprime le dossier invité avec ses actions, ses qualifications et sa
  validation, sans rien reprendre sur le compte : recopier d'abord ce qui doit rester (une note de
  qualification, en commentaire sur le compte). Le compte reste exigé, comme preuve du doublon ; les
  mêmes garde-fous s'appliquent, sauf celui du formulaire DN du compte, rien n'y étant copié.

```bash
pnpm fix:fusionner-invite --invite=<id> --compte=<id>    # dry-run ; id de parcours ou de validation (URL agent)
pnpm fix:fusionner-invite --invite=<id> --compte=<id> --apply
pnpm fix:fusionner-invite --invite=<id> --compte=<id> --avec-qualifications [--apply]
pnpm fix:fusionner-invite --invite=<id> --compte=<id> --supprimer-seulement [--apply]
```

### reouvrir-demande

Ré-ouvre une demande refusée par l'AMO quand le demandeur « se réveille » (changement
d'avis). Mince wrapper CLI autour du service `reouvrirDemandeRefusee` — le **même** que
le bouton UI « Ré-ouvrir la demande » de l'espace agent. Remet la validation refusée
(`logement_non_eligible` / `accompagnement_refuse`) en `en_attente`, désarchive le
parcours (`prospect`, `archived_at` -> NULL, `current_status` -> `en_instruction`) et
crée un token de validation frais (90 j). `--send-email` ré-envoie le mail à l'AMO
(nécessite un code INSEE demandeur ou agent). Dry-run par défaut.

> Le script n'écrit pas d'entrée d'audit `parcours_actions` (action ops, pas un agent
> connecté) ; le traçage QUI/QUAND ne concerne que la ré-ouverture via l'UI.

```bash
pnpm fix:reouvrir-demande --nom=Dupont                          # dry-run, trouve par nom (ILIKE)
pnpm fix:reouvrir-demande --parcours-id=<uuid>                  # dry-run
pnpm fix:reouvrir-demande --parcours-id=<uuid> --apply          # applique (sans email)
pnpm fix:reouvrir-demande --parcours-id=<uuid> --apply --send-email
```

### detacher-amo

Détache l'AMO d'un parcours et le bascule en « sans AMO » quand le demandeur veut
poursuivre seul. Cas d'usage : un AMO avait été choisi alors qu'il était obligatoire,
puis l'arrêté a rendu l'AMO facultatif ; aucun écran ne permet d'annuler
l'accompagnement une fois l'AMO choisi → opération manuelle. Reproduit l'état cible du
flux UI « renoncer à l'AMO » (`skipAmoStepForUser`) mais en partant d'un AMO **déjà
choisi ou validé**, ce que l'UI ne couvre pas.

Effet (en transaction) : `parcours_amo_validations` -> `statut = sans_amo`,
`attribution_mode = aucun`, `entreprise_amo_id = NULL`, purge commentaire / `validee_at`
/ tracking email ; les tokens AMO encore actifs sont invalidés (`used_at = now`, sinon
l'AMO pourrait valider via le vieux lien email). Progression d'étape : si le parcours
est encore à `choix_amo`, il avance à `eligibilite/todo` (comme le « skip » UI) ; s'il a
déjà dépassé `choix_amo`, l'étape est **inchangée** (on détache seulement l'AMO). Le
responsable bascule sur l'aller-vers du territoire (résolution par `rgaSimulationData`).
Dry-run par défaut.

> Le script n'écrit pas d'entrée d'audit `parcours_actions` (action ops, pas un agent
> connecté).

```bash
pnpm fix:detacher-amo --nom=Dupont                     # dry-run, trouve par nom (ILIKE)
pnpm fix:detacher-amo --parcours-id=<uuid>             # dry-run
pnpm fix:detacher-amo --parcours-id=<uuid> --apply     # applique
```

**Prérequis** : `.env.local` avec `DATABASE_URL` (l'API DS n'est pas sollicitée).

### purge-comptes-test-fc

Supprime les comptes demandeurs de **test FranceConnect** (et tout leur historique) issus
du CSV des citoyens mockés de l'IdP FC « low »
([`base.csv`](https://github.com/france-connect/sources/blob/main/docker/volumes/fcp-low/mocks/idp/databases/citizen/base.csv)).
Ces comptes n'existent qu'en integration/low (staging + local) : la connexion FC y passe
par un IdP mocké, la prod utilise le vrai FranceConnect. Le CSV est lu **en live** à
chaque exécution (pas de snapshot commité). La correspondance se fait sur l'**email** FC
(seul champ commun : le CSV n'expose pas de `sub`/`fcId`).

Effet : `db.delete(users)` sur les emails matchés, dans une transaction. La cascade DB
efface `parcours_prevention` puis `dossiers_demarches_simplifiees`,
`parcours_amo_validations` (→ `amo_validation_tokens`), `parcours_actions`,
`prospect_qualifications`, `sync_run_entries`. `agents`, `entreprises_amo` et `sync_runs`
ne sont pas touchés. Dry-run par défaut (liste + cascade prévisualisées, emails
anonymisés).

> **Garde-fou** : refus catégorique si `NEXT_PUBLIC_APP_ENV === "production"` (aucun
> override). À ne lancer qu'en staging ou local.

```bash
pnpm fix:purge-comptes-test-fc                          # dry-run
pnpm fix:purge-comptes-test-fc --apply                  # supprime
pnpm fix:purge-comptes-test-fc --email=test@yopmail.com --apply   # un seul compte
pnpm fix:purge-comptes-test-fc --no-anonymize           # emails/noms en clair
```

**Prérequis** : `.env.local` avec `DATABASE_URL` + `NEXT_PUBLIC_APP_ENV` ; accès réseau à
raw.githubusercontent.com pour le CSV.

> Pour **repartir d'un staging propre** avant une session de test, préférer
> `pnpm seed:staging --yes-staging --purge-fc` : il enchaîne cette purge et le re-seed dans le
> bon ordre (les comptes FC d'abord, sinon `amo-av` leur retire leur validation AMO et les
> laisse à moitié dépouillés). Logique partagée dans `scripts/ops/lib/purge-fc.ts`.

### backfill-brevo-attributes

Recalcule et pousse (upsert de contact, **jamais** de `trackEvent` — les évènements
historiques ne sont pas rejoués) l'état courant complet des attributs Brevo pour tous les
parcours. Contexte : les attributs ne sont poussés qu'au moment d'un évènement métier, donc
un contact créé avant l'ajout d'un attribut au contrat (ex. `CONSEILLER_*`, `ADMIN_URL`)
reste figé sur les anciennes données, ce qui fait planter les Automations qui comptent
dessus (cf. [docs/emails/BREVO-LIFECYCLE.md](../../docs/emails/BREVO-LIFECYCLE.md)).

Réutilise les mêmes fonctions que les hooks live (`buildContactAttributes`,
`buildConseillerAttributes`) pour les attributs génériques, et redérive depuis la vérité DB
actuelle les attributs d'état normalement posés par les hooks événementiels (`A_AMO` /
`AMO_STATUT` depuis `parcours_amo_validations.statut`, `DS_STATUT` depuis
le dossier DS de l'étape courante, `CREE_PAR_CONSEILLER` depuis `created_by_agent_id`). No-op
propre si la synchro Brevo est désactivée. Dry-run par défaut.

```bash
pnpm fix:backfill-brevo                          # dry-run, tous les parcours
pnpm fix:backfill-brevo --apply
pnpm fix:backfill-brevo --parcours-id=<uuid> --apply
pnpm fix:backfill-brevo --sleep=300              # ralentit (défaut 150ms entre upserts)
pnpm fix:backfill-brevo --no-anonymize           # emails en clair
```

**Prérequis** : `.env.local` complet (`DATABASE_URL` + `BREVO_API_KEY` +
`BREVO_CONTACT_LIST_ID` + reste de la config serveur, lue via `getServerEnv()` par
`resolveAdminUrl`).

### backfill-actions-audit

Rattrape l'historique des évènements qui n'écrivaient pas encore d'action (ADR-0028) :
réponses des Aller-vers (`prospect_qualifications`) et archivages
(`parcours_prevention.archived_at`). Les tables sources gardent la **date d'origine**, que le
script réutilise — les actions ne sont pas datées du jour du rattrapage.

Idempotent : aucune écriture si une action du même type existe déjà à la même date, ni si une
action encadre déjà l'archivage (la décision qui a archivé porte l'information). Non
rattrapables et comptés comme tels : un dé-archivage passé (aucune trace en base) et un
archivage sans `archived_by` (pas d'auteur, donc pas de snapshot). Dry-run par défaut.

```bash
pnpm fix:backfill-actions-audit                            # dry-run, tous les parcours
pnpm fix:backfill-actions-audit --apply
pnpm fix:backfill-actions-audit --parcours-id=<uuid> --apply
```

**Prérequis** : `.env.local` (ou vars Scalingo) avec la config DB.

### cas-de-test

Répond à « avec CE compte, sur QUEL dossier dérouler la checklist ? ». Prend en entrée le
compte dont on a les identifiants, résout son périmètre réel via `getDossiersByAgent` (le
service du listing espace agent, donc la même visibilité que l'app), et classe ce qu'il voit
par scénario de test avec l'URL directe.

Passer par le service et non par du SQL est délibéré : la visibilité dépend du scope
territorial ET du responsable du dossier (cf. RBAC-ROLES §5 et §6). Une requête indépendante
diverge au premier cas tordu et annonce des dossiers qui renvoient un 404.

Les scénarios sont déclarés dans [`scenarios.ts`](qa/scenarios.ts) : en ajouter un quand on
ajoute un flux, pour ne pas redécouvrir les préconditions à chaque PR.

Aucun nom, email ni téléphone de demandeur en sortie (parcours id + commune suffisent pour
naviguer) ; les emails d'agents sont affichés, ce sont des comptes professionnels.

```bash
pnpm qa:cas-de-test --comptes                        # comptes disponibles et ce qu'ils voient
pnpm qa:cas-de-test --agent=prenom.nom@structure.fr  # cas de test de ce compte
pnpm qa:cas-de-test --agent=... --markdown           # cases à cocher collables dans Notion
pnpm qa:cas-de-test --agent=... --scenario=dossier-archive --limit=5
pnpm qa:cas-de-test --multi-amo                      # EPCI et départements couverts par au moins deux AMO
```

**Les cas se consomment** : qualifier un prospect le retire du scénario « à qualifier ».
Relancer le script à chaque session. Quand un scénario ne sort aucun cas, il le dit — il
faut alors créer la précondition à la main.

**Prérequis** : `.env.local` (ou vars Scalingo) avec la config DB. Sur staging, lancer dans
un conteneur one-off (cf. « Exécution sur Scalingo » plus haut).

### debug-matomo-events

Diagnostic des doublons d'événements Matomo dans le funnel simulateur :

1. Ratio events/visits par étape
2. Ratio `type_logement` / `start` (signature de double-fire)
3. Ratio par jour sur 10 jours
4. Segmentation par device
5. Comparaison 7j vs 30j vs 90j

```bash
tsx scripts/ops/debug/debug-matomo-events.ts
tsx scripts/ops/debug/debug-matomo-events.ts --since=2026-04-09
```

### mesurer-matomo

Lance les requêtes Matomo des pages de statistiques (visites, résumé en `range`, rebonds, évènements et
rapports par dimension en sous-périodes, tunnel) et affiche pour chacune la durée, la taille et l'issue. Aucun
chiffre de fréquentation n'est affiché. À relancer avant et après un changement côté code ou côté Matomo.

```bash
tsx scripts/ops/debug/mesurer-matomo.ts
tsx scripts/ops/debug/mesurer-matomo.ts --jours=365 --departement=36 --delai=60
```

Une requête que Matomo n'a pas encore archivée est lente au premier passage, puis rapide : mesurer deux
fois avant de conclure. En production, chaque appel réel écrit aussi une ligne `[matomo] appel …` dans
les logs (`duree=`, `issue=`).

### fetch-demarche-schema

Dump le schéma complet d'une démarche DS : **champs publics ET annotations privées**, avec
pour chacun `id` (base64 `Champ-<stable_id>`), `label`, type et options. Se termine par un
bloc `=== RESUME IDS (copier-coller) ===` directement exploitable pour alimenter
[`ds-field-ids.ts`](../../src/features/parcours/dossiers-ds/domain/value-objects/ds-field-ids.ts).

```bash
pnpm ds:fetch-schema 126061                                 # numéro de démarche requis
```

Les IDs de champs sont **stables au clonage** d'une démarche : vérifié en juillet 2026,
l'éligibilité staging (146377) et prod (126061) exposent exactement les mêmes IDs, ce qui
justifie de les coder en dur. Attention en revanche aux **annotations privées ajoutées à la
main**, qui elles divergent (« Lien vers le dossier FPA » : `…NjY4NzQ3NQ==` en staging vs
`…NjY4NzQ1Mg==` en prod) — les revérifier par environnement avant de s'y fier.

### check-ds-permissions

Vérifie que le compte derrière `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` est bien
instructeur/admin de **chaque** démarche configurée (`eligibilite`, `diagnostic`,
`devis`, `factures`). Une démarche en `UNAUTHORIZED` bloque silencieusement la
synchro des dossiers de cette étape (cf. [ADR-0011](../../docs/adr/0011-instance-unique-ds-et-permissions-token.md)).
Sort en `exit 1` si au moins une démarche de l'instance configurée est inaccessible.

```bash
pnpm ds:check-permissions                                   # instance configurée (env)
pnpm ds:check-permissions --strict                          # après rotation du jeton : les 4 démarches, toutes OK
tsx scripts/ops/ds/check-ds-permissions.ts --instance=both     # teste les 2 domaines DS
```

Sans `--strict`, une démarche non configurée est ignorée et une démarche `NOT_FOUND` ne fait pas échouer le
script. Ni l'un ni l'autre mode ne vérifie l'**écriture** des annotations : la requête ne lit que le numéro,
le titre et l'état de la démarche.

**Prérequis** : `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` + `DEMARCHES_SIMPLIFIEES_ID_*`
(en local via `.env.local` ; sur Scalingo les variables sont déjà injectées, voir
[Exécution sur Scalingo](#exécution-sur-scalingo)).

### extend-expired-tokens

Repousse à un an l'expiration de **tous** les tokens AMO non utilisés (`amo_validation_tokens.used_at IS NULL`), expirés ou non. À utiliser uniquement si nécessaire pour débloquer un AMO ou un test, jamais en prod sans raison documentée.

### cleanup-staging

**DESTRUCTIF**. Vide `sync_run_entries` et `sync_runs`, puis supprime tous les `users` : la cascade emporte parcours, dossiers, validations AMO et jetons. Ne touche ni aux agents, ni aux structures, ni aux tables de référence (rga_zones, catastrophes_naturelles, entreprises_amo, allers_vers).

À utiliser comme prérequis avant un `seed:staging` si la BDD n'est pas vide et qu'on veut repartir from-scratch sans tout reset.
