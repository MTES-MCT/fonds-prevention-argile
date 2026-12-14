#!/usr/bin/env bash
# Cherche des adresses IP dans les journaux Scalingo d'une app et de sa base PostgreSQL. Lecture seule.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage : bash scripts/ops/securite/chercher-ip-suspectes.sh --env staging|production --ips <fichier> [options]

--ips désigne le fichier des adresses à chercher : une par ligne, lignes vides et commentaires (#) ignorés.
Le garder hors du dépôt, qui est public : une adresse IP est une donnée personnelle.

Se lance depuis un poste connecté au CLI Scalingo (scalingo login), pas dans un one-off.
Lit les journaux récents et les archives de l'app et de sa base, et l'historique des actions,
puis y cherche les adresses. N'écrit rien sur Scalingo. Les journaux téléchargés sont effacés
à la fin : seuls le rapport et les lignes trouvées, expurgées des jetons, sont gardés.

Codes de sortie :
  0  aucune adresse trouvée, toutes les sources lues sur toute la période
  1  au moins une adresse trouvée dans la période
  3  aucune adresse trouvée, mais investigation incomplète (source illisible, période non couverte,
     journaux du routeur absents) : le résultat ne prouve rien
  2  erreur d'usage

Options :
  --depuis <date>    Début de la période, AAAA-MM-JJ (défaut : 2026-11-29)
  --pages <n>         Pages d'archives ou d'historique parcourues au plus, par source (défaut : 30)
  --lignes <n>        Lignes de journaux récents lues, par source (défaut : 20000)
  --sortie <dossier>  Dossier du rapport (défaut : ~/fpa-recherche-ip/<env>-<horodatage>)
EOF
}

ENVIRONNEMENT=""
FICHIER_IPS=""
DEPUIS="2026-11-29"
PAGES=30
LIGNES=20000
SORTIE=""

while [ $# -gt 0 ]; do
  case "$1" in
    --env) ENVIRONNEMENT="${2:-}"; shift 2 ;;
    --ips) FICHIER_IPS="${2:-}"; shift 2 ;;
    --depuis) DEPUIS="${2:-}"; shift 2 ;;
    --pages) PAGES="${2:-}"; shift 2 ;;
    --lignes) LIGNES="${2:-}"; shift 2 ;;
    --sortie) SORTIE="${2:-}"; shift 2 ;;
    -h | --help) usage; exit 0 ;;
    *) echo "Option inconnue : $1" >&2; usage >&2; exit 2 ;;
  esac
done

case "$ENVIRONNEMENT" in
  staging) APP="fonds-argile-staging"; REGION="osc-fr1" ;;
  production) APP="fonds-argile"; REGION="osc-secnum-fr1" ;;
  *) echo "--env staging ou --env production est obligatoire." >&2; usage >&2; exit 2 ;;
esac

if ! printf '%s' "$DEPUIS" | grep -qE '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'; then
  echo "--depuis attend une date AAAA-MM-JJ." >&2; exit 2
fi
if ! printf '%s%s' "$PAGES" "$LIGNES" | grep -qE '^[0-9]+$'; then
  echo "--pages et --lignes attendent des nombres." >&2; exit 2
fi
[ -n "$FICHIER_IPS" ] || { echo "--ips <fichier> est obligatoire." >&2; usage >&2; exit 2; }
[ -r "$FICHIER_IPS" ] || { echo "Fichier d'adresses illisible : $FICHIER_IPS" >&2; exit 2; }
command -v scalingo >/dev/null || { echo "CLI scalingo introuvable." >&2; exit 2; }

umask 077
HORODATAGE="$(date +%Y%m%d-%H%M%S)"
SORTIE="${SORTIE:-$HOME/fpa-recherche-ip/$ENVIRONNEMENT-$HORODATAGE}"
mkdir -p "$SORTIE"
chmod 700 "$SORTIE"
TRAVAIL="$(mktemp -d)"
trap 'rm -rf "$TRAVAIL"' EXIT

IPS="$TRAVAIL/ips.txt"
sed -e 's/#.*//' -e 's/[[:space:]]//g' "$FICHIER_IPS" | grep -v '^$' | sort -u >"$IPS"
NB_IPS="$(wc -l <"$IPS" | tr -d ' ')"
[ "$NB_IPS" -gt 0 ] || { echo "Aucune adresse dans $FICHIER_IPS." >&2; exit 2; }

INCOMPLET="$TRAVAIL/incomplet.txt"
: >"$INCOMPLET"
incomplet() { printf '%s\n' "$*" >>"$INCOMPLET"; }
journal() { printf '%s\n' "$*" >&2; }

# Les erreurs du CLI vont dans un fichier de travail : elles peuvent citer des URL signées.
sc() { scalingo --app "$APP" --region "$REGION" "$@" 2>>"$TRAVAIL/erreurs-cli.log"; }
sc_source() {
  local source="$1"; shift
  if [ "$source" = "app" ]; then sc "$@"; else sc "$@" --addon postgresql; fi
}

# Première date de la ligne, ramenée à AAAA-MM-JJ (le CLI écrit parfois AAAA/MM/JJ).
premiere_date() { sed -nE 's#^[^0-9]*(20[0-9]{2})[-/]([0-9]{2})[-/]([0-9]{2}).*#\1-\2-\3#p'; }

# Retire des lignes gardées ce qui donnerait un accès : jetons d'URL, mots de passe, en-têtes.
expurger() {
  sed -E \
    -e 's#((code|state|token|claim_token|prefill_token|sig|signature|password|secret|key|access_token|id_token|X-Amz-Signature|X-Amz-Credential|temp_url_sig)=)[^&[:space:]"]*#\1[expurgé]#g' \
    -e 's#(/claim-dossier/|/validation/)[^/?[:space:]"]+#\1[expurgé]#g' \
    -e 's#(postgres(ql)?://)[^@[:space:]]*@#\1[expurgé]@#g' \
    -e 's#([Bb]earer )[A-Za-z0-9._~+/=-]+#\1[expurgé]#g'
}

collecter() {
  local source="$1"
  local fichier="$TRAVAIL/$source.log" vues="$TRAVAIL/$source.urls-vues"
  local archives=0 echecs=0 page=0 url nouvelles listage
  : >"$fichier"
  : >"$vues"

  journal "[$source] journaux récents ($LIGNES lignes)..."
  if ! sc_source "$source" logs --lines "$LIGNES" >>"$fichier"; then
    incomplet "$source : journaux récents illisibles"
  fi

  while [ "$page" -lt "$PAGES" ]; do
    journal "[$source] archives, page $page..."
    if ! listage="$(sc_source "$source" logs-archives --page "$page")"; then
      incomplet "$source : liste des archives illisible (page $page)"
      break
    fi
    printf '%s\n' "$listage" | grep -oE 'https://[^[:space:]"]+' >"$TRAVAIL/page.urls" || true
    nouvelles=0
    while IFS= read -r url; do
      if grep -qxF "$url" "$vues"; then continue; fi
      printf '%s\n' "$url" >>"$vues"
      nouvelles=$((nouvelles + 1))
      # URL signée passée par l'entrée standard, pas en argument visible dans la liste des processus.
      if printf 'url = "%s"\n' "$url" | curl -sfL --max-time 120 -K - -o "$TRAVAIL/archive"; then
        gzip -cdf "$TRAVAIL/archive" >>"$fichier" 2>/dev/null || cat "$TRAVAIL/archive" >>"$fichier"
        archives=$((archives + 1))
      else
        echecs=$((echecs + 1))
      fi
      rm -f "$TRAVAIL/archive"
    done <"$TRAVAIL/page.urls"
    if [ "$nouvelles" -eq 0 ]; then break; fi
    page=$((page + 1))
  done
  if [ "$echecs" -gt 0 ]; then incomplet "$source : $echecs archive(s) non téléchargée(s)"; fi
  if [ "$page" -ge "$PAGES" ]; then incomplet "$source : limite de $PAGES pages d'archives atteinte (relancer avec --pages plus grand)"; fi

  printf '%s %s %s\n' "$archives" "$echecs" "$page" >"$TRAVAIL/$source.bilan"
}

# Historique paginé jusqu'à une page entièrement antérieure à --depuis. $1 = fichier, $2 = libellé, reste = commande.
historique() {
  local sortie="$1" libelle="$2"; shift 2
  local p=1 contenu dates precedent=""
  : >"$sortie"
  while [ "$p" -le "$PAGES" ]; do
    if ! contenu="$("$@" --page "$p" --per-page 100 2>>"$TRAVAIL/erreurs-cli.log")"; then
      incomplet "$libelle : illisible (page $p)"
      return 0
    fi
    if [ -z "$contenu" ] || [ "$contenu" = "$precedent" ]; then return 0; fi
    printf '%s\n' "$contenu" >>"$sortie"
    precedent="$contenu"
    dates="$(printf '%s\n' "$contenu" | premiere_date | sort -u)"
    if [ -n "$dates" ] && [[ "$(printf '%s\n' "$dates" | tail -n 1)" < "$DEPUIS" ]]; then return 0; fi
    p=$((p + 1))
  done
  incomplet "$libelle : limite de $PAGES pages atteinte avant le $DEPUIS"
}

RAPPORT="$SORTIE/rapport.md"
TOTAL_TROUVEES=0

{
  echo "# Recherche d'adresses IP — $ENVIRONNEMENT ($APP)"
  echo
  echo "- Lancée le : $(date '+%Y-%m-%d %H:%M:%S %Z')"
  echo "- Adresses cherchées : $NB_IPS (fichier \`$(basename "$FICHIER_IPS")\`)"
  echo "- Période : depuis le $DEPUIS"
  echo
} >"$RAPPORT"

for SOURCE in app postgresql; do
  collecter "$SOURCE"
  read -r ARCHIVES ECHECS PAGES_LUES <"$TRAVAIL/$SOURCE.bilan"
  FICHIER="$TRAVAIL/$SOURCE.log"
  NB_LIGNES="$(wc -l <"$FICHIER" | tr -d ' ')"
  premiere_date <"$FICHIER" | sort -u >"$TRAVAIL/$SOURCE.dates"
  PREMIERE="$(head -n 1 "$TRAVAIL/$SOURCE.dates")"
  DERNIERE="$(tail -n 1 "$TRAVAIL/$SOURCE.dates")"
  LIGNES_ROUTEUR="$(grep -ciE '\[router\]' "$FICHIER" || true)"

  if [ "$NB_LIGNES" -eq 0 ]; then
    incomplet "$SOURCE : aucune ligne lue"
  elif [ -z "$PREMIERE" ]; then
    incomplet "$SOURCE : aucune date lisible, période couverte inconnue"
  elif [[ "$PREMIERE" > "$DEPUIS" ]]; then
    incomplet "$SOURCE : les journaux commencent le $PREMIERE, après le $DEPUIS"
  fi
  if [ "$SOURCE" = "app" ] && [ "$LIGNES_ROUTEUR" -eq 0 ]; then
    incomplet "app : aucune ligne du routeur, l'adresse des visiteurs n'est pas dans les journaux"
  fi

  # -w : 1.2.3.4 ne doit pas correspondre dans 11.2.3.45. Tri par date : dans la période, avant, ou sans date.
  grep -wFf "$IPS" "$FICHIER" >"$TRAVAIL/$SOURCE.brut" || true
  : >"$TRAVAIL/$SOURCE.periode"
  : >"$TRAVAIL/$SOURCE.sansdate"
  AVANT=0
  while IFS= read -r LIGNE; do
    D="$(printf '%s\n' "$LIGNE" | premiere_date)"
    if [ -z "$D" ]; then
      printf '%s\n' "$LIGNE" >>"$TRAVAIL/$SOURCE.sansdate"
    elif [[ "$D" < "$DEPUIS" ]]; then
      AVANT=$((AVANT + 1))
    else
      printf '%s\n' "$LIGNE" >>"$TRAVAIL/$SOURCE.periode"
    fi
  done <"$TRAVAIL/$SOURCE.brut"

  TROUVEES="$SORTIE/lignes-$SOURCE.txt"
  cat "$TRAVAIL/$SOURCE.periode" "$TRAVAIL/$SOURCE.sansdate" | sort -u | expurger >"$TROUVEES"
  NB_PERIODE="$(wc -l <"$TRAVAIL/$SOURCE.periode" | tr -d ' ')"
  NB_SANSDATE="$(wc -l <"$TRAVAIL/$SOURCE.sansdate" | tr -d ' ')"
  TOTAL_TROUVEES=$((TOTAL_TROUVEES + NB_PERIODE + NB_SANSDATE))
  if [ ! -s "$TROUVEES" ]; then rm -f "$TROUVEES"; fi

  {
    if [ "$SOURCE" = "app" ]; then echo "## Journaux de l'app"; else echo "## Journaux de la base PostgreSQL"; fi
    echo
    echo "- Lignes lues : $NB_LIGNES (archives téléchargées : $ARCHIVES, en échec : $ECHECS, pages d'archives lues : $PAGES_LUES)"
    if [ -n "$PREMIERE" ]; then echo "- Période couverte : du $PREMIERE au $DERNIERE"; fi
    echo "- Lignes de routeur : $LIGNES_ROUTEUR"
    echo "- Lignes contenant une adresse, depuis le $DEPUIS : **$NB_PERIODE** ; sans date lisible : $NB_SANSDATE ; antérieures (non gardées) : $AVANT"
    if [ -s "$TROUVEES" ]; then
      echo
      echo "| Adresse | Lignes gardées |"
      echo "| ------- | -------------- |"
      while IFS= read -r IP; do
        N="$(grep -cwF "$IP" "$TROUVEES" || true)"
        if [ "$N" -gt 0 ]; then echo "| $IP | $N |"; fi
      done <"$IPS"
      echo
      echo "Détail, jetons expurgés : \`$(basename "$TROUVEES")\`. Examiner chaque ligne avec son heure, le compte et l'action."
    fi
    echo
  } >>"$RAPPORT"
done

journal "Historique des actions sur l'app et sur le compte..."
historique "$SORTIE/timeline-app.txt" "historique de l'app" scalingo --app "$APP" --region "$REGION" timeline
for R in osc-fr1 osc-secnum-fr1; do
  historique "$SORTIE/timeline-compte-$R.txt" "historique du compte ($R)" scalingo --region "$R" user-timeline
done
grep -wFf "$IPS" "$SORTIE"/timeline-*.txt >"$TRAVAIL/timeline.hits" 2>/dev/null || true
NB_TIMELINE="$(wc -l <"$TRAVAIL/timeline.hits" | tr -d ' ')"
TOTAL_TROUVEES=$((TOTAL_TROUVEES + NB_TIMELINE))

{
  echo "## Historique des actions"
  echo
  echo "Lignes contenant une adresse : **$NB_TIMELINE**. À relire à la main depuis le $DEPUIS : changement de variables, déploiement, one-off, collaborateur ou clé ajoutés qui ne viennent pas de l'équipe."
  echo
  echo "- \`timeline-app.txt\` : actions sur l'app"
  echo "- \`timeline-compte-osc-fr1.txt\`, \`timeline-compte-osc-secnum-fr1.txt\` : actions faites avec ton compte, par région"
  echo
  echo "## Complétude"
  echo
  if [ -s "$INCOMPLET" ]; then
    echo "**Investigation incomplète** : un résultat vide ne prouve pas l'absence d'accès."
    echo
    sed 's/^/- /' "$INCOMPLET"
    echo
    echo "Pour ce qui manque, demander au support Scalingo les journaux et les métadonnées de connexion de la période (ils en conservent même sans journaux du routeur)."
  else
    echo "Toutes les sources ont été lues sur toute la période."
  fi
  echo
  echo "## À chercher hors Scalingo"
  echo
  echo "Ces services ne sont pas lisibles par ce script. Y chercher les mêmes adresses depuis le $DEPUIS :"
  echo
  echo "- Brevo : historique de connexion du compte et journaux d'envoi (clé API)"
  echo "- Démarches Numériques : demander au support l'usage du jeton API par adresse IP"
  echo "- ProConnect et FranceConnect : demander aux équipes les appels faits avec le secret client"
  echo "- Matomo : journaux d'accès de l'instance, à demander à son administrateur"
  echo "- GitHub : journal d'audit de l'organisation (secrets d'environnement, \`CRON_SECRET\`)"
  echo
  echo "Adresses :"
  echo
  sed 's/^/- /' "$IPS"
} >>"$RAPPORT"

echo
echo "Rapport : $RAPPORT"
if [ "$TOTAL_TROUVEES" -gt 0 ]; then
  echo "ALERTE : $TOTAL_TROUVEES ligne(s) contiennent une adresse suspecte. Lire le rapport."
  exit 1
fi
if [ -s "$INCOMPLET" ]; then
  echo "Aucune adresse trouvée, mais investigation INCOMPLÈTE ($(wc -l <"$INCOMPLET" | tr -d ' ') point(s)) : voir la section Complétude du rapport."
  exit 3
fi
echo "Aucune adresse trouvée, toutes les sources lues sur toute la période."
