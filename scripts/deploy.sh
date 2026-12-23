#!/usr/bin/env bash
# Lokalny skrypt deployu pulseBoard na serwer produkcyjny.
# Użycie:
#   ./scripts/deploy.sh            # deploy na domyślny serwer
#   ./scripts/deploy.sh user@host  # deploy na inny host
set -euo pipefail

SERVER="${1:-root@192.168.83.152}"
REMOTE_DIR="/opt/pulseboard"
SSH_OPTS="-F /dev/null -o StrictHostKeyChecking=no"

# Upewnij się, że skrypt jest uruchamiany z katalogu projektu
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR/.."

echo ""
echo "══════════════════════════════════════"
echo "  pulseBoard deploy → $SERVER"
echo "══════════════════════════════════════"
echo ""

# 1. Buduj frontend lokalnie
echo "▶ [1/4] Build frontendu..."
npm run build
echo "    OK — dist/ gotowy"
echo ""

# 2. Wyślij pliki na serwer
echo "▶ [2/4] Sync plików na serwer..."
rsync -az --delete \
  -e "ssh $SSH_OPTS" \
  --exclude='.git' \
  --exclude='node_modules' \
  --exclude='*.sqlite' \
  --exclude='.env*' \
  --exclude='test-results' \
  --exclude='tests' \
  --exclude='.cursor' \
  --exclude='.gitmeta' \
  ./ "$SERVER:$REMOTE_DIR/"
echo "    OK — pliki zsynchronizowane"
echo ""

# 3. Instaluj zależności backendu na serwerze (tylko produkcyjne)
echo "▶ [3/4] Instalacja zależności backendu na serwerze..."
ssh $SSH_OPTS "$SERVER" bash <<REMOTE
  set -euo pipefail
  cd "$REMOTE_DIR"
  npm ci --omit=dev 2>&1 | tail -3
  echo "    OK — node_modules zaktualizowane"
REMOTE
echo ""

# 4. Restart PM2
echo "▶ [4/4] Restart aplikacji (PM2)..."
ssh $SSH_OPTS "$SERVER" bash <<REMOTE
  set -euo pipefail
  if pm2 describe pulseboard &>/dev/null; then
    pm2 restart pulseboard --update-env
  else
    pm2 start "$REMOTE_DIR/server/index.js" --name pulseboard --cwd "$REMOTE_DIR"
  fi
  pm2 save --force
  echo ""
  pm2 list
REMOTE

echo ""
echo "══════════════════════════════════════"
echo "  Deploy zakończony pomyślnie!"
echo "  http://192.168.83.152"
echo "══════════════════════════════════════"
echo ""
echo "Przydatne polecenia:"
echo "  ssh $SERVER 'pm2 logs pulseboard --lines 50'"
echo "  ssh $SERVER 'pm2 status'"
echo ""
