# ADR-0059 : Simulations d'éligibilité enregistrées en base, sans identité

**Date** : 2026-12-15
**Statut** : Accepté

## Contexte

On ne savait pas pourquoi les visiteurs du simulateur d'éligibilité sont non éligibles. Matomo ne
reçoit que l'étape atteinte, le verdict, le département et la commune ; la raison n'existe en base que
pour les demandeurs qui créent un compte (`prospect_qualifications`, ADR-0034), une petite partie des
simulations. Impossible de dire combien sont exclus par la zone d'aléa ou par les revenus, ni de suivre
ces parts dans le temps.

Le simulateur de vulnérabilité a déjà réglé le même besoin par une table anonyme écrite à l'arrivée sur
le résultat (ADR-0031).

## Décision

> Chaque simulation du simulateur public arrivée à un résultat est enregistrée dans la table
> `simulations_eligibilite`, sans aucune donnée qui désigne le visiteur ou son logement.

- **Ce qui est écrit** : le verdict, la raison, l'étape de sortie, les réponses données, le département,
  le partenaire, et si une session de demandeur existait (`connecte`, sans lien vers le compte).
- **Ce qui ne l'est jamais** : adresse, commune, coordonnées, identifiants RNB et BAN, identifiant de
  visiteur ou de session, adresse IP, revenu. Aucune clé vers `users` ni `parcours_prevention`.
- **Revenus : la tranche seule.** Le revenu traverse l'action pour le calcul de la tranche
  (`calculerTrancheRevenu`), puis il est jeté. Le nombre de personnes est plafonné à 6.
- **Géographie : le département seul.** Une commune de quelques maisons croisée avec une tranche de
  revenus et une année de construction désignerait un foyer.
- **Le verdict est recalculé par le serveur** (`EligibilityService.evaluate`) à partir des réponses
  reçues, jamais lu dans la charge utile, et figé à l'écriture : une règle qui change ne réécrit pas le
  passé.
- **L'action est publique, sans attente et sans erreur vers l'appelant.** Elle valide sa charge par un
  schéma Zod strict (une clé inconnue, comme une adresse, la fait refuser) et passe par un plafond
  d'appels par adresse (amendement d'ADR-0054).
- **Même déclencheur que l'évènement Matomo de résultat**, pour que les deux se comparent. Les écrans
  de correction (agent, demandeur) et le wizard de création de dossier n'écrivent pas.

## Options envisagées

### Option A — Table anonyme en base (retenue)

- Avantages : répond à toute question sur les réponses (croisements, parts, évolution) sans passer par
  Matomo ; le verdict vient du serveur ; même modèle que la vulnérabilité, déjà en place.
- Inconvénients : une action publique de plus, donc un plafond d'appels à tenir ; pas d'historique
  avant la mise en service ; une table qui grossit d'environ 14 000 lignes par mois.

### Option B — La raison dans le nom de l'évènement Matomo

- Avantages : aucun stockage ni endpoint de plus.
- Inconvénients : une seule dimension par évènement, donc ni croisement ni réponses ; des visites et
  non des simulations ; valeur fournie par le navigateur ; lenteurs et retards de Matomo déjà connus
  (ADR-0033) ; perdu pour les navigateurs qui bloquent la mesure d'audience.

### Option C — Enregistrer aussi le revenu et la commune

- Avantages : analyses plus fines (distance aux plafonds, cartes).
- Inconvénients : la table cesserait d'être anonyme et entrerait dans l'inventaire des données
  personnelles, pour un besoin que la tranche et le département couvrent.

## Conséquences

### Positives

- L'onglet « Simulations » (`/administration/simulations`) donne les motifs d'inéligibilité de toutes
  les simulations, les réponses par question et le détail par département.
- La table n'est pas une donnée personnelle : conservée telle quelle à la restauration d'un dump.

### Négatives / Risques

- **Une seule raison par simulation.** Le simulateur s'arrête au premier critère éliminatoire, dans
  l'ordre des questions : une maison hors zone d'aléa n'est jamais interrogée sur ses revenus. La part
  d'un motif tardif se lit parmi ceux qui ont atteint sa question, pas sur le total. Seule l'étape
  adresse peut cumuler plusieurs échecs (type de logement, département, zone), relisibles dans les
  colonnes.
- **Une ligne par arrivée sur un résultat, pas par personne.** Revenir en arrière puis au résultat en
  écrit une seconde, comme l'évènement Matomo.
- **Écriture sans garantie** : une panne de base ou un plafond atteint perd la ligne en silence. La
  carte « Qualité de la collecte » rapproche la table de Matomo pour le voir.
- **Statistique falsifiable par qui veut s'en donner la peine** : l'action est publique. Le plafond
  borne le volume par adresse, pas une attaque répartie.
- **Pas d'historique** : la table démarre au déploiement (voir `docs/SUJETS-A-TRAITER.md`).

## Liens

- Table et dépôt : `src/shared/database/schema/simulations-eligibilite.ts`,
  `src/shared/database/repositories/simulations-eligibilite.repository.ts`
- Écriture : `src/features/simulateur/domain/value-objects/simulation-anonyme-payload.ts`,
  `services/enregistrer-simulation-anonyme.service.ts`, `actions/enregistrer-simulation-anonyme.actions.ts`,
  `components/SimulateurFormulaire.tsx`
- Lecture : `src/features/backoffice/administration/simulations/`,
  `src/app/(backoffice)/administration/simulations/`
- Précédent : [ADR-0031](0031-stats-vulnerabilite-matomo-bdd.md) ; plafond d'appels :
  [ADR-0054](0054-limitation-de-debit-en-memoire.md) ; inventaire :
  [DONNEES-PERSONNELLES.md](../security/DONNEES-PERSONNELLES.md)
