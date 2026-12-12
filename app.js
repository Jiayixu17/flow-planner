const app = document.querySelector("#app");

const icons = {
  dashboard: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="4" width="6" height="6" rx="1.5"></rect>
      <rect x="14" y="4" width="6" height="6" rx="1.5"></rect>
      <rect x="4" y="14" width="6" height="6" rx="1.5"></rect>
      <rect x="14" y="14" width="6" height="6" rx="1.5"></rect>
    </svg>
  `,
  schedule: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="3"></rect>
      <path d="M8 3v4"></path>
      <path d="M16 3v4"></path>
      <path d="M4 10h16"></path>
      <path d="M9 15h4"></path>
    </svg>
  `,
  projects: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7.5a2.5 2.5 0 0 1 2.5-2.5h3l2 2h5A3.5 3.5 0 0 1 20 10.5v5A3.5 3.5 0 0 1 16.5 19h-10A2.5 2.5 0 0 1 4 16.5z"></path>
      <path d="M4 9h16"></path>
    </svg>
  `,
  memos: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H16l3 3v12.5A2.5 2.5 0 0 1 16.5 21h-9A2.5 2.5 0 0 1 5 18.5z"></path>
      <path d="M15.5 3.5V7h3.5"></path>
      <path d="M9 15.5l1.8-.4 5-5a1.3 1.3 0 0 0-1.8-1.8l-5 5z"></path>
    </svg>
  `,
  dueDates: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3h9A2.5 2.5 0 0 1 19 5.5v13A2.5 2.5 0 0 1 16.5 21h-9A2.5 2.5 0 0 1 5 18.5z"></path>
      <path d="M8 3v4"></path>
      <path d="M16 3v4"></path>
      <path d="M5 9.5h14"></path>
      <path d="M12 13v3.5"></path>
      <path d="M12 18h.01"></path>
    </svg>
  `,
  settings: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 8.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7z"></path>
      <path d="M19 13.2v-2.4l-2-.6a6 6 0 0 0-.6-1.4l1-1.9-1.7-1.7-1.9 1a6 6 0 0 0-1.4-.6L11.8 3H9.4l-.6 2a6 6 0 0 0-1.4.6l-1.9-1-1.7 1.7 1 1.9a6 6 0 0 0-.6 1.4l-2 .6v2.4l2 .6a6 6 0 0 0 .6 1.4l-1 1.9 1.7 1.7 1.9-1a6 6 0 0 0 1.4.6l.6 2h2.4l.6-2a6 6 0 0 0 1.4-.6l1.9 1 1.7-1.7-1-1.9a6 6 0 0 0 .6-1.4z"></path>
    </svg>
  `
};

const navItems = [
  { label: "Dashboard", icon: icons.dashboard },
  { label: "Schedule", icon: icons.schedule },
  { label: "Projects", icon: icons.projects },
  { label: "Due Dates", icon: icons.dueDates },
  { label: "Memos", icon: icons.memos },
  { label: "Settings", icon: icons.settings }
];
const viewOptions = ["Day", "Week"];
const storageKeys = { auth: "flow-demo-auth-token" };
const colorOptions = [
  { key: "sage", label: "Sage" },
  { key: "blue", label: "Blue" },
  { key: "amber", label: "Amber" },
  { key: "lavender", label: "Lavender" },
  { key: "rose", label: "Rose" },
  { key: "mint", label: "Mint" },
  { key: "clay", label: "Clay" },
  { key: "stone", label: "Stone" }
];

// Calendar dates are local YYYY-MM-DD values, never UTC timestamps.
function dateKey(value = new Date()) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function parseDate(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key || "")) return null;
  const [year, month, day] = key.split("-").map(Number);
  const value = new Date(year, month - 1, day, 12);
  return dateKey(value) === key ? value : null;
}

function addDays(key, count) {
  const value = parseDate(key);
  value.setDate(value.getDate() + count);
  return dateKey(value);
}

function dayInfo(key) {
  const value = parseDate(key);
  if (!value) return null;
  return { key, label: value.toLocaleDateString("en-US", { weekday: "short" }),
    date: String(value.getDate()), current: key === dateKey() };
}

function weekDays(key) {
  const value = parseDate(key);
  const monday = addDays(key, -((value.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => dayInfo(addDays(monday, index)));
}

function daysUntil(key, today = dateKey()) {
  const value = parseDate(key);
  const current = parseDate(today);
  return Math.round((Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) -
    Date.UTC(current.getFullYear(), current.getMonth(), current.getDate())) / 86400000);
}

let days = weekDays(dateKey());
let lastSystemDate = dateKey();

function selectDate(key) {
  if (!parseDate(key)) return;
  state.selectedDate = key;
  state.calendarMonth = key.slice(0, 7) + "-01";
  days = weekDays(key);
  state.selectedDayIndex = days.findIndex((day) => day.key === key);
}

function moveMonth(direction) {
  const value = parseDate(state.calendarMonth);
  value.setMonth(value.getMonth() + direction);
  state.calendarMonth = dateKey(value);
}

function syncSystemDate() {
  const today = dateKey();
  if (today === lastSystemDate || state.modal) return;
  if (state.selectedDate === lastSystemDate) selectDate(today);
  lastSystemDate = today;
  renderApp();
}

const state = {
  isAuthenticated: Boolean(readStorage(storageKeys.auth, "")),
  userId: "",
  userToken: readStorage(storageKeys.auth, ""),
  activePage: "Dashboard",
  selectedView: "Week",
  selectedDate: dateKey(),
  calendarMonth: dateKey().slice(0, 7) + "-01",
  selectedDayIndex: (new Date().getDay() + 6) % 7,
  selectedProject: "",
  tasks: [],
  projects: [],
  memos: [],
  markers: [],
  settings: normalizeSettings(),
  backendReady: false,
  revision: 0,
  saveStatus: "",
  saveBlocked: false,
  modal: null
};

const focusTimer = {
  mode: "focus",
  isRunning: false,
  remainingSeconds: null,
  totalSeconds: null,
  intervalId: null,
  position: null
};

// Escape text only at the HTML rendering boundary; keep stored values unchanged.
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function normalizeSettings(settings = {}) {
  const focusTimerSettings = settings.focusTimer || {};
  return {
    projectDisplayMode: "active",
    ...settings,
    collapsibleSubprojects: settings.collapsibleSubprojects !== false,
    expandedDayProjects: Array.isArray(settings.expandedDayProjects) ? settings.expandedDayProjects.filter((name) => typeof name === "string") : [],
    visibleRange: settings.visibleRange || {start: 8, end: 23},
    theme: settings.theme === "dark" ? "dark" : "light",
    focusTimer: {
      enabled: true,
      soundEnabled: true,
      notificationsEnabled: false,
      ...focusTimerSettings,
      focusSeconds: focusTimerSettings.focusSeconds || 30,
      breakSeconds: focusTimerSettings.breakSeconds || 30
    }
  };
}

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

const externalCalendar = {configured: false, connected: false, calendars: [], events: [], selected: "primary", message: "Not connected", loading: false};
async function calendarRequest(path, body) {
  const response = await fetch(`/api/calendar/${path}`, {method: path === "status" ? "GET" : "POST", headers: {Authorization: `Bearer ${state.userToken}`, "Content-Type": "application/json"}, ...(body ? {body: JSON.stringify(body)} : {})});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Calendar service unavailable");
  return data;
}
async function refreshExternalCalendar() {
  if (!state.backendReady || externalCalendar.loading) return;
  externalCalendar.loading = true;
  const user = state.userId;
  try {
    const status = await calendarRequest("status");
    if (user !== state.userId) return;
    Object.assign(externalCalendar, status);
    if (status.connected) {
      const calendars = await calendarRequest("calendars");
      if (user !== state.userId) return;
      externalCalendar.calendars = calendars.calendars;
      if (!calendars.calendars.some((calendar) => calendar.id === externalCalendar.selected)) externalCalendar.selected = calendars.calendars[0]?.id || "primary";
      const start = addDays(days[0].key, -2), end = addDays(days[6].key, 3);
      const data = await calendarRequest("events", {start, end, calendarId: externalCalendar.selected});
      if (user !== state.userId) return;
      externalCalendar.events = data.events;
      externalCalendar.message = "Updated just now · read-only";
    } else { externalCalendar.events = []; externalCalendar.message = status.configured ? "Not connected" : "Google OAuth setup required · see CALENDAR.md"; }
  } catch (error) { externalCalendar.message = error.message; }
  finally { externalCalendar.loading = false; if (user === state.userId) renderApp(); }
}
function CalendarSettings() {
  return `<section class="calendar-settings"><h3>External calendars</h3><p>Google Calendar · local read-only trial</p><p role="status">${escapeHtml(externalCalendar.message)}</p>
    ${externalCalendar.connected ? `<select data-external-calendar aria-label="Google calendar">${externalCalendar.calendars.map((calendar) => `<option value="${escapeHtml(calendar.id)}" ${calendar.id === externalCalendar.selected ? "selected" : ""}>${escapeHtml(calendar.name)}</option>`).join("")}</select><button data-calendar-action="sync" type="button">Sync</button><button data-calendar-action="disconnect" type="button">Disconnect</button>` : '<button data-calendar-action="connect" type="button">Connect Google Calendar</button><button data-calendar-action="sync" type="button">Check connection</button>'}
    <small>Outlook and two-way sync will follow after this local trial.</small></section>`;
}
function externalEventsForDay(key) {
  const dayStart = parseDate(key); dayStart.setHours(0,0,0,0);
  const next = new Date(dayStart); next.setDate(next.getDate()+1);
  return externalCalendar.events.flatMap((event) => {
    const allDay = !!event.start.date;
    const start = allDay ? parseDate(event.start.date) : new Date(event.start.dateTime);
    const end = allDay ? parseDate(event.end.date) : new Date(event.end.dateTime);
    if (allDay) { start.setHours(0,0,0,0); end.setHours(0,0,0,0); }
    if (!(start < next && end > dayStart)) return [];
    const clipped = new Date(Math.max(start,dayStart));
    const finish = new Date(Math.min(end,next));
    const hour = clipped.getHours()+clipped.getMinutes()/60;
    const endHour = +finish === +next ? 24 : finish.getHours()+finish.getMinutes()/60;
    return [{...event, allDay, startHour: hour, duration: endHour-hour}];
  });
}
function ExternalEventBlock(event, range) {
  if (event.allDay) return "";
  const position = visibleDurationToPercent(event.startHour,event.duration,range);
  if (!position.visible) return "";
  return `<article class="external-event" style="top:${position.top}%;height:calc(${position.height}% - 4px)" title="${escapeHtml(event.title)}"><strong>${escapeHtml(event.title)}</strong><small>Google · ${formatHour(event.startHour)}–${formatHour(event.startHour+event.duration)}</small></article>`;
}
function ExternalAllDay(key) {
  return externalEventsForDay(key).filter((event)=>event.allDay).map((event)=>`<span class="external-all-day">Google · ${escapeHtml(event.title)} · All day</span>`).join("");
}

let saveQueue = Promise.resolve();
let pendingSaves = 0;
let loadingWorkspace = false;

async function apiRequest(method, body, token = state.userToken) {
  const response = await fetch("/api/data", {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("API unavailable. Start the app with python3 server.py.");
  }
  if (!response.ok) throw new Error(result.error || "Server request failed.");
  return result;
}

async function loadWorkspace(token = state.userToken) {
  if (loadingWorkspace) return;
  loadingWorkspace = true;
  state.loginError = "";
  state.loadError = "";
  renderApp();
  try {
    const data = await apiRequest("GET", null, token);
    for (const key of ["projects", "tasks", "memos", "markers"]) state[key] = data[key];
    state.settings = normalizeSettings(data.settings);
    state.revision = data.revision;
    state.userId = data.userId;
    state.userToken = token;
    state.isAuthenticated = true;
    state.backendReady = true;
    state.saveBlocked = false;
    state.saveStatus = "Saved";
    state.selectedProject = state.projects[0]?.name || "";
    resetFocusTimer();
    externalCalendar.events = [];
    refreshExternalCalendar();
    try { localStorage.setItem(storageKeys.auth, JSON.stringify(token)); } catch { /* Session only. */ }
  } catch (error) {
    state.loadError = error.message;
    state.loginError = error.message;
    // Keep the login form available if a remembered token has expired.
    state.isAuthenticated = false;
    state.backendReady = false;
  } finally {
    loadingWorkspace = false;
    renderApp();
  }
}

function updateSaveStatus() {
  const status = document.querySelector("[data-save-status]");
  const retry = document.querySelector("[data-retry-save]");
  if (retry) retry.hidden = !state.saveBlocked;
  if (status) {
    status.hidden = !state.saveBlocked;
    status.textContent = state.saveStatus;
    status.classList.toggle("save-error", state.saveBlocked);
  }
}

function persistData() {
  if (!state.backendReady || state.saveBlocked) return saveQueue;
  const snapshot = JSON.parse(JSON.stringify({
    userId: state.userId, projects: state.projects, tasks: state.tasks, memos: state.memos,
    markers: state.markers, settings: state.settings
  }));
  const token = state.userToken;
  pendingSaves += 1;
  state.saveStatus = "Saving…";
  updateSaveStatus();
  saveQueue = saveQueue.then(async () => {
    if (state.saveBlocked) return;
    const result = await apiRequest("PUT", { ...snapshot, revision: state.revision }, token);
    state.revision = result.revision;
  }).catch((error) => {
    state.saveBlocked = true;
    state.saveStatus = `Not saved: ${error.message} Your edits remain on this page. Retry after reconnecting; if another page changed the data, copy your edits before reloading.`;
  }).finally(() => {
    pendingSaves -= 1;
    if (!state.saveBlocked && pendingSaves === 0) state.saveStatus = "Saved";
    updateSaveStatus();
  });
  return saveQueue;
}

window.addEventListener("beforeunload", (event) => {
  if (pendingSaves > 0 || state.saveBlocked) {
    event.preventDefault();
    event.returnValue = "";
  }
});

function focusModeSeconds(mode = focusTimer.mode) {
  return mode === "break" ? state.settings.focusTimer.breakSeconds : state.settings.focusTimer.focusSeconds;
}

function ensureFocusTimer() {
  if (focusTimer.totalSeconds === null || focusTimer.remainingSeconds === null) {
    focusTimer.totalSeconds = focusModeSeconds();
    focusTimer.remainingSeconds = focusTimer.totalSeconds;
  }
}

function stopFocusTimer() {
  if (focusTimer.isRunning && focusTimer.deadline) {
    focusTimer.remainingSeconds = Math.max(0, Math.ceil((focusTimer.deadline - Date.now()) / 1000));
  }
  focusTimer.deadline = null;
  if (focusTimer.intervalId) {
    clearInterval(focusTimer.intervalId);
    focusTimer.intervalId = null;
  }
  focusTimer.isRunning = false;
}

function resetFocusTimer(mode = "focus") {
  stopFocusTimer();
  focusTimer.mode = mode;
  focusTimer.totalSeconds = focusModeSeconds();
  focusTimer.remainingSeconds = focusTimer.totalSeconds;
}

function switchFocusMode(mode) {
  if (!["focus", "break"].includes(mode)) return;
  resetFocusTimer(mode);
}

let timerAudio = null;
function prepareTimerAudio() {
  if (!state.settings.focusTimer.soundEnabled) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    timerAudio ||= new Audio();
    timerAudio.resume().catch(() => {});
  } catch { /* Page reminder remains available if audio is blocked. */ }
}
function announceTimerEnd(mode) {
  const message = mode === "focus" ? "Focus session complete. Time for a break." : "Break complete. Ready for your next focus session.";
  state.timerNotice = message;
  if (state.settings.focusTimer.soundEnabled && timerAudio) {
    try {
      const now = timerAudio.currentTime;
      [660, 880, 1046].forEach((frequency, index) => {
        const tone = timerAudio.createOscillator(), gain = timerAudio.createGain();
        tone.type = "sine"; tone.frequency.value = frequency;
        tone.connect(gain); gain.connect(timerAudio.destination);
        const start = now + index * 0.25;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.6);
        tone.start(start); tone.stop(start + 0.65);
      });
    } catch { /* Keep the visual reminder. */ }
  }
  if (state.settings.focusTimer.notificationsEnabled && window.Notification?.permission === "granted") {
    try { new window.Notification("Flow Pomodoro", {body: message, tag: "flow-timer"}); } catch { /* Some browsers do not support desktop notifications. */ }
  }
}

function toggleFocusTimer() {
  if (!state.settings.focusTimer.enabled) return;
  prepareTimerAudio();
  state.timerNotice = "";
  ensureFocusTimer();

  if (focusTimer.isRunning) {
    stopFocusTimer();
    return;
  }

  focusTimer.isRunning = true;
  focusTimer.deadline = Date.now() + focusTimer.remainingSeconds * 1000;
  focusTimer.intervalId = setInterval(checkTimerDeadline, 1000);
}

function checkTimerDeadline() {
  if (!focusTimer.isRunning) return;
  focusTimer.remainingSeconds = Math.max(0, Math.ceil((focusTimer.deadline - Date.now()) / 1000));
  renderFocusTimerDisplay();
  if (focusTimer.remainingSeconds === 0) {
    announceTimerEnd(focusTimer.mode);
    switchFocusMode(focusTimer.mode === "focus" ? "break" : "focus");
    renderApp();
  }
}
window.addEventListener("focus", checkTimerDeadline);
window.addEventListener("pageshow", checkTimerDeadline);


function getFocusTimerSnapshot() {
  ensureFocusTimer();
  const minutes = Math.floor(focusTimer.remainingSeconds / 60);
  const seconds = focusTimer.remainingSeconds % 60;
  const focusSeconds = state.settings.focusTimer.focusSeconds;
  const breakSeconds = state.settings.focusTimer.breakSeconds;
  const cycleSeconds = focusSeconds + breakSeconds;
  const modeElapsed = focusTimer.totalSeconds - focusTimer.remainingSeconds;
  const cycleElapsed = focusTimer.mode === "break" ? focusSeconds + modeElapsed : modeElapsed;
  const focusEnd = Math.min(cycleElapsed, focusSeconds) / cycleSeconds;
  const cycleProgress = cycleElapsed / cycleSeconds;
  return {
    label: `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
    focusEnd: `${Math.round(focusEnd * 100)}%`,
    cycleProgress: `${Math.round(cycleProgress * 100)}%`
  };
}

function renderFocusTimerDisplay() {
  const timer = document.querySelector(".focus-tomato-widget");
  if (!timer) return;
  const snapshot = getFocusTimerSnapshot();
  timer.style.setProperty("--focus-end", snapshot.focusEnd);
  timer.style.setProperty("--cycle-progress", snapshot.cycleProgress);
  timer.classList.toggle("running", focusTimer.isRunning);
  timer.classList.toggle("break-mode", focusTimer.mode === "break");
  timer.classList.toggle("focus-mode", focusTimer.mode === "focus");
  const time = timer.querySelector("[data-focus-time]");
  if (time) time.textContent = snapshot.label;
  const icon = timer.querySelector("[data-focus-icon]");
  if (icon) icon.className = focusTimer.isRunning ? "pause-icon" : "play-icon";
}

function renderApp() {
  closeItemMenu();
  document.documentElement.dataset.theme = state.settings.theme;
  days = weekDays(state.selectedDate);
  if (!state.isAuthenticated) {
    app.innerHTML = LoginScreen();
    const loginForm = document.querySelector("[data-login-form]");
    if (loginForm) loginForm.addEventListener("submit", handleLoginSubmit);
    return;
  }

  if (!state.backendReady) {
    app.innerHTML = '<main class="login-screen"><p>Loading workspace…</p></main>';
    return;
  }

  app.innerHTML = `
    <div class="planner-shell">
      <aside class="left-rail">
        ${Sidebar()}
      </aside>
      <section class="workspace">
        ${TopBar()}
        ${MainContent()}
      </section>
      ${state.timerNotice ? `<div class="timer-notice" role="alert"><span>${escapeHtml(state.timerNotice)}</span><button type="button" data-dismiss-timer aria-label="Dismiss timer reminder">×</button></div>` : ""}
      ${ModalLayer()}
    </div>
  `;

  document.querySelectorAll("[data-theme-toggle]").forEach((control) => {
    control.addEventListener("click", () => {
      state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
      persistData();
      renderApp();
    });
  });

  document.querySelectorAll("[data-retry-save]").forEach((control) => {
    control.addEventListener("click", () => {
      state.saveBlocked = false;
      persistData();
    });
  });

  document.querySelectorAll("[data-nav-item]").forEach((control) => {
    control.addEventListener("click", (event) => {
      state.activePage = event.currentTarget.dataset.navItem;
      renderApp();
    });
  });

  document.querySelectorAll("[data-logout]").forEach((control) => {
    control.addEventListener("click", async () => {
      await saveQueue;
      if (state.saveBlocked) return;
      stopFocusTimer();
      try {
        localStorage.removeItem(storageKeys.auth);
      } catch {
        // Ignore storage failures in the static demo.
      }
      state.isAuthenticated = false;
      state.backendReady = false;
      state.userToken = "";
      state.userId = "";
      state.projects = [];
      state.tasks = [];
      state.memos = [];
      state.markers = [];
      state.settings = normalizeSettings();
      state.modal = null;
      focusTimer.position = null;
      state.timerNotice = "";
      externalCalendar.events = []; externalCalendar.connected = false; externalCalendar.calendars = []; externalCalendar.selected = "primary";
      state.activePage = "Dashboard";
      renderApp();
    });
  });

  document.querySelectorAll("[data-view-option]").forEach((control) => {
    control.addEventListener("click", (event) => {
      state.selectedView = event.currentTarget.dataset.viewOption;
      renderApp();
    });
  });

  document.querySelectorAll("[data-task-toggle]").forEach((control) => {
    control.addEventListener("change", (event) => {
      const task = state.tasks.find((item) => item.id === event.currentTarget.dataset.taskToggle);
      if (task) {
        task.completed = event.currentTarget.checked;
        persistData();
      }
      renderApp();
    });
  });

  document.querySelectorAll("[data-date-nav]").forEach((control) => {
    control.addEventListener("click", (event) => {
      const direction = event.currentTarget.dataset.dateNav === "next" ? 1 : -1;
      selectDate(addDays(state.selectedDate, direction * (state.selectedView === "Week" ? 7 : 1)));
      renderApp();
    });
  });

  document.querySelectorAll("[data-project-select]").forEach((control) => {
    control.addEventListener("click", (event) => {
      state.selectedProject = event.currentTarget.dataset.projectSelect;
      renderApp();
    });
  });

  document.querySelectorAll("[data-calendar-day]").forEach((control) => {
    control.addEventListener("click", (event) => {
      selectDate(event.currentTarget.dataset.calendarDay);
      renderApp();
    });
  });

  document.querySelectorAll("[data-month-nav]").forEach((control) => {
    control.addEventListener("click", () => {
      moveMonth(Number(control.dataset.monthNav));
      renderApp();
    });
  });
  document.querySelectorAll("[data-today]").forEach((control) => {
    control.addEventListener("click", () => {
      selectDate(dateKey());
      renderApp();
    });
  });

  document.querySelectorAll("[data-open-project-modal]").forEach((control) => {
    control.addEventListener("click", () => {
      state.modal = { type: "project" };
      renderApp();
    });
  });

  document.querySelectorAll("[data-open-subproject-modal]").forEach((control) => {
    control.addEventListener("click", (event) => {
      state.modal = { type: "subproject", project: event.currentTarget.dataset.project };
      renderApp();
    });
  });

  document.querySelectorAll("[data-open-memo-modal]").forEach((control) => {
    control.addEventListener("click", () => {
      state.modal = { type: "memo" };
      renderApp();
    });
  });

  document.querySelectorAll("[data-open-due-modal]").forEach((control) => {
    control.addEventListener("click", (event) => {
      event.stopPropagation();
      state.modal = {
        type: "due",
        day: event.currentTarget.dataset.day || (days[state.selectedDayIndex] || days[0]).key,
        time: Number(event.currentTarget.dataset.time || 9)
      };
      renderApp();
    });
  });

  document.querySelectorAll("[data-delete-marker]").forEach((control) => {
    control.addEventListener("click", (event) => {
      event.stopPropagation();
      requestDelete("due", event.currentTarget.dataset.deleteMarker);
    });
  });

  document.querySelectorAll("[data-delete-memo]").forEach((control) => {
    control.addEventListener("click", (event) => {
      requestDelete("memo", event.currentTarget.dataset.deleteMemo);
    });
  });

  document.querySelectorAll("[data-toggle-memo-pin]").forEach((control) => {
    control.addEventListener("click", (event) => {
      const memo = state.memos.find((item) => item.id === event.currentTarget.dataset.toggleMemoPin);
      if (memo) memo.pinned = !memo.pinned;
      persistData();
      renderApp();
    });
  });

  document.querySelectorAll("[data-toggle-project-archive]").forEach((control) => {
    control.addEventListener("click", (event) => {
      const project = state.projects.find((item) => item.name === event.currentTarget.dataset.toggleProjectArchive);
      if (project) project.archived = !project.archived;
      persistData();
      renderApp();
    });
  });

  document.querySelectorAll("[data-project-display-mode]").forEach((control) => {
    control.addEventListener("change", (event) => {
      state.settings.projectDisplayMode = event.currentTarget.value;
      persistData();
      renderApp();
    });
  });

  document.querySelector("[data-collapsible-subprojects]")?.addEventListener("change", (event) => {
    state.settings.collapsibleSubprojects = event.currentTarget.checked;
    persistData();
  });
  document.querySelectorAll("[data-expand-project]").forEach((button) => {
    button.addEventListener("click", () => toggleDayProject(button.dataset.expandProject));
  });
  document.querySelector("[data-timer-enabled]")?.addEventListener("change", handleTimerEnabledChange);

  document.querySelectorAll("[data-focus-action]").forEach((control) => {
    control.addEventListener("click", (event) => {
      event.stopPropagation();
      const action = event.currentTarget.dataset.focusAction;
      if (action === "toggle") toggleFocusTimer();
      if (action === "reset") resetFocusTimer();
      if (action === "mode") switchFocusMode(event.currentTarget.dataset.focusMode);
      renderApp();
    });
  });

  document.querySelectorAll("[data-focus-widget]").forEach((widget) => {
    enableFocusWidgetDrag(widget);
  });

  document.querySelectorAll("[data-open-task-modal]").forEach((control) => {
    control.addEventListener("click", (event) => {
      event.stopPropagation();
      state.modal = {
        type: "task",
        source: event.currentTarget.dataset.taskSource || "projects",
        project: event.currentTarget.dataset.project || "",
        subproject: event.currentTarget.dataset.subproject || "",
        day: event.currentTarget.dataset.day || (days[state.selectedDayIndex] || days[0]).key,
        start: Number(event.currentTarget.dataset.start || 9)
      };
      renderApp();
    });
  });

  document.querySelectorAll("[data-time-lane]").forEach((lane) => {
    lane.addEventListener("click", (event) => {
      if (event.target.closest(".day-task-block, .complete-control")) return;
      const range = getVisibleTimeRange(lane.dataset.mode || "");
      state.modal = {
        type: "createChoice",
        source: "day",
        project: lane.dataset.project,
        subproject: lane.dataset.subproject || "",
        chooseSubproject: lane.hasAttribute("data-collapsed-lane"),
        day: lane.dataset.day,
        start: timeFromPointer(event, lane, range)
      };
      renderApp();
    });
  });

  document.querySelectorAll("[data-week-day]").forEach((column) => {
    column.addEventListener("click", (event) => {
      if (event.target.closest(".week-task, .complete-control, .week-marker-line")) return;
      const range = getVisibleTimeRange("compact");
      state.modal = {
        type: "createChoice",
        source: "week",
        project: "",
        subproject: "",
        day: column.dataset.weekDay,
        start: timeFromPointer(event, column, range)
      };
      renderApp();
    });
  });

  document.querySelectorAll("[data-modal-close]").forEach((control) => {
    control.addEventListener("click", () => {
      state.modal = null;
      renderApp();
    });
  });

  document.querySelectorAll("[data-modal-surface]").forEach((surface) => {
    surface.addEventListener("click", (event) => event.stopPropagation());
  });

  const projectForm = document.querySelector("[data-project-form]");
  if (projectForm) projectForm.addEventListener("submit", handleProjectSubmit);

  const subprojectForm = document.querySelector("[data-subproject-form]");
  if (subprojectForm) subprojectForm.addEventListener("submit", handleSubprojectSubmit);

  const taskForm = document.querySelector("[data-task-form]");
  if (taskForm) taskForm.addEventListener("submit", handleTaskSubmit);

  const memoForm = document.querySelector("[data-memo-form]");
  if (memoForm) memoForm.addEventListener("submit", handleMemoSubmit);

  const dueForm = document.querySelector("[data-due-form]");
  if (dueForm) dueForm.addEventListener("submit", handleDueSubmit);

  document.querySelectorAll("[data-create-kind]").forEach((control) => {
    control.addEventListener("click", (event) => {
      state.modal = {
        ...state.modal,
        type: event.currentTarget.dataset.createKind === "due" ? "due" : "task",
        time: state.modal.start
      };
      renderApp();
    });
  });

  const taskProjectSelect = document.querySelector("[data-task-project-select]");
  if (taskProjectSelect) {
    taskProjectSelect.addEventListener("change", (event) => {
      const draft = Object.fromEntries(new FormData(taskProjectSelect.form));
      state.modal = {
        ...state.modal,
        draft: { ...draft, subproject: "" },
        project: event.currentTarget.value,
        subproject: ""
      };
      renderApp();
    });
  }

  document.querySelectorAll(".due-bubble-grid, .dashboard-memos, .day-planner.compact, .week-grid").forEach((area) => {
    let scrollTimer;
    area.addEventListener("scroll", () => {
      area.classList.add("is-scrolling");
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => area.classList.remove("is-scrolling"), 700);
    });
  });

  document.querySelectorAll("[data-time-lane], [data-week-day]").forEach((area) => {
    area.addEventListener("mousemove", (event) => {
      const rect = area.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      area.style.setProperty("--hover-y", `${ratio * 100}%`);
      area.classList.add("is-pointing-time");
    });
    area.addEventListener("mouseleave", () => {
      area.classList.remove("is-pointing-time");
    });
  });

  document.querySelectorAll("[data-item-kind]").forEach((element) => {
    element.addEventListener("contextmenu", (event) => showItemMenu(event, element.dataset.itemKind, element.dataset.itemId));
  });
  document.querySelectorAll("[data-confirm-delete]").forEach((button) => button.addEventListener("click", () => {
    confirmDelete();
  }));
  if (state.modal?.draft) {
    const form = document.querySelector("[data-task-form], [data-due-form], [data-memo-form], [data-project-form], [data-subproject-form]");
    if (form) for (const [name, value] of Object.entries(state.modal.draft)) {
      const field = form.elements.namedItem(name);
      if (field) { if (field.type === "checkbox") field.checked = value === true || value === "on"; else field.value = value; }
    }
  }
  document.querySelectorAll("[data-dismiss-timer]").forEach((button) => button.addEventListener("click", () => { state.timerNotice = ""; renderApp(); }));
  document.querySelectorAll("[data-calendar-action]").forEach((button) => button.addEventListener("click", async () => {
    try {
      if (button.dataset.calendarAction === "connect") { const data = await calendarRequest("connect"); window.location.assign(data.url); return; }
      if (button.dataset.calendarAction === "disconnect") { await calendarRequest("disconnect"); externalCalendar.events = []; }
      await refreshExternalCalendar();
    } catch (error) { externalCalendar.message = error.message; renderApp(); }
  }));
  document.querySelector("[data-external-calendar]")?.addEventListener("change", async (event) => { externalCalendar.selected = event.target.value; await refreshExternalCalendar(); });
  document.querySelector("[data-range-form]")?.addEventListener("submit", handleRangeSubmit);
  document.querySelector("[data-timer-form]")?.addEventListener("submit", handleTimerSettingsSubmit);
  renderFocusTimerDisplay();
}

function enableFocusWidgetDrag(widget) {
  widget.addEventListener("pointerdown", (event) => {
    if (event.target.closest("[data-focus-action]")) return;
    const container = widget.closest(".dashboard-schedule");
    if (!container) return;
    event.preventDefault();

    const containerRect = container.getBoundingClientRect();
    const widgetRect = widget.getBoundingClientRect();
    const offsetX = event.clientX - widgetRect.left;
    const offsetY = event.clientY - widgetRect.top;
    widget.setPointerCapture(event.pointerId);
    widget.classList.add("dragging");

    const moveWidget = (moveEvent) => {
      const nextLeft = Math.min(
        containerRect.width - widgetRect.width - 10,
        Math.max(10, moveEvent.clientX - containerRect.left - offsetX)
      );
      const nextTop = Math.min(
        containerRect.height - widgetRect.height - 10,
        Math.max(10, moveEvent.clientY - containerRect.top - offsetY)
      );
      focusTimer.position = { left: nextLeft, top: nextTop };
      widget.style.left = `${nextLeft}px`;
      widget.style.top = `${nextTop}px`;
      widget.style.right = "auto";
      widget.style.bottom = "auto";
    };

    const stopDrag = () => {
      widget.classList.remove("dragging");
      widget.removeEventListener("pointermove", moveWidget);
      widget.removeEventListener("pointerup", stopDrag);
      widget.removeEventListener("pointercancel", stopDrag);
    };

    widget.addEventListener("pointermove", moveWidget);
    widget.addEventListener("pointerup", stopDrag);
    widget.addEventListener("pointercancel", stopDrag);
  });
}

function LoginScreen() {
  return `
    <main class="login-screen">
      <form class="login-card" data-login-form novalidate>
        <p class="eyebrow">Flow</p>
        <h1>Access Planner</h1>
        <p>Enter your access token to continue.</p>
        ${state.loginError ? `<span class="form-error">${escapeHtml(state.loginError)}</span>` : ""}
        <label>
          <span>Access token</span>
          <input name="token" type="password" placeholder="Enter token" autocomplete="off" />
        </label>
        <button type="submit" ${loadingWorkspace ? "disabled" : ""}>${loadingWorkspace ? "Connecting…" : "Continue"}</button>
      </form>
    </main>
  `;
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const token = String(form.get("token") || "").trim();
  if (!token) {
    state.loginError = "Access token is required.";
    renderApp();
    return;
  }
  await loadWorkspace(token);
}

function timeFromPointer(event, element, range) {
  const rect = element.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
  const rawTime = range.start + ratio * (range.end - range.start);
  return Math.min(range.end - 0.5, Math.max(range.start, Math.round(rawTime * 2) / 2));
}

function handleProjectSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const name = String(form.get("projectName") || "").trim();
  const color = String(form.get("projectColor") || colorOptions[0].key);
  const description = String(form.get("projectDescription") || "").trim();
  if (!name) {
    state.modal = { ...state.modal, error: "Project name is required." };
    renderApp();
    return;
  }

  const existingProject = state.projects.find((project) => project.name.toLowerCase() === name.toLowerCase() && project.name !== state.modal.editId);
  if (existingProject) {
    state.modal.error = "A project with this name already exists."; renderApp(); return;
  }
  const project = state.projects.find((entry) => entry.name === state.modal.editId);
  if (project) {
    const oldName = project.name;
    Object.assign(project, {name, color, description});
    state.settings.expandedDayProjects = state.settings.expandedDayProjects.map((entry) => entry === oldName ? name : entry);
    state.tasks.forEach((task) => { if (task.project === oldName) {
      task.project = name; task.color = color;
      task.meta = `${formatHour(task.start)} - ${formatHour(task.start + task.duration)} · ${name}`;
    } });
    state.memos.forEach((memo) => { if (memo.linkedProject === oldName) memo.linkedProject = name; });
  } else state.projects.push({name, color, description, subprojects: [], archived: false});
  state.selectedProject = name;
  state.modal = null;
  persistData();
  renderApp();
}

function handleSubprojectSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const project = state.projects.find((item) => item.name === state.modal.project);
  const name = String(form.get("subprojectName") || "").trim();
  if (!project || !name) {
    state.modal = { ...state.modal, error: "Subproject name is required." };
    renderApp();
    return;
  }

  if (project.subprojects.some((entry) => entry.toLowerCase() === name.toLowerCase() && entry !== state.modal.oldName)) {
    state.modal.error = "A subproject with this name already exists."; renderApp(); return;
  }
  if (state.modal.editId) {
    const oldName = state.modal.oldName;
    project.subprojects = project.subprojects.map((entry) => entry === oldName ? name : entry);
    state.tasks.forEach((task) => { if (task.project === project.name && task.subproject === oldName) task.subproject = name; });
  } else project.subprojects.push(name);

  state.modal = null;
  persistData();
  renderApp();
}

function itemCollection(kind) { return kind === "task" ? "tasks" : kind === "due" ? "markers" : "memos"; }
function editItem(kind, id) {
  if (kind === "project") {
    const project = state.projects.find((entry) => entry.name === id);
    if (!project) return;
    state.modal = {type: "project", editId: id, draft: {projectName: project.name, projectColor: project.color, projectDescription: project.description || ""}};
    renderApp(); return;
  }
  if (kind === "subproject") {
    const [project, name] = JSON.parse(id);
    state.modal = {type: "subproject", project, editId: id, oldName: name, draft: {subprojectName: name}};
    renderApp(); return;
  }
  const item = state[itemCollection(kind)].find((entry) => entry.id === id);
  if (!item) return;
  state.modal = { ...item, type: kind, editId: id, source: "edit",
    draft: kind === "task" ? {taskName: item.title, project: item.project, subproject: item.subproject || "", day: item.day, start: item.start, end: item.start + item.duration, completed: item.completed} :
      kind === "due" ? {dueTitle: item.title, day: item.day, time: item.time, note: item.note || ""} :
      {memoTitle: item.title, memoContent: item.content ?? item.preview ?? "", linkedProject: item.linkedProject || "", linkedDay: item.linkedDay || dateKey()} };
  renderApp();
}
function saveItem(kind, item) {
  const items = state[itemCollection(kind)];
  const index = items.findIndex((entry) => entry.id === state.modal.editId);
  if (index >= 0) items[index] = { ...items[index], ...item, id: items[index].id };
  else if (kind === "memo") items.unshift(item);
  else items.push(item);
}
function requestDelete(kind, id) {
  state.modal = {type: "delete", kind, id};
  renderApp();
}
function confirmDelete() {
  if (state.modal?.type !== "delete") return;
  const {kind, id} = state.modal;
  if (kind === "project") {
    state.projects = state.projects.filter((project) => project.name !== id);
    state.settings.expandedDayProjects = state.settings.expandedDayProjects.filter((name) => name !== id);
    state.tasks = state.tasks.filter((task) => task.project !== id);
    state.memos.forEach((memo) => { if (memo.linkedProject === id) memo.linkedProject = ""; });
    if (state.selectedProject === id) state.selectedProject = state.projects[0]?.name || "";
  } else if (kind === "subproject") {
    const [projectName, name] = JSON.parse(id);
    const project = state.projects.find((entry) => entry.name === projectName);
    if (project) project.subprojects = project.subprojects.filter((entry) => entry !== name);
    state.tasks.forEach((task) => { if (task.project === projectName && task.subproject === name) task.subproject = ""; });
  } else {
    const key = itemCollection(kind);
    state[key] = state[key].filter((item) => item.id !== id);
  }
  state.modal = null; persistData(); renderApp();
}
function MemoHeading(memo) {
  const key = memo.createdAt || memo.linkedDay;
  const month = parseDate(key?.slice(0, 10))?.toLocaleDateString("en-US", {month: "short", day: "numeric"}) || "";
  return `<div class="memo-heading"><h3>${escapeHtml(memo.title)}</h3>${month ? `<time>${escapeHtml(month)}</time>` : ""}</div>`;
}
function closeItemMenu() { document.querySelector(".item-context-menu")?.remove(); }
function showItemMenu(event, kind, id) {
  event.preventDefault(); event.stopPropagation(); closeItemMenu();
  const menu = document.createElement("div");
  menu.className = "item-context-menu";
  menu.setAttribute("role", "menu");
  const memo = kind === "memo" ? state.memos.find((item) => item.id === id) : null;
  menu.innerHTML = '<button type="button" role="menuitem">Edit</button><button type="button" role="menuitem">Delete</button>' +
    (memo ? `<button type="button" role="menuitem">${memo.pinned ? "Unpin" : "Pin"}</button>` : "");
  menu.style.left = `${Math.max(8, Math.min(event.clientX, window.innerWidth - 128))}px`;
  menu.style.top = `${Math.max(8, Math.min(event.clientY, window.innerHeight - (memo ? 108 : 76)))}px`;
  const buttons = menu.querySelectorAll("button");
  buttons[0].onclick = () => { closeItemMenu(); editItem(kind, id); };
  buttons[1].onclick = () => { closeItemMenu(); requestDelete(kind, id); };
  if (memo) buttons[2].onclick = () => {
    closeItemMenu(); memo.pinned = !memo.pinned; persistData(); renderApp();
  };
  buttons[1].classList.add("context-delete");
  document.body.append(menu); buttons[0].focus();
}
window.addEventListener("click", closeItemMenu);
window.addEventListener("resize", closeItemMenu);
window.addEventListener("scroll", closeItemMenu, true);
window.addEventListener("keydown", (event) => { if (event.key === "Escape") closeItemMenu(); });

function handleTaskSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = String(form.get("taskName") || "").trim();
  if (!title) {
    state.modal = { ...state.modal, error: "Task name is required." };
    renderApp();
    return;
  }

  const projectName = String(form.get("project") || state.modal.project || "").trim();
  const subprojectName = String(form.get("subproject") || state.modal.subproject || "").trim();
  const day = String(form.get("day") || state.modal.day || days[0].key);
  if (!parseDate(day)) {
    state.modal = { ...state.modal, error: "Choose a valid date." };
    renderApp();
    return;
  }
  const start = Number(form.get("start") || state.modal.start || 9);
  const end = Number(form.get("end") || start + 1);
  if (end <= start) {
    state.modal = { ...state.modal, error: "End time must be after start time." };
    renderApp();
    return;
  }
  const duration = end - start;
  const project = state.projects.find((item) => item.name === projectName);
  const safeProjectName = project ? project.name : projectName || "Personal";

  saveItem("task", {
    id: `task-${Date.now()}`,
    day,
    title,
    meta: `${formatHour(start)} - ${formatHour(end)} · ${safeProjectName}`,
    project: safeProjectName,
    subproject: subprojectName,
    start,
    duration,
    color: getProjectColor(safeProjectName),
    completed: state.modal.editId ? form.get("completed") === "on" : false
  });

  state.selectedProject = safeProjectName;
  selectDate(day);
  state.modal = null;
  persistData();
  renderApp();
}

function handleMemoSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = String(form.get("memoTitle") || "").trim();
  const content = String(form.get("memoContent") || "").trim();
  const linkedProject = String(form.get("linkedProject") || "").trim();
  const linkedDay = String(form.get("linkedDay") || "").trim();

  if (!title || !parseDate(linkedDay)) {
    state.modal = { ...state.modal, error: "Memo title and valid date are required." };
    renderApp();
    return;
  }

  saveItem("memo", {
    id: `memo-${Date.now()}`,
    title,
    preview: content || "No details yet.",
    content,
    linkedProject,
    linkedDay,
    pinned: Boolean(state.modal.pinned),
    createdAt: state.modal.createdAt || state.modal.linkedDay || dateKey(),
    updated: "Updated today"
  });
  state.modal = null;
  persistData();
  renderApp();
}

function handleDueSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = String(form.get("dueTitle") || "").trim();
  const day = String(form.get("day") || state.modal.day || days[0].key);
  if (!parseDate(day)) {
    state.modal = { ...state.modal, error: "Choose a valid date." };
    renderApp();
    return;
  }
  const time = Number(form.get("time") || state.modal.time || state.modal.start || 9);
  const note = String(form.get("note") || "").trim();

  if (!title) {
    state.modal = { ...state.modal, error: "Due date title is required." };
    renderApp();
    return;
  }

  saveItem("due", {
    id: `marker-${Date.now()}`,
    day,
    time,
    title,
    kind: "due",
    note
  });

  selectDate(day);
  state.modal = null;
  persistData();
  renderApp();
}

function ModalLayer() {
  if (!state.modal) return "";

  return `
    <div class="modal-backdrop" role="presentation" data-modal-close>
      <section class="flow-modal" role="dialog" aria-modal="true" aria-label="${ModalTitle()}" data-modal-surface>
        <button class="modal-close" type="button" data-modal-close aria-label="Close">×</button>
        ${state.modal.type === "delete" ? `<div class="modal-form"><h2>Delete item?</h2><p>${state.modal.kind === "project" ? "This project, its subprojects and all its tasks will be deleted. Linked memos will be kept without a project link." : state.modal.kind === "subproject" ? "This subproject will be deleted. Its tasks will be kept under General in the parent project." : "This item will be removed."}</p><div class="modal-actions"><button type="button" class="ghost-action" data-modal-close>Cancel</button><button type="button" data-confirm-delete>Delete</button></div></div>` : ""}
        ${state.modal.type === "project" ? ProjectModal() : ""}
        ${state.modal.type === "subproject" ? SubprojectModal() : ""}
        ${state.modal.type === "task" ? TaskModal() : ""}
        ${state.modal.type === "memo" ? MemoModal() : ""}
        ${state.modal.type === "due" ? DueModal() : ""}
        ${state.modal.type === "createChoice" ? CreateChoiceModal() : ""}
      </section>
    </div>
  `;
}

function ModalTitle() {
  if (state.modal.type === "delete") return "Delete item";
  if (state.modal.editId) return "Edit item";
  if (state.modal.type === "project") return "Add project";
  if (state.modal.type === "subproject") return "Add subproject";
  if (state.modal.type === "memo") return "Add memo";
  if (state.modal.type === "due") return "Add due date";
  if (state.modal.type === "createChoice") return "Create item";
  return "Add task";
}

function ProjectModal() {
  return `
    <form class="modal-form" data-project-form novalidate>
      <div class="modal-head">
        <p class="eyebrow">Project settings</p>
        <h2>${state.modal.editId ? "Edit Project" : "Add Project"}</h2>
      </div>
      ${ModalError()}
      <label>
        <span>Project name</span>
        <input name="projectName" type="text" placeholder="New project" />
      </label>
      <label>
        <span>Description</span>
        <textarea name="projectDescription" placeholder="What is this project about?"></textarea>
      </label>
      <div class="field-group">
        <span>Project color</span>
        <div class="color-dot-row">
          ${colorOptions.map((color, index) => `
            <label class="color-choice ${color.key}">
              <input type="radio" name="projectColor" value="${color.key}" ${index === 0 ? "checked" : ""} />
              <span title="${color.label}"></span>
            </label>
          `).join("")}
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="ghost-action" data-modal-close>Cancel</button>
        <button type="submit">${state.modal.editId ? "Save changes" : "Create project"}</button>
      </div>
    </form>
  `;
}

function SubprojectModal() {
  return `
    <form class="modal-form" data-subproject-form novalidate>
      <div class="modal-head">
        <p class="eyebrow">${escapeHtml(state.modal.project)}</p>
        <h2>${state.modal.editId ? "Edit Subproject" : "Add Subproject"}</h2>
      </div>
      ${ModalError()}
      <label>
        <span>Subproject name</span>
        <input name="subprojectName" type="text" placeholder="Subproject" />
      </label>
      <div class="modal-actions">
        <button type="button" class="ghost-action" data-modal-close>Cancel</button>
        <button type="submit">${state.modal.editId ? "Save changes" : "Add subproject"}</button>
      </div>
    </form>
  `;
}

function TaskModal() {
  if (!state.projects.some((project) => !project.archived) && !state.modal.editId) {
    return '<div class="modal-form"><h2>Add Task</h2><p>Create or restore a project in Projects before adding tasks.</p><button type="button" data-modal-close>Close</button></div>';
  }
  const source = state.modal.source || "projects";
  const projectLocked = source === "projects" || source === "day";
  const dayLocked = source === "day" || source === "week";
  const selectedProject =
    state.projects.find((project) => project.name === state.modal.project && (!project.archived || state.modal.editId)) ||
    state.projects.find((project) => !project.archived) ||
    state.projects[0];
  const subprojects = selectedProject ? selectedProject.subprojects : [];
  const selectedDay = dayInfo(state.modal.day) || days[state.selectedDayIndex] || days[0];
  const start = Number(state.modal.start || 9);
  const end = state.modal.editId ? start + state.modal.duration : Math.min(23, start + 1);

  return `
    <form class="modal-form" data-task-form novalidate>
      <div class="modal-head">
        <p class="eyebrow">${TaskModalContext(source, selectedDay)}</p>
        <h2>${state.modal.editId ? "Edit Task" : "Add Task"}</h2>
      </div>
      ${ModalError()}
      <label>
        <span>Task name</span>
        <input name="taskName" type="text" placeholder="Task name" />
      </label>
      ${projectLocked ? LockedField("Project", state.modal.project || selectedProject.name, "project") : ProjectSelect(selectedProject)}
      ${projectLocked && !state.modal.chooseSubproject ? HiddenInput("subproject", state.modal.subproject || "") : SubprojectSelect(selectedProject, subprojects)}
      ${state.modal.subproject && projectLocked ? LockedText("Subproject", state.modal.subproject) : ""}
      ${dayLocked ? LockedField("Date", DayLabel(selectedDay), "day", selectedDay.key) : DaySelect(selectedDay)}
      <div class="form-grid">
        <label>
          <span>Start time</span>
          <select name="start">
            ${TimeOptions(start)}
          </select>
        </label>
        <label>
          <span>End time</span>
          <select name="end">
            ${TimeOptions(end)}
          </select>
        </label>
      </div>
      ${state.modal.editId ? `<label class="task-completed-field"><input type="checkbox" name="completed" /> Completed</label>` : ""}
      <div class="modal-actions">
        <button type="button" class="ghost-action" data-modal-close>Cancel</button>
        <button type="submit">${state.modal.editId ? "Save changes" : "Add task"}</button>
      </div>
    </form>
  `;
}

function ModalError() {
  return state.modal.error ? `<p class="form-error">${escapeHtml(state.modal.error)}</p>` : "";
}

function CreateChoiceModal() {
  const day = dayInfo(state.modal.day) || days[0];
  return `
    <div class="modal-form">
      <div class="modal-head">
        <p class="eyebrow">${DayLabel(day)} · ${formatHourAmPm(state.modal.start || 9)}</p>
        <h2>Create</h2>
      </div>
      <div class="create-choice-grid">
        <button type="button" data-create-kind="task">
          <strong>Task</strong>
          <span>Scheduled work with project context.</span>
        </button>
        <button type="button" data-create-kind="due">
          <strong>Due Date</strong>
          <span>Important marker or deadline.</span>
        </button>
      </div>
    </div>
  `;
}

function DueModal() {
  const day = dayInfo(state.modal.day) || days[state.selectedDayIndex] || days[0];
  const time = Number(state.modal.time || state.modal.start || 9);
  return `
    <form class="modal-form" data-due-form novalidate>
      <div class="modal-head">
        <p class="eyebrow">Due Days</p>
        <h2>${state.modal.editId ? "Edit Due Date" : "Add Due Date"}</h2>
      </div>
      ${ModalError()}
      <label>
        <span>Event name</span>
        <input name="dueTitle" type="text" placeholder="Deadline or important event" />
      </label>
      <div class="form-grid">
        ${DaySelect(day)}
        <label>
          <span>Time</span>
          <select name="time">
            ${TimeOptions(time)}
          </select>
        </label>
      </div>
      <label>
        <span>Note</span>
        <textarea name="note" placeholder="Optional detail"></textarea>
      </label>
      <div class="modal-actions">
        <button type="button" class="ghost-action" data-modal-close>Cancel</button>
        <button type="submit">${state.modal.editId ? "Save changes" : "Add due date"}</button>
      </div>
    </form>
  `;
}

function MemoModal() {
  return `
    <form class="modal-form" data-memo-form novalidate>
      <div class="modal-head">
        <p class="eyebrow">Memos</p>
        <h2>${state.modal.editId ? "Edit Memo" : "Add Memo"}</h2>
      </div>
      ${ModalError()}
      <label>
        <span>Memo title</span>
        <input name="memoTitle" type="text" placeholder="Memo title" />
      </label>
      <label>
        <span>Content</span>
        <textarea name="memoContent" placeholder="Write a quick note"></textarea>
      </label>
      <div class="form-grid">
        <label>
          <span>Linked project</span>
          <select name="linkedProject">
            <option value="">None</option>
            ${state.projects.map((project) => `<option value="${escapeHtml(project.name)}">${escapeHtml(project.name)}</option>`).join("")}
          </select>
        </label>
        ${DaySelect(days[state.selectedDayIndex] || days[0]).replace('name="day"', 'name="linkedDay"')}
      </div>
      <div class="modal-actions">
        <button type="button" class="ghost-action" data-modal-close>Cancel</button>
        <button type="submit">${state.modal.editId ? "Save changes" : "Add memo"}</button>
      </div>
    </form>
  `;
}

function TaskModalContext(source, day) {
  if (source === "week") return `${DayLabel(day)} · choose project`;
  if (source === "day") return `${DayLabel(day)} · schedule lane`;
  return "Project task";
}

function LockedField(label, displayValue, name, value = displayValue) {
  return `
    <div class="locked-field">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(displayValue || "General")}</strong>
      ${HiddenInput(name, value || "")}
    </div>
  `;
}

function LockedText(label, value) {
  return `
    <div class="locked-field">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>
  `;
}

function HiddenInput(name, value) {
  return `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}" />`;
}

function ProjectSelect(selectedProject) {
  const selectableProjects = state.projects.filter((project) => !project.archived || project.name === selectedProject?.name);
  return `
    <label>
      <span>Project</span>
      <select name="project" data-task-project-select>
        ${selectableProjects.map((project) => `<option value="${escapeHtml(project.name)}" ${project.name === selectedProject.name ? "selected" : ""}>${escapeHtml(project.name)}</option>`).join("")}
      </select>
    </label>
  `;
}

function SubprojectSelect(project, subprojects) {
  return `
    <label>
      <span>Subproject</span>
      <select name="subproject">
        <option value="">No subproject</option>
        ${subprojects.map((subproject) => `<option value="${escapeHtml(subproject)}">${escapeHtml(subproject)}</option>`).join("")}
      </select>
    </label>
  `;
}

function DaySelect(selectedDay) {
  return `
    <label>
      <span>Date</span>
      <input type="date" name="day" value="${escapeHtml(selectedDay.key)}" required />
    </label>
  `;
}

function TimeOptions(selectedTime) {
  return Array.from({ length: 49 }, (_, index) => index * 0.5)
    .map((time) => `<option value="${time}" ${time === selectedTime ? "selected" : ""}>${formatHourAmPm(time)}</option>`)
    .join("");
}

function DayLabel(day) {
  return parseDate(day.key).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

function getProjectConfig(projectName) {
  return state.projects.find((project) => project.name === projectName);
}

function getProjectColor(projectName) {
  return getProjectConfig(projectName)?.color || colorOptions[0].key;
}

function Sidebar() {
  return `
    <section class="sidebar" aria-label="Primary navigation">
      <button class="theme-toggle" type="button" data-theme-toggle aria-label="Toggle dark mode" aria-pressed="${state.settings.theme === "dark"}" title="${state.settings.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}">
        <span class="theme-mode ${state.settings.theme === "light" ? "active" : ""}" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 3v2"></path>
            <path d="M12 19v2"></path>
            <path d="M3 12h2"></path>
            <path d="M19 12h2"></path>
            <path d="m5.6 5.6 1.4 1.4"></path>
            <path d="m17 17 1.4 1.4"></path>
            <path d="m18.4 5.6-1.4 1.4"></path>
            <path d="m7 17-1.4 1.4"></path>
          </svg>
        </span>
        <span class="theme-mode ${state.settings.theme === "dark" ? "active" : ""}" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z"></path>
          </svg>
        </span>
      </button>
      <nav class="nav-list">
        ${navItems
          .map(
            (item) => `
              <button class="nav-item ${item.label === state.activePage ? "active" : ""}" type="button" data-nav-item="${item.label}" aria-label="${item.label}" title="${item.label}">
                ${item.icon}
              </button>
            `
          )
          .join("")}
      </nav>
    </section>
  `;
}

function MemoPanel() {
  return `
    <aside class="memo-panel" aria-label="Memos">
      <div class="panel-heading">
        <h2>Memos</h2>
        <button class="icon-button" type="button" data-open-memo-modal aria-label="Add memo">+</button>
      </div>
      <div class="memo-list">
        ${state.memos
          .map(
            (memo) => `
              <article data-item-kind="memo" data-item-id="${escapeHtml(memo.id)}" class="memo-card">
                ${MemoHeading(memo)}
                <p>${escapeHtml(memo.preview)}</p>
                <span>${escapeHtml(memo.updated)}</span>
              </article>
            `
          )
          .join("")}
      </div>
    </aside>
  `;
}

function TopBar() {
  return `
    <header class="topbar">
      <div>
        <h1>${state.activePage}</h1>
      </div>
      <span class="save-status ${state.saveBlocked ? "save-error" : ""}" data-save-status role="status" ${!state.saveBlocked ? "hidden" : ""}>${escapeHtml(state.saveStatus)}</span>
      <button type="button" data-retry-save ${state.saveBlocked ? "" : "hidden"}>Retry save</button>
    </header>
  `;
}

function MainContent() {
  if (state.activePage === "Dashboard") {
    return DashboardPage();
  }

  if (state.activePage === "Schedule") {
    return state.selectedView === "Week" ? CalendarShell(WeekCalendar()) : CalendarShell(DayPlanner("compact"));
  }

  if (state.activePage === "Projects") {
    return ProjectsPage();
  }

  if (state.activePage === "Memos") {
    return MemosPage();
  }

  if (state.activePage === "Due Dates") {
    return DueDatesPage();
  }

  if (state.activePage === "Settings") {
    return SettingsPage();
  }

  return EmptyPanel(state.activePage);
}

const durationUnits = {seconds: 1, minutes: 60, hours: 3600};
function TimerLengthField(kind, label) {
  const settings = state.settings.focusTimer;
  const unit = settings[`${kind}Unit`] || "seconds";
  return `<div class="settings-row"><strong>${label}</strong><div class="settings-controls">
    <input class="settings-number" name="${kind}Value" aria-label="${label}" type="number" min="0" step="any" required value="${settings[`${kind}Seconds`] / durationUnits[unit]}" />
    <select name="${kind}Unit" aria-label="${label} unit">${Object.keys(durationUnits).map((value) => `<option value="${value}" ${unit === value ? "selected" : ""}>${value}</option>`).join("")}</select>
  </div></div>`;
}
function handleRangeSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const start = Number(form.get("start")), end = Number(form.get("end"));
  if (!(start >= 0 && end <= 24 && end > start)) {
    document.querySelector("[data-range-error]").textContent = "End time must be after start time."; return;
  }
  state.settings.visibleRange = {start, end}; persistData(); renderApp();
}
function handleTimerEnabledChange(event) {
  state.settings.focusTimer.enabled = event.currentTarget.checked;
  resetFocusTimer();
  state.timerNotice = "";
  document.querySelector(".timer-notice")?.remove();
  return persistData();
}

async function handleTimerSettingsSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const next = {...state.settings.focusTimer};
  for (const kind of ["focus", "break"]) {
    const unit = form.get(`${kind}Unit`);
    const seconds = Math.round(Number(form.get(`${kind}Value`)) * durationUnits[unit]);
    if (!Number.isFinite(seconds) || seconds < 5 || seconds > 86400) {
      document.querySelector("[data-timer-error]").textContent = "Choose durations between 5 seconds and 24 hours."; return;
    }
    next[`${kind}Seconds`] = seconds; next[`${kind}Unit`] = unit;
  }
  next.soundEnabled = form.get("soundEnabled") === "on";
  next.notificationsEnabled = form.get("notificationsEnabled") === "on";
  if (next.notificationsEnabled) {
    if (!window.Notification) {
      document.querySelector("[data-timer-error]").textContent = "System notifications are unavailable in this browser. Sound and page reminders are still available."; return;
    }
    const permission = window.Notification.permission === "default" ? await window.Notification.requestPermission() : window.Notification.permission;
    if (permission !== "granted") {
      document.querySelector("[data-timer-error]").textContent = "Notifications were not allowed. Uncheck system notifications or enable them in your browser settings."; return;
    }
  }
  next.enabled = state.settings.focusTimer.enabled;
  state.settings.focusTimer = next; prepareTimerAudio(); resetFocusTimer(); persistData(); renderApp();
}

function SettingsPage() {
  return `
    <main class="settings-panel">
      <section class="settings-section">
        <div class="settings-head">
          <p class="eyebrow">Settings</p>
          <h2>Preferences</h2>
        </div>
        <div class="settings-row">
          <div>
            <span>Current user ID</span>
            <strong>${escapeHtml(state.userId)}</strong>
          </div>
          <button class="settings-danger" type="button" data-logout>Log out</button>
        </div>
        <form class="settings-row settings-range" data-range-form>
          <div><span>Visible range</span><strong>Dashboard & Schedule</strong></div>
          <div class="settings-controls">
            <select name="start" aria-label="Visible range start">${TimeOptions(state.settings.visibleRange.start)}</select>
            <span>–</span>
            <select name="end" aria-label="Visible range end">${TimeOptions(state.settings.visibleRange.end)}</select>
            <button type="submit">Apply</button>
          </div>
          <p class="settings-error" data-range-error role="alert"></p>
        </form>
        <div class="settings-row">
          <div>
            <span>Project columns</span>
            <strong>Schedule Day view</strong>
          </div>
          <select data-project-display-mode aria-label="Project display mode">
            <option value="active" ${state.settings.projectDisplayMode === "active" ? "selected" : ""}>Show all active projects</option>
            <option value="tasks" ${state.settings.projectDisplayMode === "tasks" ? "selected" : ""}>Show only projects with tasks</option>
          </select>
        </div>
        <div class="settings-row">
          <div><span>Subproject columns</span><strong>Expand projects in Schedule Day view</strong></div>
          <label class="settings-toggle"><input type="checkbox" data-collapsible-subprojects aria-label="Enable collapsible subprojects" ${state.settings.collapsibleSubprojects ? "checked" : ""} /><span></span></label>
        </div>
        ${CalendarSettings()}
        <form class="timer-settings" data-timer-form>
          <div class="settings-row">
            <div><span>Pomodoro Timer</span><strong>Floating tomato on Dashboard</strong></div>
            <label class="settings-toggle"><input type="checkbox" name="enabled" data-timer-enabled aria-label="Enable Pomodoro timer" ${state.settings.focusTimer.enabled ? "checked" : ""} /><span></span></label>
          </div>
          ${TimerLengthField("focus", "Focus length")}
          ${TimerLengthField("break", "Break length")}
          <div class="timer-reminder-options">
            <label><input type="checkbox" name="soundEnabled" ${state.settings.focusTimer.soundEnabled ? "checked" : ""} /> Play a chime when a session ends</label>
            <label><input type="checkbox" name="notificationsEnabled" ${state.settings.focusTimer.notificationsEnabled ? "checked" : ""} /> System notification (requires browser permission)</label>
            <small>On-page reminders are always shown. The next session starts when you press Play.</small>
          </div>
          <div class="timer-settings-footer"><span>5 seconds – 24 hours per session</span><button type="submit">Apply timer settings</button></div>
          <p class="settings-error" data-timer-error role="alert"></p>
        </form>
      </section>
    </main>
  `;
}

function DashboardPage() {
  return `
    <main class="dashboard-panel">
      <section class="dashboard-left">
        <div class="dashboard-card month-card">
          ${MiniCalendar()}
        </div>
        <div class="dashboard-bottom-grid">
          <div class="dashboard-card">
            <div class="dashboard-card-head">
              <div>
                <h2>Due Days</h2>
              </div>
              <button class="icon-button" type="button" data-open-due-modal aria-label="Add due date">+</button>
            </div>
            ${DueTimeline()}
          </div>
          <div class="dashboard-card">
            <div class="dashboard-card-head">
              <div>
                <h2>Memos</h2>
              </div>
              <button class="icon-button" type="button" data-open-memo-modal aria-label="Add memo">+</button>
            </div>
            <div class="dashboard-memos">
              ${sortedMemos().slice(0, 3).map((memo) => `
                <article data-item-kind="memo" data-item-id="${escapeHtml(memo.id)}">
                  ${memo.pinned ? `<span class="memo-pin-label">Pinned</span>` : ""}
                  ${MemoHeading(memo)}
                  <p>${escapeHtml(memo.preview)}</p>
                </article>
              `).join("")}
            </div>
          </div>
        </div>
      </section>
      <section class="dashboard-card dashboard-schedule">
        <div class="dashboard-card-head">
          <div>
            <h2>${selectedDayTitle()}</h2>
          </div>
        </div>
        ${DayPlanner("compact")}
        ${FocusTimerWidget()}
      </section>
    </main>
  `;
}

function FocusTimerWidget() {
  if (!state.settings.focusTimer.enabled) return "";
  const timer = getFocusTimerSnapshot();
  const position = focusTimer.position ? `left: ${focusTimer.position.left}px; top: ${focusTimer.position.top}px; right: auto; bottom: auto;` : "";
  return `
    <div class="focus-tomato-widget ${focusTimer.mode === "break" ? "break-mode" : "focus-mode"} ${focusTimer.isRunning ? "running" : ""}" style="--focus-end: ${timer.focusEnd}; --cycle-progress: ${timer.cycleProgress}; ${position}" data-focus-widget>
      <span class="tomato-leaf" aria-hidden="true"></span>
      <div class="tomato-progress-ring">
        <div class="tomato-body">
          <button class="tomato-play-button" type="button" data-focus-action="toggle" aria-label="${focusTimer.isRunning ? "Pause focus timer" : "Start focus timer"}">
            <span class="${focusTimer.isRunning ? "pause-icon" : "play-icon"}" data-focus-icon aria-hidden="true"></span>
          </button>
          <strong data-focus-time>${timer.label}</strong>
        </div>
      </div>
      <button class="tomato-reset-button" type="button" data-focus-action="reset" aria-label="Reset focus timer">↺</button>
    </div>
  `;
}

function MiniCalendar() {
  const month = parseDate(state.calendarMonth);
  const offset = (month.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return `
    <div class="mini-calendar-widget">
      <div class="mini-calendar-head">
        <button type="button" data-month-nav="-1" aria-label="Previous month">←</button>
        <strong>${month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</strong>
        <button type="button" data-month-nav="1" aria-label="Next month">→</button>
      </div>

      <div class="mini-calendar">
        ${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((item) => `<span class="weekday-pill">${item}</span>`).join("")}
        ${Array.from({ length: offset }, () => '<span aria-hidden="true"></span>').join("")}
        ${Array.from({ length: count }, (_, index) => {
          const key = addDays(state.calendarMonth, index);
          const hasMarker = state.markers.some((marker) => marker.day === key);
          return `<button class="${key === state.selectedDate ? "selected" : ""} ${key === dateKey() ? "today" : ""} ${hasMarker ? "has-marker" : ""}" type="button" data-calendar-day="${key}" aria-label="${DayLabel(dayInfo(key))}" ${key === dateKey() ? 'aria-current="date"' : ''}>${index + 1}</button>`;
        }).join("")}
      </div>
    </div>
  `;
}

function datedMarkers() {
  return state.markers.map((marker) => ({ ...marker, dueInDays: daysUntil(marker.day) }))
    .sort((a, b) => a.day.localeCompare(b.day) || a.time - b.time);
}

function countdownLabel(count) {
  if (count === 0) return "Today";
  return `${Math.abs(count)} ${Math.abs(count) === 1 ? "day" : "days"}${count < 0 ? " overdue" : " left"}`;
}

function MarkerListItem(marker) {
  const day = dayInfo(marker.day);
  return `
    <article class="marker-list-item ${escapeHtml(marker.kind)}">
      <strong>${escapeHtml(marker.title)}</strong>
      <span>${day ? DayLabel(day) : "Any day"} · ${formatHour(marker.time)}</span>
    </article>
  `;
}

function DueTimeline() {
  const dueGroups = datedMarkers()
    .reduce((groups, marker) => {
      const groupKey = `${marker.dueInDays}-${marker.day}`;
      const existingGroup = groups.find((group) => group.key === groupKey);
      if (existingGroup) {
        existingGroup.markers.push(marker);
      } else {
        groups.push({ key: groupKey, dueInDays: marker.dueInDays, day: marker.day, markers: [marker] });
      }
      return groups;
    }, [])
    .slice(0, 4);

  return `
    <div class="due-bubble-grid">
      ${dueGroups.map((group, index) => DueBubble(group, index)).join("")}
    </div>
  `;
}

function DueBubble(group, index) {
  const day = dayInfo(group.day);
  return `
    <article class="due-bubble urgency-${index}">
      <div class="due-countdown" aria-label="${countdownLabel(group.dueInDays)}">
        <strong>${Math.abs(group.dueInDays)}</strong>
        <span>${group.dueInDays < 0 ? "overdue" : Math.abs(group.dueInDays) === 1 ? "day" : "days"}</span>
      </div>
      <div class="due-bubble-events">
        ${group.markers.map((marker) => DueBubbleEvent(marker, day)).join("")}
      </div>
    </article>
  `;
}

function DueBubbleEvent(marker, day) {
  return `
    <div data-item-kind="due" data-item-id="${escapeHtml(marker.id)}" class="due-bubble-event">
      <strong>${escapeHtml(marker.title)}${marker.note ? `<em>${escapeHtml(marker.note)}</em>` : ""}</strong>
      <span>${day ? parseDate(day.key).toLocaleDateString("en-US", {month: "short", day: "numeric"}) : "Any day"} · ${formatHour(marker.time)}</span>
    </div>
  `;
}

function DueDatesPage() {
  const sortedMarkers = datedMarkers();
  return `
    <main class="due-dates-panel">
      <div class="due-dates-head">
        <div>
          <p class="eyebrow">Due Dates</p>
          <h2>Important Dates</h2>
        </div>
        <button type="button" data-open-due-modal>+ Due Date</button>
      </div>
      <div class="due-date-list">
        ${sortedMarkers.map(DueDateRow).join("")}
      </div>
    </main>
  `;
}

function DueDateRow(marker) {
  const day = dayInfo(marker.day);
  return `
    <article data-item-kind="due" data-item-id="${escapeHtml(marker.id)}" class="due-date-row">
      <div class="due-date-count">
        <strong>${Math.abs(marker.dueInDays)}</strong>
        <span>${marker.dueInDays === 0 ? "Today" : marker.dueInDays < 0 ? "days overdue" : "days left"}</span>
      </div>
      <div class="due-date-main">
        <h3>${escapeHtml(marker.title)}</h3>
        <p>${day ? DayLabel(day) : "Any day"} · ${formatHourAmPm(marker.time)}</p>
        ${marker.note ? `<small>${escapeHtml(marker.note)}</small>` : ""}
      </div>
      <button type="button" data-delete-marker="${escapeHtml(marker.id)}" aria-label="Delete ${escapeHtml(marker.title)}">Delete</button>
    </article>
  `;
}

function sortedMemos() {
  return [...state.memos].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
}

function MemosPage() {
  return `
    <main class="memos-page-panel">
      <div class="memos-page-head">
        <div>
          <p class="eyebrow">Memos</p>
          <h2>Recent notes</h2>
        </div>
        <button type="button" data-open-memo-modal>+ Memo</button>
      </div>
      <div class="memos-page-list">
        ${sortedMemos().map((memo) => `
          <article data-item-kind="memo" data-item-id="${escapeHtml(memo.id)}">
            ${memo.pinned ? `<span class="memo-pin-label">Pinned</span>` : ""}
            ${MemoHeading(memo)}
            <p>${escapeHtml(memo.preview)}</p>
            <span>${escapeHtml(memo.updated)}</span>
          </article>
        `).join("")}
      </div>
    </main>
  `;
}

function ProjectsPage() {
  const projects = getProjectSummaries();
  const selectedProject = projects.find((project) => project.name === state.selectedProject) || projects[0];

  if (selectedProject && state.selectedProject !== selectedProject.name) {
    state.selectedProject = selectedProject.name;
  }

  return `
    <main class="projects-panel">
      <section class="project-list-panel" aria-label="Project list">
        <div class="projects-section-head">
          <div>
            <p class="eyebrow">Projects</p>
            <h2>Project Index</h2>
          </div>
          <button class="project-add-button" type="button" data-open-project-modal aria-label="Add project">+</button>
        </div>
        <div class="project-list">
          ${projects.map(ProjectListItem).join("")}
        </div>
      </section>
      <section class="project-detail-panel" aria-label="Project detail">
        ${selectedProject ? ProjectDetail(selectedProject) : ProjectEmpty()}
      </section>
    </main>
  `;
}

function getProjectSummaries() {
  const projectMap = new Map(
    state.projects.map((project) => [
      project.name,
      {
        name: project.name,
        color: project.color,
        description: project.description || "",
        archived: Boolean(project.archived),
        tasks: [],
        subprojects: new Map(project.subprojects.map((subproject) => [subproject, []]))
      }
    ])
  );

  state.tasks.forEach((task) => {
    const projectName = task.project || "No Project";
    const subprojectName = task.subproject || "";

    if (!projectMap.has(projectName)) {
      projectMap.set(projectName, {
        name: projectName,
        color: getProjectColor(projectName),
        description: "",
        archived: false,
        tasks: [],
        subprojects: new Map()
      });
    }

    const project = projectMap.get(projectName);
    project.tasks.push(task);

    if (!project.subprojects.has(subprojectName)) {
      project.subprojects.set(subprojectName, []);
    }
    project.subprojects.get(subprojectName).push(task);
  });

  return [...projectMap.values()].map((project) => ({
    ...project,
    subprojects: [...project.subprojects.entries()].map(([name, tasks]) => ({ name, tasks }))
  }));
}

function ProjectListItem(project) {
  const nextTask = project.tasks.find((task) => !task.completed) || project.tasks[0];

  return `
    <button data-item-kind="project" data-item-id="${escapeHtml(project.name)}" class="project-list-item ${project.name === state.selectedProject ? "active" : ""} ${project.archived ? "archived" : ""}" type="button" data-project-select="${escapeHtml(project.name)}">
      <i class="project-color-mark ${escapeHtml(project.color)}" aria-hidden="true"></i>
      <span>
        <strong>${escapeHtml(project.name)}</strong>
        <small>${escapeHtml(project.archived ? "Archived" : nextTask ? nextTask.title : "No tasks")}</small>
      </span>
    </button>
  `;
}

function ProjectDetail(project) {
  return `
    <div data-item-kind="project" data-item-id="${escapeHtml(project.name)}" class="project-detail-head">
      <div>
        <p class="eyebrow">Selected project</p>
        <h2><i class="project-title-mark ${escapeHtml(project.color)}" aria-hidden="true"></i>${escapeHtml(project.name)}</h2>
        ${project.description ? `<p class="project-description">${escapeHtml(project.description)}</p>` : ""}
      </div>
      <div class="project-actions">
        <button type="button" data-open-subproject-modal data-project="${escapeHtml(project.name)}">+ Subproject</button>
        <button type="button" data-toggle-project-archive="${escapeHtml(project.name)}">${project.archived ? "Restore" : "Archive"}</button>
      </div>
    </div>
    <div class="subproject-list">
      ${project.subprojects.length ? project.subprojects.map((subproject) => SubprojectSection(subproject, project)).join("") : GeneralProjectSection(project)}
    </div>
  `;
}

function SubprojectSection(subproject, project) {
  return `
    <section class="subproject-section">
      <div ${subproject.name ? `data-item-kind="subproject" data-item-id="${escapeHtml(JSON.stringify([project.name, subproject.name]))}"` : ""} class="subproject-section-head">
        <h3>${escapeHtml(subproject.name || "General")}</h3>
        <button type="button" data-open-task-modal data-task-source="projects" data-project="${escapeHtml(project.name)}" data-subproject="${escapeHtml(subproject.name)}">+ Task</button>
      </div>
      <div class="project-task-list">
        ${subproject.tasks.length ? subproject.tasks.map(ProjectTaskRow).join("") : `<p class="project-task-empty">No tasks yet.</p>`}
      </div>
    </section>
  `;
}

function GeneralProjectSection(project) {
  return SubprojectSection({ name: "", tasks: project.tasks }, project);
}

function ProjectTaskRow(task) {
  const day = dayInfo(task.day);

  return `
    <article data-item-kind="task" data-item-id="${escapeHtml(task.id)}" class="project-task-row ${task.completed ? "completed" : ""}">
      <label class="project-check" aria-label="Complete ${escapeHtml(task.title)}">
        <input type="checkbox" data-task-toggle="${escapeHtml(task.id)}" ${task.completed ? "checked" : ""} />
        <span></span>
      </label>
      <div>
        <h4>${escapeHtml(task.title)}</h4>
        <p>${day ? DayLabel(day) : "Unscheduled"} · ${escapeHtml(task.meta.split(" · ")[0])}</p>
      </div>
    </article>
  `;
}

function ProjectEmpty() {
  return `
    <div class="project-empty">
      <p>No projects yet.</p>
    </div>
  `;
}

function EmptyPanel(label) {
  return `
    <main class="blank-panel" aria-label="${escapeHtml(label)}">
      ${EmptyFrame(label)}
    </main>
  `;
}

function EmptyFrame(label) {
  return `<div class="blank-frame" aria-label="${escapeHtml(label)} placeholder"></div>`;
}

function ViewSwitcher() {
  return `
    <div class="view-switcher" aria-label="Calendar view">
      ${viewOptions
        .map(
          (option) => `
            <button class="${option === state.selectedView ? "active" : ""}" type="button" data-view-option="${option}">
              ${option}
            </button>
          `
        )
        .join("")}
    </div>
  `;
}

function shortDate(key) { return parseDate(key).toLocaleDateString("en-US", {month: "short", day: "numeric", year: "numeric"}); }

function calendarRangeTitle() {
  const first = parseDate(days[0].key), last = parseDate(days[6].key);
  const month = (date) => date.toLocaleDateString("en-US", {month: "long"});
  if (first.getFullYear() !== last.getFullYear()) return `${shortDate(days[0].key)} – ${shortDate(days[6].key)}`;
  if (first.getMonth() !== last.getMonth()) return `${month(first)} ${first.getDate()} – ${month(last)} ${last.getDate()}`;
  return `${month(first)} ${first.getDate()} – ${last.getDate()}`;
}

function CalendarShell(content) {
  const currentDay = days[state.selectedDayIndex] || days[0];
  return `
    <main class="calendar-panel">
      <div class="calendar-head">
        <div>
          <p class="eyebrow">${state.selectedView} view</p>
          <div class="date-title-row">
            <h2>${state.selectedView === "Week" ? calendarRangeTitle() : parseDate(currentDay.key).toLocaleDateString("en-US", {weekday: "long", month: "long", day: "numeric"})}</h2>
            <div class="date-nav" aria-label="${state.selectedView} navigation">
              <button type="button" data-date-nav="prev" aria-label="Previous ${state.selectedView}">‹</button>
              <button type="button" data-date-nav="next" aria-label="Next ${state.selectedView}">›</button>
            </div>
          </div>
        </div>
        ${ViewSwitcher()}
      </div>
      ${content}
    </main>
  `;
}

function selectedDayTitle() {
  const currentDay = days[state.selectedDayIndex] || days[0];
  return DayLabel(currentDay);
}

function formatHour(value) {
  const totalMinutes = Math.round(value * 60);
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
}

function getVisibleTimeRange(mode) {
  return { ...state.settings.visibleRange };
}

function timeToPercent(value, range) {
  return ((value - range.start) / (range.end - range.start)) * 100;
}

function currentTimePosition(day, range, now = new Date()) {
  if (day !== dateKey(now)) return null;
  const time = now.getHours() + now.getMinutes() / 60;
  return time >= range.start && time < range.end ? timeToPercent(time, range) : null;
}

function CurrentTimeLine(day, range) {
  if (day !== dateKey()) return "";
  const position = currentTimePosition(day, range);
  return `<div class="calendar-now" data-current-time="${day}" aria-hidden="true" style="top:${position ?? 0}%" ${position === null ? "hidden" : ""}></div>`;
}

function updateCurrentTimeLines() {
  const now = new Date(), range = getVisibleTimeRange();
  document.querySelectorAll("[data-current-time]").forEach((line) => {
    const position = currentTimePosition(line.dataset.currentTime, range, now);
    line.hidden = position === null;
    if (position !== null) line.style.top = `${position}%`;
  });
}

function visibleDurationToPercent(start, duration, range) {
  const visibleStart = Math.max(start, range.start);
  const visibleEnd = Math.min(start + duration, range.end);
  return {
    top: timeToPercent(visibleStart, range),
    height: ((visibleEnd - visibleStart) / (range.end - range.start)) * 100,
    visible: visibleEnd > visibleStart
  };
}

function timeLabelsForRange(range) {
  return Array.from({ length: Math.floor(range.end - range.start) + 1 }, (_, index) => range.start + index).concat(Number.isInteger(range.end - range.start) ? [] : [range.end]);
}

function formatHourAmPm(value) {
  const hour = Math.floor(value);
  const minutes = Math.round((value - hour) * 60);
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${String(displayHour).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
}

function fullDayName(label) {
  return {
    Mon: "Monday",
    Tue: "Tuesday",
    Wed: "Wednesday",
    Thu: "Thursday",
    Fri: "Friday",
    Sat: "Saturday",
    Sun: "Sunday"
  }[label] || label;
}

function dayColumnGroups(projects) {
  if (state.activePage !== "Schedule" || !state.settings.collapsibleSubprojects) return projects;
  return projects.map((project) => {
    const configured = getProjectConfig(project.name)?.subprojects || [];
    if (project.external || configured.length < 2) return project;
    const expanded = state.settings.expandedDayProjects.includes(project.name);
    if (expanded) {
      const existing = new Map(project.subprojects.map((lane) => [lane.name, lane]));
      const names = new Set([...configured, ...existing.keys()]);
      return {...project, expandable: true, expanded, subprojects: [...names].map((name) => existing.get(name) || {name, tasks: []})};
    }
    return {...project, expandable: true, expanded, subprojects: [{name: "", tasks: project.subprojects.flatMap((lane) => lane.tasks)}]};
  });
}

function dayLaneGeometry(planner) {
  return [...planner.querySelectorAll(".day-timeline > .day-lane")].map((lane) => ({
    key: lane.dataset.laneGroup,
    width: lane.getBoundingClientRect().width
  }));
}

function startingDayTrackWidths(previous, next) {
  const oldGroups = new Map();
  const newGroups = new Map();
  for (const lane of previous) {
    if (!oldGroups.has(lane.key)) oldGroups.set(lane.key, []);
    oldGroups.get(lane.key).push(lane.width);
  }
  for (const lane of next) newGroups.set(lane.key, (newGroups.get(lane.key) || 0) + 1);
  const offsets = new Map();
  return next.map((lane) => {
    const widths = oldGroups.get(lane.key);
    const index = offsets.get(lane.key) || 0;
    offsets.set(lane.key, index + 1);
    if (!widths) return lane.width;
    if (newGroups.get(lane.key) === 1) return widths.reduce((total, width) => total + width, 0);
    return widths[index] || 0;
  });
}

function toggleDayProject(name) {
  const planner = document.querySelector(".day-planner");
  const animate = planner && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const oldGrid = animate ? planner.querySelector(".day-grid") : null;
  const oldLanes = oldGrid ? dayLaneGeometry(planner) : [];
  const oldWidth = oldGrid?.getBoundingClientRect().width;
  const oldTasks = new Map();
  const scroll = planner ? [planner.scrollLeft, planner.scrollTop] : [0, 0];
  if (animate) planner.querySelectorAll("[data-motion-key]").forEach((element) => oldTasks.set(element.dataset.motionKey, element.getBoundingClientRect()));
  const names = state.settings.expandedDayProjects;
  const expanding = !names.includes(name);
  state.settings.expandedDayProjects = expanding ? [...names, name] : names.filter((item) => item !== name);
  persistData();
  renderApp();
  const updated = document.querySelector(".day-planner");
  if (!updated) return;
  [updated.scrollLeft, updated.scrollTop] = scroll;
  const button = [...updated.querySelectorAll("[data-expand-project]")].find((element) => element.dataset.expandProject === name);
  button?.focus({preventScroll: true});
  if (!animate || !oldLanes.length) return;

  const options = {duration: expanding ? 700 : 320, easing: "cubic-bezier(0.35, 0, 0.25, 1)"};
  const animations = [];
  const stage = (element, frames) => {
    if (!element?.animate) return;
    const animation = element.animate(frames, options);
    animation.pause();
    animation.currentTime = 0;
    animations.push(animation);
  };
  const grid = updated.querySelector(".day-grid");
  const finalWidth = grid.getBoundingClientRect().width;
  const finalLanes = dayLaneGeometry(updated);
  const tracks = (widths) => widths.map((width) => `minmax(0, ${width}px)`).join(" ");
  const before = tracks(startingDayTrackWidths(oldLanes, finalLanes));
  const after = tracks(finalLanes.map((lane) => lane.width));
  const tasks = [...updated.querySelectorAll("[data-motion-key]")].map((element) => ({
    element, old: oldTasks.get(element.dataset.motionKey), width: element.getBoundingClientRect().width
  }));
  stage(grid, [{minWidth: `${oldWidth}px`, width: `${oldWidth}px`}, {minWidth: `${finalWidth}px`, width: `${finalWidth}px`}]);
  updated.querySelectorAll(".day-project-headers, .day-subproject-headers, .day-timeline").forEach((row) =>
    stage(row, [{gridTemplateColumns: before}, {gridTemplateColumns: after}]));
  // The grid supplies most of the motion. Compensate for cards changing lanes
  // so they still leave from their previous position, without scaling text.
  const taskMoves = tasks.map(({element, old, width}) => ({element, old, width, left: element.getBoundingClientRect().left}));
  for (const {element, old, width, left} of taskMoves) {
    if (!old || !width) continue;
    stage(element, [{transform: `translateX(${old.left - left}px)`, width: `${old.width}px`},
      {transform: "translateX(0)", width: `${width}px`}]);
  }
  stage(button?.firstElementChild, [{transform: `rotate(${expanding ? 0 : 90}deg)`},
    {transform: `rotate(${expanding ? 90 : 0}deg)`}]);
  if (expanding) {
    updated.querySelectorAll("[data-subproject-title]").forEach((title) => {
      if (title.dataset.subprojectTitle === name) stage(title, [{opacity: 0}, {opacity: 1}]);
    });
  }
  const startTime = document.timeline?.currentTime;
  for (const animation of animations) {
    animation.play();
    if (startTime != null) animation.startTime = startTime;
  }
}

// Allocate side-by-side slots within each group of overlapping tasks.
function dayTaskSlots(tasks) {
  const sorted = [...tasks].sort((a,b) => a.start - b.start || b.duration - a.duration);
  const slots = new Map();
  let group = [], ends = [];
  const flush = () => group.forEach(({task, column}) => slots.set(task.id, {column, columns: ends.length}));
  for (const task of sorted) {
    if (ends.every((end) => end <= task.start)) { flush(); group = []; ends = []; }
    let column = ends.findIndex((end) => end <= task.start);
    if (column === -1) column = ends.length;
    ends[column] = task.start + task.duration;
    group.push({task, column});
  }
  flush();
  return slots;
}

function DayPlanner(mode = "") {
  const currentDay = days[state.selectedDayIndex] || days[0];
  const dayTasks = state.tasks.filter((task) => task.day === currentDay.key);
  const dayMarkers = state.markers.filter((marker) => marker.day === currentDay.key);
  const visibleRange = getVisibleTimeRange(mode);
  const projects = dayColumnGroups(getDayProjects(dayTasks));
  if (externalCalendar.connected) projects.unshift({name: "External calendar", external: true, subprojects: [{name: "", tasks: []}]});
  const lanes = projects.flatMap((project) =>
    project.subprojects.map((subproject, index) => ({
      project: project.name,
      name: subproject.name,
      tasks: subproject.tasks,
      collapsed: project.expandable && !project.expanded,
      external: project.external,
      projectEnd: index === project.subprojects.length - 1,
      showSubproject: Boolean(subproject.name)
    }))
  );
  lanes.forEach((lane, index) => {
    lane.lastLane = index === lanes.length - 1;
  });
  const dayGridMinWidth = Math.max(720, 42 + lanes.length * 132);
  const dayGridHeight = mode === "compact" ? `${46 + (visibleRange.end - visibleRange.start) * 54}px` : "100%";

  if (!lanes.length) {
    return `
      <div class="day-planner ${mode}">
        <div class="day-empty">
          <p>No active projects to show.</p>
        </div>
      </div>
    `;
  }

  let columnStart = 1;
  const projectHeaders = projects
    .map((project, index) => {
      const span = project.subprojects.length;
      const html = `
        <div ${project.external ? "" : `data-item-kind="project" data-item-id="${escapeHtml(project.name)}"`} class="day-project-header project-end ${index === projects.length - 1 ? "last-lane" : ""}" style="grid-column: ${columnStart} / span ${span}">
          <div class="day-project-label"><strong>${escapeHtml(project.name)}</strong>
            ${project.expandable ? `<button type="button" class="day-project-disclosure" data-expand-project="${escapeHtml(project.name)}" aria-expanded="${project.expanded}" aria-label="${project.expanded ? "Collapse" : "Expand"} subprojects for ${escapeHtml(project.name)}"><span aria-hidden="true"></span></button>` : ""}
          </div>
        </div>
      `;
      columnStart += span;
      return html;
    })
    .join("");

  return `
    <div class="day-planner ${mode}">
      <div class="day-grid" style="--day-lanes: ${lanes.length}; --day-grid-min: ${dayGridMinWidth}px; --day-grid-height: ${dayGridHeight}">
        <div class="time-column">
          <div class="corner-cell"></div>
          <div class="time-labels">
            ${timeLabelsForRange(visibleRange).map((time) => `<span style="top: ${timeToPercent(time, visibleRange)}%">${formatHour(time)}</span>`).join("")}
          </div>
        </div>
        <div class="day-board">
          <div class="day-project-headers">
            ${projectHeaders}
          </div>
          <div class="day-subproject-headers">
            ${lanes.map((lane) => `<div ${lane.name ? `data-item-kind="subproject" data-item-id="${escapeHtml(JSON.stringify([lane.project, lane.name]))}"` : ""} class="project-subheader ${lane.projectEnd ? "project-end" : ""} ${lane.lastLane ? "last-lane" : ""}">${lane.showSubproject ? `<span data-subproject-title="${escapeHtml(lane.project)}">${escapeHtml(lane.name)}</span>` : ""}</div>`).join("")}
          </div>
          <div class="day-timeline">
            ${CurrentTimeLine(currentDay.key, visibleRange)}
            <div class="hour-lines" aria-hidden="true">
              ${Array.from({ length: visibleRange.end - visibleRange.start + 1 }, (_, index) => {
                const hour = visibleRange.start + index;
                return `<span class="${hour === 12 ? "noon" : ""}" style="top: ${timeToPercent(hour, visibleRange)}%"></span>`;
              }).join("")}
            </div>
            ${groupMarkersByTime(dayMarkers).map((group) => DayMarkerLine(group, visibleRange)).join("")}
            ${lanes.map((lane) => DayLane(lane, visibleRange, mode, currentDay)).join("")}
          </div>
        </div>
      </div>
    </div>
  `;
}

function DayMarkerLine(group, range = getVisibleTimeRange("")) {
  if (group.time < range.start || group.time > range.end) return "";

  return `
    <div class="schedule-marker-line" style="top: ${timeToPercent(group.time, range)}%">
      <div>
        ${group.markers.map((marker, index) => `<span class="marker-tone-${index % 4}">${formatHour(marker.time)} ${escapeHtml(marker.title)}</span>`).join("")}
      </div>
    </div>
  `;
}

function groupMarkersByTime(items) {
  const markerMap = new Map();
  items.forEach((marker) => {
    const key = String(marker.time);
    if (!markerMap.has(key)) markerMap.set(key, []);
    markerMap.get(key).push(marker);
  });

  return [...markerMap.entries()]
    .map(([time, markers]) => ({ time: Number(time), markers }))
    .sort((a, b) => a.time - b.time);
}

function groupTasksByProject(items) {
  const projectMap = new Map();

  items.forEach((task) => {
    const projectName = task.project || "No Project";
    const subprojectName = task.subproject || "";

    if (!projectMap.has(projectName)) {
      projectMap.set(projectName, new Map());
    }

    const subprojects = projectMap.get(projectName);
    if (!subprojects.has(subprojectName)) {
      subprojects.set(subprojectName, []);
    }

    subprojects.get(subprojectName).push(task);
  });

  return [...projectMap.entries()].map(([name, subprojects]) => ({
    name,
    subprojects: [...subprojects.entries()].map(([name, tasks]) => ({ name, tasks }))
  }));
}

function getDayProjects(dayTasks) {
  if (state.settings.projectDisplayMode === "tasks") {
    return groupTasksByProject(dayTasks).filter((project) => !getProjectConfig(project.name)?.archived);
  }

  return state.projects
    .filter((project) => !project.archived)
    .map((project) => {
      const projectTasks = dayTasks.filter((task) => task.project === project.name);
      const subprojectNames = [...new Set([
        ...project.subprojects,
        ...projectTasks.map((task) => task.subproject || "")
      ])];
      if (!subprojectNames.length) subprojectNames.push("");
      return {
        name: project.name,
        subprojects: subprojectNames.map((subprojectName) => ({
          name: subprojectName,
          tasks: dayTasks.filter((task) => task.project === project.name && (task.subproject || "") === subprojectName)
        }))
      };
    });
}

function DayLane(lane, range = getVisibleTimeRange(""), mode = "", day = days[0]) {
  const slots = lane.collapsed ? dayTaskSlots(lane.tasks) : new Map();
  return `
    <section class="day-lane ${lane.projectEnd ? "project-end" : ""} ${lane.lastLane ? "last-lane" : ""}" ${lane.external ? "" : "data-time-lane"} ${lane.collapsed ? "data-collapsed-lane" : ""} data-lane-group="${escapeHtml(JSON.stringify([Boolean(lane.external), lane.project]))}" data-mode="${mode}" data-day="${day.key}" data-project="${escapeHtml(lane.project)}" data-subproject="${escapeHtml(lane.name)}" aria-label="${escapeHtml(lane.project)} ${escapeHtml(lane.name || "General")}">
      ${lane.external ? ExternalAllDay(day.key) + externalEventsForDay(day.key).map((event)=>ExternalEventBlock(event,range)).join("") : lane.tasks.map((task) => DayTaskBlock(task, range, mode, lane.collapsed, slots.get(task.id))).join("")}
    </section>
  `;
}

function DayTaskBlock(task, range = getVisibleTimeRange(""), mode = "", showSubproject = false, slot = null) {
  const position = visibleDurationToPercent(task.start, task.duration, range);
  if (!position.visible) return "";
  const top = `${position.top}%`;
  const height = `calc(${position.height}% - ${mode === "compact" ? 4 : 0}px)`;
  const timeText = mode === "compact" ? `${formatHourAmPm(task.start)} > ${formatHourAmPm(task.start + task.duration)}` : task.meta.split(" · ")[0];

  return `
    <article data-item-kind="task" data-item-id="${escapeHtml(task.id)}" data-motion-key="task:${escapeHtml(task.id)}" class="day-task-block ${escapeHtml(getProjectColor(task.project))} ${mode === "compact" ? "with-gap" : ""} ${task.completed ? "completed" : ""}" style="top: ${top}; height: ${height}; ${slot?.columns > 1 ? `left: calc(${slot.column / slot.columns * 100}% + 4px); right: calc(${(slot.columns - slot.column - 1) / slot.columns * 100}% + 4px);` : ""}">
      <h3>${escapeHtml(task.title)}</h3>
      <p>${escapeHtml(timeText)}${showSubproject && task.subproject ? ` · ${escapeHtml(task.subproject)}` : ""}</p>
      <label class="complete-control" aria-label="Complete ${escapeHtml(task.title)}">
        <input type="checkbox" data-task-toggle="${escapeHtml(task.id)}" ${task.completed ? "checked" : ""} />
        <span></span>
      </label>
    </article>
  `;
}

function WeekCalendar() {
  const visibleRange = getVisibleTimeRange("compact");
  const weekGridHeight = `${54 + (visibleRange.end - visibleRange.start) * 54}px`;

  return `
      <div class="week-grid" style="--week-grid-height: ${weekGridHeight}">
        <div class="time-column">
          <div class="corner-cell"></div>
          <div class="time-labels">
            ${timeLabelsForRange(visibleRange).map((time) => `<span style="top: ${timeToPercent(time, visibleRange)}%">${formatHour(time)}</span>`).join("")}
          </div>
        </div>
        <div class="days-area">
          <div class="day-headers">
            ${days.map((day) => `<div class="day-header ${day.current ? "current" : ""}"><span>${day.label}</span><strong>${day.date}</strong></div>`).join("")}
          </div>
          <div class="timeline">
            <div class="hour-lines" aria-hidden="true">
              ${Array.from({ length: visibleRange.end - visibleRange.start + 1 }, (_, index) => {
                const hour = visibleRange.start + index;
                return `<span class="${hour === 12 ? "noon" : ""}" style="top: ${timeToPercent(hour, visibleRange)}%"></span>`;
              }).join("")}
            </div>
            ${days.map((day) => DayColumn(day, visibleRange)).join("")}
          </div>
        </div>
      </div>
  `;
}

function DayColumn(day, range = getVisibleTimeRange("")) {
  const dayTasks = state.tasks.filter((task) => task.day === day.key);
  const dayMarkers = state.markers.filter((marker) => marker.day === day.key);

  return `
    <section class="day-column ${day.current ? "current" : ""}" data-week-day="${day.key}" aria-label="${day.label} ${day.date}">
      ${CurrentTimeLine(day.key, range)}
      ${groupMarkersByTime(dayMarkers).map((group) => WeekMarkerLine(group, range)).join("")}
      ${ExternalAllDay(day.key)}
      ${externalEventsForDay(day.key).map((event)=>ExternalEventBlock(event,range)).join("")}
      ${dayTasks.map((task) => WeekTaskBlock(task, range)).join("")}
    </section>
  `;
}

function WeekMarkerLine(group, range = getVisibleTimeRange("")) {
  if (group.time < range.start || group.time > range.end) return "";
  const label = group.markers.length > 1 ? `${group.markers.length} due` : group.markers[0].title;

  return `
    <div class="week-marker-line" style="top: ${timeToPercent(group.time, range)}%">
      <span>${escapeHtml(label)}</span>
    </div>
  `;
}

function WeekTaskBlock(task, range = getVisibleTimeRange("")) {
  const position = visibleDurationToPercent(task.start, task.duration, range);
  if (!position.visible) return "";
  const projectText = task.subproject ? `${task.project} · ${task.subproject}` : task.project;

  return `
    <article data-item-kind="task" data-item-id="${escapeHtml(task.id)}" class="task-block week-task ${escapeHtml(getProjectColor(task.project))} ${task.completed ? "completed" : ""}" style="top: ${position.top}%; height: calc(${position.height}% - 4px);">
      <div>
        <h3>${escapeHtml(task.title)}</h3>
        <p>${formatHourAmPm(task.start)} > ${formatHourAmPm(task.start + task.duration)}</p>
        <small>${escapeHtml(projectText)}</small>
      </div>
      <label class="complete-control" aria-label="Complete ${escapeHtml(task.title)}">
        <input type="checkbox" data-task-toggle="${escapeHtml(task.id)}" ${task.completed ? "checked" : ""} />
        <span></span>
      </label>
    </article>
  `;
}

function TaskBlock(task) {
  const top = `${(task.start / 24) * 100}%`;
  const height = `${(task.duration / 24) * 100}%`;
  const density = task.duration <= 2 ? "compact" : "";

  return `
    <article data-item-kind="task" data-item-id="${escapeHtml(task.id)}" class="task-block ${escapeHtml(getProjectColor(task.project))} ${density} ${task.completed ? "completed" : ""}" style="top: ${top}; height: ${height};">
      <div>
        <h3>${escapeHtml(task.title)}</h3>
        <p>${escapeHtml(task.meta)}</p>
      </div>
      <label class="complete-control" aria-label="Complete ${escapeHtml(task.title)}">
        <input type="checkbox" data-task-toggle="${escapeHtml(task.id)}" ${task.completed ? "checked" : ""} />
        <span></span>
      </label>
    </article>
  `;
}

renderApp();
if (state.isAuthenticated) loadWorkspace();

function refreshCalendarClock() {
  syncSystemDate();
  updateCurrentTimeLines();
}
window.addEventListener("focus", refreshCalendarClock);
setInterval(refreshCalendarClock, 15000);

setInterval(() => { if (state.backendReady && externalCalendar.connected && !state.modal) refreshExternalCalendar(); }, 300000);
