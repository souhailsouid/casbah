#!/usr/bin/env bash
# Déploiement de l'API La Casbah sur le VPS (stack séparée d'adel, même serveur).
# À lancer depuis le Mac. SSH par mot de passe : il est demandé une seule fois (connexion partagée).
#
#   scripts/deploy-vps.sh check            → place disque, mémoire, réseau Docker d'adel (ne modifie rien)
#   scripts/deploy-vps.sh deploy           → envoie ~/.casbah/api.env, met à jour /root/casbah, (re)construit l'API
#   scripts/deploy-vps.sh logs             → derniers journaux de l'API et du cron
#
# Le Caddy d'adel doit contenir le bloc api.la-casbah.eu (Caddyfile du dépôt adel-ai).
set -euo pipefail

VPS="${VPS:-root@185.214.135.114}"
ENV_FILE="${ENV_FILE:-$HOME/.casbah/api.env}"
REPO="https://github.com/souhailsouid/casbah.git"
SOCK="/tmp/casbah-ssh-$$"
SSH=(ssh -o ControlMaster=auto -o ControlPath="$SOCK" -o ControlPersist=120 "$VPS")
trap 'ssh -o ControlPath="$SOCK" -O exit "$VPS" 2>/dev/null || true' EXIT

cmd="${1:-}"
case "$cmd" in
  check)
    "${SSH[@]}" 'set -e
      echo "== Disque"; df -h / | tail -1
      echo "== Mémoire (Mo)"; free -m | sed -n 1,2p
      echo "== Docker"; docker system df
      echo "== Réseau d adel"; docker network ls --format "{{.Name}}" | grep -E "_adel$" || echo "(introuvable)"
      echo "== Caddy"; docker ps --format "{{.Names}}" | grep -i caddy || echo "(pas de conteneur caddy)"
      echo "== Casbah"; [ -d /root/casbah ] && git -C /root/casbah log --oneline -1 || echo "(pas encore installé)"'
    ;;

  deploy)
    [ -f "$ENV_FILE" ] || { echo "Secrets introuvables : $ENV_FILE" >&2; exit 1; }
    echo "→ Envoi des secrets vers /root/casbah.env"
    "${SSH[@]}" 'umask 077; cat > /root/casbah.env' < "$ENV_FILE"
    echo "→ Mise à jour du code et construction"
    "${SSH[@]}" "set -e
      avail=\$(df --output=avail -BG / | tail -1 | tr -dc 0-9)
      if [ \"\$avail\" -lt 3 ]; then echo \"Moins de 3 Go libres (\${avail} Go) : arrêt.\" >&2; exit 1; fi
      [ -d /root/casbah ] || git clone $REPO /root/casbah
      cd /root/casbah && git fetch -q origin && git reset -q --hard origin/main
      net=\$(docker network ls --format '{{.Name}}' | grep -E '_adel\$' | head -1)
      [ -n \"\$net\" ] || { echo 'Réseau Docker d adel introuvable' >&2; exit 1; }
      cd deploy/vps
      export ADEL_NETWORK=\$net APP_VERSION=\$(git rev-parse --short HEAD)
      docker compose build
      # Conteneurs créés sous l'ancien nom de service « api » : retirés juste avant la recréation (quelques secondes de coupure)
      docker ps -a --filter label=com.docker.compose.project=casbah --filter label=com.docker.compose.service=api -q | xargs -r docker rm -f
      docker compose up -d --remove-orphans
      docker image prune -f >/dev/null
      echo '→ Rechargement du Caddy d adel (prise en compte de api.la-casbah.eu)'
      cd /root/adel-ai && grep -q 'api.la-casbah.eu' Caddyfile \
        && docker compose -f docker-compose.prod.yml up -d --no-deps --force-recreate caddy \
        || echo 'ATTENTION : le Caddyfile d adel ne contient pas encore api.la-casbah.eu'
      sleep 8
      echo '→ Santé'; docker exec casbah-api node -e \"fetch('http://localhost:3000/health').then(r=>r.text()).then(console.log)\"
      docker ps --filter name=casbah --format '{{.Names}}  {{.Status}}'"
    ;;

  logs)
    "${SSH[@]}" 'docker logs --tail 50 casbah-api; echo "== cron"; docker logs --tail 20 casbah-cron'
    ;;

  *)
    sed -n 2,9p "$0"; exit 1 ;;
esac
