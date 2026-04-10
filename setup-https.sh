#!/usr/bin/env bash
# ============================================================
#  setup-https.sh  –  Настройка HTTPS для macOS и Linux
#  Практика 15: HTTPS + App Shell
#
#  Использование:
#    chmod +x setup-https.sh
#    ./setup-https.sh
# ============================================================

set -e

echo ""
echo "================================================"
echo "  Настройка локального HTTPS (mkcert)"
echo "================================================"
echo ""

# ── Проверяем наличие mkcert ──────────────────────────────────
if ! command -v mkcert &> /dev/null; then
  echo "🔧 mkcert не найден. Устанавливаем..."
  echo ""

  if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    if ! command -v brew &> /dev/null; then
      echo "❌ Homebrew не найден. Установите Homebrew: https://brew.sh"
      exit 1
    fi
    brew install mkcert
    brew install nss  # для Firefox

  elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux (Ubuntu/Debian)
    sudo apt-get update -q
    sudo apt-get install -y libnss3-tools

    ARCH=$(uname -m)
    if [[ "$ARCH" == "x86_64" ]]; then
      MKCERT_URL="https://dl.filippo.io/mkcert/latest?for=linux/amd64"
    elif [[ "$ARCH" == "aarch64" ]]; then
      MKCERT_URL="https://dl.filippo.io/mkcert/latest?for=linux/arm64"
    else
      echo "❌ Неподдерживаемая архитектура: $ARCH"
      exit 1
    fi

    curl -JLo mkcert "$MKCERT_URL"
    chmod +x mkcert
    sudo mv mkcert /usr/local/bin/mkcert
    echo "✅ mkcert установлен"
  else
    echo "❌ Неизвестная ОС. Установите mkcert вручную: https://github.com/FiloSottile/mkcert"
    exit 1
  fi
else
  echo "✅ mkcert уже установлен: $(mkcert --version)"
fi

echo ""

# ── Устанавливаем корневой сертификат ─────────────────────────
echo "🔐 Устанавливаем корневой CA-сертификат в систему..."
mkcert -install
echo ""

# ── Генерируем сертификат для localhost ───────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "📜 Генерируем сертификаты для localhost..."
mkcert localhost 127.0.0.1 ::1

echo ""
echo "================================================"
echo "  ✅ Готово!"
echo "================================================"
echo ""
echo "  Созданы файлы:"
echo "  • localhost.pem      (сертификат)"
echo "  • localhost-key.pem  (приватный ключ)"
echo ""
echo "  Теперь запустите сервер:"
echo ""
echo "    node server.js"
echo ""
echo "  Откройте в браузере:"
echo "    https://localhost:3000"
echo ""
