# Rotation des secrets

La liste à suivre chaque trimestre (janvier, avril, juillet, octobre) : staging d'abord, puis la production.
Une case ne se coche que lorsque la nouvelle valeur fonctionne et que l'ancienne est inutilisable.

- Les « § » renvoient au [détail par secret](./rotation-secrets-detail.md) : commandes de vérification et
  pièges.
- Après un **incident** (fuite chez un hébergeur ou un fournisseur, départ d'une personne, secret affiché par
  erreur), commencer par [`incidents/secrets-compromis.md`](./incidents/secrets-compromis.md).

> **Aucune valeur de secret dans le dépôt, dans une commande ni dans une sortie affichée.** Les valeurs
> passent par le presse-papier : couper tout partage d'écran, suspendre le gestionnaire d'historique du
> presse-papier et le presse-papier partagé entre appareils.

## Avant de commencer

- [ ] [Mail envoyé au support Scalingo](#mail-au-support-scalingo) pour le mot de passe PostgreSQL
- [ ] Nouveaux secrets demandés à ProConnect et à FranceConnect, pour staging et pour la production (§ 1)

## Générer une valeur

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

## Marche à suivre, par environnement

1. **Vérifier la version en ligne** sur `/api/health` : 1.118.1 ou plus, qui porte le correctif de la boucle de
   connexion (§ 3.1). Sinon déployer `main` d'abord (Scalingo > l'app > Deploy > Manual deployment) : un
   redémarrage avec le nouveau `JWT_SECRET` sur une version antérieure ferait boucler les utilisateurs connectés.
2. **Coller chaque valeur** : lancer la commande, puis Scalingo > l'app > Environment, coller, enregistrer.
   `CRON_SECRET` se colle aussi dans GitHub, avec la même valeur.
3. **Finir par `BREVO_WEBHOOK_SECRET`** et le garder dans le presse-papier.
4. **Redéployer** de la même façon, hors des CRON (synchronisation à 06:15, 13:15 et 16:15 UTC, import catnat
   le lundi à 05:40 UTC). C'est obligatoire : `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` est lue au build.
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

## À cocher — staging (`fonds-argile-staging`)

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

## À cocher — production (`fonds-argile`)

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

## Secrets créés chez un fournisseur

Toujours dans cet ordre : créer la nouvelle valeur, la coller dans Scalingo, redéployer ou redémarrer,
vérifier, puis supprimer l'ancienne. Une valeur par environnement.

| Secret                                  | Où la créer                                                           | Vérifier                                                                                           |
| --------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY` | Compte Démarches Numériques, jeton en lecture et écriture             | Première commande ci-dessous : quatre `OK` (§ 4.1)                                                 |
| `BREVO_API_KEY`                         | Brevo > Paramètres > SMTP & API > Clés API                            | Une invitation de test apparaît dans Transactionnel > Logs (§ 4.2)                                 |
| `MATOMO_API_TOKEN`                      | Matomo > Paramètres personnels > Sécurité > Jetons d'authentification | Seconde commande ci-dessous : `/administration/acquisition` lit un cache et ne prouve rien (§ 4.5) |
| `PC_CLIENT_SECRET`                      | Support ProConnect (§ 1)                                              | Connexion agent avec double authentification (§ 4.3)                                               |
| `FC_CLIENT_SECRET`                      | Espace partenaires ou support FranceConnect (§ 1)                     | Connexion demandeur jusqu'à `/mon-compte` (§ 4.4)                                                  |
| Mot de passe PostgreSQL                 | Support Scalingo, [mail plus bas](#mail-au-support-scalingo)          | Contrôles du § 5, depuis un one-off neuf                                                           |

Pour la production, remplacer `--app fonds-argile-staging --region osc-fr1` par
`--app fonds-argile --region osc-secnum-fr1`.

```bash
scalingo --app fonds-argile-staging --region osc-fr1 run "pnpm ds:check-permissions --strict"
```

```bash
scalingo --app fonds-argile-staging --region osc-fr1 run "./node_modules/.bin/tsx scripts/ops/debug/mesurer-matomo.ts --jours=7"
```

## Vérifications après le redéploiement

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

## Pour finir

- [ ] Aucune ancienne valeur encore active chez un fournisseur (§ 6)
- [ ] Presse-papier vidé
- [ ] Aucun secret de staging ou de production dans un `.env` local (§ 7)
- [ ] Revue des accès faite (§ 8)
- [ ] Ligne ajoutée au [journal des rotations](./rotation-secrets-detail.md#journal-des-rotations)

## Mail au support Scalingo

Seul le support peut changer le mot de passe PostgreSQL. À envoyer une à deux semaines avant la rotation.

```text
Objet : Changement du mot de passe PostgreSQL — fonds-argile-staging et fonds-argile

Bonjour,

Nous souhaitons changer le mot de passe de l'utilisateur PostgreSQL de nos deux applications :

- fonds-argile-staging (région osc-fr1)
- fonds-argile (région osc-secnum-fr1)

Pouvez-vous :

1. nous proposer un créneau, staging d'abord, et nous dire s'il faut prévoir une interruption ;
2. mettre à jour SCALINGO_POSTGRESQL_URL et DATABASE_URL avec le nouveau mot de passe ;
3. fermer les connexions ouvertes avec l'ancien ;
4. nous confirmer l'opération, avec son heure.

Merci d'avance,
[Prénom Nom], Fonds Prévention Argile (beta.gouv.fr)
```
