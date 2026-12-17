# Sujets à traiter plus tard

Sujets identifiés et volontairement reportés : ce qu'on sait du problème, ce qui reste à décider,
et ce qu'il faut faire avant de s'y mettre. Le détail reste dans la doc de référence, vers laquelle
chaque entrée renvoie.

> Ajouter une entrée quand un sujet est écarté d'une PR (revue, périmètre, arbitrage en attente) ;
> la retirer dans la PR qui le traite. Une entrée dit **pourquoi** c'est reporté et **quel préalable**
> la débloque, sinon elle ne sert à rien.

---

## Doublons de demandeur

### Trier les 8 paires invitation / compte FranceConnect au même email

Relevées le 2 novembre 2026 (section 10 de la requête de diagnostic d'ADR-0050) : chaque fois, un
agent a invité un demandeur qui avait déjà un compte FranceConnect. Plusieurs sont mortes d'un côté
(dossier archivé), trois invitations ont encore un jeton valide : désormais, un clic sur l'une d'elles
connecte le demandeur à son compte et trace le conflit au lieu de planter.

**Préalable** : les décisions métier sont prises (3 novembre 2026, six doublons, dont deux trouvés
par homonymie) ; il reste à les exécuter avec `pnpm fix:fusionner-invite`, `--avec-qualifications` ou
`--supprimer-seulement` selon la décision. Un dossier invité portant un formulaire DN reste à traiter à
la main. Le contact Brevo d'un stub supprimé n'est pas effacé : à décider si on le purge.

### Revue de la PR doublons : points écartés et questions métier

Relevés par la revue du 2 novembre 2026, laissés hors de la PR :

- **Vérification et création non atomiques** : deux agents qui créent le même demandeur à la même
  seconde passent tous deux le contrôle d'email. Écarté : fenêtre de quelques millisecondes, aucune
  contrainte d'unicité possible sur l'email (adresses partagées), et le doublon éventuel est désormais
  signalé au rattachement puis réparable par `fix:fusionner-invite`. À reprendre si des doublons
  réapparaissent malgré la garde.
- **Index pour la détection** : `LOWER(email)` et l'adresse JSONB sont parcourus sans index, à chaque
  création par un agent seulement, sur quelques milliers de lignes. À mesurer (`EXPLAIN ANALYZE` sur
  une copie) si la volumétrie change d'ordre de grandeur.
- **Questions métier** : faut-il une dérogation quand deux demandeurs partagent un email (le message
  affirme « ce demandeur a déjà un compte ») ? Accepte-t-on que la réponse distingue compte et
  invitation, et confirme un logement connu, hors du périmètre de l'agent ? La simulation de l'agent
  copiée par la fusion doit-elle fermer l'édition du demandeur comme une correction ? Faut-il tracer
  la fusion dans l'historique (aujourd'hui, les actions déplacées gardent leur libellé d'origine, sans
  mention du rapprochement) ? Que faire du contact Brevo du stub supprimé ?

**Préalable** : arbitrage produit sur les questions métier ; mesure de volumétrie pour les index.

---

## Rôles portés par la structure (ADR-0051)

### Historique des opérations sur les structures

Ajouter ou retirer une habilitation AMO ou Aller-vers change les droits d'agents, mais n'en laisse
aucune trace en base, comme la gestion des agents. À tracer si l'on doit pouvoir dire qui a donné
quel rôle, et quand.

**Préalable** : un besoin d'audit exprimé.

### Nettoyage : trigger transitoire et colonnes héritées

Les triggers `structure_par_defaut_*` et `agents_structure_depuis_rattachements` et les colonnes
`agents.entreprise_amo_id` / `allers_vers_id` ne servent qu'au retour arrière : à supprimer.
`agents.role`, lui, reste lu pour un compte plateforme (`resoudreRoleAgent`) : il ne perd que les
trois valeurs de rôle de structure de l'enum `agent_role` (procédé de la migration `0036`), puis on
pose la contrainte « rôle plateforme XOR structure ». Ce nettoyage rend le retour arrière impossible.

**Préalable** : une release complète sans retour arrière après la PR 1.

### Comportements conservés tels quels

- Union des territoires d'un agent hybride face au responsable d'un dossier, et délégation
  départementale de `canActAsResponsable` : inchangées, à réexaminer si une structure à deux rôles
  le demande.
- `avCumuleAmo` (règle départementale) reste distinct d'une structure à deux rôles, tant que la règle
  métier n'est pas réarbitrée.
- Fin d'activité AMO d'une structure sans perdre l'historique : impossible aujourd'hui comme demain,
  les validations bloquant la suppression de la ligne AMO.

**Préalable** : un besoin métier exprimé.

### Identité des structures : trois écarts tranchés par la migration, cinq SIRET douteux

La migration `0061` (ADR-0053) a gardé les valeurs de l'AMO là où la structure AMO et Aller-vers
divergeait : téléphone de Soliha métropole Nord, noms de Soliha 03 et de Soliha Dordogne
(mesure du 4 novembre 2026). Par ailleurs, 5 des 18 SIRET d'AMO ne passent pas la clé de contrôle,
alors que le formulaire DN de l'éligibilité les reprend.

**Préalable** : vérifier ces valeurs auprès des structures, puis les corriger dans leur fiche.

### Départements des AMO en texte libre

`entreprises_amo.departements` est du texte (« Indre 36, Cher 18 »), quand les Aller-vers et les experts
ont une table de codes. La fiche et l'import AMO le saisissent donc en texte libre. Le passer en table
(`entreprises_amo_departements`) unifierait la saisie et l'affichage du territoire des trois rôles.

**Préalable** : reprendre les six lecteurs de ce texte dans `src/` (`parseCodesDepartement`), dont le
calcul de couverture des AMO (ADR-0042), plus celui de `pnpm qa:cas-de-test`, et les couvrir par test
avant de changer le stockage.

---

## Synchronisation DN

### Rattraper les dossiers classés sans suite des parcours archivés ou complétés

- **Constat** : avant la PR #392, la synchro recopiait l'état DN `sans_suite`, refusé par l'enum
  `ds_status`. Les dossiers concernés sont restés figés à leur ancien état, sans `processed_at`.
  Le CRON rattrape les parcours actifs à son premier passage, mais `findActiveForSync` exclut les
  parcours archivés ou complétés, et `pnpm ds:backfill-processed-at` ne sélectionne que les dossiers
  déjà finaux en base. Ceux-là restent donc faux.
- **Préalable** : mesurer en production avec `pnpm ds:analyser-ecarts` (cause « classé sans suite dans DN,
  jamais recopié en base »), après le déploiement de #392 et un premier run du CRON. Le script est
  mergé (#401).
- **À faire si des dossiers restent** : un script ops ponctuel, dry-run par défaut, qui écrit le
  statut traduit (`dsStatusFromEtatDn`) et les dates DN, **sans** progression ni réouverture du
  parcours.
- **Référence** : [FLOW-AND-SYNC §3.2](parcours/FLOW-AND-SYNC.md#32-mapping-ds--interne).

### Un lien FPA remplacé par du texte échappe à la détection « modifié à la main »

- **Constat** : `lireAnnotationFpa` ne relève `prefilledValueModified` que sur une annotation dont la
  valeur contient encore l'URL du dossier. Une annotation écrasée par un texte libre n'est donc pas
  vue comme modifiée : la réconciliation et `pnpm ds:analyser-ecarts` la classent comme dossier sans
  lien FPA, au lieu de la signaler pour arbitrage.
- **Pourquoi reporté** : le helper sert la réconciliation en écriture (`--apply`) ; changer son verdict
  change les rattachements, ce qui sort d'une PR de script d'analyse.
- **À faire** : lire le drapeau du descripteur FPA avant d'analyser sa valeur, avec un test sur une
  annotation modifiée devenue illisible.
- **Référence** : [FLOW-AND-SYNC §2.6.1](parcours/FLOW-AND-SYNC.md#261-annotation-privée--lien-vers-le-dossier-fpa---adr-0025).

### Transition d'étape conditionnée à l'étape attendue

- **Constat** : la synchro (CRON comme demandeur) relit l'étape avant d'appeler `moveToNextStep`,
  mais une progression concurrente peut encore s'intercaler entre cette relecture et l'écriture. Le
  parcours avancerait alors depuis une étape dont le dossier n'a pas été relu, voire serait marqué
  complété.
- **Pourquoi reporté** : la fenêtre est de quelques millisecondes (CRON trois fois par jour contre une
  synchro demandeur), et la fermer change le contrat de `moveToNextStep` et du repository.
- **À faire** : passer l'étape attendue à `moveToNextStep` et conditionner l'UPDATE
  (`WHERE current_step = <attendue>`), sur le modèle de `markAsCompleted` (`WHERE completed_at IS NULL`).
- **Référence** : [FLOW-AND-SYNC §6.1](parcours/FLOW-AND-SYNC.md#61-auto-progression-automatique-cron--sync-ui-demandeur).

### Purge de l'historique des synchros et flag « parcours complété »

- Dette déjà décrite dans [FLOW-AND-SYNC §6.10](parcours/FLOW-AND-SYNC.md#610-non-décisions--dette-technique-connue).

### Le diagnostic DN appelle « brouillon non déposé » un dossier déposé

`classifyDossierAnomaly` (`ds-anomaly.ts`) classe en « Brouillon non déposé » un dossier
`en_construction` en base comme dans DN, alors que depuis ADR-0009 `en_construction` veut dire déposé,
en attente d'instruction ; un brouillon n'a pas de `ds_status`. Le script `audit:dossiers-bloques`
porte la même étiquette « drop-off ».

**Préalable** : relire les états de `DsAnomalyType` contre ADR-0009 avant de renommer, le libellé
alimentant les diagnostics du super-administrateur.

---

## Statistiques

Écarts de définition entre statistiques au libellé proche, listés dans
[STATISTIQUES.md § Écarts connus](stats/STATISTIQUES.md#9-écarts-connus). Chacun attend un arbitrage
produit : le code est simple une fois la définition choisie.

### Simulations d'éligibilité : pas d'historique avant la table, pas de purge

- **Constat** : l'onglet Simulations lit `simulations_eligibilite`, qui démarre à son déploiement (ADR-0059).
  Les motifs d'inéligibilité des mois précédents ne s'y trouveront jamais.
- **Piste non mesurée** : estimer le passé par les étapes Matomo (`simulateur_step_*`), une sortie à l'étape
  adresse valant « logement, département ou zone », une sortie à l'étape revenus « revenus ». Approximation :
  Matomo compte des visites et ne distingue pas les trois motifs de l'étape adresse.
- **Préalable** : quelques semaines de table, pour comparer la répartition par étape de sortie à celle de
  Matomo sur la même période et savoir si l'estimation vaut d'être affichée.
- **À décider aussi** : une durée de conservation. La table grossit d'environ 14 000 lignes par mois, sans
  purge ; rien d'urgent, les agrégats se calculent en SQL sur deux index.

### Simulations d'éligibilité : conservation de la commune et information des visiteurs

- **Constat** : depuis décembre 2026, chaque simulation enregistrée garde la commune de l'adresse (ADR-0059). Croisée
  avec les réponses, elle peut désigner un foyer dans une petite commune : la table n'est plus anonyme au sens strict.
- **Reste à faire** : fixer une durée de conservation (purge, ou effacement de la commune passé un délai), et dire dans
  la politique de confidentialité que le simulateur enregistre la commune et les réponses.
- **Préalable** : avis de la personne référente RGPD du programme.

### Simulations d'éligibilité : abandons en cours de route, écart au plafond de revenus

- **Constat** : l'onglet Simulations ne compte que les simulations arrivées à un résultat. Un visiteur qui
  ferme le simulateur avant n'y figure pas, et pour les revenus seule la taille du foyer est connue.
- **Piste, abandons** : afficher par question les visites arrivées (évènements Matomo `simulateur_step_*`,
  envoyés à l'arrivée sur l'étape) à côté des éliminations de la table ; l'écart estime les abandons.
  Ordre de grandeur seulement : Matomo compte des visites, la table des résultats.
- **Piste, revenus** : enregistrer l'écart au plafond en tranches (moins de 10 % au-dessus, 10 à 30 %, plus),
  calculé par le serveur avant de jeter le revenu, pour savoir combien de foyers un relèvement rattraperait.
- **Préalable** : pour les abandons, quelques semaines de table à comparer à Matomo. Pour les revenus, un
  arbitrage : la table ne garde aujourd'hui que la tranche (ADR-0059), et la colonne ne vaudrait que pour
  les simulations futures.

### Lenteurs Matomo : ce qui reste après les rapports par dimension

- **Constat** (mesuré le 2026-11-16, amendements d'ADR-0033) : `VisitsSummary.get` en `period=range`, qui
  donne les visiteurs uniques, met de 13 à 20 s sur 30 jours au national et dépasse 40 s sur la période
  précédente, sur 12 mois ou avec un segment département, tant que Matomo n'a pas fini l'archive. La
  carte affiche donc « Indisponible » au premier affichage, après 4 s d'attente, et le nombre au suivant
  si l'appel a fini. Sur `/stats`, la plage depuis le lancement dépasse 60 s : le nombre n'arrive que si
  Matomo termine son archive entre deux appels. Les fenêtres glissent chaque jour : chaque matin, tout
  est à recalculer.
- **Pistes**, de la moins à la plus lourde :
  1. réessai côté client d'une carte « Indisponible », qui aujourd'hui demande un rechargement ;
  2. lectures en routes GET appelées en parallèle, avec annulation au changement de filtre : les server
     actions s'exécutent une par une et attendent le recalcul d'une entrée de cache périmée. L'onglet
     Site vitrine attend en plus le tunnel, lu dans la même action (`getStatistiques`) ;
  3. comptages journaliers par département rangés en base par un cron, `/stats` compris (option D
     d'ADR-0033, à rouvrir) ;
  4. segments pré-archivés côté Matomo (option C d'ADR-0033, état non vérifié).
- **Plafond d'appels simultanés** : écarté sans mesure. La ligne `[matomo] appel … simultanes=…` des logs
  dira s'il faut le poser.
- **Préalable** : quelques jours de logs en production (`issue=timeout`, `duree=`) pour classer ces pistes,
  et un arbitrage sur la piste 3, qui change la source de plusieurs statistiques.

### Bornes de mois de `/stats` calculées en heure locale

- **Constat** : `finMoisPrecedent` et `lifetimeMatomoRangeMensuel` (`public-stats.service.ts`) lisent la
  date en heure **locale** du serveur, alors que les dates en base et `aggregerParMois` sont en UTC.
  Sur un serveur en `Europe/Paris`, la dernière heure de septembre (22 h 30 UTC) ferait inclure
  septembre dans le graphique alors qu'il serait exclu en UTC. Scalingo tourne en UTC : aucun écart
  constaté en production.
- **Pourquoi reporté** : toucher le calcul d'une statistique publique impose d'en mettre à jour
  l'inventaire et d'arbitrer la convention, hors du périmètre d'un script d'analyse. `pnpm
ds:analyser-ecarts` suppose le même serveur en UTC.
- **À faire** : une définition UTC unique de la fenêtre, partagée par le service et l'audit, avec un
  test au changement de mois.
- **Référence** : [STATISTIQUES.md](stats/STATISTIQUES.md).

### Suivi du simulateur : écrans de correction, réaffichage, nom de l'évènement

- **Constat** : les écrans de correction (agent, demandeur) rendent le même formulaire que le simulateur
  public et envoient les mêmes évènements de résultat, et un résultat réaffiché repart : les « visites
  avec un résultat » peuvent en être gonflées, sans qu'on sache de combien (ADR-0046). Le nom de l'évènement ne porte pas le département ; l'y porter ne rendrait pas à lui seul les visites additives,
  il faudrait aussi une règle de résultat unique par visite (ou compter des évènements). Le département est déjà porté par
  la dimension de l'évènement : voir « Tableau par département : des lignes qui s'additionnent ».
- **À faire** : le garde-fou existe sur `feat/simulations-par-departement` (commits 8f85b0a9, 7f04c43f,
  128ce3e8) : aucun évènement depuis un écran de correction, un même résultat envoyé une fois par visite
  (30 minutes, `localStorage`), et le code département dans le nom de l'évènement. À trier : livrer le
  garde-fou seul, ou avec le nom.
- **Préalable pour basculer ensuite vers un comptage en simulations** : que l'historique nommé couvre les
  périodes affichées, sinon le tableau se vide. Attendre ne suffira jamais pour « Depuis le début » : les
  résultats antérieurs n'auront jamais de nom. Il faudra garder une catégorie historique, ou faire partir
  le nouveau compteur d'une date de début affichée, et décider si `/stats` bascule en même temps (son
  chiffre public changerait : en septembre 2026, 13 902 évènements de résultat contre 7 903 visites, soit +76 %, relevé du 2026-10-07). Une première implémentation de la bascule existe sur la même branche
  (commits 58fadbc6, dc7d2ca9, 23a509fe, annulés par 085627d8).
- **À vérifier sur un Matomo réel avant toute mise en production** (non établi) : avec un nom d'évènement,
  `Events.getAction` en `flat=1` peut renvoyer des libellés « action - nom ». L'adaptateur lit le libellé
  exact (`sumEventCounts`) : l'entonnoir et `/stats` tomberaient alors à 0.

### Tableau par département : des lignes qui s'additionnent

- **Constat** : mesuré le 2026-10-08, côté éligibles, compter par département les visites dont l'évènement de résultat porte lui-même le département donne des lignes additives (1 816 sur 30 départements, égales aux 1 816 visites distinctes) ; le tableau actuel somme des lignes département × page (1 899). Le pied affiche pour l'instant le total de l'entonnoir et la somme des lignes (ADR-0046, mise à jour du 2026-10-08).
- **Pourquoi reporté** : un appel Matomo par département et par verdict, de 3 à 90 s chacun sur 30 jours, impossible au chargement. Il faudrait un pré-calcul quotidien : comptes journaliers stockés en base, sommés sur la période.
- **Préalables avant de décider** :
  1. répéter la mesure sur une période close (septembre 2026), pour les éligibles puis les non éligibles (environ 94 départements, non mesurés en entier) ;
  2. vérifier que les comptes journaliers se somment exactement en celui de la période (une visite appartient à un seul jour) ;
  3. compter « Sans département » par différence (visites distinctes moins visites ayant un département), pas avec les évènements sans département : 8 visites non éligibles ont les deux ; unir `3` et `03` dans la requête au lieu d'additionner deux compteurs ;
  4. traiter le filtre partenaire, appliqué aujourd'hui, et l'historique, rattrapable depuis la mi-septembre seulement ;
  5. aligner la source de l'entonnoir (`Events.getAction`, en retard sur les derniers jours) ou faire corriger l'archivage : sans cela, le total et la somme des lignes divergent encore.
- **Référence** : [ADR-0046](adr/0046-unite-de-mesure-des-simulations.md), [STATISTIQUES.md § 9](stats/STATISTIQUES.md#9-écarts-connus).

### Comptes du tableau par département : rapprocher de la carte nationale

- **Constat** : la carte « Comptes créés » compte tous les parcours créés sur la période ; le tableau ne compte que ceux qui ont une simulation du demandeur et un département extractible. L'écart mêle parcours sans simulation et départements inconnus, sans qu'on sache la part de chacun.
- **Préalable** : une mesure en lecture seule sur la base de production (script ponctuel, par exemple en one-off Scalingo) qui sépare les deux causes. Une ligne « Sans département connu » n'aurait de sens qu'ensuite.

### Libellés « Simulations » restants

- Les cartes Top 5 d'Acquisition (`TopSimulationsCard`) et la carte Top 5 départements du Tableau de bord (colonnes « Simulations » et « Simu. éligibles ») gardent « Simulations », avec infobulle. Elles lisent les mêmes lignes non dédoublonnées que le tableau : à renommer en « Visites avec un résultat » dans une PR dédiée.

### Dossiers déposés / validés : trois définitions

- **Constat** : éligibilité seule (`/stats`), toutes étapes sur `submitted_at` (Tableau de bord), statut
  `en_construction` seul (Demandeurs).
- **Préalable** : choisir ; la recommandation est d'aligner Demandeurs sur le Tableau de bord.

### Top 5 communes : visites Matomo ou simulations rattachées à un compte

- **Constat** : Acquisition compte des visites (dimension commune), Demandeurs des parcours.
- **Préalable** : renommer celui de Demandeurs ; compter des simulations par commune demanderait de
  définir un encodage stable de la commune et du département dans le nom de l'évènement (la chaîne est libre), puis de
  vérifier son exploitation dans les rapports Matomo.

### Anomalies relevées par l'inventaire

Détail et références dans [STATISTIQUES.md § 9](stats/STATISTIQUES.md#anomalies-probables). Aucune n'est corrigée par
la PR qui a posé l'inventaire ; chacune se corrige seule une fois la définition arbitrée.

- **Filtre département** : choisir une seule lecture (simulation de l'agent d'abord, ou du demandeur d'abord) et décider si un
  parcours sans simulation du demandeur doit compter au national mais pas dans un département.
- **« En cours de création » à 0 pour les agents non administrateurs** : la projection des stats masque le numéro DN ; soit un
  indicateur booléen dans la projection, soit retirer la carte pour ces rôles.
- **« Demandes d'AMO envoyées »** : exclure l'autonomie (`sans_amo`) du badge et de la carte, ou la nommer.
- **Archivage par correction d'agent** : écrire le motif canonique `RAISON_ARCHIVAGE_NON_ELIGIBLE` et une qualification, comme
  le fait le chemin demandeur (ADR-0034), pour que « Demandes inéligibles » retrouve ces dossiers.
- **Top 5 communes** : normaliser la comparaison du code département ; à vérifier d'abord si le JSONB garde le zéro initial. Clé
  Matomo à passer de la commune seule à commune et département si la dimension le permet.
- **Site vitrine** : remonter « indisponible » plutôt que des zéros quand Matomo échoue.
- **Délai de 1ère réponse** : exclure les actions écrites au nom du demandeur, qui donnent un délai proche de 0 h.
- **Échec affiché comme un vide** (retour de revue de la PR #394) : le Top 5 départements du Tableau de bord
  (`TableauDeBord.tsx`) et les cartes Top 5 d'Acquisition n'ont pas d'état d'erreur distinct d'un vrai vide ; seul le tableau par
  département en a un (`useTopDepartementsMatomo`).
- **Tiroir « Autre » des demandes archivées** : le filtrage par motif se fait en JavaScript, après lecture de tous les
  archivages de la période avec leurs jointures. Négligeable aux volumes actuels (environ 215 dossiers archivés en production en
  septembre 2026, voir FLOW-AND-SYNC § 2.8) ; à repasser en SQL si ce nombre grossit.
- **Tests du Tableau de bord** : les requêtes SQL (prédicats département, dossiers DN) et le cache Next sont mockés ; un test
  d'intégration sur la base locale attraperait ce que les mocks ne voient pas.

---

## Zones d'aléa RGA

### Une panne PostGIS s'affiche « hors zone » dans le simulateur

- **Constat** : `getAleaByCoordinates` (`shared/services/rga/rga-alea.service.ts`) attrape une erreur
  PostGIS et rend un aléa nul, que `/api/rga/alea` renvoie en HTTP 200. Le simulateur ne distingue pas
  ce cas d'une maison hors zone : pendant une panne, une maison en zone forte est déclarée non éligible.
- **Préalable** : décider de ce que voit le demandeur quand l'aléa n'a pas pu être lu (message d'erreur
  et nouvel essai, plutôt qu'un verdict).
- **Référence** : [ADR-0060](adr/0060-zones-rga-sans-simplification.md), relevé pendant sa revue.

### Les verdicts calculés sur la table simplifiée ne sont pas recalculés

- **Constat** : jusqu'au réimport d'ADR-0060, la zone lue en base pouvait différer de celle de
  Géorisques près d'une limite de zone (20 maisons sur 13 581 à Châteauroux). Les simulations
  enregistrées et l'annotation « zone d'aléa » écrite dans Démarches Numériques gardent l'ancienne
  valeur ; l'annotation n'est réécrite que si les champs du dossier bougent.
- **Préalable** : le réimport en production, puis un comptage des dossiers dont la zone change.
- **À faire** : selon le nombre, relancer `pnpm ds:controler-avis-impot --tous` et prévenir les
  structures des dossiers concernés.
- **Référence** : [ADR-0060](adr/0060-zones-rga-sans-simplification.md).

### La carte d'aléa s'arrête au zoom 12

- **Constat** : les tuiles sont générées jusqu'au zoom 12 (`tippecanoe -z12`) et étirées au-delà, alors
  que le simulateur affiche la carte au zoom 17. Le tracé reste proche du fichier de Géorisques, mais il
  est arrondi à l'échelle de la tuile.
- **Préalable** : mesurer la taille du fichier PMTiles à un zoom maximal plus élevé.
- **Référence** : `scripts/import/rga-zones/README.md`, section PMTiles.

---

## Zone d'exposition à la parcelle (ADR-0057)

### Recalculer les dossiers refusés pour zone non forte

- **Constat** : la règle ne s'applique qu'aux simulations faites après son déploiement. Un demandeur
  archivé pour « zone non forte » dont la parcelle touche une zone forte reste archivé, et sa
  simulation garde l'ancienne zone.
- **Préalable** : compter ces dossiers en production (simulations non éligibles enregistrées depuis
  ADR-0034, coordonnées exactes), puis une décision métier : les reprendre d'office, ou seulement
  quand le demandeur ou son conseiller corrige la simulation.
- **À faire** : un script `fix:` en dry-run qui rejoue `releverAlea` sur leurs coordonnées et liste
  ceux qui changent de zone.

### Ce que l'écran ne montre pas encore

- **Le contour de la parcelle manque sur une adresse verrouillée** : une simulation reprise avec son
  adresse verrouillée n'a pas de bâtiment sélectionné sur la carte, donc ni contour ni bouton.
- **Les parcelles voisines ne sont pas dessinées** : la carte ne montre que celle du bâtiment cliqué,
  pas le découpage du cadastre autour.

### Maison cadastrée à part de son terrain

- **Constat** : la règle ne lit que la parcelle sous le point cliqué. Relevé en recette le 16 décembre
  2026 à Blanzat (63) : une maison cadastrée sur sa seule emprise (19 m², à 20 m de la zone forte)
  sort hors zone, alors que le terrain qui l'entoure, une autre parcelle de 1 012 m², est à 35 % en
  zone forte. La carte ne dessine que la parcelle du bâtiment cliqué : le demandeur voit le contour
  s'arrêter aux murs, sans savoir que le terrain autour est une autre parcelle.
- **Pourquoi c'est reporté** : la bonne notion est l'unité foncière (parcelles contiguës d'un même
  propriétaire), qui n'est pas une donnée ouverte simple à interroger. Les deux contournements créent
  leurs propres erreurs : étendre aux parcelles voisines relève l'aléa à cause du terrain du voisin
  dans un centre-bourg fait de petites parcelles accolées, et un rayon autour du bâtiment a déjà été
  écarté (ADR-0057, option C).
- **Préalable** : mesurer la fréquence (maisons hors zone forte dont la parcelle fait moins de 50 m²
  et touche une parcelle en zone forte, sur les cinq communes de l'ADR), puis un arbitrage métier :
  garder la parcelle seule, ou définir une règle pour ces maisons.

### Mesurer les replis sur le point

- **Constat** : quand l'API Carto ne répond pas en 3 s, le simulateur rend l'aléa du point sans que
  l'usager le sache, et le même logement peut recevoir deux zones à deux moments. Chaque repli écrit
  `[rga-alea] Aléa à la parcelle indisponible` dans les logs serveur ; côté contrôle DN, le bilan des
  synchros compte les zones d'aléa en attente.
- **Préalable** : quelques semaines de logs et de bilans en production pour connaître la fréquence.
- **À faire** : si elle n'est pas négligeable, repli sur le WFS de la Géoplateforme
  (`CADASTRALPARCELS.PARCELLAIRE_EXPRESS:parcelle`, même donnée, testé le 10 décembre 2026).

---

## Simulateur de vulnérabilité RGA

### Vérifier que la table `vulnerabilite_simulations` est vide en production avant tout changement de grille

- **Constat** : le simulateur est masqué en production (`isVulnerabiliteRgaActive`), mais trois
  surfaces relisent la grille pour recatégoriser des réponses déjà enregistrées : l'encart
  vulnérabilité de l'espace agent (`build-info-vulnerabilite.service.ts`), l'onglet
  `/administration/vulnerabilite` (masqué lui aussi) et le détail des dossiers. Si la table contient
  des lignes en production, une recatégorisation de la grille (PR #409 : gouttières, mitoyenneté)
  change leurs points critiques et de vigilance après déploiement, sans migration de données.
- **Préalable** : un `SELECT count(*)` sur `vulnerabilite_simulations` en production, en lecture
  seule (cf. [scalingo.md](ops/scalingo.md)). Non vérifié : la PR ne pouvait pas lire cette base.
- **À faire** : si la table est vide, retirer cette entrée. Sinon, décider si l'encart agent doit
  relire la grille courante ou la catégorie figée à l'enregistrement.
- **Référence** : [guide du simulateur](vulnerabilite/SIMULATEUR-VULNERABILITE-RGA.md).

---

## Espace agent

### Demandeurs proches sur les fiches demande et prospect

L'encart (carte et liste des cinq dossiers les plus proches) n'est que sur la fiche d'un dossier suivi.
Les fiches demande (AMO) et prospect (Aller-vers) s'ouvrent pourtant à l'étape où se préparent les
premières visites. Le service sait déjà les servir : il ne manque que le composant dans ces deux pages.

**Préalable** : un retour des AMO et des Aller-vers sur l'usage de l'encart de la fiche dossier.

### Un dossier archivé sans responsable ne se désarchive par aucun écran

Archiver et désarchiver sont réservés au responsable du dossier (`assertCanActAsResponsable`). Sans
validation AMO, c'est l'Aller-vers du territoire : un dossier sans département (créé sans simulation)
ou sur un territoire sans Aller-vers n'a donc personne. Le cas existe : la simulation non éligible d'un
demandeur hors des territoires couverts archive son dossier (ADR-0034). Le super-administrateur, seul à
voir ces dossiers, est en lecture seule dans l'espace agent.

**Préalable** : décider si le désarchivage devient une exception à cette lecture seule, comme la
ré-ouverture d'une demande refusée (ADR-0016), et compter les dossiers concernés en production.

### Requalifier « à qualifier » laisse le prospect archivé

Une qualification « non éligible » archive le prospect. Si l'agent la met ensuite à jour en « à
qualifier », `qualifyProspect` ne touche pas à l'archivage : le dossier reste archivé sous une
qualification qui ne le dit plus. Seule une requalification « éligible » le réactive.

**Préalable** : confirmer avec le métier que « à qualifier » doit réactiver un dossier archivé pour
inéligibilité, sans jamais défaire un archivage manuel (abandon, non-réponse).

---

## Parcours et accompagnement

### `passerEnAutonomie` recode la règle d'autonomie

`passerEnAutonomie` (`amo-selection.service.ts`) sert au demandeur qui renonce à l'AMO et à l'Aller-vers
qui le note à la qualification. Elle résout la commune et teste `estAmoObligatoire` elle-même, au lieu
d'appeler `peutPasserEnAutonomie`, présenté comme la porte d'entrée unique de l'autonomie (ADR-0037). Le
verdict est identique aujourd'hui, mais les deux codes peuvent diverger.

**Préalable** : choisir entre un message d'erreur unique et les deux motifs actuels (commune
introuvable, AMO obligatoire), que `resolveReglesAmoForParcours` permet de garder.

---

## Kit de communication

### Reprendre les autres listes de suggestions avec `ChampSuggestions`

Le champ de territoire du kit repose depuis le 1er décembre 2026 sur `ChampSuggestions`
(`src/shared/components/ChampSuggestions`), calqué sur le champ « Territoire » de la page d'accueil
d'[Aides-territoires](https://aides-territoires.beta.gouv.fr/) : une ligne par proposition, la nature
entre parenthèses (« Nancy (Commune - 54000, 54100) »), sans titre de groupe. `SelectMultiple`
(administration des structures) et `AddressAutocompleteInput` (création de dossier) gardent chacun leur
propre liste.

**Préalable** : une recette du champ du kit, puis décider si la sélection multiple entre dans le
composant ou reste à part.

### Carte et sécheresses classées : 2 596 communes des départements pilotes sans données

Le bloc « Risque argile à … » du kit réutilise les données des pages habitants : centre de la carte
(`features/seo/data/generated`) et arrêtés de catastrophe naturelle, importés pour les 150 communes les
plus peuplées de chaque département pilote (dans le Nord, aucune commune de moins de 3 500 habitants). Les 2 596 autres communes de ces départements n'ont ni l'un
ni l'autre : leur kit n'affiche pas le bloc. Une intercommunalité ou un département n'affiche qu'un total
d'épisodes, sans tableau.

**Préalable** : choisir entre étendre l'import à toutes les communes des départements pilotes (import
hebdomadaire 2,6 fois plus long) et se replier sur la carte et le total de l'intercommunalité.

### Finir l'affiche A4 du kit

Sans affiche propre à son département, un territoire reçoit l'affiche générique, dont le navigateur écrit
le bandeau du bas au téléchargement : la structure qui signe (`structureQuiSigne`, règle dans
`docs/ARCHITECTURE.md` § 2), sinon un renvoi au site (`bandeauAffiche`, `TelechargerAffiche`). Seul le Gers a un PDF départemental, servi tel quel. Restent :

- **Hors expérimentation** : une maquette et un bouton qui ne fait rien (`BoutonAVenir`, `PageKit.tsx`),
  l'affiche générique annonçant une aide que ces territoires n'ont pas. À ne pas mettre en production tel
  quel : un bouton qui ne répond pas passe pour une panne.
- **Signataire à confirmer avec le métier** : à plusieurs structures, l'une signe d'après le code du
  territoire, même quand elles se sont réparti le département. Mesuré en local le 8 décembre 2026 : 168
  communes du Nord dont l'intercommunalité n'est rattachée à aucun des cinq Soliha, et les pages des
  départements 54 et 59, peuvent ainsi porter une structure qui ne les couvre pas. Pour les communes,
  rattacher ces intercommunalités à leur structure en base suffit, sans changement de code ; pour les pages
  département, la règle reste à décider.
- **Partage de la Dordogne** : Adil 24 et Soliha se partagent les 503 communes par leur code (263 et 240),
  pas par leur population. À revoir si l'une des deux structures le conteste.
- **Logos** : aucun n'est déposé, le bandeau est en texte seul, décision en attente côté équipe. Le dépôt est
  prêt (un fichier par structure ou par réseau, décrit dans le README) ; l'accord des structures pour l'usage
  de leur logo est à obtenir avant.
- **PDF départementaux** : décider s'ils gardent un sens à côté du bandeau écrit sur la générique. Une
  intercommunalité à cheval reçoit celui de son premier département livré, même s'il n'est pas le sien.
- **Sécheresses de la commune** : la phrase que portait la maquette (`phraseSecheresses`) n'est plus affichée
  en département pilote ; la retirer ou la porter sur l'affiche.

**Préalable** : arbitrer l'usage des logos, le bandeau des territoires à plusieurs structures et l'affiche des
territoires hors expérimentation.

### Référencement naturel du kit de communication

Les pages du kit portent peu de texte pensé pour la recherche : une commune qui cherche « retrait-gonflement
des argiles » avec son nom a peu de chances d'y arriver seule. À reprendre en seconde version : texte
d'introduction par territoire, titres et descriptions, liens depuis les pages des habitants.

**Préalable** : décider des requêtes visées et des pages à ouvrir à l'indexation (aujourd'hui l'accueil, le
kit générique, l'article, les 11 départements pilotes et les pages génériques d'outils).

### Livrer les 14 pages d'outils restantes du kit

Chaque outil a sa page, générique (`/kit-de-communication/outils/[outil]`) et par territoire
(`/kit-de-communication/territoire/[slug]/outils/[outil]`), avec un menu latéral entre outils. Les quatre
outils faits de messages sont livrés (PanneauPocket, réseaux sociaux, bulletin, campagne e-mail). Les liens
vers les 14 autres passent par `urlOutilKit`
(`kit-routes.ts`) et mènent encore à leur fiche Notion (`FICHES_NOTION_OUTILS`). Livrer un outil : son contenu dans
`outils/content/`, son identifiant dans `OUTILS_LIVRES`.

Le gabarit ne sait rendre que des messages à copier. Les outils d'une autre nature (affiche, flyers,
vidéos, code du simulateur, tableau des éléments de langage) demandent chacun leur rendu.

**Préalable** : valider les quatre pages livrées, puis choisir l'ordre des outils. Le bloc « Besoin d'aide »
donne l'adresse de contact du site ; le prototype y mettait l'adresse d'une personne de l'équipe, à
confirmer avant de la publier.

## Sécurité et dépendances

### Migration Next 16, ESLint 10, `@vitejs/plugin-react` 6, remplacement de `@react-email/components`

- Détail dans la section « Prochaine revue » de
  [snyk-accepted-vulnerabilities.md](security/snyk-accepted-vulnerabilities.md#prochaine-revue).

### Passer l'override `minimatch` en 11.0.1

`minimatch` <11.0.1 reste accepté (Moderate, transitif via `exceljs` et l'outillage). Son correctif,
11.0.1, est installable depuis le 3 novembre 2026, sorti de la fenêtre `minimumReleaseAge`, mais il a
deux majors d'avance sur l'override actuel (`^9.0.7`).

**Préalable** : tester l'override en 11.0.1 sur eslint, exceljs et drizzle-kit avant de l'appliquer
(cf. [snyk-accepted-vulnerabilities.md](security/snyk-accepted-vulnerabilities.md)).

### `ELIGIBILITE_WRITE` accordée à l'administrateur sans être lue

La matrice (`rbac-permissions.ts`) donne `ELIGIBILITE_WRITE` à l'`ADMINISTRATEUR`, alors qu'aucune
garde ne la lit : seuls les tests de la matrice la vérifient. RBAC-ROLES lui prête l'éligibilité en
lecture seule.

**Préalable** : décider si l'administrateur gère l'éligibilité, pour retirer la permission ou la
brancher dans les actions d'éligibilité.

### L'administrateur entre là où la navigation ne le mène pas

Deux écarts sans fuite, relevés en novembre 2026 :

- `getDemandeDetail` (`demande-detail.service.ts`) traite l'`ADMINISTRATEUR` comme le super-admin. Seules
  la garde de la page et `refusAccesEspaceAgent` dans l'action le refusent : la défense ne tient qu'à
  ces deux couches.
- `/administration/commentaires` accepte l'`ADMINISTRATEUR` (`isAdminRole`, `COMMENTAIRES_READ_ALL`),
  alors que l'onglet « Notes » ne s'affiche qu'au super-admin.

**Préalable** : trancher si l'administrateur lit les notes, puis aligner l'onglet ou la garde, et
retirer l'administrateur du service de détail.

### Routes qui ne mènent plus nulle part

`routes.config.ts` protège encore `/mes-dossiers` et `/mes-demandes`, qui n'ont plus de page, et
`getPostCreationRedirectUrl` renvoie vers `/espace-agent/prospects`, qui redirige vers
`/espace-agent/dossiers`.

**Préalable** : vérifier qu'aucun lien externe (emails, DN, Brevo) ne pointe vers ces chemins avant de
les retirer.

### Un test simule un refus d'accès AMO que la matrice ne produit pas

`get-statistiques.action.test.ts` refuse l'accès à un AMO en simulant un échec de
`checkBackofficePermission`, alors que l'AMO a `STATS_READ` depuis ADR-0017 : le cas teste un refus
qui n'arrive jamais.

**Préalable** : vérifier qu'aucun rôle agent n'est privé de `STATS_READ`, puis corriger le cas (AMO
autorisé) ou le rejouer avec un rôle réellement refusé.

### Valider côté serveur le motif d'archivage et les codes de qualification

Relevé par la revue de la pseudonymisation des dumps (novembre 2026). `archiveDossierAction` prend le
motif en `string` sans le comparer à `RAISONS_ARCHIVAGE`, et `qualifyProspectAction` accepte toute
chaîne dans `actionsRealisees` et `raisonsIneligibilite` (seule `autre:<précision>` est prévue). L'UI
n'envoie que des valeurs de la liste, mais un appel direct à l'action peut écrire un texte libre là où
les statistiques attendent un code. La restauration locale le neutralise déjà
([DONNEES-PERSONNELLES.md](security/DONNEES-PERSONNELLES.md)), pas la base de production.

**Préalable** : recenser les appelants de `archiveDossierAction` et de `refuserAccompagnementEligible`
(les sous-listes de `raisons-fin-suivi.ts`, qu'elle transmet à `declineAccompagnementEligible`), puis
valider par `z.enum` en tête des deux actions.

### Faire valider la mention de libre choix des experts par la DHUP

L'annuaire des experts (ADR-0052) affiche « Liste des experts validés par la DHUP, présentés sans
ordre de préférence. Vous êtes libre de faire appel à l'expert de votre choix. », texte proposé par
l'équipe. Il est défini en un seul endroit, `MENTION_LIBRE_CHOIX` (`administration/experts/domain/regles-experts.ts`).

**Préalable** : le retour de la DHUP sur le texte, et sur l'ordre alphabétique retenu.

### Rendre la CI obligatoire et bloquer les secrets au push

Relevé en mettant les contrôles de sécurité en CI (novembre 2026). Le ruleset `protection-default`
n'exige aucun job : une PR peut être fusionnée avec une CI rouge, si bien que les contrôles de
[CONTROLES-CI.md](security/CONTROLES-CI.md) informent sans bloquer. La push protection de GitHub, qui
refuse un push contenant une clé reconnue, est désactivée.

**Préalable** : les workflows fusionnés sur `main` (GitHub ne propose en « requis » que des jobs déjà
exécutés), puis un accès administrateur au dépôt de l'organisation. Jobs à exiger : `Security Checks`,
`Test, Lint & Build`, `Dependency Review`. Mettre à jour le § 4 du registre une fois fait.

### Plafonner les server actions publiques, et arbitrer un pare-feu applicatif

Les routes d'API publiques ont un plafond d'appels par adresse depuis novembre 2026
([ADR-0054](adr/0054-limitation-de-debit-en-memoire.md)). Restent hors de ce plafond les server actions
publiques (référentiels CATNAT et Aller-vers, chiffrement du simulateur en iframe), qui ne passent pas par
un `route.ts`. Le plafond est tenu en mémoire d'un conteneur : il n'arrête pas une attaque répartie.

**Préalable** : l'arbitrage du RSSI sur un pare-feu applicatif devant l'application ; et, si l'on passe à
plusieurs conteneurs web, un compteur partagé (option B de l'ADR).

### Réduire ce que dit la sonde `/api/health`

La route est publique et renvoie la version de l'application et le nom de l'environnement. Rien de
sensible, mais c'est de l'information donnée à qui la demande, comme l'était `X-Powered-By`.

**Préalable** : vérifier ce que lit la supervision (Scalingo, DashLord) avant de retirer un champ.

### Valider les entrées des actions de synchronisation

`listSyncRunsAction(page, pageSize)` et `getSyncRunDetailAction(runId)` prennent leurs paramètres tels
quels : une taille de page arbitraire et un identifiant non vérifié atteignent le dépôt. Réservées au
super-administrateur, donc sans urgence.

**Préalable** : aucun, un schéma Zod en tête des deux actions.

### Donner une licence au dépôt

Le dépôt est public et n'a ni fichier `LICENSE`, ni champ `license` dans `package.json` : en droit, le
code n'est réutilisable par personne. Les licences des dépendances, elles, sont contrôlées à chaque PR
depuis novembre 2026.

**Préalable** : le choix de la licence par l'équipe et le ministère.

### Rotation des secrets : ce que la routine ne règle pas

Relevés par la revue de `docs/ops/rotation-secrets.md` (décembre 2026, après l'incident Scalingo), laissés
hors de la routine parce qu'ils touchent au code ou demandent un arbitrage :

- **Deux résolutions de la base** : l'app lit `SCALINGO_POSTGRESQL_URL` d'abord (`shared/database/client.ts`),
  les scripts ops `DATABASE_URL` d'abord (`scripts/ops/lib/env.ts`). Une `DATABASE_URL` divergente ferait
  écrire les scripts dans une autre base, ou avec un mot de passe révoqué. **Préalable** : choisir l'ordre
  commun ; aligner `drizzle.config.ts` au passage.
- **Compte PostgreSQL applicatif distinct** : seul le support Scalingo change le mot de passe de l'utilisateur
  protégé, ce qui rend chaque rotation dépendante d'un ticket. Un compte applicatif à nous, avec des droits
  séparés pour les migrations, rendrait la rotation autonome. **Préalable** : vérifier ce que l'offre
  PostgreSQL de Scalingo permet (création d'utilisateurs, droits sur le schéma `drizzle`).
- **Erreurs des fournisseurs journalisées telles quelles** : certains `console.error` reprennent l'objet
  d'erreur d'un client HTTP (Brevo, DN, Matomo), qui peut contenir l'en-tête d'authentification ou l'URL
  signée. **Préalable** : inventorier les `console.error(…, error)` des adapters et décider d'un
  expurgeur commun.
- **Régénérer les jetons d'invitation et de validation AMO** : renvoyer une invitation réutilise le
  `claim_token` encore valide, et aucun script n'invalide en masse les `amo_validation_tokens`. Utile
  seulement si une lecture de la base est établie lors d'un incident. **Préalable** : un script
  `scripts/ops/fix/` en dry-run par défaut, qui régénère et renvoie, sur un périmètre donné.
- **Journaux du routeur Scalingo** : désactivés, ils empêchent toute recherche d'adresse IP côté HTTP ;
  activés, ils enregistreraient les codes OIDC et les jetons des chemins `/claim-dossier/` et
  `/validation/`. **Préalable** : arbitrage sécurité (durée de conservation, exposition des jetons), et
  sortir ces jetons des URL si on les active.
- **Corps de réponse affiché par les workflows CRON** (`echo "$body"`) : conservé, il ne contient que
  `success`, `accepted` et un message, et sert au diagnostic. À revoir si l'endpoint renvoie un jour une
  donnée sensible.

## Exploitation

### Mémoire du serveur : trouver ce qui grossit, puis décider du préchargement

Le 15 novembre 2026, le conteneur web du staging s'est figé au bout de trois jours, swap plein : plus
aucune connexion PostgreSQL n'aboutissait et le cron de synchronisation a échoué. Le serveur ne pèse
pourtant que 188 Mo à froid ([`scalingo.md`](ops/scalingo.md), « Mémoire du conteneur ») : quelque
chose grossit, et rien ne dit quoi. Aucun cache maison non borné n'a été trouvé dans le code ; le
déploiement du 29 octobre avait tenu quatre jours, 18 PR sont entrées depuis, dont le passage à
next 15.5.28.

**Préalable** : poser `MEMORY_LOG_INTERVAL_MINUTES` et `MEMORY_LOG_TOP_ALLOCATIONS` sur le staging,
laisser tourner trois jours sans redéployer, puis lire les lignes `[memoire]`. Selon la colonne qui
monte : corriger le code désigné par les lignes `alloc`, ou traiter la mémoire native. Couper le
préchargement des pages (`experimental.preloadEntriesOnStart: false`, 83 Mo de moins à froid) ne se
décide qu'ensuite : il donne de la marge sans traiter la croissance.

### Catastrophes naturelles : historique des refus avant juillet 2025, et signalements à Géorisques

Les demandes non reconnues affichées sur les pages commune viennent d'un jeu data.gouv qui commence en
juillet 2025 ([ADR-0056](adr/0056-sources-decisions-catastrophe-naturelle.md)). Le portail de la CCR les
publie depuis au moins 2006, sans API ni conditions de réutilisation lues.

**Préalable** : la réponse de la CCR, contactée le 23 novembre 2026 pour un export ou un accord. La table
`catnat_decisions` a une colonne `source` pour accueillir cet historique sans migration.

À signaler à Géorisques, sans attendre : sa pagination perd des lignes, et les arrêtés publiés depuis
2025 y sont datés un jour trop tôt ([`import-catnat.md`](ops/import-catnat.md)). Les pages commune
affichent la plus tardive des deux dates quand la reconnaissance est aussi dans le jeu data.gouv ; les
arrêtés publiés entre février et juillet 2025 restent décalés.

### Cron de synchronisation : des créneaux servis avec cinq à huit heures de retard

Relevé le 16 novembre 2026 sur les runs GitHub Actions : le créneau de 06:15 UTC part vers 14 h UTC,
celui de 16:15 vers 21 h. [`FLOW-AND-SYNC.md` §6.5](parcours/FLOW-AND-SYNC.md) annonce quinze minutes
de retard au plus et vise le matin, l'après-déjeuner et la fin de journée.

**Préalable** : mesurer le retard sur un mois de runs, puis choisir entre décaler les créneaux,
changer de déclencheur (Scalingo Scheduler, écarté au §6.5 pour un retard alors jugé sans effet) ou
corriger seulement la doc.

### Aperçus de partage : pages dupliquées, visuel inutilisé, adresse de base de staging

Relevé à l'audit Open Graph du 15 décembre 2026 ([`OPENGRAPH.md`](seo/OPENGRAPH.md)).

- Les pages `/signes-a-surveiller/fissures-verticales-angles-batiment` et `/signes-a-surveiller/microfissures-horizontales-verticales`
  portent le même titre et le même contenu : deux adresses pour une page, donc un aperçu et un référencement dupliqués.
  **Préalable** : décision éditoriale (fusion avec redirection, ou contenu propre à la seconde).
- Le sitemap ne liste ni les huit pages `/signes-a-surveiller/…`, ni `/stats`, `/trouver-mon-conseiller-local` et
  `/carte-exposition-2026`, toutes indexables.
- Les pages `/signes-a-surveiller/…` portent cinq `h1` (un par section) au lieu d'un seul, relevé par le bloc
  « Référencement » de `/administration/audit-pages`. Les autres gabarits restent à passer en revue avec ce bloc.
- `public/images/home/meta-cover.png` est une capture de l'ancien site, sans aucun usage dans le code : à supprimer.
- `NEXT_PUBLIC_BASE_URL` n'est documentée nulle part ni confirmée sur staging ; sans elle, les aperçus de staging
  pointent vers l'image et le canonique de la production. **Préalable** : vérifier la valeur dans l'environnement de
  build de staging.
