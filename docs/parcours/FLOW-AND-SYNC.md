# Parcours et synchronisation DS

Document de référence sur le modèle d'état des parcours, leurs transitions et la synchronisation avec Démarches Simplifiées.

> Ce document est destiné à être inclus dans les prompts et lectures de contexte pour toute évolution touchant aux parcours, à la sync DS, à la progression d'étapes ou aux jobs CRON. Il documente aussi les choix architecturaux faits et leur justification.

---

## 1. Vue d'ensemble

### 1.1 Les 5 étapes

Un demandeur traverse 5 étapes en séquence :

```
choix_amo → eligibilite → diagnostic → devis → factures
```

Un dossier créé par un agent démarre à une étape préalable, `invitation`, placée avant
`choix_amo` dans `STEP_ORDER` et non numérotée : elle tient jusqu'à ce que le demandeur réclame
son compte (§2.3.5).

Source de vérité : `src/shared/domain/value-objects/step.enum.ts`. Ordre canonique dans `STEP_ORDER` (`src/features/parcours/core/domain/value-objects/step.ts`).

### 1.2 Modèle d'état à deux niveaux

Chaque parcours a deux niveaux d'état complémentaires :

| Niveau           | Champ                                      | Source de vérité                    |
| ---------------- | ------------------------------------------ | ----------------------------------- |
| Dossier DS       | `dossiers_demarches_simplifiees.ds_status` | API Démarches Simplifiées           |
| Parcours interne | `parcours_prevention.current_status`       | Dérivé du dossier de `current_step` |
| Parcours interne | `parcours_prevention.current_step`         | Logique métier (progression)        |

> **Tentative vs dossier confirmé ([ADR-0027](../adr/0027-tentative-prefill-vs-dossier-confirme.md)).**
> Une ligne `dossiers_demarches_simplifiees` est un **pointeur**, pas le dossier du demandeur.
> Tant que rien n'est déposé, elle ne désigne qu'une **tentative** : un brouillon prérempli
> invisible de l'API instructeur, qui peut avoir été réclamé par un autre compte ou purgé. Le
> **dossier confirmé** n'existe qu'au dépôt, et c'est lui seul qui fait foi. Le registre
> `dossiers_ds_tentatives` conserve tout numéro DN connu du parcours — écrit dans la même
> transaction que le pointeur, jamais supprimé : remplacer un pointeur ne perd plus rien.
> Amorçage : `pnpm ds:backfill-tentatives`. Le rattachement au dépôt se fait via l'annotation
> FPA, qui porte le `parcoursId` : `pnpm ds:reconcilier` (dry-run par défaut). Aucun conflit
> n'est tranché automatiquement — deux dossiers déposés pour une même étape remontent pour
> arbitrage.
>
> Côté demandeur, « Ce lien ne fonctionne plus ? » (`recreerFormulaireDemandeur`) sonde d'abord
> les numéros déjà connus — si l'un a été déposé entre-temps, on rattache au lieu de recréer —
> puis retire le pointeur **et recrée le prérempli dans la foulée**, sur les trois étapes à
> formulaire (éligibilité, diagnostic, devis). **Retirer le pointeur ne perd plus rien** : le
> numéro reste au registre, et la réconciliation le rattrapera s'il finit déposé. C'est ce qui
> distingue ce secours du reset gelé par [ADR-0026](../adr/0026-gel-reset-eligibilite-not-found.md),
> qui effaçait la seule trace du numéro. Détail du parcours demandeur en §7.6.
>
> **Côté agent**, la même mécanique est exposée par « Gérer → Réinitialiser le formulaire DN »
> (`reinitialiserDossierEtape`, action `reinitialiserDossierDnAction`), proposée uniquement sur
> une étape jamais transmise **et dont le demandeur peut recréer le formulaire**
> (`STEPS_REINITIALISABLES` = éligibilité, diagnostic, devis). `factures` en est exclue : son
> callout n'affiche un lien que s'il existe déjà et aucun service ne crée ce dossier — retirer
> le pointeur y laisserait le demandeur sans aucun lien. Elle couvre les deux situations
> indiscernables d'un `not_found` :
> l'abandon en cours de route, et le brouillon commencé sous un **autre compte DN** que celui
> utilisé aujourd'hui (e-mail/mot de passe puis FranceConnect, ou l'inverse) — un brouillon
> étant invisible de l'API instructeur, ni son contenu ni le compte utilisé ne sont
> observables. Audit dans `parcours_actions` (`dossier_dn_reinitialise`).

- **`ds_status`** ∈ `null | EN_CONSTRUCTION | EN_INSTRUCTION | ACCEPTE | REFUSE | CLASSE_SANS_SUITE | NON_ACCESSIBLE` — c'est DS qui décide. `null` = dossier créé dans DS mais **pas encore déposé** ; `EN_CONSTRUCTION` = **déposé**, en attente d'instruction (et non « brouillon »). Voir [ADR-0009](../adr/0009-semantique-statut-ds-depose-vs-brouillon.md).
- **`current_status`** ∈ `todo | en_instruction | valide` — dérivé via `DS_TO_INTERNAL_STATUS` (voir §3.2).
- **`current_step`** ∈ `invitation` et les 5 étapes — avance par `moveToNextStep` une fois l'étape validée par DS. Les décisions d'accompagnement l'écrivent aussi directement : `approveValidation` et `advanceToEligibiliteFromChoixAmo` (`choix_amo` → `eligibilite`), `validateInvitation` (claim, §2.3.5), `passerEnAutonomie` et `detacherAmo`.

### 1.3 Cycle de vie d'une étape

```
TODO ──(dépôt usager, sync ds=en_construction)──► TODO* ──(sync ds=en_instruction)──► EN_INSTRUCTION ──(sync ds=accepte)──► VALIDE ──(moveToNextStep)──► étape N+1, TODO
   (* déposé, en attente de prise en instruction par la DDT)
```

- **Création du dossier** : `current_status` reste `TODO` — le dossier DS est créé mais pas encore déposé (`ds_status = null`). Voir [ADR-0009](../adr/0009-semantique-statut-ds-depose-vs-brouillon.md).
- **TODO → EN_INSTRUCTION** : la sync détecte `ds_status = en_instruction` (la DDT a pris le dossier en instruction) ; `recomputeParcoursStatus` écrit `current_status = en_instruction`. Le dépôt usager met `ds_status = en_construction`, qui mappe en interne sur `TODO` (§3.2) : le parcours reste `TODO` jusqu'à la prise en instruction.
- **EN_INSTRUCTION → VALIDE** : la sync détecte que le dossier DS est passé à `ACCEPTE` côté DS, le mapping interne donne `VALIDE`, et `recomputeParcoursStatus` écrit `current_status = valide`.
- **VALIDE → étape suivante (TODO)** : appel à `moveToNextStep(userId)`.

---

## 2. Étapes et transitions

### 2.1 Tableau des transitions

| Transition                                              | Mécanisme                                                                                                                                                                                             | Code                                                                                                                                          |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Inscription → `choix_amo / todo`                        | À la création du parcours (`findOrCreateForUser`) ; un dossier créé par un agent démarre à `invitation / todo`                                                                                        | `parcours-prevention.repository.ts` (`findOrCreateForUser`)                                                                                   |
| `invitation` → `choix_amo` ou `eligibilite`             | Claim du compte par le demandeur, routé selon la validation AMO déjà posée (§2.3.5)                                                                                                                   | `parcours-prevention.repository.ts` (`validateInvitation`)                                                                                    |
| `choix_amo / todo` → `choix_amo / en_instruction`       | Demandeur choisit un AMO                                                                                                                                                                              | `amo-selection.service.ts` (`selectAmoForUser`)                                                                                               |
| `choix_amo / en_instruction` → `eligibilite / todo`     | **AMO valide** sur le détail de la demande (le lien email y redirige) → `approveValidation` passe l'étape par un UPDATE conditionné sur `choix_amo`, sans `moveToNextStep`                            | `amo-validation.service.ts` (`approveValidation`)                                                                                             |
| `eligibilite / todo` → `eligibilite / en_instruction`   | Sync détecte `ds_status = en_instruction` (DDT prend la main) + `recomputeParcoursStatus`. La création du dossier (`createEligibiliteDossier`) garde `todo` (ADR-0009)                                | `ds-sync.service.ts`, `eligibilite.service.ts`                                                                                                |
| `eligibilite / en_instruction` → `eligibilite / valide` | Sync détecte `ds_status = accepte` + `recomputeParcoursStatus`                                                                                                                                        | `ds-sync.service.ts` (voir §3)                                                                                                                |
| `eligibilite / valide` → `diagnostic / todo`            | **CRON ou sync UI demandeur** appelle `moveToNextStep` automatiquement après recompute                                                                                                                | `parcours-sync-batch.service.ts` (§4), `dossier-sync.actions.ts` (§6.1)                                                                       |
| `diagnostic / todo` → `diagnostic / en_instruction`     | Sync détecte `ds_status = en_instruction` (DDT prend la main) + recompute. La création (`envoyerDossierDiagnostic`) garde `todo` (ADR-0009)                                                           | `ds-sync.service.ts`, `diagnostic.service.ts`                                                                                                 |
| `diagnostic / en_instruction` → `diagnostic / valide`   | Idem éligibilité (sync + recompute)                                                                                                                                                                   | id.                                                                                                                                           |
| `diagnostic / valide` → `devis / todo`                  | Idem (CRON ou sync UI)                                                                                                                                                                                | id.                                                                                                                                           |
| `devis / todo` → `devis / en_instruction`               | Le demandeur crée le dossier DS devis-travaux (`createDevisDossier`, CTA « Transmettre mes devis »), dépose, puis la sync détecte `en_instruction` + recompute (garde `todo` à la création, ADR-0009) | `devis.service.ts`, `ds-sync.service.ts`                                                                                                      |
| `devis / *` → `devis / valide`                          | Idem (cycle dépôt → sync → recompute)                                                                                                                                                                 | id.                                                                                                                                           |
| `devis / valide` → `factures / todo`                    | Idem (CRON ou sync UI)                                                                                                                                                                                | id.                                                                                                                                           |
| `factures / *` → `factures / valide`                    | Sync DS (factures.ds_status = accepte) + recompute                                                                                                                                                    | id.                                                                                                                                           |
| `factures / valide`                                     | **État terminal**. `moveToNextStep` détecte `isParcoursComplete` et appelle `markAsCompleted` (set `completed_at`). Le parcours sort de `findActiveForSync` au prochain run.                          | `parcours-progression.service.ts` (branche `isParcoursComplete`), `parcours-prevention.repository.ts` (méthode `markAsCompleted` idempotente) |

### 2.2 Garde-fous existants

- **`canPassToNextStep(state)`** (`parcours-permissions.service.ts`) : `status === VALIDE && !isLastStep(step)`.
- **`canCreateDossier(state)`** : `status === TODO`. Ne sert plus de verrou anti-doublon — la création de dossier est idempotente (`getDossierByStep`), cf. [ADR-0009](../adr/0009-semantique-statut-ds-depose-vs-brouillon.md).
- **`canValidateDossier(state)`** : `status === EN_INSTRUCTION` — donc possible uniquement quand la DDT instruit réellement (le dossier seulement déposé reste `TODO`).
- `moveToNextStep` re-fetche l'état avant d'écrire → idempotent, safe en concurrence.
- `findActiveForSync()` exclut les parcours archivés et complétés du périmètre du CRON.

### 2.3 Cas particulier `choix_amo`

L'étape `choix_amo` **n'a pas de dossier DS**. La progression vers `eligibilite` est pilotée par la réponse de l'AMO (`approveValidation`) ou par l'autonomie, pas par une sync DS ; le webhook Brevo ne trace que la remise de l'email à l'AMO. Conséquence pour le code de sync : `recomputeParcoursStatus` est no-op si `current_step = choix_amo` (pas de dossier de l'étape courante).

#### 2.3.1 Deux règles départementales indépendantes (ADR-0038)

Un département porte **deux** caractéristiques, que rien ne déduit l'une de l'autre :

| Règle                 | Prédicat            | Défaut                 | Effet                                                         |
| --------------------- | ------------------- | ---------------------- | ------------------------------------------------------------- |
| AMO **imposé**        | `estAmoObligatoire` | `03,04,36,47,54,63,81` | AMO attribué d'office, ni autonomie ni choix d'accompagnement |
| AV **cumulant** l'AMO | `avCumuleAmo`       | `03,04,32,54,63`       | Une qualification de l'aller-vers peut valoir validation AMO  |

Le Gers cumule **sans** imposer : le demandeur y garde le choix de son accompagnement, et
aucune AMO ne lui est attribuée silencieusement. C'est ce cas que l'ancien enum à trois
valeurs exclusives (`AmoMode`) ne savait pas représenter — l'inscrire en « AV/AMO fusionnés »
lui retirait du même coup le droit à l'autonomie. Ces deux listes sont configurables par env
(`NEXT_PUBLIC_DEPARTEMENTS_*`, cf. README) et **se recoupent volontairement**.

> Corollaire à ne pas défaire : tout ce qui retire une liberté au demandeur (attribution
> d'office, refus de l'autonomie, libellé « accompagnement obligatoire ») lit
> `amoObligatoire` **seul**. `avCumuleAmo` n'ouvre qu'une chose : le saut de la double
> validation décrit en §2.3.3.

#### 2.3.2 Auto-attribution de l'AMO là où il est imposé

En département à AMO **imposé**, le demandeur ne choisit pas son AMO : l'AMO unique du
territoire est **auto-attribué**. Le service `assignAmoAutomatiqueForUser` crée la
`parcours_amo_validations` (`statut = en_attente`, `attribution_mode = auto_obligatoire` /
`auto_av_amo`), envoie l'email à l'AMO et passe le parcours en `en_instruction`. Il est
**idempotent** (no-op si une validation existe déjà).

Deux déclencheurs :

- **Ménage** — à l'arrivée sur `/mon-compte` à l'étape `choix_amo` (`CalloutAmoEnAttente`,
  `useEffect`).
- **Aller-vers** — dès qu'un agent **qualifie le prospect éligible** (`qualifyProspect`,
  branche `ELIGIBLE`) : le dossier est mis **directement** en lien avec l'AMO, sans attendre
  que le ménage fasse sa demande d'accompagnement.

> « L'AMO du territoire » suppose qu'il n'y en a qu'une : sinon rien n'est attribué d'office,
> le demandeur ou l'Aller-vers la désigne (§2.3.6).

> **L'étape `invitation` est acceptée, et c'est le correctif central d'ADR-0038.** Un dossier
> créé par un agent démarre à `invitation` (`findOrCreateForUser`) et y reste jusqu'au claim.
> `assignAmoAutomatiqueForUser` **et** `selectAmoForUser` exigeaient `choix_amo` : la
> qualification d'un Aller-vers échouait donc en silence (best-effort, `console.warn`) sur
> exactement les dossiers qu'il venait de créer. L'agent croyait avoir passé la main, le
> dossier restait chez lui. Les deux gardes partagent désormais `ETAPES_SELECTION_AMO`, et le
> verdict remonte à l'agent au lieu d'être journalisé (§2.3.4).

> **Le statut du parcours n'est pas écrit à l'étape `invitation`** (`skipStatusUpdate`) :
> `current_status` n'a de sens que rattaché à l'étape courante, et c'est le claim qui posera
> `choix_amo / en_instruction` en lisant la validation (§2.3.5).

> **Le téléphone du demandeur n'est pas requis** (août 2026). Un dossier créé par un Aller-vers
> n'en a pas forcément, et il ne figure pas dans l'email envoyé à l'AMO : l'exiger bloquait
> l'auto-attribution **en silence** (échec best-effort), laissant le dossier invisible de l'AMO
> — constaté en prod sur un dossier de l'Indre. `selectAmoForUser` n'écrit `users.telephone`
> que si une valeur est fournie, pour ne pas écraser un numéro existant. Le formulaire de choix
> AMO côté demandeur continue, lui, de l'exiger.

> **Résolution territoriale user-first (fallback agent).** `assignAmoAutomatiqueForUser` et
> `selectAmoForUser` résolvent **commune / EPCI** via
> `getDemandeurFirstSimulation` (`rgaSimulationData ?? rgaSimulationDataAgent`), et non plus
> `rgaSimulationData` seul — sinon un dossier créé par un Aller-vers (données uniquement
> côté agent, ménage n'ayant pas encore simulé) échouait à l'auto-attribution.
> L'**adresse** suit la même convention **uniquement dans l'auto-attribution**
> (`assignAmoAutomatiqueForUser` lit `logement.adresse`) ; `selectAmoForUser` la reçoit en
> paramètre, elle n'en dérive pas.

> **Rattrapage des dossiers déjà bloqués** : `pnpm fix:lier-amo-oblig`
> (`scripts/ops/fix/lier-amo-oblig.ts`, dry-run par défaut, `--apply`, ciblage
> `--parcours-id`). Sans cible = inventaire des dossiers `eligible` sans validation, **en
> `invitation` ou en `choix_amo`**, dans un département à AMO imposé ; avec cible = un dossier
> précis. Ses **deux** gardes filtraient sur `choix_amo` et manquaient donc exactement les
> dossiers restés chez l'Aller-vers. Délègue au même service `assignAmoAutomatiqueForUser`.

#### 2.3.3 La qualification de l'Aller-vers vaut validation quand il est aussi l'AMO

Là où l'aller-vers **est** l'AMO du territoire, lui envoyer une demande de validation revient
à lui demander de confirmer ce qu'il vient d'établir. `donnerSuiteAQualificationEligible`
écrit donc directement `logement_eligible` + `validee_at`, **sans email ni token**, avec
l'entreprise AMO **de l'agent**, jamais « la première AMO du territoire ».

Trois conditions **cumulatives** (`peutValiderCommeAmo`) :

1. le département reconnaît le cumul (`avCumuleAmo`) ;
2. l'agent porte la **casquette AMO par son rôle** (`AMO` ou `AMO_ET_ALLERS_VERS`) — la seule
   présence d'un `entreprise_amo_id` en base ne suffit pas, sinon un Aller-vers pur validerait
   au nom d'une AMO qui n'a rien dit ;
3. son entreprise figure parmi les **AMO proposées pour le territoire** (`amoCouvreTerritoire`,
   §2.3.6) — et l'agent ne désigne pas une autre AMO que la sienne.

Sinon, la sollicitation normale de l'AMO s'applique. L'engagement « mandataire financier »
saisi au même formulaire est repris dans la validation (§2.6), et `estMandataireFinancier`
reste `null` si la question n'a pas été posée.

> **Ne jamais enchaîner `selectAmoForUser` puis `approveValidation`** pour obtenir ce
> résultat : le premier envoie précisément l'email de demande que ce chemin supprime.

#### 2.3.4 L'Aller-vers tranche l'accompagnement là où l'AMO est facultatif

Quand le demandeur n'a pas encore choisi, l'agent recueille sa réponse au moment de qualifier
(`prospect_qualifications.accompagnement_souhaite`, migration `0049`) :

| Réponse          | Effet                                                                |
| ---------------- | -------------------------------------------------------------------- |
| `accompagnement` | AMO du territoire sollicitée (ou validée directement, cf. §2.3.3)    |
| `autonomie`      | `sans_amo` posé, étape `eligibilite` ouverte — sans repasser par lui |
| `inconnu`        | Rien n'est écrit : le choix lui reste proposé sur `/mon-compte`      |

`null` n'est **pas** `inconnu` : c'est l'absence de question (AMO imposé, autre décision, ou
qualification antérieure à ce champ). La distinction est volontaire et ne se déduit pas
rétroactivement des qualifications passées.

Gardes, toutes revérifiées côté serveur :

- **Un choix déjà fait prime** : l'écriture est un `onConflictDoNothing`, jamais un upsert.
  Un demandeur ayant choisi, ou une AMO déjà sollicitée, ne sont pas défaits par l'agent.
- **Dossier archivé** → refus, pour l'autonomie seulement (`passerEnAutonomie`) : la
  sollicitation d'une AMO ne le vérifie pas.
- **Gel DDT** : pas de garde dédiée, la garde d'étape suffit — `choix_amo` et `invitation`
  sont les seules étapes acceptées, et aucun formulaire d'éligibilité n'y existe encore.

> **Le verdict remonte à l'agent** (`suiteAccompagnement`) et s'affiche dans le formulaire en
> cas d'échec. Il reste best-effort au sens où il n'invalide pas la qualification déjà
> enregistrée, mais il n'est plus silencieux. La suite donnée **enrichit le message de l'action
> de qualification** au lieu d'écrire une seconde action : un geste de l'agent, une ligne
> d'historique (§2.9).

#### 2.3.5 L'étape `invitation` tient jusqu'au claim

Une validation AMO peut désormais exister **avant** que le demandeur ne réclame son compte.
`approveValidation` ne fait donc plus sortir un parcours de `invitation` (il ne bouge que
depuis `choix_amo`) : c'est `validateInvitation` qui route, au claim, selon la validation.

| Validation existante | Destination                                    |
| -------------------- | ---------------------------------------------- |
| absente              | `choix_amo / todo` — le demandeur choisit      |
| `en_attente`         | `choix_amo / en_instruction` — AMO sollicitée  |
| `logement_eligible`  | `eligibilite / todo` — l'AMO a validé          |
| `sans_amo`           | `eligibilite / todo` — autonomie déjà actée    |
| refus (les deux)     | `choix_amo / todo` — le statut bloque la suite |

> **Le claim n'a lieu que si le demandeur n'a pas déjà de compte** (ADR-0050). `fc_id` étant
> unique, une invitation ouverte avec un compte FranceConnect existant connecte le demandeur à ce
> compte : le dossier invité reste à `invitation`, son jeton est invalidé et l'action
> `invitation_non_rattachee` l'y signale. Regrouper les deux passe par `pnpm fix:fusionner-invite`.

> **Pourquoi ce verrou compte** : la promotion de `rgaSimulationDataAgent` vers
> `rgaSimulationData` au login FranceConnect vit **dans** `if (currentStep === INVITATION)`
> (`franceconnect.service.ts`), et la migration ultérieure ne la rattrape pas (elle retourne
> `enregistree: true` sans promouvoir dès qu'une simulation agent complète existe). Une AMO
> validant avant le claim faisait donc disparaître définitivement la simulation de l'agent.

> **Corollaire Brevo** : l'attribut `A_AMO` de `demandeur_cree` était forcé à `false`, ce qui
> contredisait l'évènement `amo_reponse` déjà parti quand une AMO avait validé avant le claim.
> Il est désormais dérivé de l'état réel (`aUneAmoValidee`).

#### 2.3.6 Plusieurs AMO sur le territoire : quelqu'un choisit, jamais l'application (ADR-0042)

La couverture d'une AMO se calcule en un point unique (`couverture-amo.ts` +
`amo-couverture.service.ts`) : **commune, puis EPCI, puis département**, sans jamais mélanger
deux niveaux, le département étant lu en codes (`parseCodesDepartement`, plus de `LIKE`). Les
AMO retenues sont triées par nom. Liste proposée, garde de `selectAmoForUser`, attribution,
validation par l'Aller-vers et rattachement lisent tous cette source.

Une attribution sans choix explicite n'aboutit qu'avec **une seule** AMO. Au-delà :

| Surface                                        | Qui désigne l'AMO                           | Mode tracé    |
| ---------------------------------------------- | ------------------------------------------- | ------------- |
| « Oui » au choix d'accompagnement (facultatif) | le demandeur, dans une liste                | `manuel`      |
| Arrivée sur `/mon-compte` (AMO imposée)        | le demandeur, dans une liste                | `manuel`      |
| « Demander à être accompagné » après autonomie | le demandeur, dans la modale                | `manuel`      |
| Qualification éligible par l'Aller-vers        | l'agent, dans le formulaire                 | `choix_agent` |
| Rattachement super-admin / `fix:rattacher-amo` | personne : refusé, avec les AMO en présence | —             |

Avec une seule AMO, rien ne change à l'écran ; le mode tracé (`modeAttributionParDefaut`) est
`auto_av_amo` là où l'aller-vers cumule l'AMO (Gers compris, où elle reste facultative),
`auto_obligatoire` là où elle est seulement imposée, `auto_unique` ailleurs. Le choix est revérifié côté
serveur contre la couverture : une AMO absente de la liste est refusée.

> **Le département reste un niveau de repli.** Une AMO qui déclare « Nord 59 » en plus de ses
> EPCI couvre les communes du Nord dont l'EPCI n'a pas d'AMO. Là où plusieurs AMO déclarent le
> même département, ces communes font donc choisir, y compris là où l'AMO est imposée : le
> demandeur choisit laquelle, pas s'il en a une. `pnpm qa:cas-de-test --multi-amo` liste les EPCI
> et les départements concernés.

### 2.4 Ré-ouverture d'une demande refusée (changement d'avis)

Une demande refusée par l'AMO (`parcours_amo_validations.statut = logement_non_eligible`,
parfois `accompagnement_refuse`) fige le parcours en `choix_amo / todo` ; le dossier
apparaît dans les **archives** de l'AMO (état `REFUSE`, ce n'est pas un archivage
`archived_at`). Quand le demandeur « se réveille », on **ré-ouvre** : transition inverse
`refusé → en_attente` AMO.

Service unique `reouvrirDemandeRefusee` (`reouverture-demande.service.ts`), partagé par
le script ops `pnpm fix:reouvrir-demande` et la server action UI `reouvrirDemandeAction`
(bouton « Ré-ouvrir la demande » sur le détail dossier). Effet : `validation -> en_attente`
(reset `valideeAt`/commentaire/tracking), `parcours -> prospect` / `archived_* = null` /
`current_status = en_instruction`, **nouveau token** (90 j) et email AMO optionnel.
Permissions et audit : voir [ADR-0016](../adr/0016-reouverture-demande-refusee.md) et
[RBAC-ROLES.md](../security/RBAC-ROLES.md).

> **Où l'on atterrit après avoir ré-ouvert.** La demande redevient `en_attente`, donc l'écran de
> décision est `/demandes/[id]` — pas la page dossier d'où part le bouton, qui n'affiche qu'un
> bandeau d'attente. `reouvrirDemandeAction` renvoie donc la cible, résolue **après** la mutation
> par `resolveEspaceAgentPath` (même règle que le listing), et le bouton y navigue. Sans cela
> l'agent restait sur une page sans aucune action possible et devait repasser par le listing.

### 2.5 Détachement de l'AMO (passage en « sans AMO »)

Un demandeur avait choisi un AMO quand celui-ci était **obligatoire** ; depuis la
modification de l'arrêté, l'AMO est facultatif et il veut poursuivre **seul**. Le script
ci-dessous **détache** l'AMO à la main ; l'arrêt se fait aussi depuis l'UI, côté demandeur
comme côté AMO, par le même service `detacherAmo` (§2.7). Le script reste l'échappatoire
quand l'UI refuse.

Script ops `pnpm fix:detacher-amo` (`scripts/ops/fix/detacher-amo.ts`, dry-run par
défaut, `--apply`, ciblage `--parcours-id` ou `--nom`). Effet, en transaction :
`parcours_amo_validations -> statut = sans_amo`, `attribution_mode = aucun`,
`entreprise_amo_id = NULL` (purge commentaire / `validee_at` / `est_mandataire_financier` /
`demande_arret_at` / tracking email), refusé sur un parcours archivé ou déjà `sans_amo` ; les
tokens AMO encore actifs sont invalidés (`used_at = now`, sinon l'AMO pourrait valider
via le vieux lien email). Étape : encore à `choix_amo` -> avance à `eligibilite / todo`
(comme le « skip » UI) ; déjà au-delà -> étape **inchangée** (on ne fait que détacher).
Le responsable bascule sur l'aller-vers du territoire (résolution USER-first avec repli
agent, `getDemandeurFirstSimulation`, cf. [RBAC-ROLES §6](../security/RBAC-ROLES.md)). Pas d'entrée
d'audit `parcours_actions` (action ops). À distinguer de la ré-ouverture (§2.4), qui
remet une demande **refusée** en attente de validation AMO — ici on **retire** l'AMO.

### 2.6 Mandataire financier (saisie à l'éligibilité)

Quand un agent atteste l'éligibilité **et** accompagne le demandeur, on capture si sa
structure est le **mandataire financier** du dossier (Oui/Non) + une **note
complémentaire** optionnelle. Deux surfaces, deux tables :

- **Validation AMO** (`approveValidation`, statut `LOGEMENT_ELIGIBLE`) →
  `parcours_amo_validations.est_mandataire_financier` (booléen nullable) ; la note
  réutilise la colonne existante `commentaire`.
- **Qualification Allers-Vers** (`qualifyProspect`, décision `eligible`) →
  `prospect_qualifications.est_mandataire_financier` ; la note réutilise `note`.

Le booléen est **nullable** : `null` = question non posée (autre statut/décision) ou
non répondue. La question n'est obligatoire que sur le chemin éligible+accompagne. Le
champ est en lecture seule une fois la réponse enregistrée et visible côté super-admin
sur le détail de la demande/du dossier.

**Report vers Démarches Numériques.** La démarche d'éligibilité porte un champ
« Avez-vous un mandataire, et si oui, est-il financier ? » (`MANDATAIRE_FINANCIER`,
liste à 3 options — libellés contractuels côté DN, cf. `DS_OPTIONS_MANDATAIRE` : toute
divergence fait rejeter la valeur au préremplissage puisque c'est une liste déroulante,
pas un enum/ID stable). **Toujours prérempli** à la création du dossier, avec exactement
une des 3 valeurs :

| Situation                                                   | Valeur envoyée                          |
| ----------------------------------------------------------- | --------------------------------------- |
| Pas d'AMO (`SANS_AMO` / « je gère seul »)                   | `Pas de mandataire`                     |
| AMO accompagnant, `est_mandataire_financier = true`         | `Mandataire administratif et financier` |
| AMO accompagnant, `est_mandataire_financier = false`/`null` | `Mandataire administratif`              |

> Un AMO qui accompagne le demandeur est considéré **de facto mandataire administratif**
> (décision assumée : pas de déclaration explicite séparée pour ce volet, contrairement au
> volet financier qui reste une déclaration explicite de l'AMO). Ce champ DN appartient à
> la section « représentant légal / mandataire **du demandeur** », pas à la section AMO —
> mais en pratique l'AMO qui suit administrativement le dossier EST ce mandataire. Préremplir
> « Mandataire administratif et financier » a par ailleurs une conséquence : la PJ « Relevé
> d'identité bancaire du mandataire financier » est obligatoire côté DN.

**Préremplissage = création seulement, jamais mise à jour (QA juillet 2026).** Si le
demandeur annule son accompagnement AMO après coup, on ne « corrige » pas le dossier DN
(vider le SIRET, remettre « Pas de mandataire ») : ce n'est **pas faisable par API**. Le
préremplissage REST ne sait que **créer** un dossier (`createPrefillDossier`), et les
mutations DN côté instructeur ne touchent que les annotations privées / messages / états —
**jamais les champs publics** (SIRET, mandataire), qui appartiennent au demandeur une fois
qu'il a pris la main. Décision produit : ne rien faire côté DN sur annulation. Le cas
fréquent est déjà propre — annuler **avant** d'avoir créé le dossier d'éligibilité fait que
`createEligibiliteDossier` préremplira sans AMO le moment venu. Seul un dossier déjà créé
garde des infos AMO obsolètes, à corriger manuellement côté formulaire.

**Mandat inconnu pour les validations d'avant le 20/07/2026.** Les validations antérieures à la
question ont `est_mandataire_financier` à `NULL`, lu comme « non » : l'AMO payée ne pouvait pas
initier la demande de paiement du diagnostic (§ 2.13). Deux rattrapages, qui ne remplissent que
des `NULL` et n'écrivent que `true`, via `renseignerMandatFinancierSiInconnu` :

- `pnpm fix:mandat-financier --siret=…` : structures connues pour être mandataires financières
  (dry-run par défaut, `--apply`) ;
- lecture de DN : le CRON, au passage du dossier d'éligibilité, reprend la réponse « Mandataire
  administratif et financier » ; `pnpm ds:rattraper-mandat-financier` fait de même pour les parcours
  archivés ou complétés. « Administratif » n'est jamais repris : c'est la valeur préremplie.

### 2.6.1 Annotation privée « Lien vers le dossier FPA » — ADR-0025

Les trois démarches (éligibilité, diagnostic, devis) portent une annotation privée
« Lien vers le dossier sur le fonds de prévention argile », préremplie à la création avec
l'URL du back-office : la DDT ouvre le suivi FPA (actions, commentaires, simulation)
directement depuis le dossier DN.

Deux règles à connaître, toutes deux conséquences du « création seulement » ci-dessus.

**L'id de champ dépend de la démarche pour l'éligibilité.** DN conserve les ids au clonage
d'une démarche — d'où un id commun à diagnostic et devis, prod et préprod confondues
(`DS_FIELD_IDS.*.ANNOTATION_LIEN_FPA`). L'annotation d'éligibilité, elle, a été ajoutée à
la main **après** le clonage : son id diffère entre prod (126061) et préprod (146377). Elle
vit donc dans une map indexée par numéro de démarche, `DS_ANNOTATION_LIEN_FPA_ELIGIBILITE`
(`domain/value-objects/ds-annotations.ts`), lue via `getAnnotationLienFpaEligibilite()`.
Sur une démarche non répertoriée : `console.warn` et **aucune clé écrite** — DN avale
silencieusement un `champ_` inconnu, on préfère une trace dans les logs à une annotation
qu'on croit remplie. Relever un id avec `pnpm ds:fetch-schema <numero>`.

> Corollaire : ne jamais coder en dur un id de champ DN sans l'avoir vérifié sur **la**
> démarche visée. Les champs publics d'éligibilité sont, eux, identiques prod/préprod
> (hérités du clone) — `DS_FIELD_IDS` reste valide pour eux.

> Même piège dans l'autre sens : adresse, email et téléphone de l'AMO ont été **retirés
> du formulaire DN** sans que le préremplissage cesse de les envoyer — trois écritures
> mortes pendant des mois, sans erreur. Supprimées (ADR-0025) ; seul le SIRET subsiste
> dans la section AMO.

**Le lien écrit est un permalien parcours.** Les trois services écrivent
`${BASE_URL}/espace-agent/dossiers/<parcoursId>`, alors que la route résout normalement un
`parcours_amo_validations.id`. C'est intentionnel : le parcours id est le seul identifiant
stable et toujours présent (un prospect n'a pas encore de validation), et le lien étant
figé à vie dans DN, la cible doit être résolue **au clic** — la page tente
`resolveEspaceAgentPath(id)` et redirige vers le dossier, la demande ou le prospect. C'est
aussi ce qui répare les liens diagnostic/devis déjà écrits, qui renvoyaient un 404.

**Le CRON complète les liens manquants** (amendement d'ADR-0025). Le préremplissage ne couvrant
que les dossiers créés depuis le lien FPA, `completerLienFpa` (`services/lien-fpa.service.ts`)
écrit le permalien par la mutation de § 2.6.3 dans toute annotation **vide** d'un dossier
synchronisé, sur les trois démarches. Une valeur existante n'est jamais écrasée : la
réconciliation la lit comme clé de rattachement (ADR-0027). Les annotations viennent de la
requête de synchronisation, sans appel de plus. Un échec ne compte pas comme erreur de synchro
(le diagnostic lit ces erreurs), il est seulement compté dans le bilan du run (§ 5).

### 2.6.2 Champ public « État de la maison » (éligibilité)

Le formulaire DN posait deux cases à cocher dérivées du même `rga.sinistres` — « Désordres
architecturaux identifiés » et « Micro-fissures d'1mm max identitées ». Elles ont été
remplacées côté DN par **une seule liste déroulante à 4 choix**, alignée sur les 4 degrés du
simulateur (`ETATS_SINISTRE`) ; les deux anciens champs ont été retirés de
`DS_FIELDS_ELIGIBILITE`, sans quoi leur préremplissage serait devenu une écriture morte de
plus (cf. l'encart § 2.6.1).

Les deux mêmes pièges que l'annotation « lien FPA » s'appliquent :

- **Id par démarche.** Le champ ayant été ajouté à la main après le clonage, son id diffère
  entre prod et préprod : map `DS_CHAMP_ETAT_MAISON_ELIGIBILITE`
  (`domain/value-objects/ds-champ-etat-maison.ts`), lue via `getChampEtatMaisonEligibilite()`.
  Démarche non répertoriée → `console.warn` et **aucune clé écrite**.
- **Libellés contractuels.** Liste fermée : la valeur envoyée doit être le libellé DN **au
  caractère près** (`DS_LABELS_ETAT_MAISON`), sinon DN la rejette sans erreur. Un test
  verrouille la copie des 4 libellés ; la relever avec `pnpm ds:fetch-schema <numero>` à
  chaque évolution du formulaire.

> Le degré « très endommagée » (désordres structuraux empêchant l'usage normal) est
> **inéligible** côté simulateur (`checkEtatMaison`) : il n'atteint normalement pas le
> préremplissage, qui n'a lieu qu'après validation de l'éligibilité. Son libellé reste mappé
> pour que la table couvre les 4 degrés. Attention aux simulations **antérieures** à ce
> degré : « endommagée » y désignait « avec des premiers désordres structuraux », elles
> restent éligibles et sont préremplies avec « … mais sans désordres structuraux ».

### 2.6.3 Contrôle de l'avis d'imposition (annotation privée écrite après dépôt) — ADR-0043

DN décode le **2D-Doc** des avis déposés dans les pièces de nature « avis d'impôt » (« Dernier avis
d'imposition » et le bloc répété « Tous les Avis d'imposition du foyer ») et expose le résultat en
colonnes de `PieceJustificativeChamp` : déclarants, référence, année des revenus, **parts**, RFR.
Pas de nombre de personnes, et rien du tout sans 2D-Doc valide (scan dégradé, photo, faux).

**Seul le bloc répété compte**, un avis par ligne. « Dernier avis » n'est lu que si le bloc est
vide (dossiers déposés avant lui) : DN n'y décode qu'un 2D-Doc même quand le demandeur y met
plusieurs avis, et une seule pièce illisible y rendait tout le contrôle non vérifiable.

Le CRON compare ces données aux déclaratifs (« Revenu fiscal de référence », « Nombre de personnes
composant le ménage ») selon ces critères :

| Critère    | Règle                                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- |
| RFR        | égalité stricte avec la somme des avis retenus, dédoublonnés par référence ; écart en tranche                                   |
| Personnes  | fourchette estimée depuis parts et déclarants, jamais au-delà de « à vérifier »                                                 |
| Année      | revenus N-1, N étant l'année du dépôt                                                                                           |
| Couverture | aucun avis lu → Non vérifiable ; un avis sur plusieurs non lu → À vérifier au global, mais RFR (donc annotation) Non vérifiable |

L'annotation « Contrôle avis d'imposition » ne reçoit qu'**une phrase**, choisie par le seul critère
du RFR (`TEXTES_ANNOTATION_CONTROLE`, libellés validés par le métier). En cas d'écart, elle se
termine par les deux montants : « … : montant déclaré = 30 000 € et montant indiqué dans l'avis
d'imposition = 35 000 €. » (« dans les avis d'imposition (somme de 2 avis) » s'il y en a plusieurs).

| RFR            | Phrase écrite dans DN                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Cohérent       | « Les informations renseignées par le demandeur sont cohérentes avec l'avis d'imposition. »                                                  |
| Écart          | « Attention, il semble y avoir une incohérence entre les informations renseignées par le demandeur et l'avis d'imposition. »                 |
| Non vérifiable | « La vérification automatique n'a pas pu être réalisée : l'avis d'imposition n'a pas pu être lu. Une vérification manuelle est nécessaire. » |

Le foyer et l'année n'alertent pas la DDT : l'estimation depuis les parts est trop incertaine. Ils
restent, avec la tranche, dans le détail de `pnpm ds:inspecter-avis-impot`. Le statut
enregistré en base (`avis_impot_statut`) est celui de la phrase, pour que les deux ne divergent pas.

Trois règles à connaître :

- **Canal d'écriture** : la mutation GraphQL `dossierModifierAnnotations`, pas le préremplissage
  (§ 2.6.1), qui ne sait que créer. Elle exige un token en **lecture et écriture** et un
  `instructeurId` (`DEMARCHES_SIMPLIFIEES_INSTRUCTEUR_ID`) membre du groupe du dossier. L'historique
  DN attribue l'écriture à cet instructeur.
- **Déclenchement** : dossier d'éligibilité déposé et sans décision, jamais contrôlé ou dont
  `dateDerniereModificationChamps` a bougé depuis le contrôle (colonnes `avis_impot_*` de
  `dossiers_demarches_simplifiees`). Écrire l'annotation fait bouger `dateDerniereModification`,
  **pas** `dateDerniereModificationChamps` : c'est pour ça que le repère est la seconde. Après la
  décision DDT, l'annotation n'est plus touchée.
- **Activation par annotation** : chacune s'active dès que son id est répertorié pour la démarche
  (`idsAnnotationsInstruction`, `ds-annotations.ts`), sans attendre les autres ; une démarche sans
  aucune annotation est ignorée sans bruit. Les cinq sont répertoriées en préprod (146377) et en
  prod (126061). Toutes partent dans la **même mutation**, et seules
  celles dont la valeur change sont envoyées. Aucune valeur fiscale n'est stockée ni journalisée.

**Tranche de revenus et taux de subvention.** Deux annotations de plus, calculées depuis le
formulaire DN seul (`calculerTrancheDossier`, `domain/tranche-revenu/`) :

| Annotation         | Type DN          | Valeur                                                                    |
| ------------------ | ---------------- | ------------------------------------------------------------------------- |
| Tranche de revenus | liste déroulante | `TMO`, `MO`, `INT`, `Hors plafond`, `Non calculable` (libellés exacts)    |
| Taux de subvention | nombre entier    | `90`, `85`, `70` (phases étude et travaux), `0` hors plafond, non calculé |

- **Un nombre ne se vide pas par l'API** (`AnnotationValueInput` est `@oneOf`, `null` refusé) :
  un taux devenu incalculable reste en place, la tranche affichant « Non calculable ». Un taux
  envoyé sous un mauvais type fait refuser toute la mutation, et avec elle les autres annotations
  du lot (jusqu'à cinq).

- **RFR déclaré**, pas celui de l'avis : la DDT instruit sur le formulaire, et un écart est déjà
  signalé par l'annotation de l'avis.
- **Barème du simulateur** (`calculerTrancheRevenu`, seuils ANAH codés en dur) : la DDT voit la
  tranche annoncée au demandeur. À mettre à jour à chaque nouveau barème annuel.
- **Île-de-France lue sur le département de la commune** déclarée dans DN (le champ « Commune »
  expose `departement.code`, pas la région). Le contrôle de l'avis l'emploie aussi pour chiffrer
  un écart : un dossier n'a qu'un barème, plus celui de la simulation FPA.
- **Taux** : `TAUX_SUBVENTION` reprend le tableau « Taux de subvention de l'État » de la page
  d'accueil ; un test échoue si les deux divergent.

**Lien Google Maps et zone d'aléa de la maison.** Deux annotations de plus, tirées de l'adresse du
**dépôt** (« Adresse postale de la maison », texte libre, et « Commune »), que le demandeur a pu
modifier après le préremplissage (`localiserMaison`, `services/adresse-maison.service.ts`) :

| Annotation                                               | Type DN          | Valeur                                                                |
| -------------------------------------------------------- | ---------------- | --------------------------------------------------------------------- |
| Lien vers google map pour voir la maison…                | texte court      | Street View `…map_action=pano&viewpoint=<lat>,<lon>`, sinon l'adresse |
| Vérification de la zone d'aléa avec l'adresse renseignée | liste déroulante | `Fort`, `Moyen`, `Faible`, `Hors zone` : la plus forte de la parcelle |

- **Géocodage BAN dans la commune déclarée** (filtre sur son code INSEE), retenu seulement au
  numéro de rue et avec un score d'au moins 0,6 (`pointFiable`). Le lien et la zone partent du
  même point : la DDT voit en Street View la maison qui a servi au calcul.
- **La zone est celle de la parcelle**, pas du seul point : la plus contraignante des zones RGA 2026
  qui recouvrent la parcelle cadastrale contenant le point (`releverAlea`, ADR-0057). C'est la règle
  du simulateur : la DDT lit la zone qui a fondé l'éligibilité. Sans parcelle sous le point, la zone
  du point est écrite : la réponse est définitive.
- **Cadastre ou PostGIS en panne : la zone attend** (`zoneEnAttente`). La zone lue au point pourrait
  encore monter : elle n'est pas écrite, les autres annotations le sont, et le contrôle **n'est pas
  enregistré** en base, pour que le CRON suivant le refasse. Seule la zone change alors, les autres
  annotations étant déjà à jour. Exception : une zone forte au point est écrite, la parcelle ne pouvant
  rien y ajouter. Une panne longue fait refaire le contrôle à chaque passage, jusqu'à la décision DDT.
- **Sans point sûr**, le lien retombe sur une recherche Google de l'adresse en texte, et **aucune
  zone n'est écrite** : la liste n'a pas d'option « inconnue », et « Hors zone » serait faux. Le cas
  est compté dans le bilan (« Adresse non géocodée »).
- **Une panne n'est jamais « Hors zone »** : `getAleaByCoordinates` rend un aléa nul dans les deux
  cas, le service appelle donc `releverAlea`, qui lève si PostGIS ne répond pas et dit d'où vient
  l'aléa (`origine` : parcelle, point sans parcelle, point faute de cadastre).
- Une **BAN en panne** reste comptée comme une adresse non géocodée : le contrôle est enregistré, et
  la zone attend la prochaine modification des champs.
- Le géocodage n'a lieu que si l'une des deux annotations est répertoriée pour la démarche, et
  seulement quand un contrôle tourne. L'adresse part vers l'API publique BAN et le point vers
  l'API Carto de l'IGN, toutes deux déjà utilisées par le simulateur ; ni l'une ni l'autre n'est
  stockée ou journalisée.

> Outils : `pnpm ds:inspecter-avis-impot --dossier=<n>` (lecture, valeurs masquées),
> `pnpm ds:controler-avis-impot --dossier=<n> | --tous [--apply]` (dry-run par défaut, rattrapage :
> à relancer avec `--tous --apply` quand les règles ou les annotations changent, un dossier déjà
> contrôlé n'étant recontrôlé que si ses champs bougent ; montants et lien carte masqués sans
> `--afficher-valeurs`),
> `pnpm ds:lister-instructeurs <numero>` (id et groupes de chaque instructeur).

### 2.6.4 Suivi Chorus (annotations lues après dépôt)

La DDT saisit dans trois annotations privées de la **démarche d'éligibilité** le numéro de tiers
fournisseur, le numéro d'EJ et le montant de la subvention, au fil du traitement dans Chorus. Le
CRON les reporte dans `dossiers_demarches_simplifiees` (`chorus_*`), chacune avec la date où la
synchro l'a **vue** (`chorus_*_at`), pas la date de l'acte côté DDT.

- **Lecture seule** : rien n'est écrit dans DN. `stringValue` couvre les annotations numériques, pas de
  fragment GraphQL dédié ; un tiers ou un EJ perd ses zéros de tête (entier côté DN).
- **Règle** : valeur nouvelle ou corrigée = enregistrée avec la date du jour ; inchangée = date de
  première détection conservée ; vidée dans DN = rien n'est effacé ; non numérique = ignorée
  (`calculerMajChorus`). Le run dit, pour chacune des trois valeurs, si elle a été reportée, laissée inchangée ou trouvée absente de DN (jamais son contenu) : badges « Chorus : … » par parcours quand une valeur change, ligne « Suivi Chorus » de l'encart (§ 5) et une ligne `[chorus]` dans les logs serveur. Un échec s'y affiche (« Échec Chorus ») sans compter dans les erreurs du run.
- **Éligibilité seulement** : les démarches diagnostic et devis ne portent pas ces annotations ; les ids
  vivent dans `ds-annotations.ts` (relever avec `pnpm ds:fetch-schema`).
- **Affichage** : colonne « Réf. Chorus » du listing agent (tiers et EJ), bloc « Suivi Chorus » sous
  l'étape éligibilité du détail dossier, masqué tant que rien n'est saisi. Le demandeur ne voit que le
  numéro de son dossier DN, jamais le suivi Chorus.

### 2.7 Arrêt de l'accompagnement (demandeur ou AMO) — ADR-0018

Contrairement au détachement ops (§2.5), l'arrêt est ici **déclenchable depuis l'UI**, des
deux côtés. La mutation est la même dans tous les cas : le service partagé `detacherAmo`
(`detachement-amo.service.ts`), extrait du script `pnpm fix:detacher-amo`. État cible
inchangé : `sans_amo` / `aucun` / `entreprise_amo_id NULL` → le responsable bascule sur
l'aller-vers du territoire. **`archived_at` n'est jamais posé** : le dossier poursuit en
autonomie. Voir [ADR-0018](../adr/0018-arret-accompagnement-amo.md).

**Côté demandeur** (lien « Annuler » dans Ma liste) — arbre de décision :

| Condition                                                             | Effet                                              |
| --------------------------------------------------------------------- | -------------------------------------------------- |
| Département en mode AMO **obligatoire**                               | **bloqué** (l'autonomie n'y existe pas)            |
| Dossier d'éligibilité DN déposé, décision non rendue                  | **bloqué** (cf. §2.7.1)                            |
| Parcours **archivé** (`archived_at`)                                  | **bloqué** (cf. §2.11)                             |
| Étape diagnostic, devis ou factures                                   | **bloqué** (cf. §2.13)                             |
| Demande d'arrêt déjà en attente (`demande_arret_at`)                  | **bloqué**                                         |
| Validation ni `en_attente` ni `logement_eligible` (`sans_amo`, refus) | **bloqué** (rien à annuler)                        |
| `en_attente` (l'AMO n'a pas encore validé)                            | détachement immédiat + mail d'info à l'AMO         |
| `logement_eligible` **et** `est_mandataire_financier ≠ true`          | détachement immédiat + mail d'info à l'AMO         |
| `logement_eligible` **et** `est_mandataire_financier = true`          | `demande_arret_at` posé + mail de demande d'accord |

`est_mandataire_financier = null` vaut **non-mandataire** (on ne bloque pas sur une donnée
absente). Prédicats purs partagés UI ↔ service : `peutAnnulerAccompagnement`,
`requiertAccordAmo` (`domain/value-objects/arretAccompagnement.ts`).

> **L'autonomie n'existe que là où l'AMO n'est pas imposée**, quel que soit le chemin emprunté (par
> défaut 03, 04, 36, 47, 54, 63, 81 en obligatoire). Prédicat `peutPasserEnAutonomie(parcours)`
> (`departements-amo.ts`), partagé par l'annulation demandeur et « Ne plus accompagner » côté
> AMO, pour qu'ils ne puissent pas diverger. `passerEnAutonomie`, derrière `skipAmoStepForUser`,
> recode la même règle (`estAmoObligatoire` sur la commune résolue de la même façon) au lieu de
> l'appeler. Il résout le
> département **USER-first avec repli agent** et **refuse quand la commune est introuvable** :
> l'ancienne garde lisait `rgaSimulationData` seul et se sautait entièrement sur un dossier
> créé par un Aller-vers. Voir [ADR-0037](../adr/0037-pas-d-autonomie-en-amo-obligatoire.md).

**Côté AMO** (menu « Gérer » → « Ne plus accompagner », ou bandeau « Je donne ma réponse »
quand `demande_arret_at` est posé) : soit l'AMO arrête (raisons obligatoires → détachement),
soit elle poursuit (`demande_arret_at` remis à NULL). Garde : `assertCanActAsResponsable`,
**plus** `peutPasserEnAutonomie` — en département obligatoire, il n'y a qu'une AMO par
territoire dans la majorité des cas, donc personne pour reprendre le dossier : la sortie de
l'AMO y est « Archiver », qui garde le lien et reste réversible. L'entrée de menu est masquée
en conséquence, la barrière restant la server action.

> **Trois surfaces, une seule source.** L'onglet « AMO à rattacher » de `/administration/diagnostics`,
> l'entrée « Rattacher une AMO » du menu Gérer du détail dossier, et le script ops lisent tous
> `listerDossiersARattacher` : ils ne peuvent pas compter des populations différentes. Les deux
> surfaces UI sont **super-admin** et montrent l'AMO cible avant le clic ; le détail dossier
> n'interroge le service que si la validation est `sans_amo`, pour ne pas payer la requête sur
> chaque dossier. Contrairement au script — action ops sans agent connecté — les actions UI
> tracent la décision (`amo_rattachee`, ADR-0028).

> **Rattrapage des dossiers déjà détachés à tort** : `pnpm fix:rattacher-amo`
> (dry-run par défaut, `--apply`, `--parcours-id`). Ne traite que les parcours actifs en
> `sans_amo` sans entreprise **en département à attribution automatique** — ailleurs
> l'autonomie est le résultat voulu. Remet l'AMO d'origine (agent de la dernière action
> `accompagnement_arrete`, repli sur l'AMO du territoire si elle est seule, §2.3.6) en `en_attente` : `validee_at` ayant été purgé
> au détachement, on ne sait plus si elle avait validé, elle re-confirme. Ni email, ni token,
> et `current_step` / `current_status` inchangés.

> **Effet de bord assumé** : détacher pose `entreprise_amo_id = NULL`, donc l'AMO **perd
> immédiatement l'accès au dossier**. La server action doit lire la validation et
> construire le snapshot d'auteur **avant** la mutation, et l'UI rediriger vers le listing.

Audit dans `parcours_actions` (types système, aucune migration) : `accompagnement_arrete`,
`arret_accompagnement_demande`, `arret_accompagnement_refuse`. Les actions du demandeur ont
`agent_id = NULL` et `author_structure_type = "DEMANDEUR"`.

### 2.7.1 Gel du changement d'accompagnement entre dépôt et décision DDT

> **Règle** : tout changement d'accompagnement — arrêt comme demande (§2.10) — est **gelé
> pendant que la DDT tient le formulaire d'éligibilité**, c'est-à-dire de son dépôt à la
> décision. Prédicat unique `estDossierChezLaDdt` (`arretAccompagnement.ts`) :
> `ds_status ∈ {EN_CONSTRUCTION, EN_INSTRUCTION}`.

Motif : le dossier déposé déclare le SIRET de l'AMO et « Mandataire administratif (et
financier) » (§2.6), et le préremplissage REST ne sait que **créer** — ces champs ne sont plus
corrigeables. Détacher (ou attacher) une AMO après le dépôt ferait donc instruire par la DDT
un dossier qui ment sur son propre accompagnement.

Les trois bornes du gel, à ne pas confondre :

| Moment                          | `ds_status`                              | Changement d'accompagnement                     |
| ------------------------------- | ---------------------------------------- | ----------------------------------------------- |
| Formulaire créé, non déposé     | `null` / `NON_ACCESSIBLE`                | **libre** — le reset recrée un prérempli à jour |
| **Déposé, décision non rendue** | `EN_CONSTRUCTION`, `EN_INSTRUCTION`      | **gelé**                                        |
| Décision rendue                 | `ACCEPTE`, `REFUSE`, `CLASSE_SANS_SUITE` | **libre** — ce dossier est soldé                |

La borne haute est essentielle : sans elle, un `ds_status = ACCEPTE` (qui ne change plus jamais)
gèlerait la relation AMO pour **tout le reste du parcours**, alors que l'accompagnement continue
sur le diagnostic, les devis et les factures.

Trois points d'application, tous adossés au même prédicat :

- **Demandeur, annulation** — `peutAnnulerAccompagnement` (UI `MaListe` + service
  `annulerAccompagnementDemandeur`).
- **Demandeur, demande** — `peutDemanderAccompagnement` (idem, cf. §2.10).
- **AMO, « Ne plus accompagner »** — `arreterAccompagnementAction` ; l'entrée de menu est
  masquée par `peutArreterMaintenant` sur le détail dossier, la barrière restant la server
  action.
- **Ops, rattachement d'une AMO** — `rattacherAmo` refuse tant que la DDT tient le formulaire.
  Le motif vaut dans les deux sens : un dossier déposé déclare « Pas de mandataire » et le
  préremplissage ne sait que créer, donc **attacher** une AMO après coup ment autant que la
  détacher. `pnpm fix:rattacher-amo` marque ces dossiers `GELE` dans son inventaire.

> **Deux exclusions volontaires.** Le bandeau « Je donne ma réponse » (refus d'une demande
> d'arrêt en attente) n'est **pas** gelé : refuser maintient l'accompagnement, donc le dossier
> déposé reste conforme — le geler laisserait `demande_arret_at` pendant indéfiniment. Et le
> script ops `pnpm fix:detacher-amo` reste hors garde : c'est l'échappatoire de dernier
> recours, il doit pouvoir forcer un détachement que l'UI refuse.

### 2.8 Refus d'accompagnement d'un demandeur éligible (AMO)

Depuis l'écran « Le demandeur est-il éligible au dispositif ? » (détail d'une demande AMO),
l'AMO dispose d'un **troisième choix** : « éligible, mais ma structure ne va pas l'accompagner »
(ex. demandeur injoignable). À distinguer des deux autres : accepter (`LOGEMENT_ELIGIBLE`) et
non éligible (`LOGEMENT_NON_ELIGIBLE`).

Effet (service `declineAccompagnementEligible`, `amo-validation.service.ts`, en une transaction) :
`parcours_amo_validations.statut = ACCOMPAGNEMENT_REFUSE` (`valideeAt` posé, token invalidé) **et**
**archivage** du parcours (`situation_particulier = archive`, `archived_at`, `archive_reason`,
`archived_by`). La raison est saisie via la modale « Archiver » (`RAISONS_ARCHIVAGE`, jamais préfixée
« Non éligible »). Le dossier bascule dans les **Archivés** (`archivedAt` prime dans `getDossierEtat`) ;
l'aller-vers du territoire en devient responsable. Retour arrière : ré-ouverture (ADR-0016, qui gère
déjà `accompagnement_refuse`) ou dé-archivage manuel — pas de routage automatique. Voir
[ADR-0022](../adr/0022-refus-accompagnement-demandeur-eligible.md).

> **Le détail dossier lit l'archivage, plus un proxy (septembre 2026).** `getDossierDetail`
> n'exposait ni `archivedAt` ni `archiveReason`, et le seul bandeau d'archivage d'`InfoDossierCallout`
> se déclenchait sur `validationStatut === LOGEMENT_NON_ELIGIBLE`. Un dossier archivé pour tout autre
> motif — abandon, non-réponse, reste à charge, refus d'accompagnement — s'affichait donc comme un
> dossier actif, et le menu « Gérer » lui réoffrait « Archiver ». Environ 186 des 215 dossiers
> archivés de la production étaient dans ce cas. Le bandeau dérive désormais d'`archivedAt` (avec le
> motif, et la variante « non éligible » conservée via `isEligibiliteArchiveReason`), et « Archiver »
> laisse place à « Désarchiver ». Un dossier **refusé** garde son propre chemin de retour, le bouton
> « Ré-ouvrir la demande » (ADR-0016), qui remplace le menu entier.

> **La page prospect suit la même règle (décembre 2026).** Un parcours sans validation AMO s'ouvre sur
> `/espace-agent/prospects/[id]`, qui n'avait reçu ni le bandeau ni « Désarchiver » : archivé, il
> n'offrait plus aucune action, et son badge datait l'archivage du jour de création du dossier.
> `getProspectDetail` expose désormais `archivedAt`, `archiveReason` et `peutAgirCommeResponsable` ;
> la page affiche le motif et « Désarchiver » au seul responsable.

> **La raison choisie décide de la suite (septembre 2026).** Une AMO peut décliner parce que le
> ménage veut **avancer seul** : archiver ce dossier était faux, le demandeur étant éligible et
> actif. Les raisons sont donc scindées en deux sous-listes
> (`espace-agent/shared/domain/value-objects/raisons-fin-suivi.ts`), rendues en `optgroup` dont le
> libellé annonce la conséquence.
>
> | Sous-liste                                                | Effet                                                          |
> | --------------------------------------------------------- | -------------------------------------------------------------- |
> | « Le demandeur poursuit son parcours seul »               | `detacherAmo` → `sans_amo`, étape ouverte, **aucun archivage** |
> | « Le dossier sera archivé » (les six raisons historiques) | inchangé : `ACCOMPAGNEMENT_REFUSE` + `archived_at`             |
>
> Le chemin autonomie reprend **les deux gardes de « Ne plus accompagner »** (§2.7), sans quoi il
> en serait une porte dérobée : `peutPasserEnAutonomie` et `estDossierChezLaDdt` — une demande
> d'accompagnement faite après une autonomie (§2.10) peut porter un dossier déjà déposé. La
> première masque aussi la sous-liste là où l'AMO est imposé, plutôt que d'offrir une option qui
> échouerait ; la seconde ne vit que côté serveur, le cas étant rare et le message explicite.
> Un geste, une ligne d'historique : l'audit reste `accompagnement_refuse_eligible` et son message
> porte l'issue. Voir [ADR-0022](../adr/0022-refus-accompagnement-demandeur-eligible.md).

> `ACCOMPAGNEMENT_REFUSE` est **consultable** (`STATUTS_CONSULTABLES`) mais **non éditable**
> (`editableStatuts` de l'édition simulation) : le dossier archivé n'est pas corrigeable via
> « Vérifier son éligibilité » — asymétrie assumée (le dossier est garé).

**Audit du choix d'éligibilité (`parcours_actions`).** Les trois décisions AMO tracent désormais
une action système (best-effort, aucune migration) : `eligibilite_acceptee`,
`eligibilite_refusee_non_eligible`, `accompagnement_refuse_eligible`. Les types système d'audit
portent un **emoji préfixe** dans leur libellé (`ACTION_LABELS_BY_VALUE`), cohérent avec les
libellés du formulaire — rattrapé au passage pour `accompagnement_arrete`,
`arret_accompagnement_demande`, `arret_accompagnement_refuse`, `dossier_reouvert`,
`invitation_renvoyee`.

### 2.9 Actions système : réponse AV, réponse AMO, (dés)archivage — ADR-0028

Toute décision structurante d'un professionnel écrit une action dans `parcours_actions`,
via le helper `logSystemAction` (`shared/services/action-audit.service.ts`, best-effort :
un audit raté n'invalide jamais la mutation). Seule exception : `demande_accompagnement` (§2.10),
écrite par `parcoursActionsRepo.create`. C'est la seule source des indicateurs de délai
de `/administration/activite` — ce qui n'est pas tracé n'est pas mesuré.

| Évènement                                          | Type d'action                                                      | Écrit depuis                                                                                                               |
| -------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Décision d'éligibilité AMO (×3)                    | `eligibilite_*`, `accompagnement_refuse_eligible`                  | `demandes/actions/demande-detail.actions.ts` (§2.8)                                                                        |
| **Qualification Aller-vers** (×3)                  | `av_qualification_{eligible,a_qualifier,non_eligible}`             | `prospects/services/qualification.service.ts`                                                                              |
| **Archivage / dé-archivage manuel**                | `dossier_archive` / `dossier_desarchive`                           | `dossiers/actions/archive-dossier.actions.ts`                                                                              |
| Archivage / dé-archivage auto (correction)         | idem (+ `eligibilite_refusee_non_eligible` si décision AMO)        | `shared/actions/update-simulation-data.action.ts`                                                                          |
| Archivage à la création (mode `amo`)               | `dossier_archive`                                                  | `creation-dossier/services/creation-dossier.service.ts`                                                                    |
| Arrêt d'accompagnement, ré-ouverture, relance      | `accompagnement_arrete`, `dossier_reouvert`, `invitation_renvoyee` | cf. §2.4, §2.7                                                                                                             |
| Rattachement d'une AMO (super-admin)               | `amo_rattachee`                                                    | `administration/diagnostics/actions/amo-a-rattacher.actions.ts` (§2.7)                                                     |
| Rattachement / réinitialisation d'un formulaire DN | `dossier_dn_rattache` / `dossier_dn_reinitialise`                  | `dossiers/actions/{rattacher,reinitialiser}-dossier-dn.actions.ts`, `core/actions/recreation-formulaire.actions.ts` (§7.6) |
| Formulaire diagnostic initié par l'AMO             | `formulaire_initie_par_amo`                                        | `dossiers/actions/initier-formulaire-diagnostic.actions.ts` (§2.13)                                                        |
| Test de vulnérabilité fait avec le demandeur       | `vulnerabilite_realisee_par_agent`                                 | `shared/actions/test-vulnerabilite-agent.actions.ts`                                                                       |

Trois règles à connaître :

- **Le point d'écriture dépend de l'évènement.** La qualification AV est tracée dans le
  **service** (elle couvre ainsi la création de dossier AV, qui l'appelle), l'archivage dans
  les **server actions**. Ne jamais loguer dans `updateSituationParticulier` : la méthode est
  appelée par 6+ chemins qui tracent déjà leur décision → doublons garantis.
- **Pas de double trace.** Une qualification « non éligible » archive le dossier : elle porte
  déjà l'information, aucun `dossier_archive` n'est ajouté par-dessus.
- **Les actions système sont en lecture seule** (`ACTION_TYPES_SYSTEME` / `isActionSysteme`) :
  ni modifiables ni supprimables, même par leur auteur (`ActionsService`, menu masqué dans
  `ActionItem`). Sans ce verrou, la mesure des délais serait réécrivable.

> **Rattrapage de l'historique** : `pnpm fix:backfill-actions-audit` (dry-run par défaut,
> `--apply`, `--parcours-id`) rejoue les actions manquantes depuis `prospect_qualifications` et
> `parcours_prevention.archived_at`, **à la date d'origine** de l'évènement. Idempotent. Deux
> cas restent non rattrapables : un dé-archivage passé (`archived_at` remis à `NULL`, aucune
> trace) et un archivage sans `archived_by` (pas d'auteur, donc pas de snapshot) — le script
> les compte sans les inventer.

> **Effet sur les stats** : ouvrir ces évènements aux actions fait mécaniquement **baisser**
> `delaiMoyenPremiereReponse` et `demandeursSansReponse` (`/administration/activite`). C'est un
> gain de mesure, pas de rapidité : la série d'avant août 2026 n'est pas comparable à celle
> d'après.

### 2.10 Demande d'accompagnement après autonomie (changement d'avis inverse)

Symétrique de l'arrêt d'accompagnement (§2.7) : un demandeur passé en autonomie
(`statut = SANS_AMO`, là où l'AMO n'est pas imposé) peut changer d'avis et demander à être accompagné,
depuis « Ma liste » sur `/mon-compte` (bouton « Demander à être accompagné », affiché à la
place de « Annuler » sous l'item « Choix de l'accompagnement »).

La demande suit exactement le « Oui » du choix initial là où l'AMO est facultative : l'AMO du territoire
si elle est seule, sinon celle que le demandeur choisit dans la modale (§2.3.6).

Service `demanderAccompagnementDemandeur` (`amo-selection.service.ts`), symétrique de
`skipAmoStepForUser` :

- Garde : `parcours_amo_validations.statut === SANS_AMO`, département où `estAmoObligatoire` est faux,
  formulaire d'éligibilité DN hors de la fenêtre de gel (prédicat `peutDemanderAccompagnement`,
  miroir exact de `peutAnnulerAccompagnement` — cf. §2.7.1).
- Délègue à `selectAmoForUser` avec deux options ajoutées à cette fonction pour ce cas
  précis : `skipStepGuard` (le parcours a déjà quitté `CHOIX_AMO` — `skipAmoStepForUser`
  l'a fait avancer à `ÉLIGIBILITE` au moment de l'autonomie, on ne le fait pas reculer) et
  `skipStatusUpdate` (**ne pas** écrire `parcours.currentStatus = EN_INSTRUCTION` : ce champ
  n'a de sens que rattaché à l'étape courante — cf. §3.2 — et resterait piloté par la sync DS
  de l'étape éligibilité, pas par la validation AMO).
- Extraction commune avec `assignAmoAutomatiqueForUser` : `designerAmo` (AMO unique ou choisie,
  et mode d'attribution) et `coordonneesDemandeur`.

**Correction du dossier d'éligibilité déjà créé sans AMO.** Un demandeur en autonomie a pu
avancer jusqu'à l'étape éligibilité avant de changer d'avis : son dossier DN existant a alors
été prérempli sans AMO (`MANDATAIRE_FINANCIER = "Pas de mandataire"`, pas de SIRET, cf. §2.6).
Comme le préremplissage REST ne sait que **créer** (jamais mettre à jour, même limite que
l'annulation en §2.6), `demanderAccompagnementDemandeur` réutilise le mécanisme de
réinitialisation existant côté agent/demandeur (`reinitialiserDossierEtape`,
`regeneration.service.ts`, cf. §7.4) :
best-effort, sur l'étape éligibilité, juste après l'attribution de l'AMO. S'il n'est pas encore
déposé, le pointeur est retiré (numéro conservé dans `dossiers_ds_tentatives`) et un nouveau
prérempli à jour est recréé au prochain retour du demandeur sur l'étape (`createEligibiliteDossier`,
idempotence naturelle via `getDossierByStep`). Le cas « déjà déposé » n'est plus atteignable
depuis cette action : le gel de §2.7.1 refuse la demande en amont, précisément parce qu'aucune
réinitialisation ne serait possible.

Ce reset est **automatique et non confirmé au cas par cas** : la popup « Demander à être
accompagné » (`DemanderAccompagnementModal`) prévient le demandeur en amont qu'un brouillon
déjà entamé sous l'ancien lien sera perdu, puis fait un **rechargement complet de la page**
(`window.location.reload()`, pas `router.refresh()`) une fois la demande enregistrée : `statutAmo`
vit dans le contexte client `ParcoursProvider`, alimenté par un fetch séparé (`getValidationAmo`)
que `router.refresh()` (qui ne fait que re-render les Server Components) ne redéclenche pas — le
callout d'attente resterait invisible sans ce rechargement. Le résultat
(`formulaireReinitialise: boolean`) est propagé jusqu'à l'audit `parcours_actions` (message
enrichi si le reset a eu lieu).

**Second essai à la validation de l'AMO.** Le SIRET et la réponse « mandataire financier »
(§2.6) ne sont connus qu'à la validation (`approveValidation`), pas à la demande initiale : un
reset tenté trop tôt peut échouer (`trop_recent`, fenêtre anti-rafale de 10 min si le dossier
vient d'être créé). `approveValidation` retente donc le même best-effort
(`reinitialiserDossierEtape(parcoursId, Step.ELIGIBILITE)`) juste après la transaction de
validation, dans son propre `try/catch` (une erreur ici ne doit jamais faire échouer une
validation déjà commitée en base). Sans effet sur le flux initial (pas encore de dossier
éligibilité à ce stade → `aucun_dossier`, no-op) ; sans effet non plus si le premier essai a déjà
réinitialisé (pointeur déjà retiré → `aucun_dossier`, no-op).

**Blocage du formulaire tant que l'AMO n'a pas répondu.** `statutAmo` repasse à `EN_ATTENTE`
alors que `currentStep` reste `ÉLIGIBILITE` — un état que trois surfaces indépendantes ne
géraient pas : sans garde, le demandeur pourrait remplir/déposer le formulaire fraîchement
réinitialisé **avant** la réponse de l'AMO, recréant immédiatement le problème que le reset
vient de corriger. Prédicat partagé,
`estFormulaireEligibiliteBloqueParDemandeAccompagnement(statutAmo, currentStep, eligibiliteDsStatus)`
(`arretAccompagnement.ts`) — vrai si `statutAmo === EN_ATTENTE`, `currentStep === ELIGIBILITE`
**et** le dossier n'est pas transmis — pour que les trois surfaces ne puissent pas diverger :

- `CalloutManager` (`MonCompteClient.tsx`) court-circuite `renderEligibiliteCallout` et affiche
  `CalloutAmoEnAttente` (même callout qu'au choix initial).
- `getStepListItems`/`buildDsTail` (`step-list.ts`, « Ma liste ») force l'item de l'étape
  courante à `"pending"` (lien désactivé) au lieu de `"active"`. Sans effet sur les autres
  statuts : à `CHOIX_AMO`, les items DS sont déjà `"pending"` pour tous.
- `StepDetailEligibilite` (carte « 2. Éligibilité » en bas de `/mon-compte`) masque le bouton
  « Reprendre le formulaire » et tout contenu dérivé de `lastDSStatus`, au profit d'un message
  d'attente et d'un badge dédié (« En attente de l'AMO »).
- Côté serveur, `createEligibiliteDossier` (`eligibilite.service.ts`) refuse de créer le
  formulaire tant que le prédicat tient : la barrière derrière les trois écrans, qu'une requête
  partie d'un écran périmé contournait.

> **Le troisième paramètre n'est pas décoratif** : un dossier transmis n'a rien vu réinitialiser,
> et le bloquer priverait le demandeur de l'accès à son dossier déposé — avec deux badges
> contradictoires — sans corriger le préremplissage. Il est **requis** pour que le compilateur
> force chaque appelant à fournir le statut, et il couvre les états que le gel de §2.7.1 laisse
> passer (`REFUSE` / `CLASSE_SANS_SUITE`, qui gardent `currentStep = ELIGIBILITE`), plus la
> fenêtre où un dépôt n'est pas encore synchronisé.

**Bug corrigé en marge (`getStepListItems`, `step-list.ts`).** L'item « Attendre la réponse de
votre AMO » dérivait son état actif/complété de `currentStep === CHOIX_AMO`, une équivalence
vraie tant que le parcours ne pouvait revenir en arrière (`statut EN_ATTENTE` n'existait qu'à
`CHOIX_AMO`). Cette fonctionnalité brise l'invariant : `statut` peut redevenir `EN_ATTENTE`
alors que `currentStep` est déjà `ÉLIGIBILITE`. L'état de l'item est donc désormais dérivé du
`statutAmo` lui-même (`EN_ATTENTE`/`null` → actif, sinon complété), plus fiable que la position
de l'étape.

Audit dans `parcours_actions` (type système, aucune migration) : `demande_accompagnement`,
`agent_id = NULL`, `author_structure_type = "DEMANDEUR"`.

### 2.11 Simulation non éligible du demandeur : enregistrée puis archivée — ADR-0034

Jusqu'ici, une simulation non éligible n'était **écrite nulle part** : `commitToRGAStore`
était gardé par `isEligible` et n'était appelé que par le CTA de l'écran éligible (l'écran
non éligible n'en a pas). Le demandeur qui créait quand même un compte restait sans
simulation, donc **sans département**, invisible de tous, et bouclait indéfiniment sur
l'alerte « Éligibilité manquante » de `/mon-compte`.

Trois changements, dans l'ordre du flux :

- **L'adresse est toujours demandée.** L'early exit public est différé jusqu'à l'étape
  adresse (`DEFAULT_DEFER_EARLY_EXIT_UNTIL`, `simulateur.store.ts`), comme le wizard
  Aller-vers le faisait déjà ([ADR-0019](../adr/0019-early-exit-simulateur-agent.md)) :
  sans elle, un « appartement » (critère évalué à l'étape 2) n'aurait toujours ni commune
  ni département. Les wrappers agent posent leur propre valeur au montage et ne changent pas.
- **La simulation est commitée à l'arrivée sur l'écran de résultat**, éligible ou non
  (`SimulateurFormulaire`, effet gardé par un ref pour ne pas boucler sur `saveRGA`) — sauf
  en `editMode`, posé par les écrans d'édition : les deux surfaces agent et
  `/mon-compte/simulation` (§2.12).
- **Deux points d'écriture, selon que le demandeur est connecté ou non.** Anonyme : la
  simulation part dans le store Zustand (localStorage, TTL 7 jours) et n'atteint la base qu'à
  la migration, au prochain passage sur `/mon-compte`. **Déjà connecté** : le même effet
  appelle en plus `migrateSimulationDataToDatabase` directement. Sans ce second point,
  `useMigrateRGAToDB` — seul appelé par `MonCompteClient`, car il dépend de `ParcoursProvider`
  qui n'enveloppe que `/mon-compte` — n'aurait jamais tourné pour un non éligible : il ferme
  l'onglet sur l'écran de résultat et ne revient pas sur son espace. L'action est idempotente
  (`isSameSimulationContent`), donc le doublon éventuel est un no-op.
- **Le verdict est appliqué à la migration** (`appliquerVerdictSimulationDemandeur`, appelé
  par `migrateSimulationDataToDatabase` **avant** l'évènement Brevo, pour que `SITUATION`
  parte déjà à jour). Non éligible → qualification `prospect_qualifications` sans agent
  (`agent_id = NULL`, raison mappée depuis `EligibilityReason`) + archivage avec la raison
  canonique `RAISON_ARCHIVAGE_NON_ELIGIBLE` + audit `simulation_non_eligible`
  (`author_structure_type = "DEMANDEUR"`). Redevenu éligible → dé-archivage, **uniquement**
  si l'archivage venait d'une inéligibilité (`isEligibiliteArchiveReason`).

> **Le simulateur reste public, mais la migration n'écrase plus une simulation déjà en base**
> (`enregistree: false`, arbitrage de §2.12) ; le verdict s'applique aussi à la correction
> depuis `/mon-compte/simulation`. Garde
> posée : ni archivage ni dé-archivage dès qu'un formulaire DN a été **déposé**
> (`getSubmittedDatesByStep`) — l'état du dossier appartient alors à la DDT et aux
> professionnels, pas à une nouvelle simulation. Même esprit que le gel de §2.7.1.

> **Une décision de l'AMO prime sur la simulation du demandeur** (`aRenduSaDecision`, lu en
> tête d'`appliquerVerdictSimulationDemandeur`) : l'AMO a vu la maison, le demandeur non. Sans
> cette garde, une **première** simulation non éligible archivait le dossier par-dessus une
> validation `LOGEMENT_ELIGIBLE` — chemin que le verrou d'édition de §2.12 ne couvre pas,
> puisqu'il passe par `migrateSimulationDataToDatabase` et non par l'écran d'édition. La garde
> coupe les deux sens, archivage comme dé-archivage : le demandeur ne défait pas une décision
> rendue, il en parle à son conseiller.

> **Re-simulation sur un dossier déjà archivé.** Toujours non éligible mais pour une autre
> raison → on **empile** une qualification et une action, sans toucher à `archivedAt` (il ne
> doit pas glisser) ni à `archive_reason` (déjà canonique). Sinon la simulation affichée
> contredirait la raison enregistrée, et les stats compteraient une raison périmée. Deux
> abstentions : archivage **manuel** (hors de ce flux) et dernière qualification posée par un
> **agent** — sa décision fait foi, une re-simulation ne la remplace pas.

> **Raison canonique et non note détaillée** : `archive_reason` vaut exactement
> « Non éligible au dispositif », valeur sur laquelle les stats « demandes inéligibles »
> filtrent à l'exact (`INELIGIBLE_ARCHIVE_REASONS`). La note lisible
> (`buildEligibiliteArchiveNote(result, "demandeur")`) va dans la qualification et l'audit.

Côté `/mon-compte`, l'inéligibilité — d'où qu'elle vienne : décision AMO, qualification
Aller-vers ou simulation du demandeur — est traitée **en tête de `CalloutManager`**, avant
l'aiguillage par étape (prédicat partagé `estLogementNonEligible`). Ses deux sources sont
**disjointes** : `statutAmo` porte la décision de l'AMO, `isDossierNonEligible` porte
l'archivage pour inéligibilité (`estLogementDeclareNonEligible`, `eligibilite-query.actions.ts`),
seul signal qui tombe de lui-même au dé-archivage. Une validation AMO ne doit jamais
alimenter le second terme : la lire y faisait passer un `LOGEMENT_ELIGIBLE` pour une
inéligibilité et affichait « Vous n'êtes pas éligible » à tout demandeur accompagné dont
l'AMO venait de valider (QA septembre 2026). Sans cette garde, un
dossier archivé déjà passé à `ÉLIGIBILITE` (autonomie, puis simulation corrigée) continuait
d'inviter au dépôt du formulaire DN. Trois surfaces s'alignent dessus : « Ma liste » grise
tout item resté actif (`getStepListItems(..., isSansSuite)`, y compris l'item de tête dont
l'ancre `#choix-amo` ne mène plus qu'au callout), et les **pièces justificatives** ne sont
plus proposées — ni pour l'étape courante, ni en « à prévoir » sur les étapes à venir.

> **Refus d'accompagnement ≠ inéligibilité (septembre 2026).** `ACCOMPAGNEMENT_REFUSE` alimentait
> `estLogementNonEligible` : un demandeur jugé **éligible** par son AMO, mais qu'elle renonçait à
> accompagner (injoignable, reste à charge trop élevé — §2.8), lisait « Vous n'êtes pas éligible ».
> C'était faux, et sans recours affiché. Le prédicat ne porte plus que l'inéligibilité réelle ;
> `estAccompagnementRefuse` porte l'autre cas et rend `CalloutAmoAccompagnementRefuse`
> (« Votre dossier est en pause », avec l'adresse de contact). Ce qui se neutralise **identiquement**
> dans les deux cas — pièces à réunir, items de « Ma liste », carte AMO désactivée — passe par
> `estParcoursSansSuite`, leur union ; ce qui **parle** au demandeur distingue les deux. La section
> « Pour en savoir plus » (contenu sur l'inéligibilité) ne s'affiche plus que sur une vraie
> inéligibilité, et la carte AMO porte un badge « Sans accompagnement » au lieu de « Non éligible ».

> **Un dossier archivé ne change plus d'accompagnement.** `peutAnnulerAccompagnement` et
> `peutDemanderAccompagnement` prennent un `dossierArchive` **requis** (`parcours.archived_at`,
> même valeur côté UI et côté service). Sans lui, un demandeur passé en autonomie puis devenu
> non éligible — dossier archivé, `statut` toujours `SANS_AMO` — voyait « Demander à être
> accompagné » **et** le service l'acceptait : un AMO se retrouvait attribué sur un dossier
> garé. La garde couvre du même coup l'archivage manuel (abandon, non-réponse). Le cas d'une
> décision AMO « non éligible » était déjà couvert par `statut`, pas celui-là.

### 2.12 Une simulation par compte : modifiable, jamais écrasée — ADR-0036

Un compte porte **une** simulation (`parcours_prevention.rga_simulation_data`). Elle se
modifie, elle ne se recrée pas.

**Le simulateur public est fermé à qui en a déjà une.** `/simulateur` redirige vers
`/mon-compte/simulation` (`aDejaUneSimulation`, `ma-simulation.service.ts`). La garde est
dans la page et non dans les liens : quatorze CTA y mènent, dont plusieurs depuis des JSON
de contenu. Conséquence à connaître : la route lit la session, elle n'est donc plus rendue
statiquement.

> **Une simulation d'agent ne compte que complète** (`estSimulationCorrigeeParAgent`,
> `rga-data.service.ts`) — même critère que la promotion au rattachement FranceConnect et que
> l'étape 3 de la migration. Un dossier créé par un Aller-vers ne porte que l'adresse : la
> compter fermait au demandeur le simulateur **et** son écran d'édition, et « Éligibilité
> manquante » le renvoyait au simulateur, qui le renvoyait à l'édition — impasse fermée en
> septembre 2026. Conséquence à ne pas défaire : le verrou « correction d'agent » et la
> fermeture du simulateur lisent le **même** prédicat, ils ne peuvent plus diverger.
>
> **Corollaire côté écran agent** : l'étape adresse ne verrouille l'adresse et la carte que si
> la simulation reprise porte déjà une **zone d'exposition** (`peutReprendreAdresseExistante`).
> Un dossier créé sans simulation a des coordonnées mais aucun bâtiment sélectionné :
> verrouillé, il condamnait l'agent à un « Zone d'exposition forte : NON » incorrigible, la
> carte verrouillée n'interrogeant plus la BDNB. Le prédicat reconnaît une sélection réelle à
> **deux marqueurs, dont un seul suffit** : une zone renseignée, ou un identifiant **RNB**. Le
> second couvre le cas « hors zone argileuse », où la zone vaut légitimement `null` — et il
> était indispensable, `SimulateurFormulaire` reconstruisant `initialValue` comme un littéral
> dont toutes les clés existent, fût-ce à `undefined` : tester la présence d'une clé est sans
> effet à cette frontière.

> **La seconde porte du même cycle est fermée aussi** : `updateSimulationDataAction` promeut
> désormais la correction dans `rgaSimulationData` dès qu'elle est **complète** et que le compte
> n'en a aucune (`champsPromotionSimulation`), au même critère que la promotion du rattachement
> FranceConnect. Sans elle, un agent qui complétait la simulation **après** le rattachement
> laissait `rgaSimulationData` nul : « Éligibilité manquante » côté demandeur alors que le
> simulateur lui est fermé, et un préremplissage DN lisant une colonne vide. La garde
> essentielle est qu'on **n'écrase jamais** une simulation que le demandeur a déjà faite : la
> résolution territoriale est USER-first, écraser déplacerait le dossier de territoire.

**La modification passe par l'écran des agents.** `SimulateurEdition` est partagé ; il reçoit
son enregistrement (`onSave`) et son `audience` (`agent` | `demandeur`) par le contexte, et
n'importe plus d'action du back-office. Deux wrappers le branchent : `SimulateurEditionAgent`
(écrit `rgaSimulationDataAgent`) et `SimulateurEditionDemandeur` (écrit `rgaSimulationData`,
via `enregistrerSimulationDemandeurAction`, dont le parcours vient de la **session** — aucun
identifiant n'entre par le client).

**Quatre verrous ferment l'édition**, portés par le prédicat pur `peutModifierSaSimulation`
(`core/domain/value-objects/edition-simulation.ts`) et revérifiés par l'action. Leurs trois
entrées sont assemblées en un point unique, `chargerEtatEditionSimulation`
(`core/services/etat-edition-simulation.service.ts`), pour que l'écran et l'action qui écrit
jugent sur exactement les mêmes faits :

| Verrou                                     | Motif                                                                                                                                 | Levée                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `rgaSimulationDataAgent` **complète**      | La version de l'agent prime à l'affichage (`getEffectiveRGAData`, AGENT-first) : éditer donnerait un écran sans effet visible         | Aucune               |
| `aRenduSaDecision(statutAmo)`              | L'AMO a statué à partir de ces données : les corriger seul déferait une décision professionnelle, et pouvait archiver par-dessus elle | Par le conseiller    |
| `estDossierChezLaDdt(eligibiliteDsStatus)` | Le formulaire déposé déclare ces données, et le préremplissage REST ne sait que créer (§2.7.1)                                        | À la décision rendue |
| `eligibiliteDossierExiste` (non tranché)   | Le formulaire DN est **commencé** : le préremplissage y a déjà reporté ces réponses et ne sait pas les mettre à jour                  | À la décision rendue |

L'ordre va du plus durable au plus transitoire : annoncer « vos informations redeviendront
modifiables » serait faux si un verrou définitif tient déjà derrière. `aRenduSaDecision` ne
couvre que les trois statuts **tranchés** — ni `EN_ATTENTE` (pas encore répondu), ni `SANS_AMO`
(autonomie, aucun AMO au dossier) —, ce qui la distingue de `isValidationFinale`.

> **Le quatrième verrou étend le troisième vers le bas** : le gel ne commençait qu'au **dépôt**,
> alors que le motif invoqué — « le préremplissage REST ne sait que créer » — mord dès la
> **création** du prérempli. Entre les deux s'ouvrait une fenêtre où le demandeur corrigeait sa
> simulation pendant que son brouillon DN gardait silencieusement les anciennes réponses
> (retour de recette, septembre 2026). Les deux verrous se lèvent au même endroit, à la
> décision de la DDT (`estDecisionDdtRendue`), sans quoi un `ACCEPTE` figerait la simulation
> pour tout le reste du parcours.
>
> D'où le champ `eligibiliteDossierExiste`, distinct du statut : un `eligibiliteDsStatus` nul
> vaut aussi bien « aucun formulaire » que « formulaire créé, pas encore transmis », deux états
> que ce verrou doit séparer. En pratique il ne mord que sur les parcours **en autonomie** :
> pour un dossier accompagné, `aRenduSaDecision` a déjà fermé l'édition à la validation de
> l'AMO, bien avant que le formulaire n'existe.
>
> Échappatoire conservée : « Ce lien ne fonctionne plus ? » (§7.6) retire le pointeur tant que
> rien n'est déposé — le verrou tombe alors, la simulation redevient corrigeable, et le
> prérempli recréé dans la foulée repart des bonnes valeurs.

Verrouillée, la page rend un **récapitulatif en lecture seule** (`SimulationRecap`) et dit
pourquoi (`MESSAGES_LECTURE_SEULE`). Les deux CTA qui y mènent (« Ma liste », carte 1) passent
de « Modifier » à « Voir » via `useLectureSeuleSimulation`, miroir client du même prédicat.

> **Un verrou ferme aussi l'arbitrage : il doit donc parler.** `useMigrateRGAToDB` refuse de
> proposer un choix sur une simulation verrouillée — le serveur le refuserait juste après. Mais
> il ne purge plus le cache local en silence : il expose `raisonVerrouillage`, `/mon-compte`
> affiche l'alerte correspondante, et c'est l'acquittement du demandeur
> (`abandonnerSimulationLocale`) qui jette la simulation refaite. Sans cela, poser un verrou
> revenait à transformer l'arbitrage en suppression muette — exactement l'écrasement silencieux
> qu'ADR-0036 interdit, retourné dans l'autre sens.

**Deux simulations divergentes se font arbitrer.** Au retour sur `/mon-compte`, quand le
cache local (`useRGAStore`, simulation faite avant connexion) diffère de celle du compte,
`useMigrateRGAToDB` n'écrase plus : il expose un conflit et `ChoixSimulationModal` fait
choisir. `comparerSimulations` signale les champs modifiés en bleu, et **en rouge le seul
qui fait échouer son critère** — celui qui coûte l'éligibilité. Le bandeau passe de `info` à
`warning` quand les deux verdicts divergent.

> **La demande d'aide catnat est désormais un champ à part entière** (`demandeCatnat`,
> critère `catnatEnCours` : l'aide n'est pas cumulable). Elle manquait à `SIMULATION_FIELDS`,
> si bien qu'une simulation qui ne changeait que là-dessus était déclarée « identique » — pas
> d'arbitrage, cache jeté, et un **basculement d'éligibilité** passé inaperçu. Elle est aussi
> rendue, côté agent, sur `InfoLogement` : la liste annotée et le compteur « X modifications »
> de `buildAgentEditInfo` dérivent de la même table et ne doivent pas diverger.

> **L'adresse est comparée au même titre** (`CHAMPS_COMPARES` = `CHAMP_ADRESSE` +
> `SIMULATION_FIELDS`), bien qu'elle ne porte aucun critère d'éligibilité : elle porte la
> commune, le département et l'EPCI, donc le conseiller responsable. Hors de la comparaison,
> un déménagement passait pour « simulations identiques », aucun arbitrage n'était proposé et
> la nouvelle adresse partait avec le cache local. Elle reste rendue en toutes lettres et non
> en badge (un badge DSFR est en capitales), avec une marque « modifiée » quand elle diffère.

> **La version retenue se voit** : contour bleu (`--border-active-blue-france`) **de 2 px**,
> icône de coche et mention « Version qui sera conservée ». Auparavant la sélection ne tenait
> qu'à la couleur d'un filet de 1 px, invisible en recette — d'autant que la pastille verte
> « version rattachée à votre compte » attire l'œil sur l'autre colonne. Les 2 px sont posés
> sur les **deux** cartes, seule la couleur change : n'épaissir que la carte retenue décalerait
> le contenu à chaque changement de choix. Le DSFR dessine ses propres cartes sélectionnables
> (radio riche) en 1 px — l'écart est assumé, c'est précisément ce qui ne se voyait pas.

> **L'écran d'édition ne réécrit plus le cache local.** `SimulateurEdition` ne monte
> `SimulateurFormulaire` qu'une fois le store préparé (verrou `isReady`) : React exécutant les
> effets enfant avant parent, le formulaire voyait `editMode = false` sur l'étape « resultat »
> héritée de la session et recommitait la simulation **d'avant** correction. Au retour sur
> `/mon-compte`, l'arbitrage proposait alors de revenir en arrière, présélectionné. Ceinture :
> le commit s'abstient aussi dès que le contexte porte un `onSave`, et
> `SimulateurEditionDemandeur` purge le cache dès que l'enregistrement est en base.

- « Version active » (et la fermeture sans choix) n'écrit **rien** : seul le cache local part.
- « Dernière version » passe par `enregistrerSimulationDemandeurAction`, donc par le verdict
  d'éligibilité et l'archivage de §2.11.
- Simulation verrouillée : aucun choix proposé, le cache local est abandonné.

**Les deux basculements d'éligibilité sont notifiés.** Toute correction émet
`simulation_enregistree` ; s'y ajoute `simulation_non_eligible` au 1er archivage et
`simulation_redevenue_eligible` au dé-archivage — jamais les deux, jamais sur un état stable.
Le second est né avec cette fonctionnalité : le demandeur pouvant désormais corriger sa
simulation, un dossier archivé peut redevenir éligible et être repris par un conseiller, ce que
`demandeur_cree` (déjà parti, et unique) ne pouvait pas annoncer. Détail des déclencheurs et des
attributs : [BREVO-LIFECYCLE §2](../emails/BREVO-LIFECYCLE.md).

> **Les corrections d'agent restent muettes côté Brevo.** `updateSimulationDataAction` archive et
> dé-archive sans émettre aucun évènement — angle mort antérieur, non traité ici.

> **La garde vit aussi côté serveur.** `migrateSimulationDataToDatabase` refuse d'écraser une
> simulation existante différente et renvoie `enregistree: false`, laissant le cache local
> alimenter l'arbitrage. Sans cela, `/embed-simulateur` — non gardé, puisque anonyme et
> partenaire — restait une porte d'entrée pour écraser un dossier.

### 2.13 Diagnostic : la demande de paiement est initiée par l'AMO mandataire financier — ADR-0044

Quand l'AMO est mandataire financier, la subvention de l'étape diagnostic lui est versée : elle
n'a plus à attendre que le demandeur crée le formulaire. Règle unique, partagée par les deux
espaces et les gardes serveur : `estFormulaireConfieAAmo(step, statutAmo, estMandataireFinancier)`
— étape dans `STEPS_FORMULAIRE_PAR_AMO` (le diagnostic seul aujourd'hui), validation
`logement_eligible`, mandat financier à `true`. Un mandat `null` vaut non-mandataire.

**Le dossier DN change de propriétaire.** Un prérempli appartient au compte DN qui ouvre son
lien : initié par l'AMO, il vit sur le compte de l'agent, et le demandeur ne peut pas l'ouvrir.
D'où `dossiers_demarches_simplifiees.initie_par` (`demandeur` | `amo`, migration `0052`), seul
moyen de savoir à qui proposer un lien DN. `estFormulaireGereParAmo` en tire l'affichage :

| Formulaire de l'étape              | AMO mandataire financier        | Sinon                              |
| ---------------------------------- | ------------------------------- | ---------------------------------- |
| aucun                              | géré par l'AMO                  | au demandeur                       |
| initié par l'AMO, non déposé       | géré par l'AMO                  | au demandeur (AMO détachée depuis) |
| initié par l'AMO, déposé           | géré par l'AMO                  | géré par l'AMO                     |
| initié par le demandeur, brouillon | géré par l'AMO (cf. ci-dessous) | au demandeur                       |
| initié par le demandeur, déposé    | au demandeur                    | au demandeur                       |

- **Côté demandeur**, « géré par l'AMO » retire le bouton de création et tout lien DN sur quatre
  surfaces — callout (`CalloutDiagnosticParAmo`), carte « 4. Diagnostic logement », « Ma liste »,
  secours « Ce lien ne fonctionne plus ? » — et sur les callouts de suivi (déposé, en
  instruction). La barrière est serveur : `createDiagnosticDossier` et
  `recreerFormulaireDemandeur` refusent, ce dernier **avant** de retirer le pointeur.
- **Côté AMO**, le détail dossier porte le bouton « Initier la demande de paiement du
  diagnostic » (`initierFormulaireDiagnosticAction`), puis le lien de reprise. Le lien prefill
  n'est remis qu'aux agents de l'entreprise rattachée.
- **Brouillon déjà commencé par le demandeur** : il ne lui est plus proposé, et l'AMO ne le
  reprend pas (il serait réclamé par le premier compte DN qui l'ouvre). Elle le retire par
  « Gérer → Réinitialiser le formulaire », puis initie le sien.

> **L'idempotence passe après la garde.** `createDiagnosticDossier` renvoie le lien d'un
> formulaire existant : sans vérifier d'abord qui appelle, le demandeur aurait reçu le lien
> prefill du brouillon de son AMO — et en serait devenu propriétaire en l'ouvrant.

La création trace `formulaire_initie_par_amo` (action système, auteur = l'agent) et émet
`demande_paiement_initiee_par_amo` vers Brevo, en plus du `dn_update` de création. Un second
clic rend le lien existant, sans nouvelle trace ni nouvel évènement.

**L'arrêt d'accompagnement se ferme après l'éligibilité.** Deux bornes s'ajoutent au gel de
§2.7.1, qui reste inchangé pendant l'éligibilité :

- **Demandeur** — `estArretDemandeurTropTard` : l'annulation n'existe que jusqu'à l'éligibilité,
  tant que rien n'est déposé. Au diagnostic, aux devis et aux factures, c'est trop tard.
  Auparavant, une éligibilité acceptée lui rouvrait l'arrêt pour tout le reste du parcours.
- **AMO** — `estArretGeleAuDiagnostic` : « Ne plus accompagner » est refusé à l'étape diagnostic,
  où elle porte la demande de paiement. Se détacher laisserait ce dossier DN sans suivi.

Ces bornes valent pour tous les dossiers, mandataire financier ou non. Cas résiduel : une
demande d'arrêt faite pendant l'éligibilité et restée sans réponse de l'AMO mandataire
(`demande_arret_at` posé) peut encore attendre quand le parcours atteint le diagnostic — l'AMO
ne peut alors que la refuser, le bandeau « Je donne ma réponse » n'étant pas gelé.

> **Préremplissage : simulation effective.** `createDiagnosticDossier` lit désormais
> `getEffectiveRGAData` (agent d'abord). Un dossier créé par un agent n'a pas de simulation
> demandeur : la commune manquait, donc le routage vers le bon groupe d'instructeurs.

---

## 3. Architecture de la synchronisation

### 3.1 Trois fonctions à responsabilités séparées

Fichier : `src/features/parcours/dossiers-ds/services/ds-sync.service.ts`.

```
syncDossierStatus(parcoursId, step, dsNumber)
    │
    ├── appelle l'API DS GraphQL (graphqlClient.getDossierStatus)
    ├── met à jour `dossiers_demarches_simplifiees.ds_status`
    └── NE TOUCHE PAS à `parcours.current_status`

recomputeParcoursStatus(parcoursId)
    │
    ├── lit `parcours.current_step`
    ├── lit le dossier de cette étape (si pas de dossier → no-op)
    ├── mappe `ds_status` → statut interne via `DS_TO_INTERNAL_STATUS`
    └── écrit `parcours.current_status` si différent

syncAllDossiers(parcoursId, dossiers)
    │
    ├── boucle `syncDossierStatus` sur chaque dossier
    └── appelle `recomputeParcoursStatus` une seule fois à la fin
```

**Règle d'usage** : tout appel à `syncDossierStatus` doit être suivi d'un `recomputeParcoursStatus` (manuel ou via `syncAllDossiers`). Sinon le parcours est désynchronisé.

### 3.2 Mapping DS → interne

Source : `src/features/parcours/dossiers-ds/domain/value-objects/ds-status.ts`.

| `ds_status`         | `current_status` (interne) |
| ------------------- | -------------------------- |
| `EN_CONSTRUCTION`   | `TODO`                     |
| `EN_INSTRUCTION`    | `EN_INSTRUCTION`           |
| `ACCEPTE`           | `VALIDE`                   |
| `REFUSE`            | `EN_INSTRUCTION`           |
| `CLASSE_SANS_SUITE` | `EN_INSTRUCTION`           |
| `NON_ACCESSIBLE`    | `TODO`                     |

Note : `REFUSE` repasse en `EN_INSTRUCTION` interne (et non `VALIDE`) — c'est volontaire, un dossier refusé n'avance pas l'étape.

Note : **l'état DN n'est jamais recopié tel quel.** L'API GraphQL nomme `sans_suite` ce que
`ds_status` nomme `classe_sans_suite` : `dsStatusFromEtatDn` (`ds-status.ts`) traduit, et un état
inconnu est refusé en erreur de synchro plutôt qu'écrit. Avant octobre 2026, la synchro castait
l'état brut ; Postgres refusait l'UPDATE, mais l'échec était avalé : le dossier restait figé à son
ancien état, sans `processed_at`, et chaque run comptait un faux changement et réémettait
`dn_update` vers Brevo. Un UPDATE refusé remonte désormais en erreur. `dn_probe_state`, lui,
garde le verdict **brut** de DN (`sans_suite`) ; `ds-anomaly.ts` compare après traduction et classe
une décision déjà reflétée en base « Décision synchronisée », plus en désynchronisation.

Les parcours archivés ou complétés, hors du CRON, ne sont pas rattrapés : sujet reporté, voir
[SUJETS-A-TRAITER](../SUJETS-A-TRAITER.md).

Note : **un prérempli non déposé n'est pas une erreur de sync** ([ADR-0026](../adr/0026-gel-reset-eligibilite-not-found.md)).
DN masque à l'API instructeur un dossier que l'usager n'a pas transmis : `getDossier` répond
`Dossier not found`. Quand le dossier local n'a **ni `last_sync_at` ni `submitted_at`**,
`syncDossierStatus` enregistre le verdict `not_found` dans `dn_probe_state` et retourne un
succès (`notObserved: true`) — aucune entrée `sync_run_entries.error`, aucun rouge dans le
diagnostic (état « Prérempli non déposé », severity `info`). L'erreur n'est conservée que pour
un dossier **déjà observé** qui disparaît, ou pour une vraie erreur technique. La classification
s'appuie sur `extensions.code` de la réponse GraphQL (`DsGraphQLError`), pas sur le libellé du
message.

Note : un `ds_status = null` (dossier créé non déposé) n'a pas d'entrée de mapping — `recomputeParcoursStatus` l'ignore et laisse `current_status` inchangé. `EN_CONSTRUCTION` (déposé) reste mappé en `TODO` interne : un dépôt en attente d'instruction n'avance pas encore l'étape côté parcours. Les dates `submitted_at` (passage en construction = dépôt), `instructed_at` (passage en instruction) et `processed_at` (décision DDT) sont écrites par la sync via le mapper de colonne Drizzle (`Date` typée — ne jamais interpoler un `Date` dans un `sql` brut, cela fait planter l'UPDATE). Voir [ADR-0009](../adr/0009-semantique-statut-ds-depose-vs-brouillon.md).

Note : `processed_at` est la **date de décision DDT**, sourcée du champ DS `dateTraitement` (et non d'un `new Date()` au moment où la sync détecte l'état). Elle est renseignée pour **tout état final** : `ACCEPTE`, `REFUSE` et `CLASSE_SANS_SUITE` (auparavant elle n'était écrite que sur `ACCEPTE`). Comme les autres dates, elle est immuable (écrite via spread conditionnel, jamais écrasée par `null`). Côté UI, `processed_at` alimente la timeline des dossiers (`DossierTimeline`) avec le libellé « Validé le … » (accepté) ou « Refusé le … » (refusé / classé sans suite).

### 3.3 Déclencheurs de sync

| Déclencheur                                                         | Service appelé                                           | Périmètre                         |
| ------------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------- |
| **CRON GitHub Actions** (3 fois par jour : 06:15, 13:15, 16:15 UTC) | `runSyncBatch("cron")`                                   | Tous les parcours actifs          |
| **Super-admin** (bouton « Lancer maintenant »)                      | `runSyncBatch("manual")`                                 | Idem CRON                         |
| **UI demandeur** (au refresh, manuel, ou navigation)                | `syncUserDossierStatus(step)` ou `syncAllUserDossiers()` | Le parcours du demandeur connecté |

Tous appellent `recomputeParcoursStatus` après la phase de sync — soit en interne (`syncAllDossiers`, `runSyncBatch`), soit en explicite (`syncUserDossierStatus`). Tous appellent ensuite `moveToNextStep` : le CRON (et le manuel) dans `runSyncBatch`, l'UI demandeur dans `syncUserDossierStatus` / `syncAllUserDossiers`. `moveToNextStep` est idempotent et no-op si l'étape courante n'est pas `valide` (voir §6.1).

### 3.4 Affichage des dates clés (timeline) côté demandeur et agent

Les dates `created_at` (brouillon créé), `submitted_at` (déposé), `instructed_at` (en
instruction) et `processed_at` (validé / refusé) d'un dossier DS sont rendues par le
composant partagé `DossierTimeline`
(`src/features/parcours/dossiers-ds/components/DossierTimeline.tsx`), qui n'affiche que les
jalons franchis (date présente) :

- **Côté demandeur** : dans « Ma liste » (`MaListe`), sous l'item de l'éligibilité, et dans le
  callout du diagnostic géré par l'AMO (`CalloutDiagnosticParAmo`, §2.13).
- **Côté agent** (`ParcoursDemandeur`, page détail dossier) : sous chaque étape DS du
  « Parcours du demandeur ». Les dates par étape sont assemblées dans
  `getDossierDetail` (`dossiersTimeline`).

Le **numéro du dossier DN** (`NumeroDossierDn`) suit le même découpage : sous la carte de chaque
étape côté demandeur, sous chaque étape DS du « Parcours du demandeur » côté agent
(`getDossierDetail`, `numerosDn`). Il s'affiche dès qu'un pointeur existe, déposé ou non : c'est
ce numéro qui sert à rattacher ou réinitialiser un formulaire (ADR-0027). Il n'est pas cliquable :
l'URL instructeur refuse un agent AMO ou Aller-vers, l'URL usager ne s'ouvre que pour le
propriétaire du dossier, et le lien prefill rend propriétaire celui qui l'ouvre (ADR-0044).

### 3.5 Backfill de processed_at (one-shot après le changement de sémantique)

Le passage de `processed_at` à « date de décision DS, tout état final » (§3.2) ne se voit
**immédiatement** que sur les dossiers re-synchronisés. La sync (CRON ou bouton « Lancer
maintenant ») rattrape les **parcours actifs** (elle réécrit les dates même à statut
inchangé). Elle ne repasse en revanche **jamais** sur :

- les parcours **complétés / archivés** (exclus de `findActiveForSync`) — leur `processed_at`
  garde l'ancienne date de détection ;
- les dossiers **REFUSE / CLASSE_SANS_SUITE** historiques — jamais datés (restés `null`).

Pour ces cas, lancer le script de backfill (lecture DS de `dateTraitement`, écriture
`processed_at` uniquement si null ou divergent). Dry-run par défaut :

```bash
pnpm ds:backfill-processed-at                      # dry-run, anonymisé, tous les dossiers finaux
pnpm ds:backfill-processed-at --apply              # écrit en base
pnpm ds:backfill-processed-at --parcours-id=<uuid> --apply
pnpm ds:backfill-processed-at --no-anonymize       # numéros DS en clair (debug ciblé)
```

Les numéros DS des logs sont **anonymisés par défaut** (hash, sel aléatoire par run), important
sur une copie de prod ; `--no-anonymize` les affiche en clair. Le script ne logge ni nom, ni
email, ni identifiant de parcours.

Verdicts : `FILL` (null → date DS), `CORRECT` (date locale ≠ DS → réécrit), `OK` (no-op),
`NO_DATE` (DS répond sans `dateTraitement` : non traité, ignoré), `GONE` (DS « not found » :
dossier purgé/supprimé, ignoré — pas une erreur), `ERREUR` (sondage DS échoué :
unauthorized/réseau, ignoré). Script : `scripts/ops/ds/backfill-processed-at.ts`.

**Ordre de déploiement recommandé** : déployer → « Lancer une synchro maintenant » (couvre
les actifs) → `pnpm ds:backfill-processed-at` en dry-run pour mesurer le reste, puis
`--apply`.

---

## 4. CRON et historique

### 4.1 Périmètre du run

Service : `src/features/parcours/dossiers-ds/services/parcours-sync-batch.service.ts`.

`runSyncBatch(triggeredBy)` :

1. **Verrou** : check `findPendingRun()`. Si run en cours < 30 min → return `{ skipped: true }`. Si zombie ≥ 30 min → finalise en `ERROR` puis continue. Voir §6.8.
2. Crée une ligne `sync_runs` (status null = pending tant que `finished_at` est null).
3. Récupère tous les parcours actifs via `parcoursRepo.findActiveForSync()` (`archived_at IS NULL AND completed_at IS NULL`).
4. Pour chaque parcours, dans un `try/catch` indépendant :
   a. Lit l'état initial (`stepBefore`, `statusBefore`).
   b. Synchronise tous ses dossiers (`syncDossierStatus` × N) — collecte les `ds_status_changes`. Complète le lien FPA de chaque dossier lu s'il est vide (§ 2.6.1, best-effort, hors erreurs du run). Pour l'éligibilité, reporte le suivi Chorus (§ 2.6.4, best-effort) et reprend un mandat financier encore inconnu (§ 2.6, best-effort). Après le dossier d'éligibilité, lance le contrôle de l'avis d'imposition s'il est dû (§ 2.6.3, best-effort : un échec est tracé en `avis-impot: …`).
   c. Appelle `recomputeParcoursStatus` une fois.
   d. Si `current_status === VALIDE`, que la synchro du dossier de l'étape courante n'a **pas échoué** (une étape sans dossier numéroté n'est pas un échec) et que l'étape n'a pas changé pendant la synchro, appelle `moveToNextStep` qui :
   - avance à l'étape suivante si non finale ;
   - sinon (étape `factures`) appelle `markAsCompleted` (set `completed_at`).
     e. Si quelque chose a changé (changement DS, status, étape, ou erreur) ou s'il y a un bilan d'annotations DN (contrôle de l'avis lancé, lien FPA complété ou en échec, valeur Chorus reportée ou en échec), écrit une `sync_run_entries`.
     f. `sleep(150ms)` pour ne pas saturer l'API DS.
5. Finalise le run : `finished_at = NOW()`, totaux, status final (`success` / `partial` / `error` / pas d'erreur).

### 4.2 Tables d'historique

**`sync_runs`** — un enregistrement par run.

| Colonne                  | Type                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                     | uuid                                                                                                                                                                                                                     |
| `started_at`             | timestamp                                                                                                                                                                                                                |
| `finished_at`            | timestamp (null = en cours)                                                                                                                                                                                              |
| `status`                 | `success` \| `partial` \| `error` \| `null`                                                                                                                                                                              |
| `triggered_by`           | `cron` \| `manual`                                                                                                                                                                                                       |
| `total_parcours_scanned` | int                                                                                                                                                                                                                      |
| `total_parcours_updated` | int                                                                                                                                                                                                                      |
| `total_errors`           | int                                                                                                                                                                                                                      |
| `error_summary`          | text (20 premières erreurs concat)                                                                                                                                                                                       |
| `bilan_annotations_dn`   | jsonb : compteurs du contrôle (issues, verdicts, annotations écrites, adresses non géocodées, zones d'aléa relevées par la parcelle ou en attente), du lien FPA et du suivi Chorus (§ 5) ; null pour les runs antérieurs |

**`sync_run_entries`** — une entrée par parcours **modifié**, en erreur, dont l'avis d'imposition a été **contrôlé**, dont un lien FPA a été complété (ou a échoué) ou dont une valeur Chorus a été reportée (ou a échoué) durant un run. Les autres parcours ne génèrent **pas** d'entrée pour ne pas alourdir la table.

| Colonne             | Type                                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                | uuid                                                                                                                                          |
| `sync_run_id`       | FK → sync_runs (cascade)                                                                                                                      |
| `parcours_id`       | FK → parcours_prevention (cascade)                                                                                                            |
| `step_before`       | step enum (nullable)                                                                                                                          |
| `step_after`        | step enum (nullable)                                                                                                                          |
| `status_before`     | status enum (nullable)                                                                                                                        |
| `status_after`      | status enum (nullable)                                                                                                                        |
| `ds_status_changes` | jsonb : `[{ step, oldDsStatus, newDsStatus }]`                                                                                                |
| `step_advanced`     | boolean                                                                                                                                       |
| `error`             | text (nullable)                                                                                                                               |
| `annotations_dn`    | jsonb : `{ issue, annotationsEcrites, echecLienFpa?, adresseNonGeocodee?, zoneAleaEnAttente?, chorusReporte?, echecChorus? }`, noms seulement |
| `created_at`        | timestamp                                                                                                                                     |

### 4.3 Configuration GitHub Actions

Workflow : [`.github/workflows/cron-sync-parcours.yml`](../../.github/workflows/cron-sync-parcours.yml).

**Cadence** : 3 créneaux par jour, en UTC :

| Cron UTC      | Heure FR hiver | Heure FR été | Intention      |
| ------------- | -------------- | ------------ | -------------- |
| `15 6 * * *`  | 07:15          | 08:15        | tôt le matin   |
| `15 13 * * *` | 14:15          | 15:15        | après déjeuner |
| `15 16 * * *` | 17:15          | 18:15        | fin de journée |

GitHub Actions cron est en **UTC sans support timezone**, donc les heures locales FR dérivent de ±1 h selon le passage été/hiver. Les heures UTC ont été choisies pour rester dans des fenêtres acceptables toute l'année. Décalage de 15 min après l'heure pile pour éviter les pics de charge GitHub Actions.

**Stratégie matrix** : un seul workflow lance deux jobs en parallèle (`staging` et `production`) via `strategy.matrix.environment`. `fail-fast: false` → un échec sur staging n'empêche pas prod (et inversement).

**GitHub Environments** : la séparation des secrets entre staging et prod se fait via **GitHub Environments**. Setup côté GitHub (admin du repo) :

1. Settings → Environments → créer `staging` et `production`.
2. Pour chaque environment :
   - **Secret** `CRON_SECRET` (≥ 32 caractères, identique côté Scalingo).
   - **Variable** `APP_URL` (URL publique de l'app correspondante).
3. Le workflow référence `${{ secrets.CRON_SECRET }}` et `${{ vars.APP_URL }}` qui se résolvent automatiquement selon `environment: ${{ matrix.environment }}`.

**Côté Scalingo (chaque app)** : ajouter la variable d'env `CRON_SECRET` (validée par Zod dans `env.config.ts`, ≥ 32 caractères). Pas besoin d'`APP_URL` côté Scalingo — c'est le destinataire du curl, configuré côté GitHub uniquement.

**Déclenchement manuel** : Actions → CRON sync parcours → "Run workflow", en choisissant l'environnement (`staging` par défaut, `production` ou `les-deux`) : tester un secret sur staging ne lance plus de synchro en production. Le bouton « Lancer une synchro maintenant » de `/administration/synchronisations` reste disponible dans chaque app.

**Concurrence** : `concurrency.cancel-in-progress: false` → si un run est déjà en cours, le suivant attend. De toute façon le verrou applicatif (§6.8) renvoie `{ skipped: true }` côté serveur si nécessaire.

**Pourquoi 3 créneaux fixes plutôt qu'une cadence régulière ?** On vise les moments où le demandeur est susceptible d'utiliser l'app (matin, après déjeuner, fin de journée). Trois passages couvrent ces fenêtres sans surcharger l'API DS. Le bouton « Lancer maintenant » côté super-admin reste disponible pour les cas urgents.

### 4.4 Endpoint HTTP

Route : `src/app/api/cron/sync-parcours/route.ts`.

- Method : `POST` uniquement.
- Auth : `Authorization: Bearer $CRON_SECRET`. Sinon 401.
- Réponse : `202` immédiat (`{ success, accepted, message }`), sans attendre le run : le proxy
  Scalingo coupe une requête vers 55 s. Le run se poursuit via `after()` ; son bilan (ou un run
  ignoré par le verrou) part dans les logs serveur et se lit sur `/administration/synchronisations`.
- `maxDuration = 300` (5 min).

---

## 5. Vue super-admin

URL : `/administration/synchronisations` (réservée `SUPER_ADMINISTRATEUR`).

- **Liste** : table paginée des runs (date, durée, badge statut, trigger, totaux), bouton « Lancer une synchro maintenant ».
- **Détail** (`/administration/synchronisations/[id]`) : table des `sync_run_entries` avec demandeur, transitions step/status, changements DS, étape avancée, annotations DN, erreur.

**Bilan des annotations DN** (§ 2.6.3). La liste porte une colonne « Annotations DN »
(« 4 contrôlés · 3 mis à jour · 2 liens FPA complétés »), le détail un encart de synthèse et une
colonne de badges (annotations écrites, « À jour », « Échec », « Échec du lien FPA », « Adresse non
géocodée », « Zone d'aléa en attente »). L'encart compte aussi les zones d'aléa **relevées par la
parcelle** au-dessus du point et celles **en attente** faute de cadastre (ADR-0057) ; la première
n'est comptée qu'au niveau du run, comme le verdict, jamais sur la ligne d'un parcours. Un lien FPA
complété sans contrôle de l'avis laisse l'issue à `null` : il n'est pas compté comme un contrôle.
Le suivi Chorus (§ 2.6.4) s'y ajoute : une ligne « Suivi Chorus » (dossiers lus ; par valeur, reportés / inchangés / absents de DN ; échecs) et des badges « Chorus : tiers fournisseur / N° d'EJ / montant » par parcours dont une valeur a changé. Trois règles :

- **Des actions, jamais des valeurs.** Une ligne ne garde que l'issue et les **noms** des
  annotations écrites ; ni montant, ni tranche, ni taux, ni verdict.
- **Le verdict n'est compté qu'au niveau du run**, agrégé et non nominatif : il dit d'un coup
  d'œil si le 2D-Doc est lu, sans rattacher un verdict à un demandeur nommé.
- **Un contrôle lancé a sa ligne, même s'il n'a rien écrit** (« À jour ») : c'est ce qui montre
  ce qui a tourné. Le volume reste borné, le contrôle ne tournant que si les champs ont bougé.

Server actions : `src/features/backoffice/administration/synchronisations/actions/sync-runs.actions.ts`.

| Action                    | Rôle requis          | Effet                                |
| ------------------------- | -------------------- | ------------------------------------ |
| `listSyncRunsAction`      | SUPER_ADMINISTRATEUR | Liste paginée                        |
| `getSyncRunDetailAction`  | SUPER_ADMINISTRATEUR | Détail d'un run avec entries jointes |
| `triggerManualSyncAction` | SUPER_ADMINISTRATEUR | Lance `runSyncBatch("manual")`       |

---

## 6. Décisions architecturales et leur justification

### 6.1 Auto-progression automatique (CRON + sync UI demandeur)

**Décision** : quand `current_status` devient `VALIDE` après recompute, on appelle `moveToNextStep` automatiquement, **dans le CRON comme dans la sync UI demandeur** (`syncUserDossierStatus` / `syncAllUserDossiers`). Pas de bouton de confirmation côté demandeur. `moveToNextStep` est idempotent et no-op (aucune écriture) si l'étape courante n'est pas `valide`, donc l'appeler systématiquement après recompute est sans risque.

**Exception : pas de progression sur une étape que DN n'a pas confirmée.** Si la relecture du
dossier de l'étape courante échoue (API DN, UPDATE refusé), le `VALIDE` lu en base peut être
périmé — un dossier accepté puis classé sans suite côté DN, par exemple. Le CRON, `syncUserDossierStatus`
et `syncAllUserDossiers` n'appellent alors pas `moveToNextStep` : avancer sur la dernière étape
marquerait le parcours complété et le sortirait du CRON pour de bon. Un échec sur un dossier
d'étape **passée** ne bloque rien, pas plus qu'une étape sans dossier numéroté (`choix_amo`),
qui n'a rien à relire. Même retenue si l'étape a changé pendant la synchro (progression concurrente
du CRON et du demandeur) : la nouvelle étape n'a pas été relue. Côté demandeur, `syncAllDossiers` nomme les étapes en échec au
lieu de renvoyer un succès muet, et `ParcoursProvider` ne date plus `lastSync` sur une synchro
partielle.

**Justification** : à l'origine, il fallait une action utilisateur (visite + clic) pour propager ; si personne ne se connectait, le parcours restait figé indéfiniment, même après acceptation DS. Le CRON a résolu ce cas. Mais tant que la sync UI ne faisait que `recomputeParcoursStatus` (sans `moveToNextStep`), un demandeur **connecté** qui voyait son éligibilité acceptée restait coincé sur `eligibilite/valide` jusqu'au prochain run CRON (jusqu'à plusieurs heures), au lieu de passer immédiatement à `diagnostic/todo`. C'était le symptôme QA (« validé mais pas passé à l'étape suivante »). En appelant `moveToNextStep` aussi côté UI, le parcours avance dès que le demandeur rafraîchit/navigue, et le CRON reste le filet pour les parcours dont personne ne se connecte.

**Alternatives écartées** :

- Garder le bouton manuel : ajoute une étape inutile pour le demandeur, et ne résout pas le cas où il ne se connecte plus.
- Notification email + bouton : possible mais hors scope, la sync silencieuse fait le job.
- Laisser la progression au seul CRON : laisse un demandeur connecté attendre le prochain run sans raison (symptôme QA ci-dessus).

### 6.2 Découplage `syncDossierStatus` / `recomputeParcoursStatus`

**Décision** : `syncDossierStatus` ne touche QUE la table dossiers. `recomputeParcoursStatus` est une fonction séparée qui recalcule le `current_status` à partir du dossier de `current_step`.

**Justification** : avant le refactor, `syncDossierStatus` mettait à jour `parcours.current_status` à chaque appel, sur la base du dossier passé en paramètre. Quand on syncait plusieurs dossiers en boucle (cas du CRON et de `syncAllUserDossiers`), le dernier dossier itéré écrasait les précédents → `current_status` non déterministe.

**Effet de bord positif** : `current_status` ne reflète plus que le dossier de l'étape courante. Les dossiers d'étapes passées restent en sync DS pour l'historique, mais ne polluent plus l'état du parcours.

**Effet de bord à connaître** : si un dossier d'étape passée a un revirement de statut DS (rare), il n'impacte plus `current_status`. C'est cohérent : l'étape est passée, on ne veut pas y revenir automatiquement.

### 6.3 Sync de tous les dossiers, pas seulement celui de current_step

**Décision** : le CRON appelle `syncDossierStatus` sur **tous** les dossiers du parcours, pas seulement celui de `current_step`.

**Justification** : la sync DS sert aussi de mécanisme de rattrapage. Un dossier d'étape passée peut avoir évolué côté DS sans qu'on l'ait capté à temps. On veut que l'historique en BDD reflète l'état DS courant. La séparation avec `recomputeParcoursStatus` (§6.2) garantit que ces syncs n'impactent pas l'état du parcours.

### 6.4 Pas de tables d'historique pour les parcours non-modifiés

**Décision** : `sync_run_entries` n'est écrit que si quelque chose a changé pour le parcours (changement DS, transition d'étape ou de status, ou erreur), ou s'il porte un bilan d'annotations DN (§4.1). Les parcours scannés sans rien de tout cela ne génèrent pas d'entrée.

**Justification** : volume. Avec un CRON 3×/jour sur N parcours actifs, on évite N×3 entrées par jour vides. La table `sync_runs` (qui agrège les totaux) suffit pour le monitoring. Le détail n'est utile qu'en cas de changement.

### 6.5 GitHub Actions + endpoint HTTP, pas de worker dédié

**Décision** : workflow GitHub Actions (cron natif) qui appelle un endpoint HTTP de Next.js, pas de process worker côté Scalingo. Cadence : 3 fois par jour à des créneaux choisis (matin, après déjeuner, fin de journée). Voir §4.3.

**Justification** :

- Pas de dépendance Scalingo ajoutée (pas d'addon Scheduler à activer).
- Logs natifs visibles dans l'UI GitHub (Actions → CRON sync parcours), notifications email natives sur échec.
- "Run workflow" manuel disponible depuis l'UI GitHub.
- Pattern indépendant de l'hébergeur : si on quitte Scalingo, le CRON suit.
- La logique applicative reste dans Next.js, mêmes connexions DB, mêmes env vars.
- Testable manuellement avec un simple `curl`.

**Alternatives écartées** :

- **Scalingo Scheduler** : valable, donne une meilleure précision de timing (cron Linux standard vs jusqu'à 15 min de retard côté GitHub Actions). Écarté car avec 3 créneaux espacés de plusieurs heures, un retard de quelques minutes est sans effet, et la visibilité GitHub est préférée.
- `node-cron` dans le process Next.js : ne survit pas aux redémarrages, multiple instances → multiple runs simultanés.
- Process Procfile dédié : nécessite un dyno supplémentaire, complique le déploiement.

**Trade-off cadence / précision** :

- GitHub Actions cron a un retard documenté pouvant aller jusqu'à 15 min (parfois plus en heures de pointe). Sur une cadence courte (15 min) ça devient problématique. Sur 3 créneaux espacés de plusieurs heures, c'est négligeable.
- Si la latence d'acceptation DS → progression devient un point de douleur produit, soit on augmente la cadence (`*/4 * * *` = 4 h), soit on rebascule sur Scalingo Scheduler.

**Multi-environnements** : le workflow utilise une **strategy matrix [staging, production]** sur les **GitHub Environments** pour scoper les secrets (`CRON_SECRET`, `APP_URL`) par env. Voir §4.3.

### 6.6 Auth par secret partagé sur l'endpoint CRON

**Décision** : `Authorization: Bearer $CRON_SECRET`, validé dans `env.config.ts` avec `min(32)`.

**Justification** : l'endpoint déclenche du travail backend coûteux (boucle sur tous les parcours, appels API DS). Sans auth, exposé à de l'abus. Pattern identique à `BREVO_WEBHOOK_SECRET`. Pas de données sensibles exfiltrables, mais protection contre déni de service / pollution de l'historique.

### 6.7 Complétion automatique sur `factures/valide`

**Décision** : `moveToNextStep` détecte `isParcoursComplete(state)` (= `step === FACTURES && status === VALIDE`) et appelle `parcoursRepo.markAsCompleted(id)` qui set `completed_at`. Le CRON appelle `moveToNextStep` quand `current_status === VALIDE`, peu importe l'étape, sauf si la synchro du dossier de l'étape a échoué ou si l'étape a changé pendant la synchro (§6.1).

Côté repository, `markAsCompleted` est **idempotent** : le SQL est `UPDATE ... WHERE completed_at IS NULL`, donc un appel sur un parcours déjà complété est un no-op (le timestamp d'origine est préservé).

**Justification** : sans ça, les parcours arrivés à `factures/valide` restaient indéfiniment dans `findActiveForSync()` (qui filtre `completed_at IS NULL`). Le CRON balayait ces parcours à chaque run pour rien (appels DS inutiles, entries potentiellement dupliquées si le statut DS bougeait encore). Avec `markAsCompleted`, ils sortent du périmètre dès le run qui les fait passer à `valide`.

**Effet sur l'historique** : la `sync_run_entries` du run qui complète le parcours montre `stepBefore = stepAfter = factures`, `statusBefore = en_instruction`, `statusAfter = valide`, `step_advanced = false`. La complétion n'a pas de flag explicite — elle se déduit du `stepAfter = factures` + `statusAfter = valide`. Suffisant pour le MVP, on pourra ajouter un champ `parcours_completed: bool` plus tard si nécessaire.

### 6.8 Verrou anti-runs concurrents

**Décision** : avant de créer un nouveau run, `runSyncBatch` vérifie qu'aucun run n'est en cours (`findPendingRun()` = ligne `sync_runs` sans `finished_at`).

- Si un run est en cours **et** démarré il y a < 30 min → on **skip** : le résultat retourné est `{ skipped: true, reason, existingRunId }`. L'écran super-admin affiche « Une synchronisation est déjà en cours » ; l'endpoint CRON, qui a déjà répondu `202`, ne fait que le journaliser.
- Si un run est en cours **et** démarré il y a ≥ 30 min → considéré comme **zombie** : on le finalise en `ERROR` avec `errorSummary = "Run zombie auto-expiré..."`, puis on lance un nouveau run normalement. Le système est ainsi self-healing après crash / timeout.

Le seuil de 30 min est volontairement généreux par rapport au `maxDuration = 5 min` de la route HTTP CRON. Constante : `STALE_RUN_THRESHOLD_MS` dans `parcours-sync-batch.service.ts`.

**Justification** : un super-admin peut cliquer « Lancer maintenant » pendant qu'un run scheduled tourne (ou inversement) → deux `runSyncBatch` parallèles écriraient des entries dupliquées et doubleraient les appels DS. Le verrou est implémenté en applicatif (pas un advisory lock Postgres) car il suffit largement pour la fréquence et la volumétrie attendues.

**Type retourné** : `SyncRunResult` est un union discriminé :

```ts
type SyncRunResult =
  { skipped: false; runId; status; totalScanned; totalUpdated; totalErrors } | { skipped: true; reason; existingRunId };
```

### 6.9 Sleep 150 ms entre parcours

**Décision** : `await sleep(150)` entre chaque parcours dans `runSyncBatch`.

**Justification** : l'API DS GraphQL n'a pas de rate limit documenté précisément, mais on évite de la marteler et d'en faire des pics de charge. Le prix est une durée de run : 150 ms × 1 000 parcours = 2 min 30 d'attente, hors appels DS. Le run tournant après la réponse HTTP (`after()`, §4.4), la borne qui compte est le seuil de 30 min du verrou (§6.8) : au-delà, un run encore en cours passe pour zombie et un second peut démarrer à côté. Les attentes seules l'atteignent vers 12 000 parcours, bien plus tôt avec les appels DS. À ajuster, délai ou seuil, si la volumétrie grandit.

### 6.10 Non-décisions / dette technique connue

- **Pas de purge automatique de l'historique** : `sync_runs` et `sync_run_entries` grossissent indéfiniment. Prévoir un CRON de purge (>90 jours par exemple) en complément.
- **Rattrapage des dossiers classés sans suite hors CRON** : voir [SUJETS-A-TRAITER](../SUJETS-A-TRAITER.md).
- **Pas de flag explicite « parcours complété » dans `sync_run_entries`** : la complétion se déduit de `stepAfter = factures && statusAfter = valide`. À ajouter si on veut filtrer/agréger sur ce critère dans la vue admin.

---

## 7. Prérequis et pièges DS (préremplissage, publication, permissions)

Diagnostiqués en juin 2026 sur des parcours bloqués en éligibilité. Comportements DS à
connaître et prérequis opérationnels — à vérifier avant (ou en plus) de soupçonner le
code.

### 7.1 Le lien de préremplissage : réutilisable pour un brouillon, mort après dépôt

L'URL `ds_url` (`/commencer/<uuid>?prefill_token=...`) est **réutilisable tant que le
dossier est un brouillon non déposé** : DS affiche « Vous avez un dossier prérempli →
Poursuivre ». Le `prefill_token` n'est pas à usage unique. **Mais une fois le dossier
DÉPOSÉ, ce lien ne pointe plus vers le dossier → 404** (bug QA de juin 2026).

Comme DS renvoie `ds_status = en_construction` aussi bien pour un brouillon que pour un
dossier déposé en attente d'instruction, le statut **ne suffit pas** à choisir l'URL de
reprise. `buildDemarcheUrl` (`ds-url.utils.ts`) bascule donc sur le signal **`submitted_at`**
(date de dépôt) : brouillon (`submitted_at` absent) → lien prefill ; déposé → URL stable
`/dossiers/<n>/demande`. Voir [ADR-0012](../adr/0012-url-reprise-dossier-basee-sur-depot.md).

### 7.2 Une démarche non publiée (brouillon/test) bloque le dépôt

Une démarche en état `brouillon` (GraphQL `demarche.state`) affiche côté usager
« Démarche en test, réservée à l'administration… pour déposer, obtenez le lien
public ». Le demandeur peut **ouvrir/poursuivre** son brouillon mais **ne peut pas
déposer** → le dossier reste `en_construction` → le parcours ne progresse jamais
(symptôme : « validé mais jamais retrouvé / bloqué à l'étape »). Prérequis : la
démarche doit être **publiée**. Détection : `pnpm ds:check-permissions` affiche
`[non publiée]` pour ces démarches.

### 7.3 Le token doit être instructeur de chaque démarche

Cf. [ADR-0011](../adr/0011-instance-unique-ds-et-permissions-token.md). Si le token
GraphQL n'est pas instructeur d'une démarche, `getDossier` reçoit `unauthorized` →
la sync de cette étape échoue. Depuis juin 2026 cette erreur est **tracée**
(`sync_run_entries.error`) au lieu d'être avalée en faux « RAS » (voir §3.1).
Détection préventive : `pnpm ds:check-permissions` (statut `UNAUTHORIZED`).

### 7.4 Remédiation : reset d'un dossier d'éligibilité non synchronisable

> Guide simplifié dédié (cas, sous-cas, scripts, playbook) :
> [SYNC-ERREURS-ET-REMEDIATION.md](SYNC-ERREURS-ET-REMEDIATION.md).

> **GELÉ depuis le 2026-08-24 ([ADR-0026](../adr/0026-gel-reset-eligibilite-not-found.md))** :
> un prérempli non déposé est **invisible de l'API instructeur** et répond `Dossier not found`
> comme un dossier purgé — le verdict « disparu » n'est donc pas concluant et le reset a
> supprimé des pointeurs vivants. `--apply` refuse de s'exécuter ; réparer par **relink**
> (`pnpm fix:relink-eligibilite`). Section conservée pour comprendre l'outil, pas pour l'appliquer.

Quand le lien DS n'a jamais été fait correctement (token non instructeur, démarche non
publiée, dossier introuvable), le dossier d'éligibilité est « fantôme » : jamais
déposable, jamais synchronisable. Le parcours reste bloqué en `eligibilite/todo` et
apparaît en **SYNC EN ERREUR** sur `administration/diagnostics` (cf. §7.2/7.3).

Remédiation : **supprimer la ligne `dossiers_demarches_simplifiees` de l'étape
éligibilité**, en laissant le parcours en `eligibilite/todo` (état « l'AMO vient de
valider »). Côté espace demandeur, `getDossierByStep` renvoie alors `null` → le CTA
« Remplir le formulaire d'éligibilité » réapparaît et `createEligibiliteDossier`
génère un **nouveau lien prefill** (« commencer »), et non « reprendre » le dossier
cassé (cf. `buildDemarcheUrl`, bascule sur `submitted_at`, §7.1). La validation AMO
(`LOGEMENT_ELIGIBLE`) n'est pas touchée.

Script : `pnpm fix:eligibilite-sync-error` (dry-run par défaut, `--apply` pour
exécuter, `--parcours-id=<uuid>` pour cibler). **Auto-vérifiant côté DN** : avant toute
suppression, le script interroge DN (lecture seule) pour chaque candidat et ne supprime
**que** les dossiers confirmés disparus. La validation AMO et l'historique
`sync_run_entries` sont **conservés**. Verdicts :

- **GONE** (DN « Dossier not found » ou dossier inexistant) → pointeur mort → **reset**
  (suppression → nouveau lien « commencer »).
- **EXISTS** (le dossier existe encore côté DN : en construction / en instruction / traité)
  → **jamais supprimé** (vraie donnée) ; la prochaine sync réussie rattrapera le parcours.
- **PROBE_ERREUR** (erreur DN ≠ « not found », ex. unauthorized) → laissé (incertitude).
- **SANS_DOSSIER** (pas de dossier local) → rien à faire.

Pourquoi la vérification DN et pas l'heuristique `submitted_at` : un `submitted_at`
renseigné ne garantit pas que le dossier existe encore (DN **purge les dossiers en
construction jamais transmis** → « Dossier not found » sur un dossier pourtant déposé).
Seul l'appel DN distingue un pointeur mort d'un vrai dossier vivant en instruction.

Sonde DN autonome (même cross-check, sans rien supprimer) :
`pnpm ds:probe-dossiers --from-sync-errors` (ou `--numbers=…`) — classe la réponse réelle
de DN (`SUPPRIME_OU_INTROUVABLE`, `DEPOSE_NON_INSTRUIT`, `EN_INSTRUCTION`, `TRAITE`,
`INEXISTANT`). Utile pour auditer avant le reset.

Le diagnostic distingue trois états quand la synchro échoue (détection en base via
`dn_probe_state`, sans appel DN) : **« Anomalie de synchro »** (`SYNC_ANOMALIE` — vrai
pépin technique), **« Dossier déposé disparu »** (`DOSSIER_DEPOSE_DISPARU` — dépôt confirmé
puis disparu, rare) et **« Dossier DN non créé »** (`DOSSIER_DN_NON_CREE` — le demandeur
n'a rien finalisé côté DN, fréquent et souvent normal).

> Erreur obsolète auto-résolue : le diagnostic ne compte une `sync_run_entries.error`
> que si elle concerne encore le dossier courant (dossier présent, erreur postérieure à
> sa création, aucune sync réussie depuis). Après reset (dossier supprimé) ou resync
> réussie, le parcours **quitte** l'état sync-erreur au prochain chargement. L'historique
> `sync_run_entries` reste conservé.

### 7.5 Pièces justificatives à prévoir : source DN dynamique (+ modèles)

La liste des pièces justificatives « à prévoir pour la prochaine étape » (affichée sur le
détail dossier AMO **et sur les cartes d'étapes à venir du parcours demandeur**,
`/mon-compte`) n'est plus codée en dur : elle est tirée
**dynamiquement de la démarche DN** de l'étape courante via
`getPiecesJustificativesForStep(step)`
(`dossiers-ds/services/pieces-justificatives.service.ts`). Le service lit
`activeRevision.champDescriptors` (query `getDemarcheSchema` enrichie du fragment
`... on PieceJustificativeChampDescriptor { fileTemplate { filename url … } }`), ne garde
que les descripteurs de pièce, et expose `label / description / required / modele`
(modèle téléchargeable DN), classés par la table de règles `pieces-regles.ts` : **catégorie** et
**condition** d'obligation. **Aucun texte n'est ajouté** : la description affichée est celle de DN,
retours à la ligne compris. Voir le classement ci-dessous.

- Résolution étape → démarche : `resolveDemarcheNumberForStep` (amont éligibilité →
  démarche éligibilité, sinon 1:1).
- Cache : appel DN enveloppé dans `unstable_cache` (revalidate 6 h, tag `ds-pieces`) —
  les schémas DN bougent rarement. Clé `v4` : une entrée antérieure n'a pas de catégorie (`v2`) ou porte `ASSUREUR`, renommée `ASSURANCE` (`v3`).
- **Modèle téléchargeable via proxy (pas l'URL DN directe)** : `fileTemplate.url` est un
  lien temporaire signé (Swift TempURL) qui **expire en quelques heures**. Le mettre en
  cache 6 h faisait servir des liens périmés → **403 « Unauthorized temp url invalide »**
  sur toutes les PJ. Le service n'expose donc plus l'URL DN mais une **URL proxy interne**
  stable (`buildModeleProxyUrl` → `/api/ds/piece-modele?demarche=<n>&champ=<id>`). La route
  (`src/app/api/ds/piece-modele/route.ts`, `force-dynamic`) régénère l'URL DN fraîche au
  clic (`getFreshModeleUrl`, non cachée) et redirige en 302 `no-store`. La démarche est
  restreinte à la whitelist configurée (`getConfiguredDemarcheNumbers`) et la cible du 302
  provient de DN, pas de l'entrée utilisateur → pas d'open redirect. Les composants
  (`PiecesAPrevoir`, `PiecesJustificatives`) rendent `piece.modele.url` tel quel : aucun
  changement UI.
- Résilience : sur erreur DN ou liste vide, repli sur `PIECES_FALLBACK`
  (`pieces-fallback.const.ts`) — jamais de section vide.
- Surface demandeur : `/mon-compte` (Server Component) précharge les pièces via
  `getPiecesJustificativesByStep` et les passe en prop `piecesByStep` à `MonCompteClient`.
  Deux rendus complémentaires, jamais en doublon :
  - **étape courante** — carte `PiecesJustificatives` dépliée, juste sous le callout
    principal (« Pièces justificatives à préparer dès maintenant ») ;
  - **étapes à venir** — cartes `StepDetail<Step>`, composant repliable `PiecesAPrevoir`
    (élément natif `<details>`, pas de JS DSFR), rendu seulement si `isStepBeforeCurrent`.
    `CHOIX_AMO` fait partie des étapes préchargées : `resolveDemarcheNumberForStep` le
    mappe sur la démarche éligibilité, si bien que le demandeur peut réunir ses pièces
    pendant l'attente de validation AMO.
- Surface agent : `PiecesJustificatives` (`dossiers-ds/components/`, partagé avec le
  demandeur) sur `dossiers/[id]`, `demandes/[id]` et `prospects/[id]`, alimenté par
  `getPiecesJustificativesForStep(currentStep)`. L'ancien `GagnezDuTemps` (liste codée en
  dur, doublon dérivant du formulaire DN) a été supprimé ; à ne pas confondre avec
  `GagnezDuTempsTravaux` (travaux éligibles), toujours en place sur `dossiers/[id]`.
- Vérification / inventaire : `pnpm ds:fetch-pieces` liste, par démarche configurée, les
  pièces et l'URL de leur modèle (confirme la présence de `fileTemplate`). Il affiche aussi la
  catégorie et la condition résolues, et liste les pièces rangées dans « Autres pièces » :
  à relancer à chaque évolution d'un formulaire DN.

**Classement par catégorie et condition ([ADR-0039](../adr/0039-classement-pieces-justificatives-par-libelle.md)).**
DN n'expose ni qui fournit une pièce, ni la condition qui la rend obligatoire : son
`required` vaut « obligatoire quand le champ est affiché », si bien que les deux RIB
mutuellement exclusifs sont tous deux `required: true`. La carte `PiecesJustificatives`
regroupe donc les pièces en accordéons ouverts (Demandeur, Assurance, AMO et Expert, Autres),
sous la mention « Sauf mention contraire, toutes les pièces sont obligatoires ».

- **La condition prime sur `required`** (`mentionObligation`) : badge de condition s'il y
  en a une, « Facultatif » pour une pièce non obligatoire sans condition, rien sinon.
  `PiecesAPrevoir` n'affiche plus son astérisque sur une pièce conditionnelle.
- **Une condition n'est posée que si elle distingue des demandeurs éligibles** : aucun badge sur
  l'attestation d'assurance (le simulateur exclut une maison non assurée, `checkAssurance`) ni
  sur le devis de phase étude (il couvre l'accompagnement et le diagnostic).
- **Un libellé inconnu tombe dans « Autres pièces »**, affichée : une pièce renommée côté DN
  sort de sa règle sans bruit, mais reste visible. Une catégorie disparue, venue d'une entrée de
  cache antérieure, y est rangée aussi. Pas d'accordéon quand un seul groupe est
  non vide.
- **Les conditions sont génériques**, identiques pour tous les dossiers. Les reformuler pour
  le dossier affiché (accompagnement, mandataire financier) devra se faire **hors** du cache,
  pour ne pas mettre de contexte de parcours dans sa clé.
- `PIECES_FALLBACK` porte des catégories explicites : ses libellés ne sont pas ceux de DN.

### 7.6 « Créer un nouveau formulaire » côté demandeur : un clic, une modale, un formulaire

Le secours du demandeur (« Ce lien ne fonctionne plus ? », sous le CTA de l'étape) **réinitialise
et recrée** en un seul aller-retour : `recreerFormulaireAction` → `recreerFormulaireDemandeur`
(`core/services/recreation-formulaire.service.ts`), qui délègue la réinitialisation à
`reinitialiserDossierEtape` puis appelle le service de création de l'étape
(`createEligibiliteDossier` / `createDiagnosticDossier` / `createDevisDossier`). Disponible sur
les trois étapes de `STEPS_REINITIALISABLES`, dès qu'un lien existe déjà.

Trois raisons à ce regroupement, toutes issues du découpage précédent en deux clics :

- **La fenêtre de fermeture de DN.** `window.open` n'est autorisé que dans le geste utilisateur
  synchrone (Safari) : l'onglet est ouvert au clic de confirmation, puis redirigé vers l'URL
  renvoyée. Après une réinitialisation seule, on n'était plus dans le geste — d'où l'ancien
  « cliquez maintenant sur le bouton principal ».
- **La simulation est lue en base** (`getEffectiveRGAData`, AGENT-first : une correction
  d'agent est la version la plus à jour), plus dans le store du navigateur. Le CTA principal
  lisait `useSimulateurRga`, vide sur un dossier créé par un Aller-vers : le demandeur se
  retrouvait alors sans pointeur **et** sans lien, avec un « Aucune donnée de simulation
  trouvée » en rouge en haut de page.
- **La confirmation remplace la fenêtre anti-rafale.** Le demandeur passe `force: true`, qui
  ramène le délai de 10 min à un plancher de 30 s (`DELAI_MIN_REGENERATION_FORCE_SECONDES`) —
  simple garde-fou anti double-clic. Les 10 min refusaient le cas nominal : ouvrir le lien,
  constater qu'il ne marche pas, en redemander un.

> Ce plancher est **décompté côté client** : la modale désactive son bouton et affiche le temps
> restant (`DELAI_MIN_REGENERATION_FORCE_SECONDES`, dans le domaine et non dans le service, pour
> ne pas embarquer Drizzle dans le bundle). Sans ce décompte, le refus n'arrivait qu'après
> l'aller-retour serveur, donc **après** l'ouverture de l'onglet destiné à DN, qui se refermait
> aussitôt — un clignotement que personne ne rattachait au message de la modale.

Ce que `force` **ne** relâche pas, et qui s'affiche dans la modale au lieu d'une alerte en haut
de page : un dossier **déjà déposé** (son lien stable s'applique, invariant ADR-0027) et un
**sondage DN impossible** (autre chose qu'un `not_found` : on est aveugle sur un numéro peut-être
déposé, message retryable).

Deux gardes côté serveur : le parcours vient de la **session** (aucun identifiant n'entre par le
client), et l'étape transmise doit être l'étape en cours — le callout affiché n'est pas toujours
celle-ci, un diagnostic accepté rendant déjà le CTA devis. Audit dans `parcours_actions`, auteur
`DEMANDEUR` : `dossier_dn_reinitialise`, ou `dossier_dn_rattache` si un ancien numéro a été
retrouvé déposé.

> Si la création échoue **après** le retrait du pointeur (DN indisponible), le message le dit
> explicitement et le CTA principal de l'étape reste le moyen de repartir : `getDossierByStep`
> ne renvoyant plus rien, il recrée un prérempli.

---

## 8. Fichiers clés

| Rôle                                           | Fichier                                                                                                                                      |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Schéma parcours                                | `src/shared/database/schema/parcours-prevention.ts`                                                                                          |
| Schéma dossiers DS (pointeur courant)          | `src/shared/database/schema/dossiers-demarches-simplifiees.ts`                                                                               |
| Registre des tentatives (ADR-0027)             | `src/shared/database/schema/dossiers-ds-tentatives.ts`, `repositories/dossiers-ds-tentatives.repository.ts`                                  |
| Amorçage du registre                           | `scripts/ops/sync-erreurs/backfill-tentatives.ts` (`pnpm ds:backfill-tentatives`)                                                            |
| Réconciliation au dépôt (annotation FPA)       | `dossiers-ds/services/reconciliation.service.ts`, `dossiers-ds/utils/annotation-fpa.utils.ts`                                                |
| Réconciliation (script ops)                    | `scripts/ops/sync-erreurs/reconcilier-dossiers.ts` (`pnpm ds:reconcilier`)                                                                   |
| Réinitialisation d'un formulaire DN            | `dossiers-ds/services/regeneration.service.ts` (`reinitialiserDossierEtape`)                                                                 |
| Secours « ce lien ne fonctionne plus »         | `core/services/recreation-formulaire.service.ts`, `core/actions/recreation-formulaire.actions.ts`                                            |
| Modale de confirmation (demandeur)             | `core/components/formulaire-dn/` (`SecoursLienFormulaire`, `RecreerFormulaireModal`)                                                         |
| Rattachement manuel par numéro (AMO/admin)     | `espace-agent/dossiers/actions/rattacher-dossier-dn.actions.ts`, `dossiers-ds/services/reconciliation.service.ts` (`rattacherDossierManuel`) |
| Schéma historique CRON                         | `src/shared/database/schema/sync-runs.ts`, `sync-run-entries.ts`                                                                             |
| Repository parcours                            | `src/shared/database/repositories/parcours-prevention.repository.ts`                                                                         |
| Repository sync_runs                           | `src/shared/database/repositories/sync-run.repository.ts`                                                                                    |
| Enums step / status                            | `src/shared/domain/value-objects/step.enum.ts`, `status.enum.ts`, `ds-status.enum.ts`                                                        |
| Mapping DS → interne                           | `src/features/parcours/dossiers-ds/domain/value-objects/ds-status.ts`                                                                        |
| Permissions / garde-fous                       | `src/features/parcours/core/services/parcours-permissions.service.ts`                                                                        |
| Progression d'étape                            | `src/features/parcours/core/services/parcours-progression.service.ts`                                                                        |
| Service sync DS                                | `src/features/parcours/dossiers-ds/services/ds-sync.service.ts`                                                                              |
| Service sync batch (CRON)                      | `src/features/parcours/dossiers-ds/services/parcours-sync-batch.service.ts`                                                                  |
| Vérif permissions / état démarches DS          | `scripts/ops/ds/check-ds-permissions.ts` (`pnpm ds:check-permissions`)                                                                       |
| Pièces justificatives (service dynamique DN)   | `dossiers-ds/services/pieces-justificatives.service.ts`, `domain/pieces-justificatives/*`                                                    |
| Classement des pièces (ADR-0039)               | `dossiers-ds/domain/pieces-justificatives/pieces-regles.ts` (`classerPiece`)                                                                 |
| Composant PJ partagé (agent + demandeur)       | `dossiers-ds/components/PiecesJustificatives.tsx`                                                                                            |
| Proxy modèle PJ (URL temporaire DN régénérée)  | `src/app/api/ds/piece-modele/route.ts`, `dossiers-ds/services/pieces-justificatives.service.ts` (`buildModeleProxyUrl`, `getFreshModeleUrl`) |
| Probe pièces + modèles DN                      | `scripts/ops/ds/fetch-pieces-justificatives.ts` (`pnpm ds:fetch-pieces`)                                                                     |
| Reset dossier éligibilité (GELÉ, ADR-0026)     | `scripts/ops/sync-erreurs/reset-eligibilite-sync-error.ts` (`pnpm fix:eligibilite-sync-error`)                                               |
| Sonde lecture-seule dossiers DN                | `scripts/ops/sync-erreurs/probe-dossiers.ts` (`pnpm ds:probe-dossiers`)                                                                      |
| Backfill processed_at depuis dateTraitement    | `scripts/ops/ds/backfill-processed-at.ts` (`pnpm ds:backfill-processed-at`)                                                                  |
| Action UI sync                                 | `src/features/parcours/dossiers-ds/actions/dossier-sync.actions.ts`                                                                          |
| Création dossier devis-travaux (3 annotations) | `src/features/parcours/core/services/devis.service.ts`                                                                                       |
| Validation AMO (auto-progression CHOIX_AMO)    | `src/features/parcours/amo/services/amo-validation.service.ts`                                                                               |
| Écriture des actions système (helper unique)   | `backoffice/espace-agent/shared/services/action-audit.service.ts` (`logSystemAction`)                                                        |
| Rattrapage des actions d'audit (script ops)    | `scripts/ops/fix/backfill-actions-audit.ts` (`pnpm fix:backfill-actions-audit`)                                                              |
| Annotation « lien FPA » (id par démarche)      | `dossiers-ds/domain/value-objects/ds-annotations.ts` (`getAnnotationLienFpaEligibilite`)                                                     |
| Lien FPA complété par le CRON                  | `dossiers-ds/services/lien-fpa.service.ts` (`completerLienFpa`)                                                                              |
| Champ « état de la maison » (id par démarche)  | `dossiers-ds/domain/value-objects/ds-champ-etat-maison.ts` (`getChampEtatMaisonEligibilite`)                                                 |
| Contrôle de l'avis d'imposition (ADR-0043)     | `dossiers-ds/domain/avis-impot/`, `services/controle-avis-impot.service.ts`, `mappers/avis-impot.mapper.ts`                                  |
| Lien Google Maps et zone d'aléa de la maison   | `dossiers-ds/domain/adresse-maison/`, `services/adresse-maison.service.ts` (`localiserMaison`)                                               |
| Aléa le plus fort de la parcelle (ADR-0057)    | `shared/services/rga/rga-alea.service.ts` (`releverAlea`), `shared/adapters/cadastre/`                                                       |
| Tranche de revenus et taux de subvention       | `dossiers-ds/domain/tranche-revenu/` (`calculerTrancheDossier`, `TAUX_SUBVENTION`)                                                           |
| Résolution du permalien parcours espace agent  | `backoffice/espace-agent/dossiers/services/admin-url-resolver.service.ts`                                                                    |
| Verdict d'éligibilité d'une simulation         | `src/features/simulateur/domain/services/eligibilite-archivage.service.ts` (partagé demandeur + agent)                                       |
| Archivage sur simulation demandeur (ADR-0034)  | `src/features/parcours/core/services/simulation-eligibilite.service.ts`                                                                      |
| Promotion d'une correction agent complète      | `espace-agent/shared/actions/update-simulation-data.action.ts` (`champsPromotionSimulation`)                                                 |
| Verrous d'édition de simulation (ADR-0036)     | `parcours/core/domain/value-objects/edition-simulation.ts` (`peutModifierSaSimulation`)                                                      |
| Entrées des verrous, point unique              | `parcours/core/services/etat-edition-simulation.service.ts` (`chargerEtatEditionSimulation`)                                                 |
| Miroir client des verrous                      | `parcours/core/hooks/useLectureSeuleSimulation.ts`                                                                                           |
| Simulation du demandeur connecté (ADR-0036)    | `parcours/core/services/ma-simulation.service.ts`, `actions/enregistrer-simulation-demandeur.actions.ts`                                     |
| Arbitrage des deux simulations (ADR-0036)      | `parcours/core/hooks/useMigrateRGAToDB.ts`, `components/ChoixSimulationModal.tsx`                                                            |
| Comparaison de deux simulations (ADR-0036)     | `simulateur/domain/services/comparaison-simulations.service.ts`, `value-objects/simulation-fields.ts`                                        |
| Correction d'agent opposable (complète)        | `parcours/core/services/rga-data.service.ts` (`estSimulationCorrigeeParAgent`)                                                               |
| Inéligibilité affichée au demandeur            | `parcours/core/actions/eligibilite-query.actions.ts` (`estLogementDeclareNonEligible`)                                                       |
| Détachement AMO (service partagé UI + ops)     | `src/features/parcours/amo/services/detachement-amo.service.ts`                                                                              |
| Détachement AMO (script ops)                   | `scripts/ops/fix/detacher-amo.ts` (`pnpm fix:detacher-amo`)                                                                                  |
| Garde « pas d'autonomie en AMO obligatoire »   | `amo/domain/value-objects/departements-amo.ts` (`peutPasserEnAutonomie`)                                                                     |
| Rattachement AMO après détachement à tort      | `amo/services/rattachement-amo.service.ts`, `scripts/ops/fix/rattacher-amo.ts` (`pnpm fix:rattacher-amo`)                                    |
| Règles départementales (2 axes, ADR-0038)      | `amo/domain/value-objects/departements-amo.ts` (`estAmoObligatoire`, `avCumuleAmo`)                                                          |
| Suite donnée à une qualification éligible      | `espace-agent/prospects/services/suite-qualification.service.ts`                                                                             |
| Sous-listes de raisons de fin de suivi         | `espace-agent/shared/domain/value-objects/raisons-fin-suivi.ts` (`estRaisonPoursuiteAutonome`)                                               |
| Autonomie décidée par un agent                 | `amo/services/amo-selection.service.ts` (`passerEnAutonomie`)                                                                                |
| Ouverture d'étape après validation AMO         | `amo/services/ouverture-eligibilite.service.ts` (`ouvrirEligibiliteApresValidationAmo`, `aUneAmoValidee`)                                    |
| Auto-attribution AMO (obligatoire / AV-AMO)    | `src/features/parcours/amo/services/amo-selection.service.ts` (`assignAmoAutomatiqueForUser`)                                                |
| Couverture territoriale des AMO (ADR-0042)     | `amo/domain/value-objects/couverture-amo.ts`, `amo/services/amo-couverture.service.ts`                                                       |
| Choix de l'AMO parmi plusieurs (demandeur)     | `amo/components/steps/ChoixAmoListe.tsx`                                                                                                     |
| Rattrapage lien AMO obligatoire (script ops)   | `scripts/ops/fix/lier-amo-oblig.ts` (`pnpm fix:lier-amo-oblig`)                                                                              |
| Arrêt d'accompagnement (règles demandeur)      | `src/features/parcours/amo/services/arret-accompagnement.service.ts`                                                                         |
| Formulaire confié à l'AMO (règle, ADR-0044)    | `amo/domain/value-objects/formulaire-par-amo.ts` (`estFormulaireConfieAAmo`, `estFormulaireGereParAmo`)                                      |
| Entrées de la règle, point unique              | `amo/services/formulaire-par-amo.service.ts` (`chargerEtatFormulaireParAmo`)                                                                 |
| Initiation du formulaire diagnostic par l'AMO  | `espace-agent/dossiers/actions/initier-formulaire-diagnostic.actions.ts`                                                                     |
| Demande d'accompagnement après autonomie       | `amo-selection.service.ts` (`demanderAccompagnementDemandeur`), `demande-accompagnement.actions.ts`                                          |
| Endpoint CRON                                  | `src/app/api/cron/sync-parcours/route.ts`                                                                                                    |
| Workflow CRON GitHub Actions                   | `.github/workflows/cron-sync-parcours.yml`                                                                                                   |
| Server actions admin                           | `src/features/backoffice/administration/synchronisations/actions/sync-runs.actions.ts`                                                       |
| Page liste runs                                | `src/app/(backoffice)/administration/synchronisations/page.tsx`                                                                              |
| Page détail run                                | `src/app/(backoffice)/administration/synchronisations/[id]/page.tsx`                                                                         |
