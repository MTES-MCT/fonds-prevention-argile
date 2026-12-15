# Incident — secrets compromis

À suivre quand un secret a pu être lu par un tiers : fuite chez un hébergeur ou un fournisseur (Scalingo, le
30 novembre 2026), départ d'une personne qui avait accès, secret affiché par erreur.

L'ordre compte : on préserve les preuves et on ferme les accès **avant** de créer des valeurs qu'un accès
resté ouvert lirait aussitôt. La rotation elle-même suit [`rotation-secrets.md`](../rotation-secrets.md),
staging d'abord, puis la production.

> **Le dépôt est public.** Ni adresse IP, ni nom, ni valeur de secret, ni extrait de journal dans ce
> dossier : les pièces d'un incident restent hors du dépôt.

Les commandes utilisent deux alias, à poser dans le terminal de l'intervention :

```bash
alias sg-staging='scalingo --app fonds-argile-staging --region osc-fr1'
alias sg-prod='scalingo --app fonds-argile --region osc-secnum-fr1'
```

---

## À cocher

### Avant la rotation

- [ ] Fichier d'adresses IP rangé hors du dépôt (§ 1)
- [ ] Recherche d'adresses lancée sur staging et sur la production, les deux rapports gardés (§ 1)
- [ ] Accès d'administration revus, ce qui n'est pas reconnu révoqué (§ 2)
- [ ] Review Apps supprimées, déploiements automatiques suspendus (§ 2)
- [ ] DPO et RSSI prévenus (§ 3)
- [ ] Support Scalingo : mot de passe PostgreSQL et journaux de connexion demandés (§ 3)

### Rotation

- [ ] Staging, par la [liste à cocher](../rotation-secrets.md), avec les précautions du § 4
- [ ] Production, de même

### Après la rotation

- [ ] Recherche d'adresses relancée sur les deux environnements, codes de sortie lus (§ 5)
- [ ] Traces cherchées chez les fournisseurs et dans l'app (§ 5)
- [ ] Accès indirects portés par la base traités, selon le périmètre établi (§ 6)
- [ ] Déploiements automatiques réactivés (§ 2)
- [ ] Surveillance des jours suivants (§ 7)
- [ ] À la clôture : fichier d'adresses et rapports supprimés (§ 1)

---

## Avant la rotation

### 1. Préserver les preuves

Les adresses IP communiquées par l'incubateur ou le fournisseur vont dans un fichier **hors du dépôt**, une
par ligne : une adresse IP est une donnée personnelle. Le ranger avec les rapports, dans
`~/fpa-recherche-ip/`, lisible par toi seul (`chmod 600`), et le supprimer à la clôture de l'incident. Pour
celui du 30 novembre 2026 :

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

Le script et ses limites sont décrits au § 5. Garder les deux rapports jusqu'à la clôture de l'incident.

### 2. Fermer les accès d'administration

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
sg-staging integration-link
sg-staging log-drains
sg-staging notifiers
sg-staging review-apps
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

Hors incident, cette revue se fait aussi une fois par trimestre, même sans rotation.

### 3. Prévenir

- Le **DPO** et le **RSSI** : si une lecture de la base ne peut pas être exclue, il s'agit peut-être d'une
  violation de données personnelles, à notifier à la CNIL dans les **72 heures** suivant sa connaissance.
- Le **support Scalingo** : envoyer tout de suite le
  [mail de changement du mot de passe](../rotation-secrets.md#mail-au-support-scalingo), avec ce paragraphe
  en plus. Le support conserve des journaux de connexion même sans journaux du routeur.

```text
Cette demande fait suite à l'incident du [date]. Merci de nous transmettre aussi les journaux et
métadonnées de connexion à ces applications et à leurs bases depuis le [veille de l'incident].
```

- **ProConnect** et **FranceConnect** : ouvrir les demandes de nouveau secret sans attendre
  ([détail § 1](../rotation-secrets-detail.md)).

---

## 4. Pendant la rotation : ce qui change

La [liste à cocher](../rotation-secrets.md) se déroule telle quelle, avec quatre précautions :

- **Tout de suite** : changer sans attendre ce qui dépend de nous, et relancer les supports pour le reste.
- **`JWT_SECRET`** : ne jamais garder l'ancienne clé en secours.
- **Secrets des fournisseurs** : raccourcir au maximum la coexistence des deux valeurs, et obtenir la
  confirmation que l'ancienne est révoquée.
- **Empreintes avant et après** ([détail § 2 et § 6](../rotation-secrets-detail.md)) : à relever même en
  passant par l'interface Scalingo. C'est la seule preuve que chaque secret a changé et qu'aucun n'est commun
  aux deux environnements.

---

## Après la rotation

### 5. Chercher des traces d'usage

**Adresses IP communiquées par l'incubateur ou le fournisseur.** Avec le fichier d'adresses gardé hors du
dépôt (`$IPS_INCIDENT`, § 1), depuis ton poste, connecté au CLI Scalingo :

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
— l'adresse des visiteurs n'apparaît alors nulle part. Pour ce qui manque, la demande au support (§ 3).

> Activer les journaux du routeur (`router-logs --enable`) rendrait une prochaine recherche concluante, mais
> ils enregistrent les chemins et paramètres des requêtes : codes de retour OIDC et jetons d'invitation de
> cette app y figureraient en clair. À décider en connaissance de cause, durée de conservation comprise.

**Ailleurs**, avec les mêmes adresses : historique de connexion et journaux d'envoi de Brevo, usage du jeton
DN (support DN), appels faits avec les secrets ProConnect et FranceConnect (leurs équipes), journaux d'accès
Matomo (son administrateur), journal d'audit de l'organisation GitHub. Dans l'app : agents créés ou
réactivés, rôles et habilitations modifiés, `parcours_actions` inhabituelles (`/administration/agents`,
`/administration/structures`, `/administration/activite`).

### 6. Accès indirects portés par la base

Si une lecture de la base ne peut pas être exclue, changer les variables ne suffit pas : des liens encore
valides y sont stockés. À traiter selon le périmètre établi de l'incident.

| Donnée                                | Ce qu'elle permet                  | Action                                                                                                |
| ------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `users.claim_token`                   | Réclamer un dossier créé par agent | Régénérer les invitations en cours : le renvoi réutilise le jeton encore valide, il faut le remplacer |
| `amo_validation_tokens.token`         | Répondre au nom d'une AMO          | Invalider les jetons actifs (`used_at`) et réémettre ceux qui servent encore                          |
| `ds_url` contenant un `prefill_token` | Ouvrir un brouillon DN prérempli   | Examiner avec DN les brouillons non déposés concernés                                                 |

Ces actions écrivent en base : elles passent par un script `scripts/ops/` relu et testé, jamais par un
`UPDATE` à la main.

### 7. Surveillance

Pendant les jours qui suivent : erreurs d'authentification dans les journaux, échecs de synchronisation,
emails non délivrés, et toute nouvelle alerte des fournisseurs.
