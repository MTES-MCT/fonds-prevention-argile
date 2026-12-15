#!/usr/bin/env bash
# Relève des empreintes HMAC des secrets Scalingo et vérifie qu'une rotation les a tous changés. N'affiche aucune valeur.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage :
  bash scripts/ops/securite/empreintes-secrets.sh releve --env staging|production --etape avant|apres --dossier <dossier>
  bash scripts/ops/securite/empreintes-secrets.sh compare --dossier <dossier>

releve   Lit les variables de l'app sur Scalingo et enregistre, pour chaque secret attendu, une empreinte
         HMAC-SHA256 calculée avec une clé tirée au hasard pour la session (jamais la valeur).
         Échoue si la lecture est vide, si un secret attendu manque, ou si une variable qui ressemble
         à un secret n'est pas suivie.
compare  Échoue si un secret n'a pas changé entre « avant » et « apres », a disparu, ou est partagé
         entre staging et production. Signale aussi les secrets déjà partagés avant la rotation.

Le dossier ne contient que des empreintes et la clé de session : le supprimer en fin de rotation.
EOF
}

# Secrets suivis. DATABASE_URL est à part : elle peut être un alias de SCALINGO_POSTGRESQL_URL.
SECRETS="JWT_SECRET CRON_SECRET BREVO_WEBHOOK_SECRET RGA_ENCRYPTION_KEY NEXT_SERVER_ACTIONS_ENCRYPTION_KEY DEMARCHES_SIMPLIFIEES_GRAPHQL_API_KEY BREVO_API_KEY PC_CLIENT_SECRET FC_CLIENT_SECRET MATOMO_API_TOKEN SCALINGO_POSTGRESQL_URL"

# Noms qui ressemblent à un secret sans en être un (URL publiques, identifiants, réglages).
NON_SECRETS='NEXT_PUBLIC_.*|BASE_URL|KIT_COMMUNICATION_URL|(FC|PC)_(BASE|CALLBACK|POST_LOGOUT)_URL|DEMARCHES_SIMPLIFIEES_(GRAPHQL|REST)_API_URL|DATABASE_URL'

COMMANDE="${1:-}"
[ -n "$COMMANDE" ] && shift
ENVIRONNEMENT=""
ETAPE=""
DOSSIER=""
while [ $# -gt 0 ]; do
  case "$1" in
    --env) ENVIRONNEMENT="${2:-}"; shift 2 ;;
    --etape) ETAPE="${2:-}"; shift 2 ;;
    --dossier) DOSSIER="${2:-}"; shift 2 ;;
    -h | --help) usage; exit 0 ;;
    *) echo "Option inconnue : $1" >&2; usage >&2; exit 2 ;;
  esac
done

[ -n "$DOSSIER" ] || { echo "--dossier est obligatoire." >&2; usage >&2; exit 2; }
umask 077
mkdir -p "$DOSSIER"
chmod 700 "$DOSSIER"
CLE="$DOSSIER/cle-hmac"
# Copie brute des variables : effacée quoi qu'il arrive, elle contient les valeurs.
BRUT=""
trap 'rm -f "$BRUT"' EXIT

releve() {
  case "$ENVIRONNEMENT" in
    staging) APP="fonds-argile-staging"; REGION="osc-fr1" ;;
    production) APP="fonds-argile"; REGION="osc-secnum-fr1" ;;
    *) echo "--env staging ou --env production est obligatoire." >&2; exit 2 ;;
  esac
  case "$ETAPE" in
    avant | apres) ;;
    *) echo "--etape avant ou --etape apres est obligatoire." >&2; exit 2 ;;
  esac
  command -v scalingo >/dev/null || { echo "CLI scalingo introuvable." >&2; exit 2; }
  [ -s "$CLE" ] || openssl rand -hex 32 >"$CLE"

  local sortie
  BRUT="$(mktemp "$DOSSIER/.env.XXXXXX")"
  local brut="$BRUT"
  if ! scalingo --app "$APP" --region "$REGION" env >"$brut" 2>/dev/null; then
    echo "Lecture des variables de $APP impossible : rien n'est enregistré." >&2
    rm -f "$brut"
    exit 1
  fi
  if ! grep -qE '^[A-Z_][A-Z0-9_]*=' "$brut"; then
    echo "Aucune variable lue pour $APP : rien n'est enregistré." >&2
    rm -f "$brut"
    exit 1
  fi

  sortie="$DOSSIER/$ENVIRONNEMENT-$ETAPE.txt"
  : >"$sortie"
  local manquants=0 nom ligne valeur cle_hmac
  cle_hmac="$(cat "$CLE")"
  for nom in $SECRETS DATABASE_URL; do
    ligne="$(grep -m1 "^$nom=" "$brut" || true)"
    if [ -z "$ligne" ]; then
      if [ "$nom" != "DATABASE_URL" ]; then
        manquants=$((manquants + 1))
        echo "MANQUANT : $nom" >&2
      fi
      printf '%s ABSENTE\n' "$nom" >>"$sortie"
      continue
    fi
    # Découpage au premier « = » : une valeur base64 garde ses « = » finaux.
    valeur="${ligne#*=}"
    printf '%s %s\n' "$nom" "$(printf '%s' "$valeur" | openssl dgst -sha256 -hmac "$cle_hmac" -r | cut -c1-16)" >>"$sortie"
  done

  local non_suivies
  non_suivies="$(cut -d= -f1 "$brut" | grep -E 'SECRET|KEY|TOKEN|PASSWORD|PASS|_URL$' | grep -vxE "$(echo "$SECRETS" | tr ' ' '|')|$NON_SECRETS" || true)"
  rm -f "$brut"

  local db scalingo_db
  db="$(awk '$1 == "DATABASE_URL" {print $2}' "$sortie")"
  scalingo_db="$(awk '$1 == "SCALINGO_POSTGRESQL_URL" {print $2}' "$sortie")"

  echo "Empreintes $ETAPE de $ENVIRONNEMENT enregistrées : $sortie"
  if [ "$db" = "ABSENTE" ]; then
    echo "DATABASE_URL : absente (les scripts ops retombent sur DB_*)."
  elif [ "$db" = "$scalingo_db" ]; then
    echo "DATABASE_URL : alias de SCALINGO_POSTGRESQL_URL (même valeur)."
  else
    echo "DATABASE_URL : DIFFÉRENTE de SCALINGO_POSTGRESQL_URL. Les scripts ops la lisent en premier : vérifier laquelle est à jour avant toute autre action."
  fi

  local code=0
  if [ "$manquants" -gt 0 ]; then
    echo "ÉCHEC : $manquants secret(s) attendu(s) absent(s) de $APP." >&2
    code=1
  fi
  if [ -n "$non_suivies" ]; then
    echo "ÉCHEC : variables qui ressemblent à un secret mais ne sont pas suivies par la routine :" >&2
    printf '  %s\n' $non_suivies >&2
    echo "Les ajouter à SECRETS (ou à NON_SECRETS) et à la routine avant de continuer." >&2
    code=1
  fi
  return "$code"
}

# Valeur de la colonne 2 pour un nom, dans un fichier d'empreintes.
empreinte() { awk -v n="$1" '$1 == n {print $2}' "$2"; }

compare() {
  local code=0 env avant apres nom e_av e_ap verifies=0
  for env in staging production; do
    avant="$DOSSIER/$env-avant.txt"
    apres="$DOSSIER/$env-apres.txt"
    if [ ! -s "$avant" ] || [ ! -s "$apres" ]; then
      echo "$env : relevé « avant » ou « apres » manquant, comparaison impossible." >&2
      code=1
      continue
    fi
    verifies=$((verifies + 1))
    for nom in $SECRETS; do
      e_av="$(empreinte "$nom" "$avant")"
      e_ap="$(empreinte "$nom" "$apres")"
      if [ -z "$e_ap" ] || [ "$e_ap" = "ABSENTE" ]; then
        echo "$env : $nom ABSENTE après la rotation." >&2
        code=1
      elif [ "$e_av" = "$e_ap" ]; then
        echo "$env : $nom INCHANGÉE." >&2
        code=1
      fi
    done
    e_av="$(empreinte DATABASE_URL "$avant")"
    e_ap="$(empreinte DATABASE_URL "$apres")"
    if [ "$e_ap" != "ABSENTE" ] && [ "$e_ap" = "$e_av" ]; then
      echo "$env : DATABASE_URL inchangée alors qu'elle existe : elle pointe encore sur l'ancien mot de passe." >&2
      code=1
    fi
  done

  local etape fs fp
  for etape in avant apres; do
    fs="$DOSSIER/staging-$etape.txt"
    fp="$DOSSIER/production-$etape.txt"
    [ -s "$fs" ] && [ -s "$fp" ] || continue
    for nom in $SECRETS; do
      e_av="$(empreinte "$nom" "$fs")"
      e_ap="$(empreinte "$nom" "$fp")"
      if [ -n "$e_av" ] && [ "$e_av" != "ABSENTE" ] && [ "$e_av" = "$e_ap" ]; then
        if [ "$etape" = "avant" ]; then
          echo "INFO : $nom était PARTAGÉ entre staging et production avant la rotation : ne révoquer l'ancienne valeur qu'une fois les deux environnements basculés."
        else
          echo "$nom est PARTAGÉ entre staging et production après la rotation." >&2
          code=1
        fi
      fi
    done
  done

  if [ "$code" -eq 0 ] && [ "$verifies" -eq 2 ]; then
    echo "OK : tous les secrets ont changé sur les deux environnements, aucun n'est partagé."
  fi
  return "$code"
}

case "$COMMANDE" in
  releve) releve ;;
  compare) compare ;;
  -h | --help | "") usage; [ -n "$COMMANDE" ] ;;
  *) echo "Commande inconnue : $COMMANDE" >&2; usage >&2; exit 2 ;;
esac
