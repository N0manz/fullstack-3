// ============================================================
//  server.js  –  Сервер с HTTP/HTTPS, Socket.IO, Push, Reminders
//  Практические занятия 13–17
// ============================================================

const express    = require('express');
const http       = require('http');
const https      = require('https');
const socketIo   = require('socket.io');
const webpush    = require('web-push');
const bodyParser = require('body-parser');
const cors       = require('cors');
const path       = require('path');
const fs         = require('fs');

// ── VAPID-ключи (Практика 16) ─────────────────────────────────
const vapidKeys = {
  publicKey:  'BDVyUgVF-q4zd-2IjrtsqaGc6qdVfvY8wrphV3aubf-Wcn5sKNDATfTT1AmWGiTdS8dczoGCTLbElYZ2MOnsJnA',
  privateKey: 'PcDbMltGzQ-kBF1iV3aPQsGKzE1M8IQQS3wng4_efI0'
};

webpush.setVapidDetails(
  'mailto:notes-app@example.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, './')));

let subscriptions = [];
const reminders   = new Map();

// ── HTTP или HTTPS сервер ─────────────────────────────────────
const certPath = path.join(__dirname, 'localhost+2.pem');
const keyPath  = path.join(__dirname, 'localhost+2-key.pem');
let server;
const PORT = 3001;

if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
  server = https.createServer({ cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) }, app);
  console.log('\n🔒 Режим: HTTPS');
} else {
  server = http.createServer(app);
  console.log('\n⚠️  Сертификаты не найдены → HTTP (SW работает на localhost)');
}

// ── Socket.IO ─────────────────────────────────────────────────
const io = socketIo(server, { cors: { origin: '*', methods: ['GET', 'POST'] } });

function sendPushToAll(payload) {
  const data = JSON.stringify(payload);
  subscriptions.forEach(sub => {
    webpush.sendNotification(sub, data).catch(err => {
      if (err.statusCode === 410 || err.statusCode === 404) {
        subscriptions = subscriptions.filter(s => s.endpoint !== sub.endpoint);
      }
    });
  });
}

function scheduleReminder(id, text, reminderTime) {
  const delay = reminderTime - Date.now();
  if (delay <= 0) return;
  const timeoutId = setTimeout(() => {
    sendPushToAll({ title: '🔔 Напоминание', body: text, reminderId: id });
    reminders.delete(id);
  }, delay);
  reminders.set(id, { timeoutId, text, reminderTime });
  console.log(`[Reminder] id=${id} через ${Math.round(delay/1000)}с: "${text}"`);
}

io.on('connection', (socket) => {
  console.log(`[WS] Подключён: ${socket.id}`);

  socket.on('newTask', (task) => {
    io.emit('taskAdded', task);
    sendPushToAll({ title: '📝 Новая заметка', body: task.text });
  });

  socket.on('newReminder', ({ id, text, reminderTime }) => {
    scheduleReminder(id, text, reminderTime);
    socket.emit('reminderScheduled', { id, reminderTime });
  });

  socket.on('disconnect', () => console.log(`[WS] Отключён: ${socket.id}`));
});

// ── REST-эндпоинты ────────────────────────────────────────────
app.get('/vapid-public-key', (req, res) => res.json({ publicKey: vapidKeys.publicKey }));

app.post('/subscribe', (req, res) => {
  const sub = req.body;
  if (!subscriptions.some(s => s.endpoint === sub.endpoint)) {
    subscriptions.push(sub);
    console.log(`[Push] +подписка (всего: ${subscriptions.length})`);
  }
  res.status(201).json({ message: 'OK' });
});

app.post('/unsubscribe', (req, res) => {
  subscriptions = subscriptions.filter(s => s.endpoint !== req.body.endpoint);
  console.log(`[Push] -подписка (всего: ${subscriptions.length})`);
  res.status(200).json({ message: 'OK' });
});

app.post('/snooze', (req, res) => {
  const reminderId = parseInt(req.query.reminderId, 10);
  if (!reminderId || !reminders.has(reminderId)) {
    return res.status(404).json({ error: 'Не найдено' });
  }
  const reminder = reminders.get(reminderId);
  clearTimeout(reminder.timeoutId);
  const SNOOZE = 5 * 60 * 1000;
  const newTimeoutId = setTimeout(() => {
    sendPushToAll({ title: '⏰ Напоминание (отложено)', body: reminder.text, reminderId });
    reminders.delete(reminderId);
  }, SNOOZE);
  reminders.set(reminderId, { timeoutId: newTimeoutId, text: reminder.text, reminderTime: Date.now() + SNOOZE });
  console.log(`[Reminder] Отложено id=${reminderId} на 5 мин.`);
  res.status(200).json({ message: 'Отложено на 5 минут' });
});

// ── Запуск ────────────────────────────────────────────────────
server.listen(PORT, () => {
  const proto = fs.existsSync(certPath) ? 'https' : 'http';
  console.log(`\n✅ Сервер: ${proto}://localhost:${PORT}`);
  console.log('   Socket.IO + Push + Reminders активны\n');
});
