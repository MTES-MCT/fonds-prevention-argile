# Rotation des secrets — routine trimestrielle et procédure d'incident

> **Une rotation n'est terminée que lorsque la nouvelle valeur fonctionne, que l'ancienne est inutilisable
> et que tous ses consommateurs ont basculé.** Une case ne se coche qu'à ces trois conditions.

Deux usages, une même mécanique :

- **Routine trimestrielle** (janvier, avril, juillet, octobre) : partie B, après avoir ouvert les demandes
  aux fournisseurs une à deux semaines avant (§ 1).
- **Incident** (fuite chez un hébergeur ou un fournisseur, comme Scalingo le 30 novembre 2026 ; départ d'une
  personne qui avait accès ; secret affiché par erreur) : partie A, puis B, puis C. L'ordre compte : on
  ferme les accès avant de créer des valeurs qu'un accès resté ouvert lirait aussitôt.

Commencer par **staging**, qui sert de répétition, puis la **production**. Prévoir plus d'une heure par
environnement : FranceConnect, ProConnect et le mot de passe PostgreSQL passent par leurs supports.

> **Aucune valeur de secret dans ce fichier, dans l'historique du shell, dans un argument de commande ni dans
> une sortie affichée.** Les valeurs passent par le presse-papier (version courte), ou par des variables du
> shell et l'entrée standard des commandes (§ 0). `scalingo env-set CLE=valeur` est proscrit : il réaffiche la
> valeur et l'expose dans la liste des processus.

---

## Version courte — par l'interface Scalingo

La même rotation que la partie B, en collant les valeurs dans le tableau de bord Scalingo. Plus simple, mais
les valeurs passent par le presse-papier et s'affichent dans l'interface : couper tout partage d'écran,
suspendre le gestionnaire d'historique du presse-papier et le presse-papier partagé entre appareils. La
partie B fait la même chose en ligne de commande, sans presse-papier, et y ajoute le contrôle par empreintes.
En contexte d'incident, faire d'abord la partie A.

### Générer une valeur

La valeur part dans le presse-papier, rien ne s'affiche. Une nouvelle valeur pour chaque secret **et** pour
chaque environnement.

Commande A (64 caractères hexadécimaux, le format qu'exige `RGA_ENCRYPTION_KEY`) :

```bash
openssl rand -hex 32 | tr -d '\n' | pbcopy
```

Commande B (base64, pour `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` seulement) :

```bash
openssl rand -base64 32 | tr -d '\n' | pbcopy
```

Vider le presse-papier à la fin :

```bash
printf '' | pbcopy
```

### Marche à suivre, par environnement

1. **Vérifier la version en ligne** sur `/api/health` : 1.118.1 ou plus, qui porte le correctif de la boucle de
   connexion (§ 3.1). Sinon déployer `main` d'abord (Scalingo > l'app > Deploy > Manual deployment) : un
   redémarrage avec le nouveau `JWT_SECRET` sur une version antérieure ferait boucler les utilisateurs connectés.
2. **Coller chaque valeur** : lancer la commande, puis Scalingo > l'app > Environment, coller, enregistrer.
   `CRON_SECRET` se colle aussi dans GitHub, avec la même valeur.
3. **Finir par `BREVO_WEBHOOK_SECRET`** et le garder dans le presse-papier.
4. **Redéployer** de la même façon, hors des créneaux des CRON (§ 3). C'est obligatoire :
   `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` est lue au build.
5. **Enregistrer `BREVO_WEBHOOK_SECRET` dans Brevo** dès que l'app répond `200` avec la nouvelle valeur
   (commande plus bas), puis dérouler les vérifications.

Un secret reçu après ce redéploiement (ProConnect, FranceConnect) se colle de la même façon, puis un
redémarrage suffit :

```bash
scalingo --app fonds-argile-staging --region osc-fr1 restart
```

```bash
scalingo --app fonds-argile --region osc-secnum-fr1 restart
```

### À cocher — staging (`fonds-argile-staging`)

- [ ] Version 1.118.1 ou plus sur `https://staging.fonds-prevention-argile.beta.gouv.fr/api/health`
- [ ] `JWT_SECRET` — commande A, Scalingo
- [ ] `RGA_ENCRYPTION_KEY` — commande A, Scalingo
- [ ] `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` — commande B, Scalingo
- [ ] `CRON_SECRET` — commande A, Scalingo, puis GitHub > Settings > Environments > `staging` > `CRON_SECRET`
- [ ] `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` — créée chez le fournisseur, Scalingo
- [ ] `BREVO_API_KEY` — créée chez le fournisseur, Scalingo
- [ ] `MATOMO_API_TOKEN` — créé chez le fournisseur, Scalingo
- [ ] `BREVO_WEBHOOK_SECRET` — commande A, Scalingo, gardé dans le presse-papier
- [ ] Redéploiement terminé
- [ ] `BREVO_WEBHOOK_SECRET` enregistré dans Brevo > Paramètres > Contacts > Webhooks, webhook de staging
- [ ] Vérifications faites
- [ ] Anciennes valeurs supprimées chez Démarches Numériques, Brevo et Matomo
- [ ] `PC_CLIENT_SECRET` — reçu de ProConnect, Scalingo, redémarrage, connexion agent testée
- [ ] `FC_CLIENT_SECRET` — reçu de FranceConnect, Scalingo, redémarrage, connexion demandeur testée
- [ ] Mot de passe PostgreSQL — changé par le support Scalingo, contrôles du § 5 faits

### À cocher — production (`fonds-argile`)

- [ ] Version 1.118.1 ou plus sur `https://fonds-prevention-argile.beta.gouv.fr/api/health`
- [ ] `JWT_SECRET` — commande A, Scalingo
- [ ] `RGA_ENCRYPTION_KEY` — commande A, Scalingo
- [ ] `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` — commande B, Scalingo
- [ ] `CRON_SECRET` — commande A, Scalingo, puis GitHub > Settings > Environments > `production` > `CRON_SECRET`
- [ ] `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` — créée chez le fournisseur, Scalingo
- [ ] `BREVO_API_KEY` — créée chez le fournisseur, Scalingo
- [ ] `MATOMO_API_TOKEN` — créé chez le fournisseur, Scalingo
- [ ] `BREVO_WEBHOOK_SECRET` — commande A, Scalingo, gardé dans le presse-papier
- [ ] Redéploiement terminé
- [ ] `BREVO_WEBHOOK_SECRET` enregistré dans Brevo > Paramètres > Contacts > Webhooks, webhook de production
- [ ] Vérifications faites
- [ ] Anciennes valeurs supprimées chez Démarches Numériques, Brevo et Matomo
- [ ] `PC_CLIENT_SECRET` — reçu de ProConnect, Scalingo, redémarrage, connexion agent testée
- [ ] `FC_CLIENT_SECRET` — reçu de FranceConnect, Scalingo, redémarrage, connexion demandeur testée
- [ ] Mot de passe PostgreSQL — changé par le support Scalingo, contrôles du § 5 faits

### Secrets créés chez un fournisseur

Toujours dans cet ordre : créer la nouvelle valeur, la coller dans Scalingo, redéployer ou redémarrer,
vérifier, puis supprimer l'ancienne. Une valeur par environnement.

| Secret                                  | Où la créer                                                           | Vérifier                                                                             |
| --------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` | Compte Démarches Numériques, jeton en lecture et écriture             | `pnpm ds:check-permissions --strict` en one-off : quatre `OK` (§ 4.1)                |
| `BREVO_API_KEY`                         | Brevo > Paramètres > SMTP & API > Clés API                            | Une invitation de test apparaît dans Transactionnel > Logs (§ 4.2)                   |
| `MATOMO_API_TOKEN`                      | Matomo > Paramètres personnels > Sécurité > Jetons d'authentification | Appel direct du § 4.5 : `/administration/acquisition` lit un cache et ne prouve rien |
| `PC_CLIENT_SECRET`                      | Support ProConnect (§ 1)                                              | Connexion agent avec double authentification (§ 4.3)                                 |
| `FC_CLIENT_SECRET`                      | Espace partenaires ou support FranceConnect (§ 1)                     | Connexion demandeur jusqu'à `/mon-compte` (§ 4.4)                                    |
| Mot de passe PostgreSQL                 | Support Scalingo, rien à coller (§ 1)                                 | Contrôles du § 5, depuis un one-off neuf                                             |

### Vérifications après le redéploiement

Avec `BREVO_WEBHOOK_SECRET` encore dans le presse-papier (pour la production, remplacer l'hôte par
`fonds-prevention-argile.beta.gouv.fr`) :

```bash
printf 'Authorization: Bearer %s\n' "$(pbpaste)" | curl -s -o /dev/null -w '%{http_code}\n' -H @- https://staging.fonds-prevention-argile.beta.gouv.fr/api/webhooks/brevo
```

→ `200` : l'app a la nouvelle valeur, l'enregistrer dans Brevo. `401` : pas encore.

- [ ] Demandeur : connexion FranceConnect jusqu'à `/mon-compte`, sans boucle (§ 3.1)
- [ ] Agent : connexion ProConnect sur `/connexion/agent`
- [ ] CRON : « Run workflow » sur **CRON sync parcours**, puis un run en succès postérieur à la rotation sur `/administration/synchronisations` (§ 3.2)
- [ ] Emails : une invitation AMO de test arrive, et son `email_delivered_at` se remplit (§ 3.3)
- [ ] Simulateur intégré : une simulation dans `/embed-simulateur`, la connexion, les réponses retrouvées (§ 3.4)
- [ ] Server Actions : un commentaire enregistré sur un dossier de test (§ 3.5)

À savoir : changer `JWT_SECRET` déconnecte tous les demandeurs et tous les agents ; les liens du simulateur
intégré déjà émis ne se déchiffrent plus ; et un retour arrière vers un ancien déploiement remettrait
l'ancienne clé des Server Actions (§ 3).

---

## Checklist de suivi

Pour la version détaillée (parties A à C). À copier dans Notion (ou dans le ticket de la rotation) au début
de la session, et à cocher au fil de l'eau.

### Avant de commencer

- [ ] Demandes ouvertes chez Scalingo (mot de passe PostgreSQL), ProConnect et FranceConnect, dates de bascule connues (§ 1)
- [ ] Correctif de la boucle de redirection en production (prérequis de `JWT_SECRET`, § 3.1)
- [ ] Session shell sûre ouverte, dossier de rotation créé (§ 0)
- [ ] Incident seulement : preuves préservées, accès d'administration revus, déploiements automatiques suspendus (partie A)

### Staging — `fonds-argile-staging`

- [ ] Empreintes « avant » relevées, sans variable non suivie (§ 2)
- [ ] `JWT_SECRET` — reconnexion depuis un navigateur déjà connecté, sans boucle (§ 3.1)
- [ ] `CRON_SECRET` — Scalingo **et** GitHub Environment `staging`, run `sync_runs` terminé en succès (§ 3.2)
- [ ] `BREVO_WEBHOOK_SECRET` — Scalingo **et** webhook Brevo, `email_delivered_at` renseigné sur un envoi de test (§ 3.3)
- [ ] `RGA_ENCRYPTION_KEY` — parcours iframe → connexion → réponses récupérées (§ 3.4)
- [ ] `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` — redéployé, `postdeploy` réussi, Server Action testée (§ 3.5)
- [ ] `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` — `ds:check-permissions --strict` vert, écriture d'annotation testée, ancien jeton supprimé (§ 4.1)
- [ ] `BREVO_API_KEY` — envoi, contacts et évènements vérifiés, ancienne clé supprimée (§ 4.2)
- [ ] `PC_CLIENT_SECRET` — connexion, déconnexion, reconnexion agent avec 2FA ; ancien secret révoqué (§ 4.3)
- [ ] `FC_CLIENT_SECRET` — connexion, déconnexion, reconnexion demandeur ; ancien secret révoqué (§ 4.4)
- [ ] `MATOMO_API_TOKEN` — appel direct non mis en cache vérifié, ancien jeton supprimé (§ 4.5)
- [ ] Mot de passe PostgreSQL — changé par le support, vérifié depuis un one-off neuf, anciennes connexions fermées (§ 5)
- [ ] `DATABASE_URL` — alias à jour ou absente, jamais divergente (§ 5)
- [ ] Autres utilisateurs de la base — mots de passe changés et reportés dans les outils qui s'en servent (§ 5)
- [ ] Empreintes « apres » relevées (§ 2)

### Production — `fonds-argile`

- [ ] Empreintes « avant » relevées, sans variable non suivie (§ 2)
- [ ] `JWT_SECRET` — reconnexion depuis un navigateur déjà connecté, sans boucle (§ 3.1)
- [ ] `CRON_SECRET` — Scalingo **et** GitHub Environment `production`, run `sync_runs` terminé en succès (§ 3.2)
- [ ] `BREVO_WEBHOOK_SECRET` — Scalingo **et** webhook Brevo, `email_delivered_at` renseigné sur un envoi de test (§ 3.3)
- [ ] `RGA_ENCRYPTION_KEY` — parcours iframe → connexion → réponses récupérées (§ 3.4)
- [ ] `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` — redéployé, `postdeploy` réussi, Server Action testée (§ 3.5)
- [ ] `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` — `ds:check-permissions --strict` vert, ancien jeton supprimé (§ 4.1)
- [ ] `BREVO_API_KEY` — envoi, contacts et évènements vérifiés, ancienne clé supprimée (§ 4.2)
- [ ] `PC_CLIENT_SECRET` — connexion, déconnexion, reconnexion agent avec 2FA ; ancien secret révoqué (§ 4.3)
- [ ] `FC_CLIENT_SECRET` — connexion, déconnexion, reconnexion demandeur ; ancien secret révoqué (§ 4.4)
- [ ] `MATOMO_API_TOKEN` — appel direct non mis en cache vérifié, ancien jeton supprimé (§ 4.5)
- [ ] Mot de passe PostgreSQL — changé par le support, vérifié depuis un one-off neuf, anciennes connexions fermées (§ 5)
- [ ] `DATABASE_URL` — alias à jour ou absente, jamais divergente (§ 5)
- [ ] Autres utilisateurs de la base — mots de passe changés et reportés dans les outils qui s'en servent (§ 5)
- [ ] Empreintes « apres » relevées (§ 2)

### Pour finir

- [ ] `empreintes-secrets.sh compare` vert : tout a changé, rien n'est partagé entre staging et production (§ 6)
- [ ] Aucune ancienne valeur encore active chez un fournisseur (§ 6)
- [ ] Déploiements automatiques réactivés s'ils avaient été suspendus (partie A)
- [ ] Dossier de rotation supprimé, session shell fermée (§ 0)
- [ ] `.env` locaux sans secret de staging ou de production (§ 7)
- [ ] Revue des accès faite (§ 8)
- [ ] Incident seulement : partie C faite
- [ ] Ligne ajoutée au journal des rotations (fin de fichier)

Ne sont **pas** des secrets et ne se changent pas : les `NEXT_PUBLIC_*`, les URL des fournisseurs
(`FC_*_URL`, `PC_*_URL`, `DEMARCHES_SIMPLIFIEES_*_API_URL`), les identifiants publics (`FC_CLIENT_ID`,
`PC_CLIENT_ID`, numéros de démarches, `DEMARCHES_SIMPLIFIEES_INSTRUCTEUR_ID`, `BREVO_CONTACT_LIST_ID`) et les
réglages (`FC_SCOPES`, `FC_STATE_TTL`, `EMAIL_FROM`…).

---

## Partie A — Incident seulement : avant de créer le moindre secret

### A.1 Préserver les preuves

Les adresses IP communiquées par l'incubateur ou le fournisseur vont dans un fichier **hors du dépôt**, une
par ligne : le dépôt est public, et une adresse IP est une donnée personnelle. Le ranger avec les rapports,
dans `~/fpa-recherche-ip/`, lisible par toi seul (`chmod 600`), et le supprimer à la clôture de l'incident.
Pour celui du 30 novembre 2026 :

```bash
IPS_INCIDENT="$HOME/fpa-recherche-ip/ip-incident-scalingo-2026-11.txt"
```

Puis, avant toute rotation, qui redémarre les apps et fait tourner les journaux :

```bash
bash scripts/ops/securite/chercher-ip-suspectes.sh --env staging --ips "$IPS_INCIDENT"
```

```bash
bash scripts/ops/securite/chercher-ip-suspectes.sh --env production --ips "$IPS_INCIDENT"
```

Le script et ses limites sont décrits en partie C. Garder les deux rapports jusqu'à la clôture de l'incident.

### A.2 Fermer les accès d'administration

Un accès encore ouvert lirait les nouvelles valeurs dès leur création. Revoir, et révoquer ce qui n'est pas
reconnu :

```bash
sg-staging collaborators
sg-prod collaborators
```

```bash
scalingo keys
```

```bash
sg-prod integration-link
sg-prod log-drains
sg-prod notifiers
sg-prod review-apps
```

```bash
gh api --paginate repos/MTES-MCT/fonds-prevention-argile/collaborators --jq '.[].login'
gh api --paginate repos/MTES-MCT/fonds-prevention-argile/keys --jq '.[] | {title, read_only, created_at}'
gh api --paginate repos/MTES-MCT/fonds-prevention-argile/hooks --jq '.[] | {id, active, url: .config.url}'
```

À revoir aussi à la main : les **jetons API personnels Scalingo** (tableau de bord, profil), les applications
GitHub autorisées sur l'organisation, les membres du compte Brevo, les instructeurs des démarches DN, les
administrateurs des espaces partenaires FranceConnect et ProConnect, les utilisateurs Matomo.

**Review Apps** : Scalingo peut leur transmettre les variables de l'app parente, et `scalingo.json` ne les
surcharge pas. Les supprimer pendant l'intervention, et vérifier qu'aucune ne tourne avec un secret de
production.

**Déploiements automatiques** : les suspendre le temps de l'intervention (tableau de bord Scalingo, onglet
de déploiement, ou `integration-link-update`), pour qu'aucun build ne parte avec un état intermédiaire. Les
réactiver à la fin.

### A.3 Prévenir

- Le **DPO** et le **RSSI** : si une lecture de la base ne peut pas être exclue, il s'agit peut-être d'une
  violation de données personnelles, à notifier à la CNIL dans les **72 heures** suivant sa connaissance.
- Le **support Scalingo** : demander, en plus du mot de passe (§ 5), les journaux et métadonnées de
  connexion de la période. Ils en conservent même sans journaux du routeur.

---

## Partie B — Rotation

## 0. Session shell sûre

Fermer tout partage d'écran et tout enregistrement de session. Suspendre les gestionnaires d'historique du
presse-papier et le presse-papier universel (Handoff) : vider le presse-papier n'efface pas les copies déjà
enregistrées. Puis, dans un **terminal neuf**, réservé à la rotation :

```bash
unset HISTFILE; set +x; umask 077; setopt pipefail 2>/dev/null || set -o pipefail
```

```bash
alias sg-staging='scalingo --app fonds-argile-staging --region osc-fr1'
alias sg-prod='scalingo --app fonds-argile --region osc-secnum-fr1'
ROTATION_DIR=$(mktemp -d)
```

Deux fonctions. `saisir` lit une valeur dans `$NOUVEAU` sans l'afficher et refuse une saisie vide. `poser`
écrit une ou plusieurs variables par l'entrée standard de `env-set --file -`, sortie jetée (elle réaffiche
les valeurs). Chaque valeur est mise entre apostrophes : le parseur dotenv du CLI la prend alors telle quelle,
sans interpréter `$`, `#` ni `\`. Une valeur qui contient une apostrophe ou un retour à la ligne est donc
refusée. `env-set` ne redémarre rien : on redémarre ou redéploie ensuite.

```bash
saisir() { printf '%s : ' "$1"; IFS= read -rs NOUVEAU; echo; [ -n "$NOUVEAU" ] || { echo "Saisie vide." >&2; return 1; }; }
```

```bash
poser() {
  local env="$1"; shift
  local app region lignes="" cle valeur
  case "$env" in
    staging) app=fonds-argile-staging; region=osc-fr1 ;;
    production) app=fonds-argile; region=osc-secnum-fr1 ;;
    *) echo "poser staging|production CLE valeur [CLE valeur...]" >&2; return 2 ;;
  esac
  while [ $# -ge 2 ]; do
    cle="$1"; valeur="$2"; shift 2
    case "$valeur" in "" | *"'"* | *$'\n'*) echo "$cle : valeur vide ou avec apostrophe ou retour à la ligne, refusée." >&2; return 1 ;; esac
    lignes="$lignes$cle='$valeur'"$'\n'
  done
  if printf '%s' "$lignes" | scalingo --app "$app" --region "$region" env-set --file - >/dev/null 2>"$ROTATION_DIR/env-set.err"; then
    echo "$env : variables posées."
  else
    echo "$env : ÉCHEC de env-set (détail non affiché, il peut contenir une valeur)." >&2; return 1
  fi
}
```

**Fin de session** : `rm -rf "$ROTATION_DIR"`, puis fermer le terminal.

---

## 1. Une à deux semaines avant (ou tout de suite en cas d'incident)

Trois secrets ne dépendent pas de nous. Ouvrir les demandes en amont, avec pour chacune : la procédure
exacte, la date d'activation de la nouvelle valeur, la coexistence possible ou non avec l'ancienne, la
confirmation de révocation de l'ancienne, et un canal de secours si la bascule échoue.

**Support Scalingo — mot de passe PostgreSQL** (seul le support peut changer l'utilisateur protégé) :

> Objet : rotation du mot de passe PostgreSQL — fonds-argile-staging (osc-fr1) et fonds-argile
> (osc-secnum-fr1)
>
> Bonjour, nous souhaitons changer le mot de passe de l'utilisateur protégé de la base PostgreSQL de nos deux
> applications [suite à l'incident du 30 novembre 2026]. Pouvez-vous nous indiquer : le créneau et la durée
> d'interruption éventuelle, la mise à jour de `SCALINGO_POSTGRESQL_URL` et de `DATABASE_URL`, la fermeture
> des connexions authentifiées avec l'ancien mot de passe, et nous confirmer l'opération avec son horodatage ?
> [Incident : merci de nous transmettre aussi les journaux et métadonnées de connexion à ces applications et à
> leurs bases depuis le 29 novembre 2026.]

**ProConnect** : les clients OIDC de production ne s'administrent pas depuis l'espace partenaires. Écrire au
support ProConnect pour chaque client (staging, production), en citant le `PC_CLIENT_ID`.

**FranceConnect** : passer par l'espace partenaires si la régénération y est proposée, sinon par le support
partenaires, pour chaque fournisseur de service, en citant le `FC_CLIENT_ID`.

---

## 2. Empreintes « avant »

Le script relève, pour chaque secret, une empreinte HMAC calculée avec une clé tirée pour la session : il ne
lit ni n'affiche aucune valeur. Il échoue si la lecture est vide, si un secret attendu manque, ou si une
variable qui ressemble à un secret n'est pas suivie par cette routine : dans ce cas, l'ajouter au script et
à ce document avant de continuer.

```bash
bash scripts/ops/securite/empreintes-secrets.sh releve --env staging --etape avant --dossier "$ROTATION_DIR/empreintes"
```

```bash
bash scripts/ops/securite/empreintes-secrets.sh releve --env production --etape avant --dossier "$ROTATION_DIR/empreintes"
```

→ lire la ligne `DATABASE_URL` : « alias » est l'état normal, « DIFFÉRENTE » est à éclaircir avant tout
(§ 5). Un message `PARTAGÉ` à la comparaison (§ 6) dit qu'une valeur était commune aux deux environnements :
ne la révoquer chez le fournisseur qu'une fois les deux basculés.

---

## 3. Secrets générés par nous

On les pose tous en une fois par environnement, puis on **redéploie** (pas un simple redémarrage :
`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` est lue au build).

**Ne pas redéployer pendant un traitement CRON** : un run interrompu garde son verrou 30 minutes. Vérifier
qu'aucun run n'est en cours (la synchronisation tourne à 06:15, 13:15 et 16:15 UTC, l'import catnat le lundi
à 05:40 UTC) :

```bash
sg-staging run 'psql "$SCALINGO_POSTGRESQL_URL" -c "SELECT started_at, triggered_by FROM sync_runs WHERE finished_at IS NULL"'
```

→ aucune ligne.

### Staging

```bash
NEW_JWT_SECRET=$(openssl rand -base64 48 | tr -d '\n')
NEW_CRON_SECRET=$(openssl rand -hex 32)
NEW_BREVO_WEBHOOK_SECRET=$(openssl rand -hex 32)
NEW_RGA_ENCRYPTION_KEY=$(openssl rand -hex 32)
NEW_ACTIONS_KEY=$(openssl rand -base64 32)
```

```bash
poser staging \
  JWT_SECRET "$NEW_JWT_SECRET" \
  CRON_SECRET "$NEW_CRON_SECRET" \
  BREVO_WEBHOOK_SECRET "$NEW_BREVO_WEBHOOK_SECRET" \
  RGA_ENCRYPTION_KEY "$NEW_RGA_ENCRYPTION_KEY" \
  NEXT_SERVER_ACTIONS_ENCRYPTION_KEY "$NEW_ACTIONS_KEY"
```

```bash
printf '%s' "$NEW_CRON_SECRET" | gh secret set CRON_SECRET --env staging --repo MTES-MCT/fonds-prevention-argile
```

Préparer la modification du webhook Brevo (§ 3.3) **avant** de redéployer, pour l'enregistrer dès que la
nouvelle version répond. Puis redéployer le commit déjà en ligne : relever le dernier déploiement, et le
relancer depuis le tableau de bord Scalingo (Déploiements), sans pousser de nouveau code.

```bash
sg-staging deployments | head -5
```

```bash
sg-staging deployment-follow
```

→ le déploiement se termine, `postdeploy` affiche « Postdeploy termine » (migrations jouées).

> Un retour arrière vers un ancien déploiement remettrait l'ancienne clé des Server Actions, intégrée à son
> build : en cas de problème, corriger et redéployer, ne pas revenir en arrière.

### Production

Mêmes commandes avec `poser production`, `--env production` et `sg-prod`. **Regénérer toutes les valeurs** :
jamais la même valeur sur les deux environnements.

### 3.1 `JWT_SECRET`

Toutes les sessions tombent, demandeurs et agents. En contexte d'incident, ne jamais garder l'ancienne clé en
secours.

**Prérequis** : le correctif de la boucle de redirection doit être en production. Sans lui, le middleware lit
l'ancien cookie sans en vérifier la signature et renvoie la page de connexion vers l'espace, qui le refuse :
`/mon-compte` ↔ `/connexion` jusqu'à 24 h, `/administration` ↔ `/connexion/agent` jusqu'à 8 h.

**Vérifier** depuis un navigateur **déjà connecté**, sans effacer ses cookies : ouvrir
`https://staging.fonds-prevention-argile.beta.gouv.fr/mon-compte` → la page de connexion s'affiche, sans
boucle, et la connexion aboutit. Même chose côté agent avec `/administration`.

**Dépannage** si un utilisateur boucle malgré tout : supprimer les cookies du domaine
`fonds-prevention-argile.beta.gouv.fr` dans son navigateur (ou ouvrir une fenêtre privée).

### 3.2 `CRON_SECRET`

Changer la valeur côté Scalingo **et** dans le GitHub Environment du même nom (fait au § 3).

**Vérifier** : GitHub > Actions > **CRON sync parcours** > Run workflow, environnement `staging` (le choix
par défaut : la production n'est pas touchée). Un run vert ne prouve rien : l'endpoint répond `202` avant
le traitement. Contrôler le run lui-même :

```bash
sg-staging run 'psql "$SCALINGO_POSTGRESQL_URL" -c "SELECT started_at, finished_at, status, total_parcours_scanned, total_errors FROM sync_runs ORDER BY started_at DESC LIMIT 3"'
```

→ un run postérieur à la rotation, `finished_at` renseigné, `status` à `success`. Lire aussi son bilan
d'annotations DN sur `/administration/synchronisations`, certaines erreurs n'y comptant pas dans le statut.
L'import catnat se vérifie de même (« Run workflow » sur **CRON import catnat**, bilan décrit dans
[`import-catnat.md`](./import-catnat.md)).

### 3.3 `BREVO_WEBHOOK_SECRET`

Un évènement refusé reçoit quand même une réponse 200 (volontairement) : Brevo ne le renvoie pas, il est
perdu. Les deux changements doivent donc se suivre à quelques secondes.

Dans Brevo, **Paramètres > Contacts > Webhooks**, ouvrir le webhook qui vise
`https://staging.fonds-prevention-argile.beta.gouv.fr/api/webhooks/brevo`, préparer le nouveau jeton
d'authentification, et l'enregistrer dès que le déploiement du § 3 est en ligne. Copier la valeur sans
l'afficher, puis vider le presse-papier :

```bash
printf '%s' "$NEW_BREVO_WEBHOOK_SECRET" | pbcopy
```

```bash
printf '' | pbcopy
```

**Vérifier** que l'app accepte le nouveau secret (en-tête passé par l'entrée standard, pas en argument) :

```bash
printf 'Authorization: Bearer %s\n' "$NEW_BREVO_WEBHOOK_SECRET" | curl -s -o /dev/null -w '%{http_code}\n' -H @- https://staging.fonds-prevention-argile.beta.gouv.fr/api/webhooks/brevo
```

→ `200`, ou `401` si l'app n'a pas encore le nouveau secret. Garder un GET : un POST répond `200` même
refusé. Puis que **Brevo** l'utilise : envoyer une invitation AMO vers une adresse de test contrôlée, et
vérifier que `email_delivered_at` est renseigné :

```bash
sg-staging run 'psql "$SCALINGO_POSTGRESQL_URL" -c "SELECT count(*) FROM parcours_amo_validations WHERE email_delivered_at > now() - interval '"'"'1 hour'"'"'"'
```

→ au moins `1`. Rapprocher ensuite les envois de la fenêtre de bascule (Brevo > Logs) de leurs évènements
en base : un envoi sans `email_delivered_at` a perdu le sien.

### 3.4 `RGA_ENCRYPTION_KEY`

Les liens du simulateur intégré déjà émis ne se déchiffrent plus. **Vérifier** le parcours complet : une
simulation dans l'iframe partenaire (`/embed-simulateur`), la connexion, puis la récupération des réponses
dans le compte.

### 3.5 `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`

Lue au build : seul le redéploiement du § 3 la prend en compte. **Vérifier** une Server Action depuis une
page fraîchement chargée (enregistrer un commentaire sur un dossier de test, par exemple), puis depuis un
onglet ouvert avant le déploiement : celui-ci échoue, un rechargement suffit. Surveiller les erreurs
« Failed to find Server Action » dans les journaux de l'heure qui suit.

---

## 4. Secrets créés chez un fournisseur

Pour chacun : **créer le nouveau, le poser, redémarrer, vérifier, puis révoquer l'ancien**. Révoquer d'abord
couperait le service jusqu'au redémarrage. En contexte d'incident, raccourcir au maximum la coexistence des
deux valeurs.

### 4.1 Jeton Démarches Numériques — `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY`

Lecture **et écriture** sur tous les dossiers des démarches, avis d'imposition compris.

1. Créer le jeton depuis le compte qui en a le droit (la documentation DN décrit une création depuis un
   compte administrateur), en **lecture et écriture**, limité aux démarches de l'environnement. Un jeton par
   environnement. L'instructeur qui signe les écritures (`DEMARCHES_SIMPLIFIEES_INSTRUCTEUR_ID`) est une
   donnée distincte : il ne change pas.
2. Le poser :

```bash
saisir 'Jeton DN' && poser staging DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY "$NOUVEAU" && sg-staging restart; unset NOUVEAU
```

**Vérifier** l'accès aux quatre démarches, aucune ignorée :

```bash
sg-staging run "pnpm ds:check-permissions --strict"
```

→ quatre `OK`, sortie en succès. Puis l'appartenance de l'instructeur aux groupes, pour chaque démarche :

```bash
sg-staging run "pnpm ds:lister-instructeurs <numero-demarche>"
```

Puis, **sur staging seulement**, une écriture réelle d'annotation sur un dossier de test (le contrôle des
droits ne vérifie que la lecture) :

```bash
sg-staging run "pnpm ds:controler-avis-impot --dossier=<numero-dossier-de-test> --apply"
```

→ les annotations du dossier sont mises à jour dans DN. Enfin, supprimer l'ancien jeton dans DN.

Production : même chose avec `sg-prod`, sans l'écriture de test ; la première synchro qui écrit une
annotation (§ 3.2) en tient lieu.

### 4.2 Clé API Brevo — `BREVO_API_KEY`

Envoi d'emails au nom du service, contacts, évènements.

1. Brevo > **Paramètres > SMTP & API > Clés API** > générer une clé nommée avec l'environnement et la date
   (`fpa-prod-2027-01`), en **restreignant ses permissions** aux seuls usages de l'app : emails
   transactionnels, contacts, évènements.
2. La poser :

```bash
saisir 'Clé Brevo' && poser staging BREVO_API_KEY "$NOUVEAU" && sg-staging restart; unset NOUVEAU
```

**Vérifier les trois usages**, un email envoyé ne prouvant que le premier :

- envoi : une invitation de test apparaît dans Brevo > **Transactionnel > Logs** ;
- contacts : le contact du demandeur de test est créé ou mis à jour dans Brevo > **Contacts** ;
- évènements : l'évènement correspondant (cf. [BREVO-LIFECYCLE](../emails/BREVO-LIFECYCLE.md)) apparaît sur
  ce contact.

Puis supprimer l'ancienne clé. Restreindre aussi la clé aux adresses IP sortantes de Scalingo (Brevo >
Sécurité > IP autorisées), d'après la liste publiée par Scalingo pour chaque région.

### 4.3 ProConnect — `PC_CLIENT_SECRET`

Suivre la procédure obtenue du support (§ 1). Poser le nouveau secret **aussitôt** qu'il est actif :

```bash
saisir 'Secret ProConnect' && poser staging PC_CLIENT_SECRET "$NOUVEAU" && sg-staging restart; unset NOUVEAU
```

**Vérifier** : connexion agent complète (2FA comprise) sur `/connexion/agent`, déconnexion, reconnexion. Puis
obtenir la confirmation que l'ancien secret est révoqué.

### 4.4 FranceConnect — `FC_CLIENT_SECRET`

Même déroulé :

```bash
saisir 'Secret FranceConnect' && poser staging FC_CLIENT_SECRET "$NOUVEAU" && sg-staging restart; unset NOUVEAU
```

**Vérifier** : connexion demandeur sur `/connexion` jusqu'à `/mon-compte`, déconnexion, reconnexion. Sur
staging, avec un compte de test de l'IdP mocké (cf. `CLAUDE.md`, comptes FranceConnect).

### 4.5 Jeton Matomo — `MATOMO_API_TOKEN`

1. Créer le jeton depuis un utilisateur Matomo **limité à la consultation** du site de l'app : un jeton hérite
   des droits de son compte. Matomo > **Paramètres personnels > Sécurité > Jetons d'authentification**.
2. Le poser :

```bash
saisir 'Jeton Matomo' && poser staging MATOMO_API_TOKEN "$NOUVEAU" && sg-staging restart; unset NOUVEAU
```

**Vérifier** par un appel direct : l'onglet `/administration/acquisition` lit un cache d'une à vingt-quatre
heures et ne prouve rien.

```bash
sg-staging run "./node_modules/.bin/tsx scripts/ops/debug/mesurer-matomo.ts --jours=7"
```

→ des chiffres pour chaque mesure. Lire chaque ligne : une erreur d'API ne fait pas toujours échouer le
script. Puis supprimer l'ancien jeton.

---

## 5. Base de données — mot de passe PostgreSQL

Le support Scalingo change le mot de passe de l'utilisateur protégé (§ 1) et met à jour
`SCALINGO_POSTGRESQL_URL`. **Ne pas supprimer `DATABASE_URL`** : Scalingo la crée comme alias, et les scripts
ops (`scripts/ops/lib/env.ts`) la lisent **en premier**, avant `DB_*`. L'app, elle, lit
`SCALINGO_POSTGRESQL_URL` d'abord.

**Vérifier depuis un conteneur neuf** : le pool de l'app peut garder des connexions ouvertes avec l'ancien
mot de passe, et `/api/health` réussir dessus.

```bash
sg-staging run 'psql "$SCALINGO_POSTGRESQL_URL" -c "SELECT 1"'
```

```bash
sg-staging run 'psql "$DATABASE_URL" -c "SELECT 1"'
```

→ les deux répondent. Puis les connexions encore ouvertes, et leur date :

```bash
sg-staging run 'psql "$SCALINGO_POSTGRESQL_URL" -c "SELECT usename, client_addr, backend_start, state FROM pg_stat_activity WHERE datname = current_database() AND backend_type = '"'"'client backend'"'"' ORDER BY backend_start"'
```

→ aucune connexion antérieure à la rotation qui ne soit pas de l'app (redémarrée depuis). Une connexion
inconnue ou ancienne : la faire examiner et fermer par le support. Et les droits, sans rien écrire :

```bash
sg-staging run 'psql "$SCALINGO_POSTGRESQL_URL" -c "SELECT has_table_privilege(current_user, '"'"'users'"'"', '"'"'SELECT'"'"'), has_table_privilege(current_user, '"'"'users'"'"', '"'"'UPDATE'"'"')"'
```

→ `t | t`.

Ensuite :

- **`DATABASE_URL`** : le relevé « apres » (§ 6) dit si elle est restée un alias. « DIFFÉRENTE » : elle porte
  l'ancien mot de passe, la remettre en alias avec le support.
- **Autres utilisateurs** de la base (tableau de bord de l'addon, utilisateurs) : changer leur mot de passe et
  le reporter dans l'outil qui s'en sert (lecture pour les statistiques, par exemple).
- **Accès depuis Internet** de la base : le désactiver dans les réglages de l'addon. S'il doit rester ouvert
  pour un outil externe, le noter au journal avec la raison.

Production : même chose avec `sg-prod`.

---

## 6. Vérification finale

```bash
bash scripts/ops/securite/empreintes-secrets.sh releve --env staging --etape apres --dossier "$ROTATION_DIR/empreintes"
```

```bash
bash scripts/ops/securite/empreintes-secrets.sh releve --env production --etape apres --dossier "$ROTATION_DIR/empreintes"
```

```bash
bash scripts/ops/securite/empreintes-secrets.sh compare --dossier "$ROTATION_DIR/empreintes"
```

→ « OK : tous les secrets ont changé sur les deux environnements, aucun n'est partagé. » Tout autre message
désigne un secret oublié, disparu ou commun aux deux environnements.

Puis, chez chaque fournisseur, constater que l'**ancienne** valeur ne fonctionne plus (jeton DN, clé Brevo et
jeton Matomo supprimés de la liste ; révocation confirmée par ProConnect, FranceConnect et Scalingo).

Dans l'app de production : connexion agent et demandeur, un run `sync_runs` en succès postérieur à la
rotation, des emails qui partent et des évènements qui reviennent.

---

## 7. Fuites locales à fermer

| Canal                 | Ce qu'il faut faire                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Historique shell      | Terminal dédié, `unset HISTFILE`, `set +x` (§ 0)                                                                       |
| Presse-papier         | Gestionnaire d'historique et presse-papier universel suspendus ; un `pbcopy` vide n'efface pas les copies enregistrées |
| Variables du shell    | `IFS= read -rs`, saisie vide refusée (`saisir`), `unset` après usage, terminal fermé en fin de session                 |
| Arguments de commande | Jamais de valeur en argument : `env-set --file -`, `curl -H @-`, `gh secret set` par l'entrée standard                 |
| Enregistrement écran  | Partage d'écran et enregistrement de session coupés                                                                    |
| Fichiers locaux       | Aucune copie d'un secret de staging ou de production dans un `.env` de développement ; dossier de rotation supprimé    |

---

## 8. Revue des accès (chaque trimestre)

La partie A.2, hors incident : mêmes commandes, à faire une fois par trimestre, même sans rotation.

---

## Partie C — Incident seulement : après la rotation

### C.1 Chercher des traces d'usage

**Adresses IP communiquées par l'incubateur ou le fournisseur.** Avec le fichier d'adresses gardé hors du
dépôt (`$IPS_INCIDENT`, A.1), depuis ton poste, connecté au CLI Scalingo :

```bash
bash scripts/ops/securite/chercher-ip-suspectes.sh --env staging --ips "$IPS_INCIDENT"
```

```bash
bash scripts/ops/securite/chercher-ip-suspectes.sh --env production --ips "$IPS_INCIDENT"
```

Le script ne fait que lire : journaux récents et archives de l'app et de sa base, historique paginé de l'app
et du compte dans les deux régions. Le rapport va dans `~/fpa-recherche-ip/<env>-<horodatage>/`, hors du
dépôt. Il ne garde que les lignes de la période qui contiennent une adresse, **jetons expurgés** (paramètres
`code`, `state`, `token`…, chemins `/claim-dossier/` et `/validation/`, mots de passe d'URL, en-têtes
`Bearer`) ; les journaux téléchargés sont effacés. `--ips <fichier>` est obligatoire ; options :
`--depuis AAAA-MM-JJ` (défaut 2026-11-29), `--pages <n>`.

| Code | Sens                                                                                                |
| ---- | --------------------------------------------------------------------------------------------------- |
| `0`  | Aucune adresse, toutes les sources lues sur toute la période                                        |
| `1`  | Au moins une adresse trouvée : examiner chaque ligne avec son heure, le compte et l'action          |
| `3`  | Aucune adresse, mais **investigation incomplète** : le rapport dit ce qui manque, rien n'est prouvé |

Causes d'une investigation incomplète, que le rapport liste : source illisible, archives non téléchargées,
période non couverte (les archives ont une durée de conservation), et surtout **pas de journaux du routeur**
— l'adresse des visiteurs n'apparaît alors nulle part. Pour ce qui manque, la demande au support (A.3).

> Activer les journaux du routeur (`router-logs --enable`) rendrait une prochaine recherche concluante, mais
> ils enregistrent les chemins et paramètres des requêtes : codes de retour OIDC et jetons d'invitation de
> cette app y figureraient en clair. À décider en connaissance de cause, durée de conservation comprise.

**Ailleurs**, avec les mêmes adresses : historique de connexion et journaux d'envoi de Brevo, usage du jeton
DN (support DN), appels faits avec les secrets ProConnect et FranceConnect (leurs équipes), journaux d'accès
Matomo (son administrateur), journal d'audit de l'organisation GitHub. Dans l'app : agents créés ou
réactivés, rôles et habilitations modifiés, `parcours_actions` inhabituelles (`/administration/agents`,
`/administration/structures`, `/administration/activite`).

### C.2 Accès indirects portés par la base

Si une lecture de la base ne peut pas être exclue, changer les variables ne suffit pas : des liens encore
valides y sont stockés. À traiter selon le périmètre établi de l'incident, pas à chaque trimestre.

| Donnée                                | Ce qu'elle permet                  | Action                                                                                                |
| ------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `users.claim_token`                   | Réclamer un dossier créé par agent | Régénérer les invitations en cours : le renvoi réutilise le jeton encore valide, il faut le remplacer |
| `amo_validation_tokens.token`         | Répondre au nom d'une AMO          | Invalider les jetons actifs (`used_at`) et réémettre ceux qui servent encore                          |
| `ds_url` contenant un `prefill_token` | Ouvrir un brouillon DN prérempli   | Examiner avec DN les brouillons non déposés concernés                                                 |

Ces actions écrivent en base : elles passent par un script `scripts/ops/` relu et testé, jamais par un
`UPDATE` à la main.

### C.3 Surveillance

Pendant les jours qui suivent : erreurs d'authentification dans les journaux, échecs de synchronisation,
emails non délivrés, et toute nouvelle alerte des fournisseurs.

---

## Journal des rotations

Une ligne par passage. Ni valeur, ni empreinte : seulement ce qui a été fait.

| Date | Environnements | Secrets changés | Motif | Par | Remarques |
| ---- | -------------- | --------------- | ----- | --- | --------- |
|      |                |                 |       |     |           |
