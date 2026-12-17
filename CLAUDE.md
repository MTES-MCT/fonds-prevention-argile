# CLAUDE.md

Guide pour Claude Code sur le projet Fonds Prévention Argile.

## Projet

Application Next.js pour la gestion du fonds de prévention des risques liés au retrait-gonflement des argiles (RGA). Projet Beta.gouv.

## Commandes principales

```bash
pnpm start:dev      # Démarrer en développement
pnpm build          # Build production
pnpm test           # Lancer les tests
pnpm test:watch     # Tests en mode watch
pnpm lint           # ESLint
pnpm typecheck      # Vérification TypeScript
pnpm validate       # typecheck + lint + test + Talisman
pnpm format         # Prettier
```

## Base de données

```bash
pnpm db:start       # Démarrer PostgreSQL (Docker)
pnpm db:push        # Appliquer le schema Drizzle
pnpm db:migrate     # Lancer les migrations
pnpm db:studio      # Drizzle Studio (GUI)
pnpm db:generate    # Générer les migrations
pnpm db:restore     # Restaurer un dump dans la base locale, pseudonymisé (cf. docs/ops/db-local.md)
```

## Stack technique

- **Framework**: Next.js 15 (App Router)
- **UI**: DSFR (Design Système de l'État Français)
- **BDD**: PostgreSQL + Drizzle ORM
- **Tests**: Vitest + Testing Library
- **Style**: Tailwind CSS
- **Package manager**: pnpm

## Structure du code

```
src/
├── app/              # Routes Next.js (App Router)
├── features/         # Fonctionnalités métier
│   ├── auth/         # Authentification (FranceConnect, ProConnect), rôles et permissions
│   ├── backoffice/   # Espaces agents : administration, espace-agent
│   ├── parcours/     # Parcours utilisateur
│   │   ├── amo/      # AMO (Assistant Maîtrise d'Ouvrage)
│   │   ├── core/     # Logique commune parcours
│   │   └── dossiers-ds/  # Intégration Démarches Simplifiées
│   ├── public-stats/ # Statistiques publiques (/stats)
│   ├── rga-map/      # Carte des zones RGA
│   ├── seo/          # SEO et génération de données
│   ├── simulateur/   # Simulateur d'éligibilité RGA
│   └── vulnerabilite-rga/  # Simulateur de vulnérabilité (inactif en production)
└── shared/           # Code partagé
    ├── components/   # Composants réutilisables
    ├── database/     # Schema et repositories Drizzle
    ├── email/        # Templates et envoi d'emails
    └── types/        # Types TypeScript globaux
```

## Alias d'import

Utiliser `@/*` pour les imports depuis `src/`:

```typescript
import { ... } from "@/features/auth"
import { ... } from "@/shared/database/client"
```

## Architecture

Le projet suit une architecture orientée domaine (DDD-lite):

- `domain/entities/` - Entités métier
- `domain/types/` - Types du domaine
- `domain/value-objects/` - Objets valeurs
- `services/` - Logique métier
- `actions/` - Server Actions Next.js
- `adapters/` - Intégrations externes (APIs, etc.)

## Tests

- Fichiers de test: `*.test.ts` ou `*.test.tsx`
- Dans le même dossier que le fichier testé ou dans `__tests__/`
- Utiliser Vitest avec `describe`, `it`, `expect`

## Conventions de code

- TypeScript strict : typage explicite, jamais de `any` non casté
- Accents français obligatoires dans le texte user-facing (é, è, ê, à, ô, ç, î)
- Nommage fichiers : `*.actions.ts` (Server Actions), `*.service.ts`, `*.repository.ts`, `*.adapter.ts`
- Respecter le DSFR pour les composants UI
- Couleurs : toujours les **tokens DSFR** (`bg-(--background-default-grey)`, `text-(--text-mention-grey)`, `border-(--border-default-grey)`…), jamais les palettes Tailwind (`bg-white`, `text-gray-500`) — une couleur en dur ne suit pas le thème et rend le texte illisible au moindre écart. Garde-fou : `src/styles/couleurs-dsfr.test.ts` balaie tous les `.tsx` et échoue en nommant le fichier fautif
- Pas d'emojis dans le code ou les messages de sortie
- Commentaires de code : **1 ligne, jamais plus de 2**. Uniquement le _pourquoi_ non-évident, jamais la paraphrase du code. Le raisonnement détaillé (contexte, alternatives, décision) va dans le **message de commit** ou un **ADR**, pas dans le source.
  - Mauvais : bloc JSDoc de 6 lignes qui re-déroule la logique de la fonction.
  - Bon : `// Dérive du listing pour que le badge == « Tous les dossiers ».`

## Workflow

- Après implémentation, lancer `pnpm validate` (typecheck + lint + test + Talisman)
- Préférer lancer un test ciblé (`pnpm test path/to/file.test.ts`) plutôt que toute la suite — **sans `--`** : pnpm le transmet à Vitest, qui ignore alors le filtre et lance toute la suite (près de 350 fichiers)
- Lint avant commit : `pnpm format && pnpm lint`
- Produire du code, pas des plans (sauf si demandé explicitement)
- À chaque fin de fonctionnalité (groupe de commits / PR), **bumper la version** dans
  `package.json` selon SemVer : `feat` → minor (`1.17.0` → `1.18.0`), `fix`/`chore` →
  patch. Inclure le bump dans le même lot de commits que la feature.
- À chaque fin de fonctionnalité (groupe de commits / PR), **mettre à jour le `README.md`
  si nécessaire** (nouvelle commande, variable d'env, prérequis, changement d'usage
  visible). Si rien de pertinent ne change côté README, ne pas y toucher.

### Documentation à chaque PR / groupe de commits / fonctionnalité

- À chaque fonctionnalité (groupe de commits) ou PR, mettre à jour la doc impactée :
  `docs/ARCHITECTURE.md`, `docs/security/RBAC-ROLES.md`, `docs/parcours/FLOW-AND-SYNC.md`,
  `README.md`, et créer un ADR (`/adr`) si une décision structurante est prise.
  Pas de doc inutile : ne documenter que ce qui change réellement.
- **Toute modification d'une statistique** (calcul, source, unité, libellé, filtre), publique ou
  interne, met à jour `docs/stats/STATISTIQUES.md` dans la même PR : une ligne par statistique, ce
  qu'elle compte en une ou deux phrases. Une statistique ajoutée y entre, une supprimée en sort, et un
  écart corrigé quitte la section « Écarts connus ».
- **Toute modification du modèle de données** (table, colonne, clé JSONB, ou nouveau contenu écrit
  dans une colonne existante, comme un message qui recopie un nom) revérifie
  `docs/security/DONNEES-PERSONNELLES.md` et `scripts/dev/anonymiser.sql` dans la même PR : une donnée
  personnelle ou un jeton y est remplacé, sinon il part en clair à chaque restauration locale.
  `inventaire-donnees-personnelles.test.ts` attrape une colonne absente de l'inventaire, non traitée
  ou non contrôlée par le script, et une clé de `RGASimulationData` absente de sa liste ; il ne voit ni
  une autre clé JSONB, ni un nouveau contenu dans une colonne conservée : ces cas se vérifient à la main.
- Un sujet écarté d'une PR (retour de revue hors périmètre, arbitrage en attente, rattrapage à
  mesurer d'abord) va dans `docs/SUJETS-A-TRAITER.md`, avec son préalable ; l'entrée est retirée
  par la PR qui le traite.
- Vérifier les vulnérabilités à chaque fonctionnalité (groupe de commits) : lancer
  `pnpm audit` (et `pnpm audit --prod` pour isoler le runtime). Toute vulnérabilité
  nouvelle ou acceptée doit être tracée dans `docs/security/snyk-accepted-vulnerabilities.md`
  avec sévérité, chemin transitif et justification d'acceptation (ou plan de correction).
  Une faille High ou Critical acceptée se déclare en plus dans les deux listes d'exceptions de la
  CI, sinon l'audit du lundi et la revue des PR échouent : `docs/security/CONTROLES-CI.md` § 3.
- **Tout contrôle de sécurité ajouté, modifié ou retiré** (workflow, test méta, réglage du dépôt)
  met à jour `docs/security/CONTROLES-CI.md` dans la même PR.

### Tests E2E / UI à chaque PR

À chaque PR (ou groupe de commits livrant une fonctionnalité), proposer une
**checklist de tests manuels UI / E2E** que l'utilisateur déroulera pour valider la
branche.

> **Livrer la checklist dans la réponse, jamais dans un fichier commité.** Elle est
> destinée à être collée dans Notion et se périme avec la branche : la versionner dans
> `docs/` encombre le dépôt sans servir personne. Ne pas créer de `docs/qa/`, ne pas
> l'ajouter à un commit — l'écrire directement dans le message de fin de lot.

#### Structure : un bloc autonome par parcours

Chaque parcours testé est un bloc qu'on peut dérouler seul, sans lire les autres (pour se
les répartir à plusieurs) : titre + objectif, **données**, **à saisir**, étapes, cas limites,
remise à zéro. Les commandes à lancer avant tout parcours forment un bloc **Préparation** en
tête. La **non-régression** forme le dernier bloc, à part : elle ne se rattache à aucun
scénario métier.

````markdown
# Tests manuels — <titre de la fonctionnalité>

**Environnement** : local — `pnpm db:start`, `pnpm start:dev`, Mailhog sur http://localhost:8025

**Préparation** : une fois, avant le premier parcours.

```bash
<commande prête à copier>
```

→ <ce qu'il faut lire dans la sortie, et où ça sert>

---

## Parcours 1 — <nom court du scénario>

**Persona** : <demandeur (FranceConnect) | agent AMO | agent Aller-vers | super-administrateur>
**Objectif** : <ce qu'on cherche à prouver, une phrase>

**Données** (ce qui existe déjà)

- Compte FranceConnect : login `<login>` / `123` — libre en base, à consommer
- Compte agent (ProConnect) : `<email>` / `<mot de passe>` — <rôle, structure, territoire>
- Dossier concerné : http://localhost:3000/espace-agent/dossiers/<id> — <libellé du cas>

**À saisir** (ce que le parcours crée)

Dossier A — <à garder pour les parcours 2 à 4 | jetable> — depuis <URL complète de départ>

| Écran                    | Saisie                                                |
| ------------------------ | ----------------------------------------------------- |
| <titre exact de l'écran> | « <libellé exact du choix> »                          |
| <titre exact de l'écran> | <Champ> `<valeur>`, <champ facultatif> vide           |
| <écran avec suggestions> | Taper `<début>` puis cliquer la suggestion <laquelle> |

→ <résultat attendu une fois l'objet créé>

Refusés, rien n'est créé :

| Valeur saisie | Attendu              |
| ------------- | -------------------- |
| `<valeur>`    | <blocage ou message> |

**Étapes**

- [ ] Créer le dossier A → <résultat attendu>
- [ ] <action> → <résultat attendu>

**Cas limites**

- [ ] <action> → <résultat attendu>

**Remise à zéro** : `pnpm fix:purge-comptes-test-fc --email=<email> --apply` — <après le parcours N si un objet sert plus loin>

---

## Parcours N — Non-régression

- [ ] <action> → <résultat attendu>
````

Règles d'écriture :

- **Collable dans Notion** : cases à cocher Markdown (`- [ ]`), une action par ligne.
- **Une action, un attendu** séparés par `→`, en quelques mots. Pas de paragraphes.
- **Pas d'étapes numérotées** (`Étape 1`, `Étape 2`) : l'ordre de la liste porte déjà la
  séquence, et Notion ne numérote pas des cases à cocher. On insère une étape sans tout
  renuméroter.
- **Liens complets et cliquables**, jamais un chemin nu (`/mon-compte`) : `http://localhost:3000/...`
  en local, `https://staging.fonds-prevention-argile.beta.gouv.fr/...` pour une checklist staging
  (URL canonique ; l'URL Scalingo `fonds-argile-staging.osc-fr1.scalingo.io` répond aussi mais ne
  se donne pas dans une checklist).
- **Un bloc = un persona.** Ne jamais enchaîner demandeur et agent dans le même parcours :
  le contrôle côté agent d'un flux demandeur est un bloc à part. Un changement de compte est
  une **étape explicite** (« se déconnecter ou ouvrir une fenêtre privée, se connecter avec … »),
  jamais une ligne implicite du bloc « Données ».
- **Vérifier que le compte proposé voit réellement le cas**, rôle **et** territoire : la liste
  nominative des demandeurs exige `USERS_DETAIL_READ` (admins seulement), et un dossier dans un
  département non couvert n'apparaît dans aucun espace agent. Un compte qui ne voit rien fait
  perdre plus de temps qu'une étape manquante.
- **Couverture simple** : le chemin nominal + 1 à 2 cas limites qui touchent réellement au
  changement de la branche. Ne pas re-tester toute l'app, seulement la surface impactée.
- Quand le changement corrige un bug remonté (QA), inclure le **scénario de repro exact**.
- Français, accents. Pas d'emojis.
- Si la branche ne touche rien de visible côté UI, l'indiquer : « rien à tester côté UI ».

#### Le bloc « Données » : des cas réels, jamais des préconditions génériques

C'est le cœur du format. Une étape du type « ouvrir un prospect non qualifié de ton
territoire » coûte plus de temps à instancier qu'à dérouler : le bloc « Données » doit donner
le compte, le mot de passe et l'URL du dossier, et le bloc « À saisir » ce qui se tape, pour que
les étapes n'aient plus rien à résoudre.

**Comptes FranceConnect (demandeur).** Les citoyens mockés de l'IdP FC « low » (staging et
local) sont listés dans
[base.csv](https://github.com/france-connect/sources/blob/main/docker/volumes/fcp-low/mocks/idp/databases/citizen/base.csv).

- **On saisit le `login`, pas l'email** — piège classique, le CSV expose les deux.
- Le mot de passe est **`123` pour tous** les comptes du CSV.
- Toujours **vérifier que le compte est libre en base** avant de le proposer :
  `pnpm fix:purge-comptes-test-fc --no-anonymize` (dry-run) liste ceux **déjà pris** ; prendre
  un login dont l'email n'y figure pas. Un scénario « nouveau compte » a besoin d'un compte neuf.
- Écarter les identités piégeuses : `moins_16_ans` / `moins_18_ans` (mineurs) et les emails
  présents sur deux lignes du CSV.
- Donner la **commande de purge** en pied de bloc : le compte se consomme au premier passage.

**Comptes agents (ProConnect bac à sable).** Voir « Se connecter en tant qu'agent en local »
dans le [README](README.md) pour le diagnostic des échecs. Mots de passe :

| Compte                                  | Mot de passe       |
| --------------------------------------- | ------------------ |
| `user@yopmail.com`                      | `user@yopmail.com` |
| `userNN@yopmail.com` (ex. `user14@...`) | `password123`      |

`pnpm qa:cas-de-test --comptes` dit quels comptes existent en base, ce qu'ils voient et
lesquels sont marqués « COMPTE INEXPLOITABLE » (à écarter).

**Dossiers concernés.** `pnpm qa:cas-de-test --agent=<email> --markdown` sort, par scénario,
les dossiers réels du périmètre du compte **avec leur URL complète** : coller ces liens dans
le bloc « Données », pas sous les étapes.

**Territoires à plusieurs AMO.** `pnpm qa:cas-de-test --multi-amo` liste les EPCI et les
départements couverts par au moins deux AMO, où le demandeur doit choisir la sienne (ADR-0042).
Le seed pose la CA de Cambrai (200068500, deux AMO fictives) : l'adresse du bloc « Données » se
prend dans cet EPCI.

Qui lance `qa:cas-de-test` dépend de l'environnement visé :

- **tests en local** (cas courant) : Claude lance le script lui-même sur la base de dev et
  livre directement une checklist avec les liens dedans — rien à coller ;
- **tests sur staging** : Claude n'a pas cette base. L'utilisateur lance le script (one-off
  Scalingo, ou en local avec le `DATABASE_URL` de staging — **pas** en lecture seule : son rôle
  peut écrire, n'y lancer que des scripts qui lisent, cf. `docs/ops/scalingo.md`) et colle
  la sortie ; Claude l'associe alors aux blocs « Données », en réécrivant les URLs sur le
  domaine de staging.

Les cas se consomment (un prospect qualifié n'est plus « à qualifier », un compte FC utilisé
existe désormais en base) : relancer les deux scripts à chaque session de test. Ajouter un
scénario dans `scripts/ops/qa/scenarios.ts` quand la PR introduit un flux dont la précondition
n'existe pas encore.

#### Le bloc « À saisir » : chaque écran, chaque valeur

« Données » dit ce qui existe déjà ; « À saisir » dit ce que le testeur tape et choisit pour
créer ce dont le parcours a besoin. Une étape « créer un dossier sans simulation » laisse
deviner l'écran, le choix et la valeur de chaque champ : c'est là que la session se perd.

- **Un tableau `Écran | Saisie` par objet créé**, l'URL de départ au-dessus, le résultat
  attendu en dessous. Titre d'écran et libellé des choix **copiés du composant**, pas de
  mémoire ; valeurs exactes entre backticks ; un champ facultatif est écrit « vide ».
- **Nommer l'objet** (dossier A, dossier B) et dire s'il est **à garder** pour un parcours
  suivant ou jetable. Les étapes y renvoient par son nom sans redire les valeurs, et la remise à
  zéro attend le dernier parcours qui s'en sert (« ne pas relancer le seed avant le parcours 4 »).
- **Une valeur contrainte se justifie en une phrase** : nom calqué sur l'identité
  FranceConnect du parcours suivant, adresse choisie pour son EPCI. Sans elle, le testeur la
  simplifie et casse la suite.
- **Champ à suggestions** : « taper `94 Rue de Notz` puis cliquer la suggestion de
  Châteauroux (36000) ». Une saisie libre sans clic n'enregistre pas les mêmes données.
- **Saisies refusées** (cas limites qui ne créent rien) : tableau `Valeur saisie | Attendu`,
  annoncé par « rien n'est créé ». Quand elles s'enchaînent en corrigeant le champ sur place,
  le dire : un passage dans le formulaire au lieu de trois.

#### Le bloc « Préparation » : la commande, puis ce qu'on lit

Toute commande à lancer avant les parcours (déploiement de branche, seed, script de données,
dry-run) y figure, **une par bloc `bash`**, prête à copier pour l'environnement visé (one-off
Scalingo avec `--app` et `--region` pour staging). Sous chaque commande, une ligne `→` dit ce
qu'il faut lire dans la sortie et où ça sert (« la première ligne donne l'email du parcours
1 »). Sur staging, l'utilisateur colle les sorties et Claude reporte les valeurs dans les blocs
« Données » et « À saisir » avant de livrer les parcours. Une commande qui **est** l'objet du
test, comme un script ops livré par la branche, reste une étape de parcours.

#### Remettre staging à plat avant une session de test

Une checklist n'est fiable que si l'état de départ l'est. Après un déploiement sur staging, on
repart d'un état connu en une seule commande, dans un one-off :

```bash
pnpm seed:staging --yes-staging --purge-fc
```

`--purge-fc` supprime d'abord les comptes demandeurs créés par un vrai login FranceConnect de
test (cascade complète), **puis** le seed rejoue ses fixtures. Sans lui, ces comptes survivent
au re-seed mais perdent leur validation AMO — l'étape `amo-av` fait un `DELETE FROM
parcours_amo_validations` sans filtre — et se retrouvent dans un état ni neuf ni cohérent, qui
fausse silencieusement les tests. Ajouter `--dry-run` pour voir combien de comptes seraient
supprimés sans rien écrire.

Conséquence pour l'écriture des checklists : **aucun compte du seed n'est connectable en
FranceConnect** (les users seedés portent un `fc_id` factice, et le rattachement par email exige
`fc_id IS NULL`). Un login FC crée donc toujours un compte neuf, sans simulation. Les états de
départ côté demandeur se construisent par le parcours lui-même, pas en base.

### Corps de PR : court, pas un compte rendu

Le corps dit **ce qui change et pourquoi**, pas comment on y est arrivé. Viser **15 à 25
lignes** : une phrase de contexte, un paragraphe court par changement, et les arbitrages
qu'un relecteur pourrait contester.

- Un paragraphe par changement : le symptôme d'abord, la correction ensuite.
- Les arbitrages non évidents en **une phrase chacun**, jamais en section dédiée.
- Pas de récit de l'investigation, pas de chiffres de tests, pas de détail d'implémentation :
  ça vit dans les messages de commit, les ADR et la doc.
- La **checklist de tests manuels** se livre dans la conversation ou en commentaire de PR —
  jamais dans le corps, elle le noie.
- **Aucune mention d'outil ni d'auteur** : pas de « Generated with … », pas de co-auteur, pas
  de signature. Même règle que pour les commits — l'auteur GitHub suffit.

Un corps qui dépasse 25 lignes signale en général une PR qui fait trop de choses : se demander
si elle ne devrait pas être découpée avant de raccourcir le texte.

### Revue Copilot avant merge (à chaque PR)

> **Suspendue depuis novembre 2026 : la revue Copilot n'est plus disponible sur le dépôt**
> (cause supposée : la licence de l'organisation ou de l'incubateur, non confirmée). Les étapes 2
> à 7 ci-dessous ne s'appliquent plus tant qu'elle n'est pas rétablie : ne pas attendre de retour
> Copilot, ne pas en redemander. Restent valables la création de PR et le push sur demande
> explicite, et l'approbation humaine avant merge. La section est conservée pour le jour où la
> revue revient.

Une fois la branche prête et validée (`pnpm validate` vert), **ne pas merger directement**.
Le cycle de revue est le suivant :

1. **La PR n'est créée que sur demande explicite de l'utilisateur** (commande « Create
   PR », ou demande en toutes lettres) : Claude pousse alors la branche — confirmation
   demandée par la règle `ask` — et ouvre la PR avec `gh pr create`. Sans cette demande,
   Claude prépare le titre et le corps, puis rend la main.
2. **L'utilisateur attend le retour de Copilot** (revue automatique « Overview » +
   commentaires de Copilot sur la PR).
3. **L'utilisateur donne le go** à Claude une fois le retour Copilot disponible.
4. **Claude récupère les commentaires Copilot et filtre les périmés** (cf. « Détecter les
   retours périmés » ci-dessous) : on ne traite que les fils **encore vivants**
   (`isOutdated == false && isResolved == false`).
5. **Triage tiéré** (c'est ce qui remplace l'ancien « compte rendu avant toute
   modification »). Claude sort un **tableau de triage compact** des fils vivants
   (`fichier:ligne · verdict · action en 1 ligne`), puis :
   - **Bas-risque / dans le périmètre** (placeholder, garde manquante, typo, test
     manquant, bump, petite cohérence) → Claude **corrige directement en lot**, puis fait
     un **résumé APRÈS** (le même tableau, annoté « fait »). Pas d'attente.
   - **Architectural / élargit le périmètre / point contesté** (transaction, refactor
     transverse, changement de contrat, faux positif à argumenter) → \*\*compte rendu AVANT
     - attendre le go\*\* explicite. Justifier ce qui est écarté.

   En cas de doute sur la catégorie, traiter comme « architectural » (compte rendu avant).

6. **Après les corrections**, re-lancer `pnpm validate` si du code a changé, et **regrouper
   le lot en commits logiques**.
7. **Push avant de relancer Copilot** : ne JAMAIS re-demander une revue Copilot sur un head
   non poussé — sinon Copilot review du code périmé et re-signale du déjà-corrigé (round
   gaspillé). Séquence : lot de fixes → push → **une** re-demande → traiter tous les fils
   vivants en une passe → push. Éviter le ping-pong 1 commentaire/commit.
8. On ne merge qu'une fois ce tour terminé.

> Claude n'attend jamais Copilot de lui-même : il **rend la main à l'utilisateur** pour
> l'attente de la revue — et, faute de demande explicite, pour la création de PR et le
> push —, puis reprend sur le **go** explicite.
> Rappel : Copilot ne fait que **commenter**, il n'`APPROVE` jamais — une règle « 1 approving
> review » exige donc une **approbation humaine**, indépendante de Copilot.

**Détecter les retours périmés (outdated) vs vivants.** Un commentaire Copilot peut viser
du code déjà modifié depuis. Les fils de revue GitHub portent deux drapeaux (`isOutdated`,
`isResolved`) exposés par l'API GraphQL — les utiliser plutôt que de deviner :

```bash
gh api graphql -f query='
{ repository(owner: "MTES-MCT", name: "fonds-prevention-argile") {
    pullRequest(number: <PR>) {
      reviewThreads(first: 50) { nodes {
        isResolved isOutdated path line
        comments(first: 1) { nodes { author { login } body } }
      } } } } }' \
  --jq '.data.repository.pullRequest.reviewThreads.nodes[]
        | select(.comments.nodes[0].author.login=="copilot-pull-request-reviewer")
        | {outdated: .isOutdated, resolved: .isResolved, path, line, body: (.comments.nodes[0].body[0:80])}'
```

Règle de tri :

- **`isOutdated == false && isResolved == false`** → **retour vivant**, pointe encore le code
  courant : à traiter dans le compte rendu.
- **`isOutdated == true`** → le code sous le commentaire a changé depuis (souvent déjà
  corrigé ou déplacé) : à considérer comme traité, mais y jeter un œil pour confirmer que le
  changement répond bien au fond du commentaire (l'`isOutdated` est positionnel, pas
  sémantique).
- **`isResolved == true`** → fil explicitement résolu : ignorer.

## Commits : simples et conventionnels

Suivre **Conventional Commits** : un titre court, une seule ligne de description.

Format :

```
<type>(<scope?>): <titre court à l'impératif>

<description en une seule ligne, le pourquoi plus que le quoi>
```

**Types courants** : `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`, `build`, `ci`.

**Exemples** :

```
feat(parcours): ajoute l'étape AMO au parcours agent

Permet aux agents AV+AMO de saisir un dossier sans passer par FranceConnect.
```

```
fix(dossiers-ds): corrige la logique d'URL DS dans l'état du parcours

L'URL pointait vers la démarche au lieu du dossier, cassant la reprise de saisie.
```

```
docs(adr): justifie le choix de Drizzle ORM

Tradeoffs vs Prisma et raisons du choix pour la sérialisation JSONB.
```

Règles :

- Titre **sous 70 caractères**, à l'impératif, en minuscules.
- **Une seule ligne** de description (pas de listes à puces, pas de paragraphes).
- Préférer le **pourquoi** au quoi (le diff montre déjà le quoi).
- **Aucune mention d'auteur ou de co-auteur** dans le corps du commit (pas de `Co-Authored-By`, pas de `Generated with`, etc.). L'auteur git suffit.
- **Toujours travailler sur une branche dédiée, jamais committer sur `main`.** Avant le
  premier commit d'un lot de travail, vérifier la branche courante (`git branch --show-current`) :
  si c'est `main` (ou toute branche protégée), créer d'abord une branche dédiée
  (`git checkout -b <type>/<sujet>`, ex. `feat/arret-accompagnement`) et committer dessus.
  Ceci vaut aussi pour les retours QA sur une feature déjà mergée : repartir d'une branche
  neuve depuis `main` à jour. Si un commit a atterri sur `main` par erreur, le déplacer sur
  une branche (`git branch <feat>` puis `git branch -f main origin/main`) sans jamais push.
- **Par défaut, découper le travail en commits logiques** au fil de l'implémentation,
  sans attendre de demande explicite (un commit par changement cohérent : ex. schéma +
  migration, feature back, feature front, doc + bump de version). Préférer plusieurs
  petits commits ciblés à un gros commit fourre-tout.
- **Ne jamais `git push` de sa propre initiative.** Pousser uniquement sur demande
  explicite de l'utilisateur (par exemple la commande « Create PR »), et **jamais en
  `--force`**. Le push reste soumis à confirmation par la règle `ask` de
  `.claude/settings.json`, y compris en mode auto. Sans demande, se limiter au commit local.

## Compaction du contexte

Lors de la compaction automatique ou manuelle (`/compact`), TOUJOURS préserver :

- La liste des fichiers modifiés dans la session
- Les commandes de test et vérification à relancer
- Les Gotchas rencontrés pendant la session
- Les décisions architecturales prises

## Notes importantes

- Configuration email: Brevo (production) / Mailhog (dev)
- FranceConnect retourne un email non modifiable — le mail de contact est dans `emailContact` (champ séparé)

## Requêtes base de données

- **Toujours utiliser le query builder Drizzle** (`db.select().from().where()`, `db.insert()`, `db.update()`, etc.) — ne jamais utiliser `db.execute()` avec du SQL brut. Deux exceptions assumées : la requête PostGIS de `rga-zones.repository.ts` (fonctions spatiales hors du query builder) et le `SELECT 1` du healthcheck (`api/health`)
- Le query builder gère correctement la sérialisation des `Date`, arrays, et le nommage des tables/colonnes
- Pour les jointures : `innerJoin()`, `leftJoin()` avec `eq()` sur les clés
- Pour les filtres complexes : composer avec `and()`, `or()`, `gte()`, `lt()`, `inArray()`, `isNotNull()`, etc.
- Si une logique nécessite du SQL avancé (ex: `unnest`, `DISTINCT ON`), préférer récupérer les données via le query builder puis traiter côté JS
- Les repositories (`*.repository.ts`) encapsulent l'accès DB — les utiliser quand ils existent, sinon requêter directement dans les services

## Gotchas

- Les valeurs JSONB (`rgaSimulationData`) peuvent être des nombres au lieu de strings — toujours utiliser `asString()` de `@/shared/utils` pour lire les champs
- **Un code géographique JSONB n'est pas forcément au format officiel** : les simulations de novembre 2025 à janvier 2026 (104, aucune depuis) stockent `code_departement: 3` et `commune: 3023`. `asString()` et `String()` donnent « 3 », qui ne retrouve jamais « 03 » : le dossier sortait du listing et du détail des agents des départements 01 à 09, si bien qu'une AMO l'a recréé et que le demandeur s'est retrouvé avec deux dossiers (ADR-0050). Comparer un département par `toOfficialCodeDepartement` (`shared/constants/departements.constants.ts`), une commune après `padStart(5, "0")` ; `pnpm fix:codes-geo` corrige les données existantes
- Le site force le **thème clair** (`data-fr-scheme="light"` sur `<html>`, aucun réglage d'affichage dans le footer depuis #131), mais **DSFR fait primer `localStorage.scheme` sur cet attribut** (`Scheme.init`, `dsfr.module.js`) : un navigateur ayant visité l'app avant ce forçage a gardé `scheme=system` et rend **tout le site** en thème sombre dès que l'OS l'est — les cartes `bg-white` alors codées en dur (wizard de création de dossier, `InfoLogement`…) devenaient illisibles. `syncStoredScheme` (`shared/components/DsfrProvider/dsfr-scheme.ts`) réaligne le stockage sur l'attribut avant `dsfr.start()` : il suit l'attribut, donc repasser le layout en `system` réactive le thème système sans rien toucher d'autre
- Les modales DSFR ne s'ouvrent pas avec l'attribut HTML `open` — utiliser `window.dsfr(modal).modal.disclose()`
- L'API Matomo Funnels timeout sur les périodes longues — limiter à 7 jours
- `VisitsSummary.getVisits` en `period=day` sur un range long force Matomo à calculer une archive par jour (jusqu'à ~365 pour "12m"/"tout") : même cause que le timeout Funnels. `getMatomoStatistiques` (`matomo.service.ts`) adapte donc la granularité à la durée sélectionnée (`day` ≤30j, `week` pour 90j/6m, `month` pour 12m/tout) via `getGranulariteForPeriode` — ne pas revenir à `"day"` en dur sans réévaluer ce risque
- **Matomo ne rogne jamais ses périodes** : `period=week|month` sur une plage renvoie les semaines/mois **pleins** qui la recouvrent (vérifié : `date=2026-03-12,2026-06-10` renvoie la clé `2026-03-09,2026-03-15`). Sommer ces buckets sur une fenêtre glissante compte des jours hors période et fait partager la semaine frontière entre période courante et précédente. Toujours découper la fenêtre avec `decouperPeriodeMatomo` (`acquisition/domain/decoupage-periode.ts`) avant de sommer, et ne pas confondre borne Matomo (dernier jour **inclus**) et borne BDD (exclusive) — cf. `periode-window.ts` et ADR-0033
- `period=range` n'est pré-archivé qu'avec `archiving_custom_ranges` (désactivé par défaut) : sur notre instance il est recalculé à la demande, pire cas combiné à un `segment` département — cause principale des timeouts au changement de filtre. Un comptage **additif** (events, rapports par dimension, visites et rebonds) passe donc par `getGranulariteForPeriode` + somme ; un dédoublonnage (visiteurs uniques, `VisitsSummary.get`) n'est **pas** additif et reste en `range`, pas plus qu'un **taux** : celui de rebond se recompose depuis `bounce_count` et `nb_visits` sommés (ADR-0033)
- Un timeout Matomo n'interrompt pas son archivage en tâche de fond : réessayer un peu plus tard réussit souvent. **Ne jamais mettre en cache un échec Matomo** (`fetchMatomoApiCached`), ça bloquerait ce contournement jusqu'à expiration du cache (ADR-0033, option D bis)
- **Dans une action serveur, `unstable_cache` attend le recalcul d'une entrée périmée avant de rendre la réponse** (`pendingRevalidates`, vérifié dans Next 15.5.28) : y mettre un appel long bloque la page d'autant. Les visiteurs uniques, seul appel Matomo à dépasser 10 s, passent donc par `appelerAvecPatience` (`acquisition/adapters/appel-patient.ts`) : l'appel a 60 s, l'appelant n'en attend que 4, et le résultat est gardé en mémoire du processus (ADR-0033)
- Sur une réponse multi-sous-période, Matomo sérialise **parfois** `nb_visits` en string au lieu d'un nombre (pas systématiquement) : toujours `Number(...)` avant de sommer, sinon `0 + "234"` concatène (`"0234"`). Le typage `MatomoEventActionResponse`/`MatomoVisitsResponse` annonce `number` sans le garantir — le JSON entre par un `as T` non validé
- Les ids de champs DN ne sont communs entre environnements que pour les champs **antérieurs au clonage** de la démarche. Un champ ou une annotation ajouté à la main après coup a un id propre à chaque démarche (cas de l'annotation « lien FPA » et du champ « état de la maison » d'éligibilité, ADR-0025 et FLOW-AND-SYNC § 2.6.2). Toujours vérifier avec `pnpm ds:fetch-schema <numero>` avant de coder un id en dur — DN **ignore silencieusement** un `champ_` inconnu, le préremplissage échoue sans aucune erreur
- **DN et `ds_status` n'ont pas le même vocabulaire** : l'API renvoie `sans_suite`, l'enum Postgres attend `classe_sans_suite`. Toujours passer par `dsStatusFromEtatDn` (`dossiers-ds/domain/value-objects/ds-status.ts`), jamais `state as DSStatus` — le cast compile, Postgres refuse l'UPDATE, et `updateDossierStatus` avale l'erreur : sans contrôle de son retour, le dossier reste figé en silence
- **Écrire dans DN passe par deux canaux qui n'ont pas les mêmes droits** : le préremplissage REST ne sait que **créer** un dossier (annotation « lien FPA »), la mutation GraphQL `dossierModifierAnnotations` modifie une annotation privée après dépôt mais exige un token en **lecture et écriture** et un `instructeurId` (`DEMARCHES_SIMPLIFIEES_INSTRUCTEUR_ID`) membre du groupe du dossier (ADR-0043). Une écriture fait bouger `dateDerniereModification` du dossier, **pas** `dateDerniereModificationChamps` : déclencher un traitement sur la première le relancerait à chaque passage du CRON. Et les données de l'avis d'imposition ne viennent que de son **2D-Doc** : sans code lisible, les colonnes restent vides, sans erreur
- **« Visites avec un résultat » (ex-« Simulations terminées ») compte des visites, pas des simulations** : `nb_visits` des évènements `simulateur_result_*`, partout (entonnoir, `/stats`, top 5, tableau par département). Le tableau lit la dimension département, où une visite qui touche deux départements ou deux URL compte dans chacun, et le rapport hiérarchique (sans `flat`) ne dédoublonne pas non plus : la somme de ses lignes n'est pas le total de l'entonnoir, d'où un pied à deux lignes qui affiche les deux (ADR-0046). Le rapport d'évènements peut en outre être en retard sur les derniers jours alors que les segments de visites sont à jour (observé les 7 et 8 octobre 2026, cause non établie)
- Les rapports Matomo s'arrêtent à **100 lignes par défaut** (`filter_limit`), sans le signaler : la liste des départements était tronquée en silence. Les rapports par dimension (`fetchMatomoCountByDimension`) demandent donc toujours `filter_limit=-1`. Ils se lisent **sans `flat=1`** : `flat` renvoie une ligne par couple **valeur × URL** et force Matomo à charger une sous-table par valeur (34 s contre 0,7 s mesurés sur 11 mois de communes, le 2026-11-16) pour des totaux par valeur identiques. Le cache de données de Next refuse d'écrire une entrée de plus de 2 Mo (`unstable_cache`, vérifié dans Next 15.5.24), sans erreur en production : la réponse est réduite à `label` et `nb_visits` avant mise en cache
- L'API Matomo répond **HTTP 200 même sur erreur d'authentification** (le verdict est dans le corps : `{"result":"error"}`) — ne jamais se fier au seul `response.ok`, et ne pas mettre ces réponses en cache HTTP
- `unstable_cache` **sérialise en JSON** : une valeur cachée contenant un `Date` revient en **string** au premier hit, pas au miss. Le bug ne se voit donc ni au premier chargement ni en test si le mock est un pass-through, mais casse le rendu ensuite (`date.getUTCFullYear is not a function`, constaté en staging sur `/stats`). N'y mettre que du JSON simple (ISO strings, nombres) et réhydrater côté appelant ; un mock de `unstable_cache` doit refaire l'aller-retour `JSON.parse(JSON.stringify(...))`
- `@gouvfr/dsfr-chart` (`<line-chart>`) n'expose **aucun style de segment/ligne** (pas de `borderDash`, pas de prop de style par point) — vérifié dans le bundle (pas de `.d.ts`, pas de doc dessus) : chaque dataset est construit en dur (`borderWidth: 2`, pas de dash). Pour distinguer visuellement un tronçon, seule option côté composant : une 2e série qui chevauche le point de jonction, avec une couleur différente via `selectedPalette="categorical"` — un vrai pointillé demanderait de sortir du composant et d'utiliser Chart.js directement (déjà présent en interne, v4.5.1, option native `segment.borderDash`). Sur `/stats`, ce tronçon était le mois en cours ; on a préféré ne plus l'afficher du tout (borne au mois précédent dans `getPublicStatsEvolution`, `public-stats.service.ts`) plutôt que de le distinguer visuellement
- **`rga_zones` s'importe sans simplifier les contours, une ligne par morceau de zone** (ADR-0060) : la version simplifiée à dix mètres, chargée jusqu'en décembre 2026, donnait près d'une limite une autre zone que Géorisques, donc une éligibilité fausse, alors que la carte affichée était juste. Ne jamais recharger une version simplifiée pour gagner du disque. Tant qu'une base porte encore l'ancienne table, elle garde ses 833 polygones invalides, sur lesquels GEOS lève `TopologyException` dès qu'on les croise avec un autre polygone (`ST_Intersects`, `ST_Intersection`), et seulement pour les parcelles dont l'emprise croise une zone invalide : l'aléa à la parcelle reste donc sur `ST_DWithin(geom, parcelle, 0)`, calculé sans GEOS (ADR-0057)
- **Sans WebGL2, l'endroit où maplibre échoue dépend de sa version**, et c'est un piège : la v5 levait depuis `new Map()`, la 6.4 construit une carte **sans `painter`** et se contente de `fire` un `GPUInitializationError` — donc un simple `console.error` si personne n'écoute l'évènement. La panne n'éclate qu'ensuite, dans son propre `remove()`, qui déréférence ce `painter` absent : partant d'un **cleanup d'effet React**, l'erreur remonte jusqu'à la frontière racine et `global-error.tsx` remplace **toute la page** par « Application error: a client-side exception has occurred ». Constaté en production sur des demandeurs Firefox (GPU sur liste noire / accélération coupée) alors qu'Edge passait sur la même machine, et déclenché par un geste anodin : re-modifier l'adresse démonte la carte. `useRgaMap` teste donc WebGL2 **avant** d'instancier (`webgl2EstDisponible`, `rga-map/domain/webgl.ts`) et enveloppe **à la fois** `new Map()` et `remove()` : le contexte peut aussi se perdre en cours de route, et la **6.11 lève de nouveau depuis le constructeur** (`_setupPainter`), ce qui faisait retomber la même page blanche dès que la détection mémoïsée passait à tort — vérifié en coupant WebGL2 après la détection. Sans WebGL2, `RgaMap` rend un message à la place du canvas et `StepAdresse` propose immédiatement la saisie manuelle (repli déjà existant, qui ne dépend que des coordonnées BAN)
- `cookies()` **signale l'usage dynamique en lançant** une erreur de digest `DYNAMIC_SERVER_USAGE` : c'est ainsi que Next bascule une route de statique à dynamique au build. Un `try/catch` générique autour d'une lecture de session **avale ce signal** — la page se prérend alors avec « pas d'agent » et se fige en **redirection statique**, build vert à l'appui. Symptôme visible avant la panne : `[getCurrentAgent] Erreur: … couldn't be rendered statically`. Tout catch traversé pendant un rendu RSC appelle donc `unstable_rethrow(error)` (`next/navigation`) en tête (`agent.actions.ts`, `dossier-detail.service.ts`, `prospect-detail.service.ts`, `edition-simulation.service.ts`) — et toute route derrière une session déclare `export const dynamic = "force-dynamic"` plutôt que de compter sur ce throw
- **Un layout ne protège pas ses pages** : Next rend layout et page en parallèle, et le RSC de la page part dans le HTML (`self.__next_f`) **même si le layout ne rend pas `children`** — vérifié en local : l'écran de refus s'affiche, la donnée est dans le source. Toute page de l'espace agent appelle donc `exigerAccesEspaceAgent()` en tête, **et son `generateMetadata` aussi** : il est rendu à part, et un titre construit depuis le service de détail livrait le nom du demandeur (test méta `espace-agent/garde-pages.test.ts`) ; le layout ne fait qu'afficher le refus. Même règle pour toute nouvelle zone gardée : la garde va dans la page ou le service, jamais seulement dans le layout
- **`next/navigation` n'a pas le même `unstable_rethrow` côté serveur et côté navigateur** : la variante navigateur ignore `DYNAMIC_SERVER_USAGE` (sans objet hors prerender). Sous vitest (`environment: "jsdom"`) c'est **elle** qui est résolue, y compris via `importOriginal` — un test qui s'appuierait dessus validerait l'inverse de la prod. Le mock global de `vitest.setup.ts` reproduit donc le tri **serveur**

## Documentation contextuelle

Guides de référence détaillés, chargés en contexte via les références ci-dessous :

- @.claude/context/security-rules.md — Checklist sécurité (secrets, validation Zod, autorisation, SQL, logs)
- @docs/ARCHITECTURE.md — Vue d'ensemble (features, code partagé, routes, modèle de données)
- @docs/security/RBAC-ROLES.md — Rôles, permissions et espaces (FranceConnect/ProConnect)
- @docs/security/RBAC-TEST-PLAN.md — Plan de couverture RBAC (anti-fuite / anti-accès non désiré)
- @docs/parcours/FLOW-AND-SYNC.md — Flux et synchronisation du parcours
- @docs/security/snyk-accepted-vulnerabilities.md — Vulnérabilités acceptées (faux positifs)
- [docs/stats/STATISTIQUES.md](docs/stats/STATISTIQUES.md) — Ce que compte chaque statistique, publique et interne (à lire avant de toucher une stat)
- [docs/security/CONTROLES-CI.md](docs/security/CONTROLES-CI.md) — Contrôles de sécurité automatisés (CI, tests méta, réglages du dépôt) et procédure pour accepter une vulnérabilité
- [docs/security/DONNEES-PERSONNELLES.md](docs/security/DONNEES-PERSONNELLES.md) — Données personnelles colonne par colonne, et leur traitement à la restauration d'un dump

Décisions d'architecture : voir `docs/adr/` (créer un ADR avec la skill `/adr`).
