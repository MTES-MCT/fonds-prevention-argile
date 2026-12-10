# Fonds prévention argile

Application web pour le Fonds de Prévention des Risques liés au Retrait-Gonflement des Argiles (RGA).

## Prérequis

- **Node.js** 24.x
- **pnpm** 11.24.0
- **Git** pour cloner le repository

## Installation

```bash
git clone https://github.com/MTES-MCT/fonds-prevention-argile
cd fonds-prevention-argile
pnpm install
```

## Configuration

### Variables d'environnement

Copiez le fichier `.env.example` vers `.env.local` :

```bash
cp .env.example .env.local
```

> **Deux fichiers, deux lecteurs.** Next lit `.env.local` ; `docker-compose.yml` lit `.env`
> pour ses substitutions (`DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`). Une valeur posée
> uniquement dans `.env.local` n'a donc **aucun effet** sur les conteneurs : Compose retombe
> sur ses valeurs par défaut. Si vous changez le port ou le mot de passe de la base, posez-les
> dans `.env`, et gardez les deux fichiers cohérents avec `DATABASE_URL`.

Les ports des conteneurs de développement (base `5433`, Mailhog `1025`/`8025`) sont liés à
`127.0.0.1` : ils ne sont joignables que depuis votre poste. C'est volontaire — la base a un
mot de passe par défaut connu et l'interface de Mailhog n'a aucune authentification. Ne
retirez pas ce préfixe pour dépanner sur un réseau partagé.

Configurez les variables selon votre environnement. Les principales variables incluent :

- `NODE_ENV` : Environnement d'exécution (`development` ou `production`)
- `NEXT_PUBLIC_APP_ENV` : Environnement applicatif (`local`, `docker`, `staging`, `production`). **À poser sur chaque app, y compris au build** : c'est elle qui décide de l'initialisation de Matomo, du widget Messages, des garde-fous des scripts ops, et de la disponibilité du [simulateur de vulnérabilité](docs/vulnerabilite/SIMULATEUR-VULNERABILITE-RGA.md) (servi hors production uniquement — une valeur absente ou inconnue le désactive)
- `NEXT_PUBLIC_VULNERABILITE_RGA_ACTIVE` : interrupteur du [simulateur de vulnérabilité](docs/vulnerabilite/SIMULATEUR-VULNERABILITE-RGA.md), **à poser au build**. `false` masque tout (par exemple en staging, pour y voir la production), `true` l'active partout, **production comprise**. Absente ou autre valeur : `NEXT_PUBLIC_APP_ENV` décide (actif hors production).
- `NEXT_PUBLIC_MATOMO_SITE_ID` : ID Matomo pour l'analytics
- `NEXT_PUBLIC_MATOMO_URL` : URL de l'instance Matomo
- `MATOMO_API_TOKEN` : Token d'API Matomo (Reporting API) alimentant les statistiques du back-office. **Obligatoire côté serveur** : absent, la validation de l'environnement (`getServerEnv`) échoue et l'app ne démarre pas ; expiré ou révoqué, les tuiles Matomo de `/administration` affichent « Indisponible »
- `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` : Clé d'API pour récupérer les informations de la plateforme Démarches Simplifiées via GraphQL
- `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_URL` : URL de l'API GRAPHQL de la plateforme Démarches Simplifiées
- `DEMARCHES_SIMPLIFIEES_REST_API_URL` : URL de l'API Rest de la plateforme Démarches Simplifiées
- `DEMARCHES_SIMPLIFIEES_INSTRUCTEUR_ID` : id GraphQL de l'instructeur au nom duquel l'application écrit les annotations privées (contrôle de l'avis d'imposition). DN l'exige et vérifie qu'il a accès au dossier : il doit être instructeur de **tous les groupes** des démarches d'éligibilité, et le token GraphQL doit être en **lecture et écriture**. Instance DN unique : même id en préprod et en prod
- `DEMARCHES_SIMPLIFIEES_ID_ELIGIBILITE`, `DEMARCHES_SIMPLIFIEES_ID_DIAGNOSTIC`, `DEMARCHES_SIMPLIFIEES_ID_DEVIS`, `DEMARCHES_SIMPLIFIEES_ID_FACTURES` : numéros des quatre démarches du parcours dans Démarches Simplifiées, **distincts par environnement**
- `BREVO_CONTACT_LIST_ID` : ID de la liste Brevo « cycle de vie » où les contacts sont poussés en flux (inscription, réponse AMO, update DN). **Distinct par environnement** (liste staging vs prod). Optionnel : absent = synchro de contacts désactivée. Voir [docs/emails/BREVO-LIFECYCLE.md](docs/emails/BREVO-LIFECYCLE.md)
- `NEXT_PUBLIC_LASUITE_MESSAGES_CHANNEL_ID` : Channel du widget « Messages » de La Suite numérique (ANCT), affiché sur le site public (staging et production uniquement). **Distinct par environnement**. Optionnel : absent = widget désactivé. Voir [ADR-0023](docs/adr/0023-remplacement-crisp-par-lasuite-messages.md)
- `NEXT_PUBLIC_MATOMO_FUNNEL_ID_VULNERABILITE` : ID du funnel Matomo du simulateur de vulnérabilité (distinct de `NEXT_PUBLIC_MATOMO_FUNNEL_ID`, qui est celui du simulateur d'éligibilité). Optionnel : absent = le widget funnel de `/administration/vulnerabilite` affiche « données non disponibles ». Voir [ADR-0031](docs/adr/0031-stats-vulnerabilite-matomo-bdd.md)
- `SEED_AGENTS_SUPERADMINS`, `SEED_AGENTS_HYBRIDES`, `SEED_STRUCTURES_EMAIL` : identités réelles injectées par `pnpm seed:staging` (local et staging uniquement), pour qu'aucune ne soit écrite dans les fichiers de seed commités. Optionnelles. Voir [scripts/seed/README.md](scripts/seed/README.md)
- `DB_BACKUP_DIR` : dossier des dumps proposés par `pnpm db:restore` (pseudonymisés à la restauration), **hors du dépôt**. Optionnelle. Voir [docs/ops/db-local.md](docs/ops/db-local.md)
- `MEMORY_LOG_INTERVAL_MINUTES`, `MEMORY_LOG_TOP_ALLOCATIONS` : relevé mémoire périodique dans les logs serveur (lignes `[memoire]`), pour diagnostiquer une saturation. Optionnelles : sans la première, aucun relevé ; la seconde ajoute les fonctions dont la mémoire retenue grossit (0 à 20). Voir [docs/ops/scalingo.md](docs/ops/scalingo.md#mémoire-du-conteneur)

### Configuration AMO par département (arrêté 2026)

Le mode d'AMO appliqué à chaque demandeur dépend de son département. La configuration est pilotée par 2 variables d'environnement optionnelles. Si elles ne sont pas définies, des valeurs par défaut alignées sur la dernière config produit sont utilisées.

| Variable                                    | Format         | Défaut                 | Description                                                                                                                                                  |
| ------------------------------------------- | -------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_DEPARTEMENTS_AMO_OBLIGATOIRE`  | CSV codes dept | `03,04,36,47,54,63,81` | Départements où l'AMO est obligatoire (affectée d'office à l'arrivée sur `/mon-compte` si elle est seule sur le territoire, sinon choisie par le demandeur). |
| `NEXT_PUBLIC_DEPARTEMENTS_AV_AMO_FUSIONNES` | CSV codes dept | `03,04,32,54,63`       | Départements où l'aller-vers local est aussi l'AMO. N'implique pas l'obligation. Optionnel.                                                                  |

**Les deux listes sont indépendantes** : un département peut cumuler AV et AMO sans imposer l'AMO (cas du Gers), et inversement. Seule `NEXT_PUBLIC_DEPARTEMENTS_AMO_OBLIGATOIRE` retire le choix au demandeur ; hors d'elle, il décide lui-même ("Oui" → l'AMO du territoire, ou celle qu'il choisit quand plusieurs le couvrent ; "Non" → skip vers Éligibilité).

**Format** : codes département séparés par virgules. Le zéro initial est optionnel (`03` et `3` sont équivalents). Exemples valides :

- `NEXT_PUBLIC_DEPARTEMENTS_AMO_OBLIGATOIRE=03,04,36,47,54,63,81`
- `NEXT_PUBLIC_DEPARTEMENTS_AV_AMO_FUSIONNES=` (vide explicite)
- `NEXT_PUBLIC_DEPARTEMENTS_AV_AMO_FUSIONNES=03,04,32,54,63` (aller-vers qui sont aussi l'AMO)

**Côté Scalingo** : ces variables sont exposées au client (préfixe `NEXT_PUBLIC_`), donc un changement nécessite un rebuild de l'application (auto-déclenché par Scalingo lors d'une modification des env vars).

**Code source** : [`src/features/parcours/amo/domain/value-objects/departements-amo.ts`](src/features/parcours/amo/domain/value-objects/departements-amo.ts).

## Développement

### Démarrage du serveur de développement

```bash
pnpm start:dev
```

L'application sera disponible sur [http://localhost:3000](http://localhost:3000)

### Se connecter en tant qu'agent en local (ProConnect bac à sable)

En local, `PC_BASE_URL` pointe vers le **bac à sable ProConnect** (`identite-sandbox.proconnect.gouv.fr`).
C'est un annuaire d'identités indépendant : il ne connaît ni nos dossiers ni nos agents, et il est
commun à tous les environnements qui le configurent (local comme staging).

Se connecter demande donc que **trois conditions** soient réunies, et un échec ne se diagnostique
qu'en sachant laquelle a cédé :

| Étage                              | Ce qu'il vérifie                    | Symptôme en cas d'échec                                                    |
| ---------------------------------- | ----------------------------------- | -------------------------------------------------------------------------- |
| Bac à sable ProConnect             | l'identité existe, mot de passe bon | `mot de passe incorrect` / `invalid_credentials`, sans quitter l'IdP       |
| Double authentification (ADR-0047) | un second facteur a été validé      | retour sur `/connexion/agent` avec « double authentification obligatoire » |
| Table `agents` de l'environnement  | une ligne porte cet email           | écran ProConnect franchi, puis refus applicatif (« non autorisé »)         |

L'app ne crée **jamais** d'agent à la volée : `authenticateFromProConnect` cherche par `sub`
puis par email, et refuse si la ligne n'existe pas
([agents.repository.ts](src/shared/database/repositories/agents.repository.ts)). Un compte qui
marche sur staging et pas en local, c'est donc presque toujours une ligne `agents` présente là-bas
et absente ici — les deux bases divergent, l'IdP est le même.

**Comptes utilisables :**

- `user@yopmail.com` — compte natif du bac à sable, documenté par ProConnect. Le **mot de passe
  est identique à l'email** (`user@yopmail.com`), et non un mot de passe commun. Il est créé par
  le seed avec le rôle `allers_vers` (structure Adil 36).
- `userNN@yopmail.com` (ex. `user14@yopmail.com`) — comptes créés à la main dans le bac à sable
  par l'équipe, tous avec le mot de passe `password123`. Ils ne sont **pas** dans le seed :
  s'ils manquent en local, il faut ajouter la ligne `agents` correspondante.

**Algorithme de signature** : seul RS256 est accepté pour l'`id_token` et le UserInfo (ADR-0047).
Un client ProConnect réglé autrement dans l'espace partenaires échoue au retour de connexion,
avec « Erreur de sécurité ».

**Second facteur sur les comptes partagés** : la 2FA est exigée en local comme ailleurs. Le bac à
sable (ProConnect Identité) gère lui-même la MFA : à la première connexion, il demande d'enrôler
un code à usage unique (TOTP) ou une clé d'accès, sans code par e-mail. Sur un compte commun
(`user@yopmail.com`, `userNN@...`), l'enrôlement bloque tous ceux qui n'ont pas le facteur :
pour tester, créer un compte personnel dans le bac à sable et l'ajouter comme agent, ou, à
défaut, enrôler un TOTP et partager sa clé secrète dans le gestionnaire de mots de passe de
l'équipe. Jamais de clé d'accès sur un compte partagé, elle reste liée à l'appareil. Les
réinitialisations du bac à sable effacent les enrôlements.

Référence : [identifiants des FI de test](https://partenaires.proconnect.gouv.fr/docs/fournisseur-service/identifiants-fi-test).
La base d'intégration ProConnect est réinitialisée périodiquement : un compte créé à la main peut
disparaître.

Pour savoir quels comptes existent en base, ce qu'ils voient et lesquels sont inexploitables :

```bash
pnpm qa:cas-de-test --comptes
```

### Scripts disponibles

| Commande             | Description                                                                |
| -------------------- | -------------------------------------------------------------------------- |
| `pnpm start:dev`     | Lance le serveur de développement                                          |
| `pnpm build`         | Construit l'application pour la production                                 |
| `pnpm start`         | Démarre le serveur de production                                           |
| `pnpm lint`          | Vérifie le code avec ESLint                                                |
| `pnpm typecheck`     | Vérifie les types TypeScript                                               |
| `pnpm test`          | Lance les tests unitaires                                                  |
| `pnpm test:watch`    | Lance les tests en mode watch                                              |
| `pnpm test:coverage` | Lance les tests avec couverture                                            |
| `pnpm format`        | Formate le code avec Prettier                                              |
| `pnpm validate`      | Lance toutes les vérifications (types, lint, tests, Talisman)              |
| `pnpm clean`         | Nettoie le cache Next.js                                                   |
| `pnpm fresh`         | Réinstallation complète, `pnpm-lock.yaml` compris (supprimé puis régénéré) |

`pnpm kit:generate-territoires` régénère `public/data/kit-territoires.json`, le référentiel des communes et
intercommunalités que la recherche du kit de communication charge dans le navigateur, et
`public/data/kit-communes-epci.json`, qui rattache chaque commune à son intercommunalité pour trouver sa
structure locale. À relancer quand le découpage change (communes nouvelles au 1er janvier), puis à committer.

`pnpm kit:generate-affiches` génère l'aperçu de chaque affiche du kit, le fond d'impression de l'affiche
générique et les listes des affiches et des logos livrés (`src/features/kit-communication/data/`). Demande
`poppler` (`brew install poppler`). Après chaque dépôt, relancer la commande et committer les fichiers
déposés avec ceux qu'elle génère. Un PDF ou un aperçu ajouté ou remplacé se déclare aussi dans
`.talismanrc`, avec l'empreinte que donne `talisman --checksum "<fichier>"` : sans elle, la détection de
secrets de la CI refuse la PR. Ce qui se dépose :

- **affiche générique** : `public/documents/kit-de-communication/affiches/affiche-generique.pdf`, au bandeau
  du bas laissé vide ; le navigateur y écrit la structure du territoire au téléchargement ;
- **affiche d'un département**, servie telle quelle à la place de la générique : même dossier, sous le nom
  `affiche-<code du département>.pdf` (`affiche-36.pdf`) ;
- **logo d'une structure ou de son réseau**, posé dans le bandeau : `public/images/kit-de-communication/logos/`,
  en PNG, sous le nom en minuscules, sans accents, tirets pour les espaces. « Adil 32 » prend `adil-32.png`
  s'il existe, sinon `adil.png`, le logo que partagent toutes les structures dont le nom commence par « Adil ».
  Renommer une structure en base peut détacher son logo : le bandeau repasse en texte seul.

## Tests

```bash
# Lancer les tests une fois
pnpm test

# Mode watch pour le développement
pnpm test:watch

# Avec rapport de couverture
pnpm test:coverage

# Interface graphique des tests
pnpm test:ui
```

## Qualité du code

### Validation complète

```bash
pnpm validate
```

Cette commande exécute :

- Vérification des types TypeScript
- Linting avec ESLint
- Tests unitaires
- Détection de secrets avec Talisman (`pnpm precommit`)

### CI Pipeline

Le workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) tourne à chaque push et sur les Pull Requests vers `main` ou `dev` : un job Talisman, puis `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test` et `pnpm build`.

## Documentation interne

Documentation technique détaillée dans `docs/` :

- [`docs/ops/`](./docs/ops/README.md) — **Commandes et requêtes d'exploitation** : se connecter à staging/prod, lire les logs, restaurer un dump en local, diagnostiquer le dossier d'un demandeur, tester les webhooks Brevo
- [`docs/parcours/FLOW-AND-SYNC.md`](./docs/parcours/FLOW-AND-SYNC.md) — Flux du parcours utilisateur et synchronisation Démarches Simplifiées
- [`docs/partners/PARTNER-TRACKING.md`](./docs/partners/PARTNER-TRACKING.md) — **Suivi des partenaires intégrant l'iframe** (MAIF, etc.) : détection, persistance via cookie + champ `users.partner_source`, filtrage backoffice, et procédure pour ajouter un nouveau partenaire
- [`docs/vulnerabilite/SIMULATEUR-VULNERABILITE-RGA.md`](./docs/vulnerabilite/SIMULATEUR-VULNERABILITE-RGA.md) — **Simulateur de vulnérabilité RGA** (prototype, inactif en production) : périmètre, disponibilité par environnement, méthode de calcul, backlog d'améliorations
- [`docs/security/snyk-accepted-vulnerabilities.md`](./docs/security/snyk-accepted-vulnerabilities.md) — Vulnérabilités acceptées suivies par Snyk

## Structure du projet

```
src/
├── app/                  # Routes Next.js (App Router)
│   ├── (main)/           # Site public et espace demandeur (mon-compte, connexion, stats, pages de contenu)
│   ├── (tunnel)/         # Simulateurs d'éligibilité et de vulnérabilité
│   ├── (backoffice)/     # Espaces agents : administration, espace-agent
│   ├── (embed)/          # Simulateurs embarqués chez les partenaires (iframe)
│   └── api/              # Route Handlers : auth, cron, webhooks, rga, ds, health
├── features/             # Domaines métier (auth, parcours, simulateur, backoffice…)
├── shared/               # Code transverse (database, components, email, config, utils…)
├── styles/               # Styles globaux
└── middleware.ts         # Aiguillage des connexions FranceConnect / ProConnect
```

Détail des features, du code partagé et du modèle de données : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Gestion du contenu textuel

### Où vivent les textes

Les pages de contenu du site public gardent leurs textes dans un dossier `content/` voisin de leur `page.tsx` : `src/app/(main)/<page>/content/content.json` (accueil, accessibilité, mentions légales, CGU, travaux éligibles, signes à surveiller, pages RGA par territoire…). Quelques pages y ajoutent un `common.json` partagé par leurs sous-pages, ou un `template.json` pour les pages générées par territoire (`rga/departement`, `rga/epci`, `rga/commune`).

Les autres textes (simulateurs, espace demandeur, back-office, header, footer) sont écrits dans les composants.

Exemple : `src/app/(main)/(home)/content/content.json`

```json
{
  "notice": {
    "description": "La carte d'exposition au phénomène RGA évolue, de nouveaux logements sont éligibles",
    "title": "Mise à jour importante du 20 mars 2026",
    "more": "En savoir plus",
    "more_link": "/carte-exposition-2026"
  }
}
```

### Modification des contenus

Pour modifier un texte d'une page de contenu :

1. Identifiez la page, puis son fichier `src/app/(main)/<page>/content/content.json`
2. Modifiez le texte souhaité, sans renommer les clés
3. Créez une Pull Request avec vos modifications
4. Les modifications seront visibles après le déploiement

> **Note pour les contributeurs** : Il n'est pas nécessaire de connaître React ou TypeScript pour modifier ces fichiers JSON.

## Technologies

- **[Next.js](https://nextjs.org/)** 15.x - Framework React avec App Router
- **[React](https://react.dev/)** 19.x - Bibliothèque UI
- **[TypeScript](https://www.typescriptlang.org/)** 6.x - Typage statique
- **[Tailwind CSS](https://tailwindcss.com/)** 4.x - Framework CSS utilitaire
- **[DSFR](https://www.systeme-de-design.gouv.fr/)** 1.15.x - Design System de l'État
- **[Vitest](https://vitest.dev/)** - Tests unitaires
- **[Matomo](https://matomo.org/)** - Analytics

## Déploiement

### Build de production

```bash
pnpm build
pnpm start
```

### Déploiement Scalingo

L'app est déployée sur Scalingo via le [`nodejs-buildpack`](https://github.com/Scalingo/nodejs-buildpack) officiel. Le `Procfile` n'utilise **volontairement pas** `pnpm` au runtime — on appelle directement les shims `./node_modules/.bin/{next,tsx}`.

#### Pourquoi pas `pnpm start` ?

À chaque invocation, pnpm 11 exécute `runDepsStatusCheck`, un check d'intégrité interne du `node_modules`. Sur Scalingo, ce check détecte systématiquement une divergence après le packaging slug (le tar/détar de Scalingo casse les hardlinks que pnpm utilise pour son content-addressable store dans `node_modules/.pnpm/`). Pnpm décide alors de purger `node_modules` et de réinstaller les 637 packages — au boot du conteneur web. Trois symptômes possibles selon la config :

| Config pnpm                                             | Comportement au boot                                                                             | Résultat                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Défaut                                                  | Prompt "purger ?" → pas de TTY → `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`                    | App ne démarre jamais                   |
| `confirmModulesPurge: false` dans `pnpm-workspace.yaml` | Purge silencieuse + `pnpm install` → ~45s pour 637 packages                                      | `SIGKILL` (timeout boot Scalingo = 60s) |
| `PNPM_SKIP_PRUNING=true` côté env Scalingo              | Aucun effet : cette variable contrôle uniquement le prune au BUILD, pas le check runtime de pnpm | Idem ci-dessus                          |

Sources : [pnpm#9966](https://github.com/pnpm/pnpm/issues/9966) (breaking change v10.16+), [Scalingo nodejs-buildpack CHANGELOG](https://github.com/Scalingo/nodejs-buildpack/blob/master/CHANGELOG.md).

#### La solution

Le `Procfile` invoque directement les shims du `node_modules/.bin/`, sans passer par pnpm :

```procfile
postdeploy: ... ./node_modules/.bin/tsx src/shared/database/migrate.ts ...
web: ./node_modules/.bin/next start
```

**Attention** : ne pas préfixer par `node`. Les `.bin/*` sont des **shims shell** (`#!/bin/sh`) qui exécutent ensuite Node ; les invoquer via `node node_modules/.bin/next` fait crasher Node avec un `SyntaxError` (Node essaie de parser le bash comme du JS). Les shims utilisent `exec` en interne, donc `SIGTERM` se propage correctement à Node (le process shell est remplacé, pas wrappé).

Cette approche est aussi [explicitement recommandée par la doc Scalingo](https://doc.scalingo.com/languages/nodejs/start) : les wrappers package manager (pnpm/yarn/npm) ne forwardent pas correctement `SIGTERM` au process Node, ce qui empêche un shutdown gracieux ([pnpm#2653](https://github.com/pnpm/pnpm/issues/2653)).

#### Pré-requis

Pour que ce mécanisme fonctionne, **`next` et `tsx` doivent être en `dependencies`** (pas `devDependencies`) — sinon le buildpack les prune après le build et `node_modules/.bin/*` est vide au runtime.

#### Garde-fous résiduels

- `verifyDepsBeforeRun: false` (`pnpm-workspace.yaml`) est le vrai garde-fou des commandes one-shot (`scalingo run pnpm <script>`) : pnpm ne vérifie plus les dépendances avant un script, donc ne relance pas l'installation complète qui faisait tomber le conteneur one-off (OOM, `SIGKILL`).
- `confirmModulesPurge: false` reste configuré dans `pnpm-workspace.yaml`. Inutile pour le démarrage du conteneur web (pnpm n'y tourne plus), mais filet de sécurité supplémentaire pour les commandes one-shot.
- Si quelqu'un re-introduit `pnpm` dans le `Procfile` un jour, les trois symptômes ci-dessus reviendront. Garder `./node_modules/.bin/*` comme convention.

#### Clé de chiffrement des Server Actions (`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`)

Next 14.1+ chiffre les arguments capturés par la closure d'une Server Action (AES-GCM 256). C'est une variable **lue par Next lui-même** (`process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, cf. `next/dist/server/app-render/encryption-utils*.js`) — on ne la référence donc **pas** dans `env.config.ts` ni dans le code applicatif.

Si elle n'est pas fournie, Next **génère une clé aléatoire au build** et la met en cache dans `.next/`. Comme chaque déploiement Scalingo reconstruit depuis les sources (cache `.next` non conservé), **la clé change à chaque déploiement** → les onglets ouverts sur l'ancien build envoient des actions chiffrées avec l'ancienne clé et déclenchent, juste après déploiement, des rafales de :

```
Error: Failed to find Server Action "x". This request might be from an older or newer deployment.
```

**Fix** : fixer une clé stable (identique entre tous les builds/déploiements d'une même app), ce qui fige le chiffrement d'un déploiement à l'autre et fait disparaître ces erreurs.

```bash
# 32 octets = AES-256, base64 (exactement le format que Next génère en interne)
openssl rand -base64 32

scalingo -a fonds-argile -region osc-secnum-fr1 env-set NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="<clé>"
# clé DIFFÉRENTE sur staging
```

Lue **au build** → redéployer après l'avoir posée. À noter : sur Scalingo le build tourne une fois et le slug (donc la clé en cache) est distribué à tous les containers web — le multi-instances n'est donc pas la cause ; c'est bien la rotation de clé entre déploiements. Ça ne couvre pas le cas d'une Server Action carrément supprimée/renommée entre deux versions (son ID n'existe plus, indépendamment de la clé).

### Tester les emails sur staging

Sur staging, les utilisateurs FranceConnect Sandbox ont des emails synthétiques non monitorables, donc impossible de vérifier les mails envoyés par l'app. La variable `EMAIL_DEV_INBOX` redirige tous les mails Brevo vers **une boîte privée de ton choix**, en gardant Brevo en transport (iso-prod). Le destinataire original apparaît dans le sujet : `[STAGING → real@target.com] <sujet>`.

```bash
scalingo --app fonds-argile-staging env-set EMAIL_DEV_INBOX=ta-boite-privee@example.fr
scalingo --app fonds-argile-staging env-unset EMAIL_DEV_INBOX     # pour désactiver
```

Au boot, le log `[EMAIL] redirect active → ... (env=staging)` confirme l'activation.

**Garde-fous** (`assertEmailDevInboxSafety` dans `env.config.ts`) :

- L'app **refuse de démarrer** si `EMAIL_DEV_INBOX` est setée en production.
- Seul le domaine `@beta.gouv.fr` est accepté comme destination (allowlist hardcodée). Pour ajouter un domaine : modifier `ALLOWED_DEV_INBOX_DOMAINS` dans le code.
- En local, Mailhog ([localhost:8025](http://localhost:8025)) reste actif ; `EMAIL_DEV_INBOX` n'agit que sur la branche Brevo.
- **Contacts Brevo (Automations)** : une Automation Brevo envoie ses mails **depuis Brevo**, hors de ce redirect. En staging, la synchro de contacts pousse donc l'identité du contact comme **sous-adresse** de `EMAIL_DEV_INBOX` (`marie+u<userId>@beta.gouv.fr`) → tout mail d'Automation retombe dans la boîte de test, jamais chez un citoyen. Nécessite que la boîte accepte le sous-adressage `+`. Voir [docs/emails/BREVO-LIFECYCLE.md](docs/emails/BREVO-LIFECYCLE.md).

**Pourquoi pas Mailhog sur staging ?** Pour garder Brevo (templates, deliverability, bounces, rate limits) réellement dans la boucle — sinon staging perd sa raison d'être. À reconsidérer si le quota Brevo sature.

**Code** : `src/shared/email/utils/dev-redirect.utils.ts` (helper), appelé dans `sendViaBrevo` de `email.service.ts`.

### Docker

Build et lancement avec Docker Compose :

```bash
docker-compose up --build
```

### Synchronisation des parcours

> Documentation de référence détaillée : [`docs/parcours/FLOW-AND-SYNC.md`](docs/parcours/FLOW-AND-SYNC.md) (modèle d'état, transitions, architecture sync, décisions).

#### Vue d'ensemble

Un parcours a deux niveaux d'état :

| Niveau           | Champ                                      | Source de vérité                    |
| ---------------- | ------------------------------------------ | ----------------------------------- |
| Dossier DS       | `dossiers_demarches_simplifiees.ds_status` | API Démarches Simplifiées           |
| Parcours interne | `parcours_prevention.current_status`       | Dérivé du dossier de `current_step` |
| Parcours interne | `parcours_prevention.current_step`         | Logique métier (progression)        |

La sync ramène les statuts DS dans la BDD locale puis recalcule l'état interne du parcours. Quand le statut interne devient `valide`, le parcours avance automatiquement à l'étape suivante.

#### Architecture du service de sync

Trois fonctions dans `src/features/parcours/dossiers-ds/services/ds-sync.service.ts`, à responsabilités séparées :

1. **`syncDossierStatus(parcoursId, step, dsNumber)`** — appelle l'API DS pour un dossier donné, met à jour la table `dossiers_demarches_simplifiees`. **Ne touche pas** au `current_status` du parcours.
2. **`recomputeParcoursStatus(parcoursId)`** — lit le dossier de l'étape courante (`current_step`), mappe son `ds_status` vers un statut interne (`DS_TO_INTERNAL_STATUS`) et écrit `parcours.current_status`. À appeler après une (ou plusieurs) sync. Si `current_step` n'a pas de dossier (cas de `choix_amo`), ne fait rien.
3. **`syncAllDossiers(parcoursId, dossiers)`** — boucle `syncDossierStatus` sur tous les dossiers, puis appelle `recomputeParcoursStatus` une fois.

Cette séparation évite que la sync d'un dossier d'étape précédente ou future écrase le `current_status` calculé pour l'étape courante. **Règle** : tout appel à `syncDossierStatus` doit être suivi d'un `recomputeParcoursStatus` (manuel ou via `syncAllDossiers`).

#### Déclencheurs

- **CRON GitHub Actions** (3 fois par jour : 06:15, 13:15 et 16:15 UTC, ≈ matin / début d'après-midi / fin de journée FR) — itère tous les parcours actifs (`archived_at IS NULL AND completed_at IS NULL`), synchronise leurs dossiers, recalcule, fait progresser si nécessaire, et écrit l'historique dans `sync_runs` / `sync_run_entries`.
- **UI demandeur** (`syncUserDossierStatus`, `syncAllUserDossiers`) — déclenché à la connexion / au refresh manuel.
- **Super-admin** (`/administration/synchronisations`, bouton « Lancer une synchro maintenant ») — utilise le même service que le CRON, marqué `triggered_by = manual`.

#### Configuration GitHub Actions

Workflow : [`.github/workflows/cron-sync-parcours.yml`](.github/workflows/cron-sync-parcours.yml).

Le workflow utilise une **matrix [staging, production]** sur les **GitHub Environments** pour scoper les secrets par environnement.

**Setup côté GitHub** (à faire une seule fois, par un admin du repo) :

1. Settings → Environments → créer `staging` et `production`.
2. Pour chaque environment, ajouter :
   - **Secret** `CRON_SECRET` : secret aléatoire ≥ 32 caractères, identique à celui configuré côté Scalingo de l'env. Générer avec `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - **Variable** `APP_URL` : URL publique de l'app (ex : `https://staging.fonds-prevention-argile.beta.gouv.fr` pour staging, URL prod pour production).
3. Côté Scalingo (chaque app), ajouter la même variable d'env `CRON_SECRET` que celle configurée dans GitHub. `APP_URL` n'est pas nécessaire côté Scalingo (c'est juste le destinataire du curl).

**Déclenchement manuel** : Actions → CRON sync parcours → "Run workflow" → confirme.

**Endpoint** appelé : `POST /api/cron/sync-parcours`, protégé par `Authorization: Bearer $CRON_SECRET`.

#### Vue d'historique

`/administration/synchronisations` (super-admin uniquement) affiche :

- la liste paginée des runs (date, durée, statut succès/partiel/erreur, trigger CRON/manuel, totaux) ;
- le détail d'un run avec, pour chaque parcours touché, les transitions d'étape, les changements DS détectés et l'éventuelle erreur.

#### Tables associées

- `sync_runs` — un run par déclenchement (id, started_at, finished_at, status, triggered_by, totaux, error_summary).
- `sync_run_entries` — une entrée par parcours **modifié** ou en erreur durant un run (transitions step/status, liste des `ds_status_changes`, flag `step_advanced`, erreur), ou dont une annotation DN a été traitée : contrôle de l'avis d'imposition, lien FPA, suivi Chorus (cf. FLOW-AND-SYNC § 4.2).

Les autres parcours ne génèrent pas d'entrée — seuls les runs eux-mêmes sont systématiquement enregistrés.

## Dépannage

### Problèmes de cache

```bash
# Nettoyer le cache Next.js
pnpm clean

# Réinstallation complète (supprime aussi pnpm-lock.yaml, à relire avant tout commit)
pnpm fresh
```

### Erreurs courantes

- **Variables d'environnement manquantes** : Vérifiez que `.env.local` existe et contient toutes les variables requises
- **Erreurs TypeScript** : Lancez `pnpm typecheck` pour identifier les problèmes
- **Tests qui échouent** : Utilisez `pnpm test:watch` pour débugger

## Sécurité et qualité du code

### Husky (Git hooks)

Le projet utilise **Husky** pour automatiser les vérifications avant chaque commit :

- Installation automatique lors du `pnpm install`
- Exécute `.husky/pre-commit`, qui ne lance que Talisman (détection de secrets)
- Ni tests ni lint au commit : ils passent par `pnpm validate` et la CI

### Talisman (Protection des secrets)

**Talisman** protège contre la fuite accidentelle de secrets dans le code :

```bash
# Vérifier manuellement tout le repository
pnpm talisman:check

# Exécuté automatiquement avant chaque commit
pnpm precommit
```

Configuration dans `.talismanrc` pour les exceptions et les fichiers à ignorer.

> **Important** : Ne jamais contourner Talisman sans vérification. Si un fichier est bloqué, vérifiez qu'il ne contient pas de données sensibles avant de l'ajouter aux exceptions.

### Contrôles de sécurité en CI

Chaque PR passe la détection de secrets (Talisman, sur les commits de la PR), la revue des dépendances
qu'elle introduit (failles High ou Critical, licences) et la suite de tests, qui contient les garde-fous
d'accès. Chaque lundi, un audit complet des dépendances ouvre une issue s'il trouve une faille grave non
traitée, et chaque évolution de `main` régénère l'inventaire des composants (SBOM).

Les en-têtes HTTP de sécurité sont contrôlés sur l'application construite à chaque PR, puis chaque jour sur
la production et staging. Pour les contrôler à la main sur un site déployé :

```bash
pnpm audit:en-tetes https://staging.fonds-prevention-argile.beta.gouv.fr
```

Le registre complet, la procédure pour accepter une vulnérabilité et les réglages attendus du dépôt sont
dans [docs/security/CONTROLES-CI.md](docs/security/CONTROLES-CI.md).

## 🔐 Gestion des données RGA en mode embed

### Contexte

Le simulateur RGA peut être intégré en iframe sur des sites partenaires. Lorsque l'utilisateur termine sa simulation, il doit être redirigé vers notre page de connexion pour créer son compte. Problème : `window.open()` crée un **nouveau contexte avec un localStorage vide**, les données de la simulation sont donc perdues.

### Solution : Chiffrement dans l'URL

**Flow en mode embed :**

```
1. Iframe → Simulation terminée
   └─ Chiffrement AES-256-GCM côté serveur (Server Action)
   └─ URL générée : /connexion#d=abc123:def456:ghi789...

2. Nouvel onglet → Page /connexion
   └─ Déchiffrement des données (Server Action)
   └─ Sauvegarde en localStorage
   └─ Nettoyage de l'URL (hash fragment)

3. Après connexion FranceConnect
   └─ Migration automatique localStorage → Base de données
   └─ Nettoyage du localStorage
```

**Sécurité :**

- ✅ Chiffrement AES-256-GCM avec clé secrète côté serveur
- ✅ Hash fragment (`#d=...`) jamais envoyé au serveur
- ✅ URL nettoyée immédiatement après lecture
- ✅ Données temporaires uniquement

**Fichiers concernés :**

- `src/features/simulateur/services/encryption.service.ts` - Service de chiffrement/déchiffrement
- `src/features/simulateur/actions/encrypt-rga-data.actions.ts` - Server Action chiffrement
- `src/features/simulateur/actions/decrypt-rga-data.actions.ts` - Server Action déchiffrement
- `src/features/simulateur/components/SimulateurFormulaire.tsx` - Détection de l'iframe, ouverture de `/connexion` et chiffrement (`handleContinueToFC`)
- `src/features/simulateur/hooks/useLoadRGAFromURL.ts` - Déchiffrement du fragment `#d=` sur `/connexion` et nettoyage de l'URL
- `src/features/parcours/core/hooks/useMigrateRGAToDB.ts` - Migration vers la base de données

**Variables d'environnement :**

```bash
# Clé de chiffrement (32 bytes en hexadécimal - 64 caractères)
# Générer avec : node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
RGA_ENCRYPTION_KEY=a1b2c3d4e5f6...
```

**Note :** En mode normal (sans iframe), les données transitent directement via localStorage sans passer par l'URL, le chiffrement n'est donc pas utilisé.

## Contribution

1. Créez une branche pour votre fonctionnalité
2. Assurez-vous que `pnpm validate` passe sans erreurs
3. Formatez votre code avec `pnpm format`
4. Créez une Pull Request avec une description claire

**Note** : Les hooks Husky et Talisman s'exécutent automatiquement lors du commit pour garantir la qualité et la sécurité du code.

### Contribution aux contenus textuels

Si vous souhaitez uniquement modifier des textes de l'application :

1. Créez une branche pour vos modifications
2. Éditez les fichiers JSON dans `src/app/(main)/<page>/content/`
3. Créez une Pull Request en décrivant les changements apportés
4. Aucune connaissance technique n'est requise pour ce type de contribution

## Sécurité des dépendances

Ce projet applique plusieurs couches de protection contre les attaques de type supply chain (ex : `shai-hulud`, `mini-shai-hulud` qui a touché l'écosystème `@tanstack/*` en mai 2026).

### Configuration `pnpm-workspace.yaml`

| Option                     | Valeur                | Protection                                                                                                                                                                                             |
| -------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `savePrefix`               | `~`                   | `pnpm add` écrit une plage tilde (ex : `~4.9.0`), qui n'accepte que les correctifs. Sans ça, par défaut, `pnpm add` ouvre la porte aux minor (`^`)                                                     |
| `minimumReleaseAge`        | `10080` (7 j)         | Refuse les versions publiées depuis moins de 7 jours (cf. ci-dessous)                                                                                                                                  |
| `minimumReleaseAgeExclude` | liste                 | Packages exemptés du délai (ex : `next`, `@next/swc-*`) parce qu'on veut leurs hotfix immédiats et qu'on a confiance dans leur pipeline                                                                |
| `trustPolicy`              | `no-downgrade`        | Refuse une version publiée avec moins de garanties que les précédentes (attestation de provenance disparue, par exemple), signe possible d'un compte de mainteneur compromis                           |
| `trustPolicyExclude`       | liste                 | Exceptions runtime-safe documentées (ex : `undici-types`, `semver@6` transitif `@babel/core`) — chaque entrée a un commentaire de justif                                                               |
| `overrides`                | map                   | Force des versions patchées pour les CVE transitives connues (vite, rollup, minimatch, picomatch, ajv, esbuild, etc.)                                                                                  |
| `allowBuilds`              | map `pkg: true/false` | Seules les dépendances listées à `true` exécutent leurs scripts d'install (`postinstall`…) ; les autres n'en exécutent aucun. C'est ce réglage qui protège l'installation contre un script malveillant |
| `verifyDepsBeforeRun`      | `false`               | `pnpm <script>` ne vérifie ni ne réinstalle les dépendances avant de lancer le script : aucune installation implicite hors `pnpm install` (cf. [Déploiement Scalingo](#déploiement-scalingo))          |

> **Note pnpm 11** : `onlyBuiltDependencies` (allow-list utilisée en pnpm 9-10) n'est plus respectée par pnpm 11 — c'est `allowBuilds` qui prend le relais. Si on essayait de garder les deux, ça doublonnerait sans rien apporter. Pour la même raison, le projet n'a plus de `.npmrc` : pnpm 11 n'y lisait ni `ignore-scripts` ni `auto-install-peers`. Les peer dependencies manquantes sont donc installées automatiquement (défaut de pnpm), et figées comme les autres par le lockfile.

### `minimumReleaseAge` — quarantine de 7 jours

C'est la mesure la plus défensive du projet. Concrètement :

- Une dépendance ne peut être installée par `pnpm install` / `pnpm add` que si **sa version est publiée sur npm depuis au moins 7 jours**.
- Toute version plus récente est rejetée (sauf si le package est listé dans `minimumReleaseAgeExclude`).
- Cela suppose qu'une version malveillante publiée par un attaquant sera détectée et yankée par npm avant que ce délai n'expire (en pratique, la communauté + Socket.dev + GitHub Security Advisories détectent ce genre d'attaque en quelques heures à 2-3 jours).

**Cas concret — attaque TanStack du 11 mai 2026** : 84 versions malveillantes de 14 packages `@tanstack/*` ont été publiées vers 19:20 UTC, détectées et yankées dans les heures qui suivent. Un `pnpm install` lancé pendant cette fenêtre **sans** `minimumReleaseAge` aurait pull les versions compromises. Avec `minimumReleaseAge: 10080`, la fenêtre d'install n'aurait été possible qu'à partir du 18 mai — bien après le yank.

**Côté CI** : la même règle s'applique sur les Pull Requests, ce qui empêche un attaquant qui a publié hier d'arriver en main aujourd'hui via une PR de bot type `dependabot --auto-merge`.

**Pour contourner ponctuellement** : `pnpm install --no-frozen-lockfile --ignore-min-release-age` (interactif, à ne **pas** ajouter au CI). Ou ajouter le package incriminé à `minimumReleaseAgeExclude` avec un commentaire justifiant l'urgence.

### Packages autorisés pour les builds natifs (`allowBuilds`)

| Package         | Pourquoi                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `esbuild`       | Bundler de Vitest et Next. Postinstall qui télécharge le binaire Go pour la plateforme courante.  |
| `sharp`         | Traitement d'images (génération d'images OG, vignettes). Postinstall qui résout des bindings C++. |
| `unrs-resolver` | Resolver transitif (stack Next/Oxc). Postinstall qui sélectionne le bon binaire natif Rust.       |

Les `@next/swc-*` ne sont **pas** listés ici : ils n'ont pas de script `install`/`postinstall` côté npm (les binaires sont téléchargés directement par pnpm sans hook), donc rien à approuver. `@gouvfr/dsfr` est listé à `false` : son script d'install est refusé explicitement, sans quoi pnpm réinscrit une entrée à trancher à chaque install.

### Lockfile à intégrité SHA-512

`pnpm-lock.yaml` contient un hash `sha512` pour chaque tarball. Même si un mainteneur d'un package que nous utilisons était compromis demain et republiait une version tamperée **avec le même numéro de version**, pnpm refuserait l'install (mismatch d'intégrité). C'est ce qui rend la combinaison `lockfile committé` + `pnpm install --frozen-lockfile` (utilisée en CI) immune aux republications silencieuses.

`pnpm fresh` supprime `pnpm-lock.yaml` et le régénère : les dépendances transitives peuvent changer de version. Ne committer le lockfile qui en sort qu'après avoir relu son diff.
