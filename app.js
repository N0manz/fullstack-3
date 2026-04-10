// ============================================================
//  app.js  –  Основная логика PWA «Мои заметки»
//  Практические занятия 13–17
// ============================================================

const contentDiv    = document.getElementById('app-content');
const homeBtn       = document.getElementById('home-btn');
const aboutBtn      = document.getElementById('about-btn');
const offlineBanner = document.getElementById('offline-banner');
const wsDot         = document.getElementById('ws-dot');
const wsLabel       = document.getElementById('ws-label');
const enablePushBtn = document.getElementById('enable-push');
const disablePushBtn= document.getElementById('disable-push');

// ── Офлайн-баннер ─────────────────────────────────────────────
function updateOnlineStatus() {
  offlineBanner.classList.toggle('visible', !navigator.onLine);
}
window.addEventListener('online',  updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
updateOnlineStatus();

// ── Socket.IO (Практика 16) ───────────────────────────────────
// Глобальная переменная — доступна из about.html
const socket = io('http://localhost:3001', { transports: ['websocket', 'polling'] });

socket.on('connect', () => {
  wsDot.classList.add('connected');
  wsLabel.textContent = 'WS подключён';
  console.log('[WS] Подключён:', socket.id);
});

socket.on('disconnect', () => {
  wsDot.classList.remove('connected');
  wsLabel.textContent = 'WS отключён';
  console.log('[WS] Отключён');
});

// Получаем событие от другого клиента — показываем toast
socket.on('taskAdded', (task) => {
  showToast(`📝 Новая заметка: ${task.text}`);
});

// Подтверждение, что напоминание запланировано
socket.on('reminderScheduled', ({ id, reminderTime }) => {
  showToast(`⏰ Напоминание запланировано на ${new Date(reminderTime).toLocaleTimeString()}`);
});

// ── Toast-уведомления (всплывашки) ────────────────────────────
function showToast(text, duration = 3500) {
  const toast = document.createElement('div');
  toast.className  = 'ws-toast';
  toast.textContent = text;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

// ── Навигация (App Shell) ─────────────────────────────────────
function setActiveButton(activeId) {
  [homeBtn, aboutBtn].forEach(btn => btn.classList.remove('active'));
  document.getElementById(activeId).classList.add('active');
}

async function loadContent(page) {
  contentDiv.innerHTML = '<div class="loading-spinner">Загрузка…</div>';
  try {
    const response = await fetch(`/content/${page}.html`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    contentDiv.innerHTML = await response.text();
    if (page === 'home') initNotes();
  } catch (err) {
    contentDiv.innerHTML = `
      <div style="text-align:center;padding:3rem;color:#888;">
        <div style="font-size:3rem;">📵</div>
        <p>Не удалось загрузить страницу.</p>
      </div>`;
    console.error('[Nav] Ошибка загрузки:', err);
  }
}

homeBtn.addEventListener('click',  () => { setActiveButton('home-btn');  loadContent('home'); });
aboutBtn.addEventListener('click', () => { setActiveButton('about-btn'); loadContent('about'); });
loadContent('home');

// ── Функционал заметок (Практики 13, 17) ─────────────────────
function initNotes() {
  const form         = document.getElementById('note-form');
  const input        = document.getElementById('note-input');
  const reminderForm = document.getElementById('reminder-form');
  const reminderText = document.getElementById('reminder-text');
  const reminderTime = document.getElementById('reminder-time');
  const list         = document.getElementById('notes-list');
  const countEl      = document.getElementById('notes-count');

  function getNotes()        { return JSON.parse(localStorage.getItem('notes') || '[]'); }
  function saveNotes(notes)  { localStorage.setItem('notes', JSON.stringify(notes)); }

  function renderNotes() {
    const notes = getNotes();
    if (countEl) countEl.textContent = notes.length;
    if (!notes.length) {
      list.innerHTML = `<div class="notes-empty"><div style="font-size:2.5rem;">🗒️</div><p>Заметок пока нет. Добавьте первую!</p></div>`;
      return;
    }
    list.innerHTML = notes.map((note, i) => {
      const reminderBadge = note.reminder
        ? `<span class="note-reminder">⏰ ${new Date(note.reminder).toLocaleString()}</span>`
        : '';
      return `
        <li class="note-item">
          <div class="note-body">
            <div class="note-text">${escapeHtml(note.text)}</div>
            ${reminderBadge}
          </div>
          <button class="delete-btn" data-index="${i}" title="Удалить">✕</button>
        </li>`;
    }).join('');

    list.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const notes = getNotes();
        notes.splice(parseInt(btn.dataset.index), 1);
        saveNotes(notes);
        renderNotes();
      });
    });
  }

  // Добавление заметки (с опциональным напоминанием)
  function addNote(text, reminder = null) {
    const notes = getNotes();
    const newNote = { id: Date.now(), text, reminder };
    notes.unshift(newNote);
    saveNotes(notes);
    renderNotes();

    if (reminder) {
      // Практика 17: событие с напоминанием
      socket.emit('newReminder', { id: newNote.id, text, reminderTime: reminder });
    } else {
      // Практика 16: обычное событие
      socket.emit('newTask', { text, timestamp: Date.now() });
    }
  }

  // Форма быстрой заметки
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (text) { addNote(text); input.value = ''; input.focus(); }
  });

  // Форма заметки с напоминанием (Практика 17)
  reminderForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text      = reminderText.value.trim();
    const datetime  = reminderTime.value;
    if (!text || !datetime) return;
    const timestamp = new Date(datetime).getTime();
    if (timestamp <= Date.now()) {
      alert('Дата напоминания должна быть в будущем!');
      return;
    }
    addNote(text, timestamp);
    reminderText.value = '';
    reminderTime.value = '';
    reminderText.focus();
  });

  renderNotes();
}

function escapeHtml(text) {
  return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Push-уведомления (Практика 16) ───────────────────────────
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const output  = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i);
  return output;
}

async function getVapidKey() {
  try {
    const res = await fetch('/vapid-public-key');
    const { publicKey } = await res.json();
    return publicKey;
  } catch { return null; }
}

async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const vapidKey     = await getVapidKey();
    if (!vapidKey) throw new Error('Не удалось получить VAPID-ключ');

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly:      true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey)
    });
    await fetch('/subscribe', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(subscription)
    });
    console.log('[Push] Подписка оформлена');
    showToast('🔔 Push-уведомления включены!');
  } catch (err) {
    console.error('[Push] Ошибка подписки:', err);
    showToast('❌ Не удалось подключить уведомления');
  }
}

async function unsubscribeFromPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await fetch('/unsubscribe', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ endpoint: subscription.endpoint })
      });
      await subscription.unsubscribe();
    }
    console.log('[Push] Отписка выполнена');
    showToast('🔕 Push-уведомления отключены');
  } catch (err) {
    console.error('[Push] Ошибка отписки:', err);
  }
}

// ── Регистрация Service Worker + управление Push-кнопками ─────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      console.log('[SW] Зарегистрирован:', reg.scope);

      // Синхронизируем кнопки с реальным состоянием подписки
      if (enablePushBtn && disablePushBtn) {
        const subscription = await reg.pushManager.getSubscription();
        if (subscription) {
          enablePushBtn.style.display  = 'none';
          disablePushBtn.style.display = 'inline-block';
        }

        enablePushBtn.addEventListener('click', async () => {
          if (Notification.permission === 'denied') {
            alert('Уведомления заблокированы. Разрешите их в настройках браузера.');
            return;
          }
          if (Notification.permission === 'default') {
            const perm = await Notification.requestPermission();
            if (perm !== 'granted') {
              alert('Необходимо разрешить уведомления.');
              return;
            }
          }
          await subscribeToPush();
          enablePushBtn.style.display  = 'none';
          disablePushBtn.style.display = 'inline-block';
        });

        disablePushBtn.addEventListener('click', async () => {
          await unsubscribeFromPush();
          disablePushBtn.style.display = 'none';
          enablePushBtn.style.display  = 'inline-block';
        });
      }

    } catch (err) {
      console.error('[SW] Ошибка регистрации:', err);
    }
  });
} else {
  console.warn('[SW] Service Worker не поддерживается');
}
