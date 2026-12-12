const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function fakeBackend() {
  return {
    data: {userId: 'flow', projects: [], tasks: [], memos: [], markers: [], settings: {}, revision: 0},
    writes: [], fail: false,
    async fetch(url, options) {
      if (this.fail) throw new Error('Offline');
      if (options.headers.Authorization !== 'Bearer test-token') return {ok: false, json: async () => ({error: 'Invalid access token.'})};
      if (options.method === 'PUT') {
        const data = JSON.parse(options.body);
        if (data.revision !== this.data.revision) return {ok: false, json: async () => ({error: 'Another page changed this workspace.'})};
        this.writes.push(data);
        this.data = {...data, revision: data.revision + 1};
      }
      return {ok: true, json: async () => JSON.parse(JSON.stringify(this.data))};
    }
  };
}

// Isolated API, storage and DOM event hooks; never touches the user's data.
function boot(storage = new Map(), backend = fakeBackend(), clock = null) {
  const events = {};
  const app = { innerHTML: '' };
  const timers = new Map();
  let timerId = 0;
  let elapsed = 0;
  const baseTime = Date.now();
  const context = vm.createContext({
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [clock ? clock.now : baseTime + elapsed])); } static now() { return clock ? new Date(clock.now).getTime() : baseTime + elapsed; } },
    window: {addEventListener() {}},
    FormData: class { constructor(values) { this.values = values; } get(key) { return this.values[key] ?? null; } },
    fetch: backend.fetch.bind(backend),
    document: {
      documentElement: {dataset: {}},
      querySelector: (selector) => selector === '#app' ? app : null,
      querySelectorAll: (selector) => selector === '[data-task-toggle]' ? [{
        addEventListener: (type, handler) => { events[type] = handler; }
      }] : []
    },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key)
    },
    setInterval: (callback) => { timers.set(++timerId, callback); return timerId; },
    clearInterval: (id) => timers.delete(id),
    setTimeout, clearTimeout
  });
  vm.runInContext(source, context);
  return {
    run: (code) => vm.runInContext(code, context),
    events, app, storage, backend,
    tick: (seconds = 1) => { elapsed += seconds * 1000; [...timers.values()].forEach((callback) => callback()); }
  };
}

test('task completion and undo persist through the API across app reloads', async () => {
  const backend = fakeBackend();
  backend.data.tasks = [{id: 'task-1', title: 'Task', project: 'Project', day: '2026-10-26', start: 9, duration: 1, completed: false}];
  let app = boot(new Map(), backend);
  await app.run('loadWorkspace("test-token")');
  for (const checked of [true, false]) {
    app.events.change({ currentTarget: { dataset: { taskToggle: 'task-1' }, checked } });
    await app.run('saveQueue');
    app = boot(new Map(), backend);
    await app.run('loadWorkspace("test-token")');
    assert.equal(app.run('state.tasks.find(task => task.id === "task-1").completed'), checked);
  }
});

test('timer switches focus -> break -> focus with the correct duration and reset behavior', () => {
  const app = boot();
  app.run('state.settings.focusTimer = { enabled: true, focusSeconds: 2, breakSeconds: 3 }; resetFocusTimer(); toggleFocusTimer();');
  app.tick();
  app.tick();
  assert.equal(app.run('focusTimer.mode'), 'break');
  assert.equal(app.run('focusTimer.remainingSeconds'), 3);
  assert.equal(app.run('focusTimer.isRunning'), false);
  app.run('toggleFocusTimer()');
  app.tick();
  app.run('toggleFocusTimer()');
  app.tick();
  assert.equal(app.run('focusTimer.remainingSeconds'), 2, 'pause must stop ticks');
  app.run('toggleFocusTimer()');
  app.tick();
  app.tick();
  assert.equal(app.run('focusTimer.mode'), 'focus');
  assert.equal(app.run('focusTimer.remainingSeconds'), 2);
  app.run('switchFocusMode("break"); resetFocusTimer();');
  assert.equal(app.run('focusTimer.mode'), 'focus');
});

test('half-hour values retain minutes in labels and task metadata formatting', () => {
  const app = boot();
  for (const [time, expected] of [[0, '00:00'], [8, '08:00'], [8.5, '08:30'], [12.5, '12:30'], [22.5, '22:30'], [24, '24:00']]) {
    assert.equal(app.run(`formatHour(${time})`), expected);
  }
  assert.match(app.run('DueBubbleEvent({title: "Due", time: 8.5}, days[0])'), /08:30/);
});

test('both project display modes retain general tasks alongside subprojects', () => {
  const app = boot();
  app.run(`state.projects = [{name: 'Project', subprojects: ['Research'], archived: false}];
    state.tasks = [
      {id: 'general', project: 'Project', subproject: '', day: '2026-10-26'},
      {id: 'research', project: 'Project', subproject: 'Research', day: '2026-10-26'}
    ];`);
  for (const mode of ['active', 'tasks']) {
    assert.equal(app.run(`state.settings.projectDisplayMode = '${mode}';
      getDayProjects(state.tasks)[0].subprojects.flatMap(item => item.tasks).length`), 2);
    assert.equal(app.run('getDayProjects(state.tasks)[0].subprojects.find(item => item.name === "").tasks[0].id'), 'general');
    assert.equal(app.run('state.projects[0].subprojects.length'), 1, 'rendering must not mutate saved subprojects');
  }
  app.run('state.projects[0].archived = true');
  assert.equal(app.run('getDayProjects(state.tasks).length'), 0);
});

test('text and attribute rendering escape user content without changing saved data', async () => {
  const app = boot();
  await app.run('loadWorkspace("test-token")');
  const input = `<img src=x onerror="alert(1)"> & "O'Reilly"`;
  app.run(`globalThis.payload = ${JSON.stringify(input)};
    state.projects = [{name: payload, description: payload, color: 'sage', subprojects: [payload]}];
    state.selectedProject = payload;
    state.tasks = [{id: 'test', title: payload, project: payload, subproject: payload, day: '2026-10-26', start: 8.5, duration: 1, meta: payload}];
    state.memos = [{id: 'memo-test', title: payload, preview: payload, updated: payload}];
    state.markers = [{id: 'marker-test', title: payload, note: payload, day: '2026-10-26', time: 8.5, dueInDays: 0}];`);
  app.run('selectDate("2026-10-26")');
  for (const expression of [
    'ProjectsPage()', 'MemosPage()', 'DueDatesPage()', 'DashboardPage()',
    'WeekCalendar()', 'HiddenInput("project", payload)', 'ProjectSelect(state.projects[0])',
    'SubprojectSelect(state.projects[0], [payload])', 'LockedText("Project", payload)',
    'TaskBlock(state.tasks[0])'
  ]) {
    const html = app.run(expression);
    assert.ok(!html.includes('<img'), expression);
    assert.ok(html.includes('&lt;img'), expression);
    assert.ok(html.includes('&quot;'), expression);
    assert.ok(!html.includes('&amp;lt;img'), 'content must be escaped only once');
  }
  await app.run('persistData()');
  const reloaded = boot(new Map(), app.backend);
  await reloaded.run('loadWorkspace("test-token")');
  assert.equal(reloaded.run('state.projects[0].name'), input);
  assert.equal(reloaded.run('state.tasks[0].project'), input);
  assert.equal(reloaded.run('state.memos[0].preview'), input);
});

test('empty backend ignores legacy browser data and can render the first task flow', async () => {
  const storage = new Map([['flow-demo-v4-projects', JSON.stringify([{name: 'Legacy'}])]]);
  const app = boot(storage);
  await app.run('loadWorkspace("test-token")');
  assert.equal(app.run('state.projects.length'), 0);
  assert.equal(app.run('state.tasks.length'), 0);
  assert.match(app.run('state.modal = {type: "task"}; TaskModal()'), /Create or restore a project/);
  assert.equal(JSON.parse(storage.get('flow-demo-v4-projects'))[0].name, 'Legacy');
});

test('rapid saves are serialized and server conflicts cannot overwrite other changes', async () => {
  const app = boot();
  await app.run('loadWorkspace("test-token")');
  app.run('state.settings.focusTimer.focusSeconds = 60; persistData(); state.settings.focusTimer.focusSeconds = 90; persistData();');
  await app.run('saveQueue');
  assert.deepEqual(app.backend.writes.map(item => item.revision), [0, 1]);
  assert.equal(app.backend.data.settings.focusTimer.focusSeconds, 90);
  app.backend.data.revision += 1;
  await app.run('state.settings.focusTimer.focusSeconds = 120; persistData();');
  assert.equal(app.run('state.saveBlocked'), true);
  assert.match(app.run('state.saveStatus'), /Not saved/);
  assert.equal(app.backend.data.settings.focusTimer.focusSeconds, 90);
});

test('network failures retain edits and can be retried without false saved status', async () => {
  const app = boot();
  await app.run('loadWorkspace("test-token")');
  app.backend.fail = true;
  await app.run('state.settings.focusTimer.focusSeconds = 300; persistData();');
  assert.equal(app.run('state.saveBlocked'), true);
  assert.equal(app.run('state.settings.focusTimer.focusSeconds'), 300);
  assert.match(app.run('state.saveStatus'), /Offline/);
  app.backend.fail = false;
  await app.run('state.saveBlocked = false; persistData();');
  assert.equal(app.backend.data.settings.focusTimer.focusSeconds, 300);
  assert.equal(app.run('state.saveStatus'), 'Saved');
});

test('invalid tokens leave login available and never enable editing', async () => {
  const app = boot();
  await app.run('loadWorkspace("wrong-token")');
  assert.equal(app.run('state.isAuthenticated'), false);
  assert.equal(app.run('state.backendReady'), false);
  assert.match(app.run('state.loginError'), /Invalid access token/);
});

test('calendar follows local system date and correctly crosses weeks, months and leap years', () => {
  const clock = {now: '2026-12-31T23:50:00'};
  const app = boot(new Map(), fakeBackend(), clock);
  assert.equal(app.run('state.selectedDate'), '2026-12-31');
  assert.equal(app.run('days[0].key'), '2026-12-28');
  assert.equal(app.run('days[6].key'), '2027-01-03');
  assert.equal(app.run('addDays("2024-02-28", 1)'), '2024-02-29');
  assert.equal(app.run('addDays("2026-02-28", 1)'), '2026-03-01');
  assert.equal(app.run('parseDate("2026-02-29")'), null);
  assert.match(app.run('MiniCalendar()'), /December 2026/);
  app.run('moveMonth(1)');
  assert.equal(app.run('state.calendarMonth'), '2027-01-01');
  app.run('selectDate("2027-01-05")');
  assert.equal(app.run('days[0].key'), '2027-01-04');
  assert.equal(app.run('state.selectedDayIndex'), 1);
  assert.match(app.run('DaySelect(dayInfo("2027-01-05"))'), /type="date"/);
});

test('midnight follows today but preserves explicitly selected dates and open drafts', () => {
  const clock = {now: '2026-10-26T23:59:00'};
  const app = boot(new Map(), fakeBackend(), clock);
  clock.now = '2026-10-27T00:01:00';
  app.run('syncSystemDate()');
  assert.equal(app.run('state.selectedDate'), '2026-10-27');
  app.run('selectDate("2026-11-15")');
  clock.now = '2026-10-28T00:01:00';
  app.run('syncSystemDate()');
  assert.equal(app.run('state.selectedDate'), '2026-11-15');
  app.run('selectDate("2026-10-28"); state.modal = {type: "memo"}');
  clock.now = '2026-10-29T00:01:00';
  app.run('syncSystemDate()');
  assert.equal(app.run('state.selectedDate'), '2026-10-28');
  app.run('state.modal = null; syncSystemDate()');
  assert.equal(app.run('state.selectedDate'), '2026-10-29');
});

test('deadlines use actual calendar days and tasks do not recur in later weeks', () => {
  const app = boot(new Map(), fakeBackend(), {now: '2026-10-26T12:00:00'});
  app.run(`state.markers = [{day: '2026-10-25', time: 9, title: 'Past'}, {day: '2026-10-27', time: 9, title: 'Future'}]`);
  assert.equal(app.run('datedMarkers()[0].dueInDays'), -1);
  assert.equal(app.run('datedMarkers()[1].dueInDays'), 1);
  assert.equal(app.run('daysUntil("2026-03-09", "2026-03-08")'), 1);
  assert.match(app.run('DueDatesPage()'), /overdue/);
  app.run(`state.tasks = [{id: 'test', day: '2026-10-26', title: 'Only this week', project: 'Project', start: 9, duration: 1}];`);
  assert.match(app.run('WeekCalendar()'), /Only this week/);
  app.run('selectDate("2026-11-02")');
  assert.ok(!app.run('WeekCalendar()').includes('Only this week'));
});

test('editing tasks, deadlines and memos updates existing records and persists them', async () => {
  const app = boot();
  await app.run('loadWorkspace("test-token")');
  app.run(`state.projects = [{name:'Project',color:'sage',subprojects:[]}];
    state.tasks = [{id:'task-edit',title:'Old',project:'Project',day:'2026-11-08',start:9,duration:1,completed:true}];
    editItem('task','task-edit');
    handleTaskSubmit({preventDefault(){},currentTarget:{taskName:'New title',project:'Project',day:'2026-11-09',start:'10.5',end:'12',completed:'on'}});`);
  await app.run('saveQueue');
  assert.equal(app.backend.data.tasks.length, 1);
  assert.equal(app.backend.data.tasks[0].id, 'task-edit');
  assert.equal(app.backend.data.tasks[0].duration, 1.5);
  assert.equal(app.backend.data.tasks[0].completed, true);
  app.run(`state.markers = [{id:'due-edit',title:'Old',day:'2026-11-08',time:9,kind:'due'}];
    editItem('due','due-edit');
    handleDueSubmit({preventDefault(){},currentTarget:{dueTitle:'New deadline',day:'2026-11-15',time:'11.5',note:'Details'}});
    state.memos = [{id:'memo-edit',title:'Old',preview:'Old body',linkedDay:'2026-11-08',pinned:true}];
    editItem('memo','memo-edit');
    handleMemoSubmit({preventDefault(){},currentTarget:{memoTitle:'New memo',memoContent:'New body',linkedDay:'2026-11-09'}});`);
  await app.run('saveQueue');
  assert.equal(app.backend.data.markers.length,1);
  assert.equal(app.backend.data.markers[0].time,11.5);
  assert.equal(app.backend.data.memos.length,1);
  assert.equal(app.backend.data.memos[0].pinned,true);
  assert.equal(app.backend.data.memos[0].content,'New body');
});

test('delete requires confirmation and removes only the selected record', async () => {
  const app = boot();
  await app.run('loadWorkspace("test-token")');
  for (const [kind, collection] of [['task','tasks'],['due','markers'],['memo','memos']]) {
    app.run(`state.${collection} = [{id:'remove',title:'Remove',day:'2026-11-08',time:9}, {id:'keep',title:'Keep',day:'2026-11-09',time:10}]; requestDelete('${kind}', 'remove');`);
    assert.equal(app.run(`state.${collection}.length`),2);
    app.run('confirmDelete()');
    await app.run('saveQueue');
    assert.equal(app.backend.data[collection].length,1);
    assert.equal(app.backend.data[collection][0].id,'keep');
  }
});

test('visible range and timer units persist and drive rendering and countdown duration', async () => {
  const app = boot();
  await app.run('loadWorkspace("test-token")');
  app.run(`handleRangeSubmit({preventDefault(){}, currentTarget:{start:'6.5',end:'22'}});
    handleTimerSettingsSubmit({preventDefault(){},currentTarget:{enabled:'on',focusValue:'1.5',focusUnit:'hours',breakValue:'5',breakUnit:'minutes'}});`);
  await app.run('saveQueue');
  assert.equal(app.backend.data.settings.focusTimer.focusSeconds, 5400);
  assert.equal(app.backend.data.settings.focusTimer.breakSeconds, 300);
  assert.equal(app.run('focusTimer.remainingSeconds'),5400);
  assert.equal(app.run('getVisibleTimeRange("compact").start'),6.5);
  assert.equal(app.run('timeLabelsForRange(getVisibleTimeRange())[0]'),6.5);
  const reload = boot(new Map(),app.backend);
  await reload.run('loadWorkspace("test-token")');
  assert.equal(reload.run('state.settings.focusTimer.focusUnit'),'hours');
  assert.equal(reload.run('getVisibleTimeRange().end'),22);
});

test('project and subproject edits preserve associations and deletion respects scope', async () => {
  const app = boot();
  await app.run('loadWorkspace("test-token")');
  app.run(`state.projects = [{name:'Old',color:'sage',subprojects:['Sub']},{name:'Other',color:'blue',subprojects:[]}];
    state.tasks = [{id:'t',title:'Work',project:'Old',subproject:'Sub',day:'2026-11-08',start:9,duration:1,meta:'09:00 - 10:00',completed:false}];
    state.memos = [{id:'m',title:'Note',linkedProject:'Old'}];
    editItem('project','Old');
    handleProjectSubmit({preventDefault(){},currentTarget:{projectName:'New',projectColor:'rose',projectDescription:'Description'}});`);
  assert.equal(app.run('state.tasks[0].project'),'New');
  assert.equal(app.run('state.memos[0].linkedProject'),'New');
  app.run(`editItem('subproject',JSON.stringify(['New','Sub']));
    handleSubprojectSubmit({preventDefault(){},currentTarget:{subprojectName:'Renamed'}});`);
  assert.equal(app.run('state.tasks[0].subproject'),'Renamed');
  app.run(`requestDelete('subproject',JSON.stringify(['New','Renamed'])); confirmDelete();`);
  assert.equal(app.run('state.tasks.length'),1);
  assert.equal(app.run('state.tasks[0].subproject'),'');
  app.run(`requestDelete('project','New'); confirmDelete();`);
  await app.run('saveQueue');
  assert.equal(app.backend.data.projects.length,1);
  assert.equal(app.backend.data.projects[0].name,'Other');
  assert.equal(app.backend.data.tasks.length,0);
  assert.equal(app.backend.data.memos[0].linkedProject,'');
});

test('timer completion announces the completed phase and respects notification preference', () => {
  const app = boot();
  app.run(`globalThis.notices = []; window.Notification = class { static permission = 'granted'; constructor(title, options) { notices.push(options.body); } };
    state.settings.focusTimer.notificationsEnabled = true;
    announceTimerEnd('focus');`);
  assert.match(app.run('state.timerNotice'), /Time for a break/);
  assert.equal(app.run('notices.length'),1);
  app.run(`state.settings.focusTimer.notificationsEnabled = false; announceTimerEnd('break');`);
  assert.match(app.run('state.timerNotice'), /Break complete/);
  assert.equal(app.run('notices.length'),1);
});

test('background throttling catches up to elapsed time and only announces once', () => {
  const app = boot();
  app.run('state.settings.focusTimer.focusSeconds = 60; resetFocusTimer(); toggleFocusTimer();');
  app.tick(45);
  assert.equal(app.run('focusTimer.remainingSeconds'),15);
  app.tick(30);
  assert.equal(app.run('focusTimer.mode'),'break');
  assert.match(app.run('state.timerNotice'), /Focus session complete/);
  app.tick(60);
  assert.equal(app.run('focusTimer.mode'),'break');
});

test('external calendar events use local dates, split across days and never become tasks', () => {
  const app = boot();
  app.run(`externalCalendar.connected = true; externalCalendar.events = [
    {id:'timed',title:'Meeting',start:{dateTime:'2026-11-08T23:00:00+08:00'},end:{dateTime:'2026-11-09T01:00:00+08:00'}},
    {id:'all',title:'Holiday',start:{date:'2026-11-08'},end:{date:'2026-11-10'}}
  ];`);
  assert.equal(app.run('externalEventsForDay("2026-11-08").filter(e=>e.allDay).length'),1);
  assert.equal(app.run('externalEventsForDay("2026-11-10").filter(e=>e.allDay).length'),0);
  assert.equal(app.run('state.tasks.length'),0);
  assert.match(app.run('selectDate("2026-11-08"); DayPlanner("compact")'),/External calendar/);
  assert.ok(!app.run('ExternalAllDay("2026-11-08")').includes('data-task-toggle'));
});

test('disabling the timer saves independently of reminder permissions, stops timing and survives reload', async () => {
  const backend = fakeBackend();
  const app = boot(new Map(), backend);
  await app.run('loadWorkspace("test-token")');
  app.run('state.settings.focusTimer.notificationsEnabled = true; toggleFocusTimer(); state.timerNotice = "Previous reminder";');
  assert.equal(app.run('focusTimer.isRunning'), true);
  await app.run('handleTimerEnabledChange({currentTarget:{checked:false}})');
  app.tick(60);
  assert.equal(app.run('focusTimer.isRunning'), false);
  assert.equal(app.run('state.timerNotice'), '');
  assert.equal(backend.data.settings.focusTimer.enabled, false);
  const reload = boot(new Map(), backend);
  await reload.run('loadWorkspace("test-token")');
  assert.equal(reload.run('FocusTimerWidget()'), '');
  await reload.run('handleTimerEnabledChange({currentTarget:{checked:true}})');
  assert.match(reload.run('FocusTimerWidget()'), /focus-tomato-widget/);
});

test('day view folds only multi-subproject projects, preserves tasks and saves expansion', async () => {
  const backend = fakeBackend();
  const app = boot(new Map(), backend);
  await app.run('loadWorkspace("test-token")');
  app.run(`state.activePage = "Schedule"; state.selectedView = "Day"; selectDate("2026-11-14");
    state.projects = [{name:"Multi",color:"sage",subprojects:["Writing","Review"]}, {name:"Single",color:"blue",subprojects:["One"]}, {name:"None",color:"stone",subprojects:[]}];
    state.tasks = [{id:"a", project:"Multi", subproject:"Writing", title:"A", start:9,duration:2,day:"2026-11-14"}, {id:"b", project:"Multi", subproject:"Review", title:"B", start:10,duration:2,day:"2026-11-14"}];`);
  const collapsed = app.run('DayPlanner("compact")');
  assert.match(collapsed, /data-expand-project="Multi" aria-expanded="false"/);
  assert.doesNotMatch(collapsed, /data-expand-project="(?:Single|None)"/);
  assert.match(collapsed, /data-collapsed-lane/);
  assert.match(collapsed, /50% \+ 4px/);
  assert.match(collapsed, /· Review/);
  app.run('toggleDayProject("Multi")');
  await app.run('saveQueue');
  const expanded = app.run('DayPlanner("compact")');
  assert.match(expanded, /data-expand-project="Multi" aria-expanded="true"/);
  assert.match(expanded, /data-subproject="Writing"/);
  assert.match(expanded, /data-subproject="Review"/);
  assert.deepEqual(backend.data.settings.expandedDayProjects, ["Multi"]);
  app.run('state.settings.collapsibleSubprojects = false');
  assert.doesNotMatch(app.run('DayPlanner("compact")'), /data-expand-project/);
  assert.match(app.run('DayPlanner("compact")'), /data-subproject="Review"/);
});
