# 📝 Мои заметки — PWA-приложение

**Практические занятия №13–17**  
Дисциплина: «Фронтенд и бэкенд разработка»  
ИПТИП · Кафедра индустриального программирования · 4 семестр, 2025/2026

---

## Что реализовано

| Практика | Тема | Что сделано |
|----------|------|-------------|
| №13 | Service Worker | Регистрация SW, кэширование статики, офлайн-режим |
| №14 | Web App Manifest | `manifest.json`, иконки 9 размеров, установка как PWA |
| №15 | HTTPS + App Shell | HTTPS-сервер, App Shell, Cache First / Network First |
| №16 | WebSocket + Push | Socket.IO, toast-уведомления, Web Push API, VAPID |
| №17 | Детализация Push | Напоминания по времени, кнопка «Отложить на 5 минут», snooze |

---

## Структура проекта

```
notes-app/
├── content/
│   ├── home.html          # Формы заметок + список
│   └── about.html         # Статус системы
├── icons/                 # Иконки 16–512px + ico
├── index.html             # App Shell (шапка, навигация, WS-статус)
├── app.js                 # Логика: навигация, заметки, WS, Push
├── sw.js                  # Service Worker (кэш + push + snooze)
├── manifest.json          # Web App Manifest
├── server.js              # Node.js сервер (Express + Socket.IO + web-push)
├── package.json           # npm-зависимости
├── setup-https.sh         # Настройка HTTPS (macOS/Linux)
├── setup-https.bat        # Настройка HTTPS (Windows)
└── README.md
```

---

## Быстрый старт

### 1. Установка зависимостей

```bash
npm install
```

### 2. Запуск (HTTP — для разработки)

```bash
node server.js
# → http://localhost:3001
```

> Service Worker работает на `localhost` по HTTP — это стандартное исключение браузеров.

### 3. Запуск с HTTPS (рекомендуется для Практики 15)

**macOS / Linux:**
```bash
chmod +x setup-https.sh
./setup-https.sh      # один раз: установка mkcert + генерация сертификатов
node server.js        # запуск
# → https://localhost:3001
```

**Windows** (от имени Администратора):
```bat
setup-https.bat       :: один раз
node server.js
```

**Вручную (любая ОС):**
```bash
mkcert -install
mkcert localhost 127.0.0.1 ::1
node server.js
```

### 4. Альтернатива через http-server

```bash
npm install -g http-server

# HTTP
http-server -p 3001

# HTTPS
http-server --ssl --cert localhost.pem --key localhost-key.pem -p 3001
```

---

## Проверка функционала

### Практика 13–15 (Service Worker, Manifest, App Shell)
1. Открыть `http://localhost:3001`
2. DevTools → Application → Service Workers — должен быть активен
3. DevTools → Application → Cache Storage — два кэша: `app-shell-v3`, `dynamic-content-v1`
4. DevTools → Application → Manifest — все поля, иконки
5. Network → Offline + перезагрузить — приложение работает из кэша

### Практика 16 (WebSocket + Push)
1. `node server.js`
2. Открыть `http://localhost:3001`
3. Нажать «🔔 Включить уведомления» → разрешить
4. Открыть вторую вкладку с тем же адресом
5. В первой вкладке добавить заметку
   - Во второй вкладке появится toast (WebSocket)
   - Придёт системное push-уведомление
6. «🔕 Отключить» — push перестают приходить, toast продолжают

### Практика 17 (Напоминания + Snooze)
1. В форме «Заметка с напоминанием» ввести текст и выбрать время (через 1–2 минуты)
2. Нажать «＋ С напоминанием»
3. Дождаться — придёт push с кнопкой «⏰ Отложить на 5 минут»
4. Нажать кнопку — сервер перенесёт напоминание на 5 минут
5. Через 5 минут придёт повторное push-уведомление

---

## Архитектура

### Стратегии кэширования

| Запрос | Стратегия | Кэш |
|--------|-----------|-----|
| App Shell (`/`, `/index.html`, `/app.js`, иконки…) | Cache First | `app-shell-v3` |
| `/content/*` | Network First | `dynamic-content-v2` |
| Внешние CDN (Socket.IO, Chota) | Пропуск | — |

### WebSocket события

| Событие | Направление | Описание |
|---------|------------|---------|
| `newTask` | клиент → сервер | Добавлена обычная заметка |
| `newReminder` | клиент → сервер | Заметка с напоминанием |
| `taskAdded` | сервер → все клиенты | Broadcast новой заметки |
| `reminderScheduled` | сервер → клиент | Подтверждение планирования |

### REST-эндпоинты

| Метод | URL | Описание |
|-------|-----|---------|
| GET | `/vapid-public-key` | Публичный VAPID-ключ для клиента |
| POST | `/subscribe` | Сохранить push-подписку |
| POST | `/unsubscribe` | Удалить push-подписку |
| POST | `/snooze?reminderId=N` | Отложить напоминание на 5 мин |
