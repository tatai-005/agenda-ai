/* ========================================
   AGENDA AI - Calendar + AI Assistant
   ======================================== */

const DAYS_ES = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
const MONTHS_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const HOUR_HEIGHT = 60; // px per hour
const START_HOUR = 6; // earliest hour shown
const END_HOUR = 23;

// ========== STATE ==========
let events = [];
let currentWeekStart = getWeekStart(new Date());
let editingEventId = null;

function getWeekStart(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay());
    return d;
}

// ========== DOM ==========
const dayHeadersEl = document.getElementById('day-headers');
const timeGutterEl = document.getElementById('time-gutter');
const daysGridEl = document.getElementById('days-grid');
const calBody = document.getElementById('cal-body');
const monthLabel = document.getElementById('month-label');
const miniCalEl = document.getElementById('mini-calendar');
const timeIndicator = document.getElementById('time-indicator');

const btnToday = document.getElementById('btn-today');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnAddEvent = document.getElementById('btn-add-event');
const btnMenu = document.getElementById('btn-menu');
const sidebar = document.getElementById('sidebar');

// Modal
const eventModal = document.getElementById('event-modal');
const modalTitle = document.getElementById('modal-title');
const eventForm = document.getElementById('event-form');
const evTitle = document.getElementById('ev-title');
const evDate = document.getElementById('ev-date');
const evStart = document.getElementById('ev-start');
const evEnd = document.getElementById('ev-end');
const evLocation = document.getElementById('ev-location');
const evColor = document.getElementById('ev-color');
const btnCancel = document.getElementById('btn-cancel');
const btnDeleteEv = document.getElementById('btn-delete-ev');

// AI
const aiPanel = document.getElementById('ai-panel');
const btnToggleAi = document.getElementById('btn-toggle-ai');
const btnCloseAi = document.getElementById('btn-close-ai');
const aiMessages = document.getElementById('ai-messages');
const aiForm = document.getElementById('ai-form');
const aiInput = document.getElementById('ai-input');
const btnMic = document.getElementById('btn-mic');

// Voice
let recognition = null;
let isListening = false;
const fabMic = document.getElementById('fab-mic');
const fabListening = document.getElementById('fab-listening');

// ========== INIT ==========
function init() {
    loadEvents();
    buildTimeGutter();
    renderWeek();
    renderMiniCalendar();
    updateTimeIndicator();
    setInterval(updateTimeIndicator, 60000);
    checkUrgency();
    setInterval(checkUrgency, 30000);

    // Scroll to ~8am
    setTimeout(() => {
        calBody.scrollTop = (8 - START_HOUR) * HOUR_HEIGHT;
    }, 100);

    // Events
    btnToday.addEventListener('click', () => { currentWeekStart = getWeekStart(new Date()); renderWeek(); renderMiniCalendar(); });
    btnPrev.addEventListener('click', () => { currentWeekStart.setDate(currentWeekStart.getDate() - 7); renderWeek(); renderMiniCalendar(); });
    btnNext.addEventListener('click', () => { currentWeekStart.setDate(currentWeekStart.getDate() + 7); renderWeek(); renderMiniCalendar(); });
    btnAddEvent.addEventListener('click', () => openModal());
    btnCancel.addEventListener('click', closeModal);
    btnDeleteEv.addEventListener('click', deleteEvent);
    eventForm.addEventListener('submit', saveEvent);
    document.querySelector('.modal-backdrop')?.addEventListener('click', closeModal);
    btnMenu.addEventListener('click', () => sidebar.classList.toggle('open'));

    btnToggleAi.addEventListener('click', toggleAI);
    btnCloseAi.addEventListener('click', toggleAI);
    aiForm.addEventListener('submit', handleAIMessage);
    btnMic.addEventListener('click', toggleMic);
    fabMic.addEventListener('click', toggleMic);
    initSpeechRecognition();

    // Click on day column to create event
    daysGridEl.addEventListener('dblclick', (e) => {
        const col = e.target.closest('.day-column');
        if (!col) return;
        const dayIdx = parseInt(col.dataset.day);
        const rect = col.getBoundingClientRect();
        const y = e.clientY - rect.top + calBody.scrollTop;
        const hour = Math.floor(y / HOUR_HEIGHT) + START_HOUR;
        const date = new Date(currentWeekStart);
        date.setDate(date.getDate() + dayIdx);
        openModal(null, date, hour);
    });
}

// ========== DATA ==========
const SEED_VERSION = 'v4';

function loadEvents() {
    try {
        events = JSON.parse(localStorage.getItem('agenda_events') || '[]');
    } catch { events = []; }

    const storedVersion = localStorage.getItem('agenda_seed_version');
    if (events.length === 0 || storedVersion !== SEED_VERSION) {
        // Exact events from the calendar image (May 3-9, 2026)
        events = [
            // MAR 5 - Batalla de Puebla (green banner, all-day/holiday)
            { id: '1', title: 'Batalla de Puebla', date: '2026-05-05', start: '08:00', end: '08:30', color: '#33b679', location: '' },

            // MAR 5 - Large blue work block (8:30am - 3pm)
            { id: '2', title: 'Trabajo', date: '2026-05-05', start: '08:30', end: '15:00', color: '#4285f4', location: '' },

            // MIÉ 6 - Large green block (9am - 2:30pm)
            { id: '3', title: 'Evento', date: '2026-05-06', start: '09:00', end: '14:30', color: '#33b679', location: '' },

            // LUN 4 - (Sin título), 12:45pm (purple/lavender)
            { id: '4', title: '(Sin título)', date: '2026-05-04', start: '12:45', end: '13:15', color: '#7986cb', location: '' },

            // LUN 4 - (Sin título) 2 – 3pm (green)
            { id: '5', title: '(Sin título)', date: '2026-05-04', start: '14:00', end: '15:00', color: '#33b679', location: '' },

            // MAR 5 - americano 5 – 7pm (blue)
            { id: '6', title: 'americano', date: '2026-05-05', start: '17:00', end: '19:00', color: '#4285f4', location: '' },

            // MIÉ 6 - americano 5 – 7pm (blue)
            { id: '7', title: 'americano', date: '2026-05-06', start: '17:00', end: '19:00', color: '#4285f4', location: '' },

            // SÁB 9 - officina 10am – 4pm ARTZ Pedregal (green)
            { id: '8', title: 'officina', date: '2026-05-09', start: '10:00', end: '16:00', color: '#33b679', location: 'ARTZ Pedregal' },

            // LUN 4 - Cita 1:00 – 1:15pm
            { id: '9', title: 'Cita', date: '2026-05-04', start: '13:00', end: '13:15', color: '#e67c73', location: '' },

            // LUN 4 - Cita 1:00 – 2:00pm
            { id: '10', title: 'Cita', date: '2026-05-04', start: '13:00', end: '14:00', color: '#f4b400', location: '' }
        ];

        localStorage.setItem('agenda_seed_version', SEED_VERSION);
        saveData();
    }
}

function saveData() { localStorage.setItem('agenda_events', JSON.stringify(events)); }

function fmt(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ========== RENDER WEEK ==========
function renderWeek() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Month label
    const endOfWeek = new Date(currentWeekStart);
    endOfWeek.setDate(endOfWeek.getDate() + 6);
    if (currentWeekStart.getMonth() === endOfWeek.getMonth()) {
        monthLabel.textContent = `${MONTHS_ES[currentWeekStart.getMonth()]} ${currentWeekStart.getFullYear()}`;
    } else {
        monthLabel.textContent = `${MONTHS_ES[currentWeekStart.getMonth()].substring(0, 3)} – ${MONTHS_ES[endOfWeek.getMonth()].substring(0, 3)} ${endOfWeek.getFullYear()}`;
    }

    // Day headers
    dayHeadersEl.innerHTML = '';
    for (let i = 0; i < 7; i++) {
        const d = new Date(currentWeekStart);
        d.setDate(d.getDate() + i);
        const isToday = d.getTime() === today.getTime();
        const div = document.createElement('div');
        div.className = `day-header${isToday ? ' today' : ''}`;
        div.innerHTML = `
            <div class="day-header-name">${DAYS_ES[i]}</div>
            <div class="day-header-num">${d.getDate()}</div>
        `;
        dayHeadersEl.appendChild(div);
    }

    // Day columns
    daysGridEl.innerHTML = '';
    for (let i = 0; i < 7; i++) {
        const col = document.createElement('div');
        col.className = 'day-column';
        col.dataset.day = i;
        for (let h = START_HOUR; h < END_HOUR; h++) {
            const line = document.createElement('div');
            line.className = 'hour-line';
            col.appendChild(line);
        }
        daysGridEl.appendChild(col);
    }

    // Place events
    for (let i = 0; i < 7; i++) {
        const d = new Date(currentWeekStart);
        d.setDate(d.getDate() + i);
        const dateStr = fmt(d);
        const dayEvents = events.filter(e => e.date === dateStr);
        const col = daysGridEl.children[i];

        dayEvents.forEach(ev => {
            const el = createEventElement(ev);
            col.appendChild(el);
        });
    }

    updateTimeIndicator();
}

function createEventElement(ev) {
    const [sh, sm] = ev.start.split(':').map(Number);
    const [eh, em] = ev.end.split(':').map(Number);
    const startMin = (sh - START_HOUR) * 60 + sm;
    const endMin = (eh - START_HOUR) * 60 + em;
    const duration = endMin - startMin;
    const top = (startMin / 60) * HOUR_HEIGHT;
    const height = Math.max((duration / 60) * HOUR_HEIGHT, 20);

    const div = document.createElement('div');
    div.className = 'cal-event';
    div.style.top = top + 'px';
    div.style.height = height + 'px';
    div.style.background = ev.color + 'cc';
    div.style.color = '#fff';
    div.style.cursor = 'grab';

    let html = `<div class="cal-event-title">${esc(ev.title)}</div>`;
    html += `<div class="cal-event-time">${ev.start} – ${ev.end}</div>`;
    if (ev.location) html += `<div class="cal-event-loc">${esc(ev.location)}</div>`;
    div.innerHTML = html;

    div.dataset.eventId = ev.id;
    div.dataset.eventDate = ev.date;
    div.dataset.eventStart = ev.start;
    div.dataset.duration = duration;

    // Drag
    let dragged = false;
    let startY = 0, startX = 0;

    div.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        dragged = false;
        startY = e.clientY;
        startX = e.clientX;
        div.style.cursor = 'grabbing';
        div.style.opacity = '0.7';
        div.style.zIndex = '20';

        const onMove = (me) => {
            if (Math.abs(me.clientY - startY) > 4 || Math.abs(me.clientX - startX) > 4) {
                dragged = true;
            }
            if (!dragged) return;

            // Find which column we're over
            const cols = daysGridEl.querySelectorAll('.day-column');
            let targetCol = null, targetDay = 0;
            cols.forEach((col, i) => {
                const r = col.getBoundingClientRect();
                if (me.clientX >= r.left && me.clientX <= r.right) {
                    targetCol = col;
                    targetDay = i;
                }
            });

            if (targetCol) {
                const colRect = targetCol.getBoundingClientRect();
                const y = me.clientY - colRect.top + calBody.scrollTop;
                // Snap to 15 min
                const rawMin = (y / HOUR_HEIGHT) * 60;
                const snapped = Math.round(rawMin / 15) * 15;
                const newTop = (snapped / 60) * HOUR_HEIGHT;
                div.style.top = newTop + 'px';

                // Move to new column if different
                if (div.parentElement !== targetCol) {
                    targetCol.appendChild(div);
                }
            }
        };

        const onUp = (ue) => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            div.style.cursor = 'grab';
            div.style.opacity = '1';
            div.style.zIndex = '2';

            if (!dragged) {
                // It was a click
                openModal(ev.id);
                return;
            }

            // Calculate new time from position
            const col = div.parentElement;
            if (!col || !col.classList.contains('day-column')) return;
            const dayIdx = parseInt(col.dataset.day);
            const newDate = new Date(currentWeekStart);
            newDate.setDate(newDate.getDate() + dayIdx);

            const topPx = parseFloat(div.style.top);
            const totalMin = (topPx / HOUR_HEIGHT) * 60;
            const snappedMin = Math.round(totalMin / 15) * 15;
            const newStartH = Math.floor(snappedMin / 60) + START_HOUR;
            const newStartM = snappedMin % 60;
            const endTotalMin = snappedMin + duration;
            const newEndH = Math.floor(endTotalMin / 60) + START_HOUR;
            const newEndM = endTotalMin % 60;

            // Update event
            const evData = events.find(x => x.id === ev.id);
            if (evData) {
                evData.date = fmt(newDate);
                evData.start = `${String(newStartH).padStart(2,'0')}:${String(newStartM).padStart(2,'0')}`;
                evData.end = `${String(newEndH).padStart(2,'0')}:${String(newEndM).padStart(2,'0')}`;
                saveData();
                renderWeek();
                checkUrgency();
            }
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
    });

    return div;
}

// ========== URGENCY CHECK ==========
function checkUrgency() {
    const now = new Date();
    document.querySelectorAll('.cal-event').forEach(el => {
        const dateStr = el.dataset.eventDate;
        const startStr = el.dataset.eventStart;
        if (!dateStr || !startStr) return;

        const [y, m, d] = dateStr.split('-').map(Number);
        const [hh, mm] = startStr.split(':').map(Number);
        const evTime = new Date(y, m - 1, d, hh, mm);
        const diff = evTime - now;

        // Already passed
        if (diff < 0) {
            el.classList.remove('urgent');
            return;
        }

        const minsLeft = diff / 60000;
        if (minsLeft <= 60) {
            el.classList.add('urgent');
        } else {
            el.classList.remove('urgent');
        }
    });
}

function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

// ========== TIME GUTTER ==========
function buildTimeGutter() {
    timeGutterEl.innerHTML = '';
    for (let h = START_HOUR; h < END_HOUR; h++) {
        const div = document.createElement('div');
        div.className = 'time-slot-label';
        const label = h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`;
        div.textContent = label;
        timeGutterEl.appendChild(div);
    }
}

// ========== TIME INDICATOR ==========
function updateTimeIndicator() {
    const now = new Date();
    const todayIdx = getDayIndex(now);
    if (todayIdx === -1) {
        timeIndicator.style.display = 'none';
        return;
    }
    timeIndicator.style.display = '';
    const minutes = (now.getHours() - START_HOUR) * 60 + now.getMinutes();
    const top = (minutes / 60) * HOUR_HEIGHT;
    timeIndicator.style.top = top + 'px';

    // Position horizontally to match the day column
    const col = daysGridEl.children[todayIdx];
    if (col) {
        const colRect = col.getBoundingClientRect();
        const gridRect = daysGridEl.getBoundingClientRect();
        timeIndicator.style.left = (colRect.left - gridRect.left + 60) + 'px';
        timeIndicator.style.width = colRect.width + 'px';
    }
}

function getDayIndex(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const ws = new Date(currentWeekStart);
    for (let i = 0; i < 7; i++) {
        const dd = new Date(ws);
        dd.setDate(dd.getDate() + i);
        if (dd.getTime() === d.getTime()) return i;
    }
    return -1;
}

// ========== MINI CALENDAR ==========
function renderMiniCalendar() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const month = currentWeekStart.getMonth();
    const year = currentWeekStart.getFullYear();

    const firstDay = new Date(year, month, 1);
    const startDay = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    let html = '<div class="mini-cal-grid">';
    ['D', 'L', 'M', 'M', 'J', 'V', 'S'].forEach(d => {
        html += `<div class="mini-cal-header">${d}</div>`;
    });

    // Previous month padding
    const prevDays = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
        html += `<div class="mini-cal-day other-month">${prevDays - i}</div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(year, month, d);
        const isToday = date.getTime() === today.getTime();
        html += `<div class="mini-cal-day${isToday ? ' today' : ''}">${d}</div>`;
    }

    // Next month padding
    const totalCells = startDay + daysInMonth;
    const remaining = 7 - (totalCells % 7);
    if (remaining < 7) {
        for (let i = 1; i <= remaining; i++) {
            html += `<div class="mini-cal-day other-month">${i}</div>`;
        }
    }

    html += '</div>';
    miniCalEl.innerHTML = html;
}

// ========== MODAL ==========
function openModal(eventId, date, hour) {
    editingEventId = eventId || null;

    if (eventId) {
        const ev = events.find(e => e.id === eventId);
        if (!ev) return;
        modalTitle.textContent = 'Editar Evento';
        evTitle.value = ev.title;
        evDate.value = ev.date;
        evStart.value = ev.start;
        evEnd.value = ev.end;
        evLocation.value = ev.location || '';
        evColor.value = ev.color;
        btnDeleteEv.classList.remove('hidden');
    } else {
        modalTitle.textContent = 'Nuevo Evento';
        evTitle.value = '';
        evDate.value = date ? fmt(date) : fmt(new Date());
        evStart.value = hour ? `${String(hour).padStart(2, '0')}:00` : '09:00';
        evEnd.value = hour ? `${String(hour + 1).padStart(2, '0')}:00` : '10:00';
        evLocation.value = '';
        evColor.value = '#4285f4';
        btnDeleteEv.classList.add('hidden');
    }

    eventModal.classList.remove('hidden');
    evTitle.focus();
}

function closeModal() {
    eventModal.classList.add('hidden');
    editingEventId = null;
}

function saveEvent(e) {
    e.preventDefault();
    const ev = {
        id: editingEventId || Date.now().toString(),
        title: evTitle.value.trim() || '(Sin título)',
        date: evDate.value,
        start: evStart.value,
        end: evEnd.value,
        location: evLocation.value.trim(),
        color: evColor.value
    };

    if (editingEventId) {
        const idx = events.findIndex(x => x.id === editingEventId);
        if (idx >= 0) events[idx] = ev;
    } else {
        events.push(ev);
    }

    saveData();
    closeModal();
    renderWeek();
}

function deleteEvent() {
    if (!editingEventId) return;
    events = events.filter(e => e.id !== editingEventId);
    saveData();
    closeModal();
    renderWeek();
}

// ========== AI PANEL ==========
function toggleAI() {
    aiPanel.classList.toggle('open');
    btnToggleAi.classList.toggle('active');
    if (aiPanel.classList.contains('open')) aiInput.focus();
}

function handleAIMessage(e) {
    e.preventDefault();
    const msg = aiInput.value.trim();
    if (!msg) return;
    aiInput.value = '';

    addAIMsg(msg, 'user');
    setTimeout(() => processAI(msg), 400);
}

function addAIMsg(text, type) {
    const div = document.createElement('div');
    div.className = `ai-msg ${type}`;
    div.innerHTML = `<p>${text}</p>`;
    aiMessages.appendChild(div);
    aiMessages.scrollTop = aiMessages.scrollHeight;
}

function addAIBotMsg(html) {
    const div = document.createElement('div');
    div.className = 'ai-msg bot';
    div.innerHTML = html;
    aiMessages.appendChild(div);
    aiMessages.scrollTop = aiMessages.scrollHeight;

    // Speak the text content
    const plainText = div.textContent || div.innerText;
    speak(plainText);
}

function processAI(msg) {
    const lower = msg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const today = new Date();

    // "¿Cuánto falta?" / "próximo evento" / "siguiente"
    if (lower.includes('cuanto falta') || lower.includes('cuanto me falta') || lower.includes('proximo') || lower.includes('proxima') || lower.includes('siguiente') || lower.includes('cuando es')) {
        // Find the next event from now
        const now = new Date();
        let nextEv = null;
        let nextDate = null;

        const sorted = [...events].map(e => {
            const [y, m, d] = e.date.split('-').map(Number);
            const [hh, mm] = e.start.split(':').map(Number);
            const dt = new Date(y, m - 1, d, hh, mm);
            return { ev: e, dt };
        }).filter(x => x.dt > now).sort((a, b) => a.dt - b.dt);

        if (sorted.length === 0) {
            addAIBotMsg('<p>No tienes más eventos próximos programados.</p>');
            return;
        }

        nextEv = sorted[0].ev;
        nextDate = sorted[0].dt;

        const diff = nextDate - now;
        const mins = Math.floor(diff / 60000);
        const hours = Math.floor(mins / 60);
        const days = Math.floor(hours / 24);
        const remHours = hours % 24;
        const remMins = mins % 60;

        let timeStr = '';
        if (days > 0) timeStr += `${days} día${days > 1 ? 's' : ''} `;
        if (remHours > 0) timeStr += `${remHours} hora${remHours > 1 ? 's' : ''} `;
        if (remMins > 0 && days === 0) timeStr += `${remMins} minuto${remMins > 1 ? 's' : ''}`;
        if (!timeStr.trim()) timeStr = 'menos de un minuto';

        const dayName = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][nextDate.getDay()];

        let html = `<p>Tu próximo evento es:</p>`;
        html += `<p><strong>${esc(nextEv.title)}</strong><br>`;
        html += `📅 ${dayName} ${nextEv.date}<br>`;
        html += `🕐 ${nextEv.start} – ${nextEv.end}`;
        if (nextEv.location) html += `<br>📍 ${esc(nextEv.location)}`;
        html += `</p>`;
        html += `<p>⏳ Falta: <strong>${timeStr.trim()}</strong></p>`;
        if (mins <= 60) {
            html += `<p style="color:#e74c3c;font-weight:800;">🚨 ¡URGENTE! Menos de 1 hora. ¡Prepárate!</p>`;
        }
        addAIBotMsg(html);
        return;
    }

    // "¿Qué tengo hoy?" / "agenda de hoy"
    if (lower.includes('hoy') && (lower.includes('que tengo') || lower.includes('agenda') || lower.includes('eventos'))) {
        const todayStr = fmt(today);
        const todayEvents = events.filter(e => e.date === todayStr).sort((a, b) => a.start.localeCompare(b.start));
        if (todayEvents.length === 0) {
            addAIBotMsg('<p>No tienes eventos para hoy. ¡Día libre! 🎉</p>');
        } else {
            let html = `<p>Tienes <strong>${todayEvents.length}</strong> evento(s) hoy:</p><ul>`;
            todayEvents.forEach(ev => {
                html += `<li><strong>${esc(ev.title)}</strong> — ${ev.start} a ${ev.end}${ev.location ? ' 📍 ' + esc(ev.location) : ''}</li>`;
            });
            html += '</ul>';
            addAIBotMsg(html);
        }
        return;
    }

    // "¿Qué tengo mañana?"
    if (lower.includes('manana') && (lower.includes('que tengo') || lower.includes('agenda') || lower.includes('eventos'))) {
        const tom = new Date(today); tom.setDate(tom.getDate() + 1);
        const tomStr = fmt(tom);
        const tomEvents = events.filter(e => e.date === tomStr).sort((a, b) => a.start.localeCompare(b.start));
        if (tomEvents.length === 0) {
            addAIBotMsg('<p>No tienes eventos para mañana.</p>');
        } else {
            let html = `<p>Mañana tienes <strong>${tomEvents.length}</strong> evento(s):</p><ul>`;
            tomEvents.forEach(ev => {
                html += `<li><strong>${esc(ev.title)}</strong> — ${ev.start} a ${ev.end}</li>`;
            });
            html += '</ul>';
            addAIBotMsg(html);
        }
        return;
    }

    // "¿Qué tengo esta semana?"
    if (lower.includes('semana') && (lower.includes('que tengo') || lower.includes('agenda') || lower.includes('eventos'))) {
        const ws = getWeekStart(today);
        let total = 0;
        let html = '<p>Esta semana:</p><ul>';
        for (let i = 0; i < 7; i++) {
            const d = new Date(ws); d.setDate(d.getDate() + i);
            const dStr = fmt(d);
            const dayEv = events.filter(e => e.date === dStr);
            if (dayEv.length > 0) {
                total += dayEv.length;
                html += `<li><strong>${DAYS_ES[i]}</strong>: ${dayEv.map(e => esc(e.title)).join(', ')}</li>`;
            }
        }
        html += '</ul>';
        if (total === 0) html = '<p>No tienes eventos esta semana.</p>';
        addAIBotMsg(html);
        return;
    }

    // Agregar evento: detect time patterns
    const addMatch = msg.match(/(?:agregar|crear|añadir|pon|nueva?)\s+(?:evento?\s+)?(.+?)(?:\s+(?:el\s+)?(?:hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo))?\s+(?:a\s+las?\s+)?(\d{1,2})(?::(\d{2}))?\s*(?:pm|am)?/i);
    if (addMatch || (lower.includes('agregar') || lower.includes('crear') || lower.includes('añadir'))) {
        // Try to parse
        const timeMatch = msg.match(/(\d{1,2})(?::(\d{2}))?\s*(pm|am)?/i);
        let hour = 9, min = 0;
        if (timeMatch) {
            hour = parseInt(timeMatch[1]);
            min = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
            if (timeMatch[3] && timeMatch[3].toLowerCase() === 'pm' && hour < 12) hour += 12;
            if (timeMatch[3] && timeMatch[3].toLowerCase() === 'am' && hour === 12) hour = 0;
        }

        let targetDate = new Date(today);
        if (lower.includes('manana')) { targetDate.setDate(targetDate.getDate() + 1); }
        else if (lower.includes('lunes')) { targetDate = getNextDay(1); }
        else if (lower.includes('martes')) { targetDate = getNextDay(2); }
        else if (lower.includes('miercoles')) { targetDate = getNextDay(3); }
        else if (lower.includes('jueves')) { targetDate = getNextDay(4); }
        else if (lower.includes('viernes')) { targetDate = getNextDay(5); }
        else if (lower.includes('sabado')) { targetDate = getNextDay(6); }
        else if (lower.includes('domingo')) { targetDate = getNextDay(0); }

        // Extract title (remove known words)
        let title = msg.replace(/(?:agregar|crear|añadir|pon|nueva?|evento?|el|hoy|manana|mañana|lunes|martes|miercoles|miércoles|jueves|viernes|sabado|sábado|domingo|a\s+las?)\s*/gi, '').trim();
        title = title.replace(/\d{1,2}(:\d{2})?\s*(pm|am)?/gi, '').trim();
        if (!title) title = '(Sin título)';

        const ev = {
            id: Date.now().toString(),
            title: title.charAt(0).toUpperCase() + title.slice(1),
            date: fmt(targetDate),
            start: `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
            end: `${String(hour + 1).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
            color: '#4285f4',
            location: ''
        };

        events.push(ev);
        saveData();
        renderWeek();

        addAIBotMsg(`<p>✅ Evento creado:</p><p><strong>${esc(ev.title)}</strong><br>${ev.date} — ${ev.start} a ${ev.end}</p>`);
        return;
    }

    // Eliminar / borrar
    if (lower.includes('eliminar') || lower.includes('borrar') || lower.includes('quitar')) {
        const searchTerm = msg.replace(/(?:eliminar|borrar|quitar|el\s+evento?)\s*/gi, '').trim().toLowerCase();
        const found = events.filter(e => e.title.toLowerCase().includes(searchTerm));

        if (found.length === 0) {
            addAIBotMsg(`<p>No encontré eventos con "<em>${esc(searchTerm)}</em>".</p>`);
        } else if (found.length === 1) {
            events = events.filter(e => e.id !== found[0].id);
            saveData();
            renderWeek();
            addAIBotMsg(`<p>🗑️ Eliminé: <strong>${esc(found[0].title)}</strong> (${found[0].date})</p>`);
        } else {
            let html = `<p>Encontré ${found.length} eventos con ese nombre:</p><ul>`;
            found.forEach(e => { html += `<li>${esc(e.title)} — ${e.date}</li>`; });
            html += '</ul><p>Sé más específico para eliminar.</p>';
            addAIBotMsg(html);
        }
        return;
    }

    // Buscar
    if (lower.includes('buscar') || lower.includes('encontrar')) {
        const term = msg.replace(/(?:buscar|encontrar|evento?)\s*/gi, '').trim().toLowerCase();
        const found = events.filter(e => e.title.toLowerCase().includes(term) || (e.location && e.location.toLowerCase().includes(term)));
        if (found.length === 0) {
            addAIBotMsg(`<p>No encontré nada con "<em>${esc(term)}</em>".</p>`);
        } else {
            let html = `<p>Encontré ${found.length} resultado(s):</p><ul>`;
            found.forEach(e => { html += `<li><strong>${esc(e.title)}</strong> — ${e.date}, ${e.start}–${e.end}</li>`; });
            html += '</ul>';
            addAIBotMsg(html);
        }
        return;
    }

    // Default
    addAIBotMsg(`<p>Prueba con:</p><ul>
        <li><em>"¿Qué tengo hoy?"</em></li>
        <li><em>"Agregar reunión mañana a las 3pm"</em></li>
        <li><em>"Eliminar americano"</em></li>
        <li><em>"Buscar oficina"</em></li>
        <li><em>"¿Qué tengo esta semana?"</em></li>
    </ul>`);
}

function getNextDay(dayOfWeek) {
    const d = new Date();
    const diff = (dayOfWeek - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + diff);
    return d;
}

// ========== VOICE ==========
function initSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
        btnMic.style.display = 'none';
        return;
    }
    recognition = new SR();
    recognition.lang = 'es-MX';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (e) => {
        const text = e.results[0][0].transcript;
        aiInput.value = text;
        addAIMsg(text, 'user');
        aiInput.value = '';
        setTimeout(() => processAI(text), 400);
    };

    recognition.onerror = (e) => {
        console.log('Speech error:', e.error);
        stopListening();
        if (e.error === 'not-allowed') {
            addAIBotMsg('<p>⚠️ Permite el acceso al micrófono para usar voz.</p>');
        }
    };

    recognition.onend = () => {
        stopListening();
    };
}

function toggleMic() {
    if (!recognition) {
        addAIBotMsg('<p>Tu navegador no soporta reconocimiento de voz.</p>');
        return;
    }
    if (isListening) {
        recognition.stop();
        stopListening();
    } else {
        // Open AI panel if closed
        if (!aiPanel.classList.contains('open')) toggleAI();
        recognition.start();
        isListening = true;
        btnMic.classList.add('recording');
        btnMic.textContent = '⏹';
        fabMic.classList.add('recording');
        fabMic.querySelector('.fab-mic-icon').textContent = '⏹';
        fabListening.classList.remove('hidden');
    }
}

function stopListening() {
    isListening = false;
    btnMic.classList.remove('recording');
    btnMic.textContent = '🎤';
    fabMic.classList.remove('recording');
    fabMic.querySelector('.fab-mic-icon').textContent = '🎤';
    fabListening.classList.add('hidden');
}

function speak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'es-MX';
    utter.rate = 1.05;
    utter.pitch = 1;
    // Try to find a Spanish voice
    const voices = window.speechSynthesis.getVoices();
    const esVoice = voices.find(v => v.lang.startsWith('es'));
    if (esVoice) utter.voice = esVoice;
    window.speechSynthesis.speak(utter);
}

// Pre-load voices
if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// ========== START ==========
document.addEventListener('DOMContentLoaded', init);
