"use strict";
/* ============================================================
   app.js — логика приложения «Учёт классов школы»
   Разделы: авторизация и роли, навигация, CRUD-страницы
   (классы, ученики, учителя, предметы), расписание,
   посещаемость, сводка, настройки, печать списков.
   ============================================================ */

/* ==================== Пользователи и роли ==================== */
const USERS = [
  { login: "admin",   pass: "admin123",   role: "admin",   name: "Администратор" },
  { login: "teacher", pass: "teacher123", role: "teacher", name: "Учитель" }
];
const SESSION_KEY = "schoolSession_v1";
let session = null;

/* ==================== Вспомогательные функции ==================== */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const fio = p => [p.lastName, p.firstName, p.middleName].filter(Boolean).join(" ");
const shortFio = p => p.lastName + " " + [p.firstName, p.middleName].filter(Boolean).map(x => x[0] + ".").join(" ");
const classLabel = c => c ? `${c.parallel}${c.letter}` : "—";
const fmtDate = iso => { if (!iso) return "—"; const [y, m, d] = iso.split("-"); return `${d}.${m}.${y}`; };
const todayISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

const isAdmin = () => session && session.role === "admin";
function requireAdmin() {
  if (!isAdmin()) { toast("Недостаточно прав: вы вошли как учитель (только просмотр)", "error"); return false; }
  return true;
}

const WEEKDAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
const WEEKDAYS_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

/* ---------- SVG-иконки ---------- */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  classes: '<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/><path d="M9 10h.01M15 10h.01"/>',
  students: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  teachers: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  subjects: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  schedule: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  attendance: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  print: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  transfer: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  school: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  warning: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'
};
const icon = (name, size = 18) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;

/* ==================== Состояние интерфейса ==================== */
const ui = {
  page: "dashboard",
  classSearch: "", classParallel: "",
  studentSearch: "", studentClass: "",
  teacherSearch: "",
  schedClass: "",
  att: { classId: "", date: todayISO(), month: todayISO().slice(0, 7), marks: {} }
};

/* ==================== Уведомления ==================== */
function toast(msg, type = "success") {
  const t = document.createElement("div");
  t.className = "toast " + type;
  t.textContent = msg;
  $("#toasts").appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 350); }, 3800);
}

/* ==================== Модальные окна ==================== */
function openModal(title, bodyHTML) {
  $("#modal-title").textContent = title;
  $("#modal-body").innerHTML = bodyHTML;
  $("#modal-overlay").classList.remove("hidden");
}
function closeModal() {
  $("#modal-overlay").classList.add("hidden");
  $("#modal-body").innerHTML = "";
}
function formModal(title, fieldsHTML, submitLabel, handler) {
  openModal(title,
    `<form id="modal-form" novalidate>${fieldsHTML}
       <div id="modal-error" class="form-error hidden"></div>
       <div class="modal-foot">
         <button type="button" class="btn" data-action="modal-close">Отмена</button>
         <button type="submit" class="btn btn-primary">${esc(submitLabel)}</button>
       </div>
     </form>`);
  $("#modal-form").addEventListener("submit", e => {
    e.preventDefault();
    const res = handler(new FormData(e.target));
    if (res === true) closeModal();
    else if (typeof res === "string") {
      const er = $("#modal-error");
      er.textContent = res;
      er.classList.remove("hidden");
    }
  });
}
function confirmModal(text, onYes, { danger = false, yesLabel = "Удалить" } = {}) {
  openModal("Подтверждение",
    `<p class="confirm-text">${text}</p>
     <div class="modal-foot">
       <button class="btn" data-action="modal-close">Отмена</button>
       <button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="confirm-yes">${esc(yesLabel)}</button>
     </div>`);
  $("#confirm-yes").addEventListener("click", () => { closeModal(); onYes(); });
}

/* ---------- Конструкторы полей форм ---------- */
function fInput(label, name, { value = "", type = "text", required = false, placeholder = "" } = {}) {
  return `<label class="field"><span>${label}${required ? ' <i class="req">*</i>' : ""}</span>
    <input name="${name}" type="${type}" value="${esc(value)}" ${required ? "required" : ""} placeholder="${esc(placeholder)}"></label>`;
}
function fSelect(label, name, options, value, { required = false, empty = null } = {}) {
  const opts = (empty !== null ? `<option value="">${esc(empty)}</option>` : "") +
    options.map(o => `<option value="${esc(o.v)}" ${String(o.v) === String(value ?? "") ? "selected" : ""}>${esc(o.t)}</option>`).join("");
  return `<label class="field"><span>${label}${required ? ' <i class="req">*</i>' : ""}</span>
    <select name="${name}" ${required ? "required" : ""}>${opts}</select></label>`;
}
function fChecks(label, name, options, checked) {
  const items = options.map(o =>
    `<label class="check"><input type="checkbox" name="${name}" value="${esc(o.v)}" ${checked.includes(o.v) ? "checked" : ""}><span>${esc(o.t)}</span></label>`).join("");
  return `<div class="field"><span>${label}</span><div class="checks">${items || '<span class="muted">Сначала добавьте предметы</span>'}</div></div>`;
}
function fTextarea(label, name, value = "") {
  return `<label class="field"><span>${label}</span><textarea name="${name}" rows="2">${esc(value)}</textarea></label>`;
}

/* ==================== Доступ к данным ==================== */
const classesSorted  = () => [...DB.get("classes")].sort((a, b) => a.parallel - b.parallel || a.letter.localeCompare(b.letter, "ru"));
const studentsSorted = () => [...DB.get("students")].sort((a, b) => fio(a).localeCompare(fio(b), "ru"));
const teachersSorted = () => [...DB.get("teachers")].sort((a, b) => fio(a).localeCompare(fio(b), "ru"));
const classById   = id => DB.byId("classes", id);
const teacherById = id => DB.byId("teachers", id);
const subjectById = id => DB.byId("subjects", id);
const studentsOf  = cid => studentsSorted().filter(s => s.classId === cid);
const classOptions = () => classesSorted().map(c => ({ v: c.id, t: classLabel(c) }));
const teacherOptions = () => teachersSorted().map(t => ({ v: t.id, t: fio(t) }));
const subjectOptions = () => [...DB.get("subjects")].sort((a, b) => a.name.localeCompare(b.name, "ru")).map(s => ({ v: s.id, t: s.name }));

/* ==================== Страницы и навигация ==================== */
const PAGES = {
  dashboard:  { title: "Сводка",        icon: "dashboard",  render: renderDashboard },
  classes:    { title: "Классы",        icon: "classes",    render: renderClasses,    zone: classesZone },
  students:   { title: "Ученики",       icon: "students",   render: renderStudents,   zone: studentsZone },
  teachers:   { title: "Учителя",       icon: "teachers",   render: renderTeachers,   zone: teachersZone },
  subjects:   { title: "Предметы",      icon: "subjects",   render: renderSubjects,   zone: subjectsZone },
  schedule:   { title: "Расписание",    icon: "schedule",   render: renderSchedule,   zone: scheduleZone },
  attendance: { title: "Посещаемость",  icon: "attendance", render: renderAttendance, zone: attendanceZone },
  settings:   { title: "Настройки",     icon: "settings",   render: renderSettings,   admin: true }
};

function buildNav() {
  $("#nav").innerHTML = Object.entries(PAGES).map(([key, p]) =>
    `<button class="nav-item ${p.admin ? "admin-only" : ""}" data-action="nav" data-page="${key}">${icon(p.icon, 18)}<span>${p.title}</span></button>`).join("");
}

function setPage(page) {
  if (PAGES[page].admin && !isAdmin()) page = "dashboard";
  ui.page = page;
  $$("#nav .nav-item").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  $("#page-title").textContent = PAGES[page].title;
  render();
}

function sanitizeUI() {
  if (ui.studentClass && !classById(ui.studentClass)) ui.studentClass = "";
  if (ui.schedClass && !classById(ui.schedClass)) ui.schedClass = "";
  if (ui.att.classId && !classById(ui.att.classId)) { ui.att.classId = ""; ui.att.marks = {}; }
}
function render() { sanitizeUI(); $("#content").innerHTML = PAGES[ui.page].render(); }
function renderZone() {
  const z = $("#list-zone");
  if (z && PAGES[ui.page].zone) z.innerHTML = PAGES[ui.page].zone();
}

/* ---------- Общие элементы страниц ---------- */
const searchBox = (filter, placeholder, value) =>
  `<div class="search-wrap">${icon("search", 16)}<input class="search-input" data-filter="${filter}" placeholder="${esc(placeholder)}" value="${esc(value)}"></div>`;

function emptyState(text, action, label) {
  return `<div class="empty-state"><p>${esc(text)}</p>${action && isAdmin()
    ? `<button class="btn btn-primary" data-action="${action}">${icon("plus", 16)} ${esc(label)}</button>` : ""}</div>`;
}
function addBtn(action, label) {
  return `<button class="btn btn-primary admin-only" data-action="${action}">${icon("plus", 16)} ${esc(label)}</button>`;
}
function rowActions(items) {
  return `<td class="actions actions-col">${items.map(it =>
    `<button class="icon-btn ${it.danger ? "danger" : ""} ${it.admin === false ? "" : "admin-only"}" title="${esc(it.title)}" data-action="${it.action}" data-id="${esc(it.id)}">${icon(it.icon, 16)}</button>`).join("")}</td>`;
}

/* ==================== СВОДКА ==================== */
function renderDashboard() {
  const classes = DB.get("classes"), students = DB.get("students"),
        teachers = DB.get("teachers"), subjects = DB.get("subjects");

  if (!classes.length && !students.length && !teachers.length && !subjects.length) {
    return `<div class="card welcome">
      ${icon("school", 44)}
      <h2>Добро пожаловать в систему учёта классов!</h2>
      <p>База данных пока пуста. Заполните её вручную или загрузите демонстрационные данные, чтобы посмотреть все возможности системы.</p>
      <ol class="steps">
        <li>Добавьте <b>предметы</b> и <b>учителей</b></li>
        <li>Создайте <b>классы</b> и назначьте классных руководителей</li>
        <li>Добавьте <b>учеников</b> по классам</li>
        <li>Заполните <b>расписание</b> и отмечайте <b>посещаемость</b></li>
      </ol>
      <div class="btn-row">
        <button class="btn btn-primary" data-action="nav" data-page="subjects">${icon("plus", 16)} Начать заполнение</button>
        <button class="btn admin-only" data-action="load-demo">${icon("database", 16)} Загрузить демо-данные</button>
      </div>
    </div>`;
  }

  const stat = (ic, num, label) =>
    `<div class="stat-card"><span class="stat-ic">${icon(ic, 22)}</span><span><span class="stat-num">${num}</span><br><span class="stat-label">${label}</span></span></div>`;

  const boys = students.filter(s => s.gender === "м").length;
  const girls = students.filter(s => s.gender === "ж").length;
  const total = Math.max(1, boys + girls);

  const perParallel = range(1, 11).map(p =>
    students.filter(s => { const c = classById(s.classId); return c && c.parallel === p; }).length);
  const maxP = Math.max(1, ...perParallel);
  const bars = perParallel.map((n, i) =>
    `<div class="bar-wrap">
       <span class="bar-num">${n || ""}</span>
       <div class="bar ${n ? "" : "zero"}" style="height:${Math.round(n / maxP * 100)}%"></div>
       <span class="bar-label">${i + 1}</span>
     </div>`).join("");

  const noTeacher = classesSorted().filter(c => !c.teacherId);

  return `
    <div class="stat-grid">
      ${stat("classes", classes.length, "Классов")}
      ${stat("students", students.length, "Учеников")}
      ${stat("teachers", teachers.length, "Учителей")}
      ${stat("subjects", subjects.length, "Предметов")}
    </div>
    <div class="dash-grid">
      <div class="card">
        <h3>Ученики по параллелям</h3>
        ${students.length ? `<div class="chart-bars">${bars}</div>` : '<p class="muted">Добавьте учеников, чтобы увидеть диаграмму.</p>'}
      </div>
      <div>
        <div class="card">
          <h3>Состав по полу</h3>
          <div class="split">
            <div class="split-m" style="width:${Math.round(boys / total * 100)}%"></div>
            <div class="split-f" style="width:${Math.round(girls / total * 100)}%"></div>
          </div>
          <div class="legend">
            <span><span class="dot dot-m"></span>Мальчики: <b>${boys}</b></span>
            <span><span class="dot dot-f"></span>Девочки: <b>${girls}</b></span>
          </div>
        </div>
        <div class="card">
          <h3>${icon("warning", 16)} Классы без классного руководителя</h3>
          ${noTeacher.length
            ? `<div class="warn-list">${noTeacher.map(c => `<button class="class-badge" data-action="open-class" data-id="${c.id}">${classLabel(c)}</button>`).join("")}</div>`
            : '<p class="muted">Все классы закреплены за классными руководителями. ✓</p>'}
        </div>
      </div>
    </div>`;
}

/* ==================== КЛАССЫ ==================== */
function renderClasses() {
  return `
    <div class="toolbar">
      ${searchBox("class-search", "Поиск: класс, руководитель, кабинет…", ui.classSearch)}
      <select class="select" data-filter="class-parallel">
        <option value="">Все параллели</option>
        ${range(1, 11).map(p => `<option value="${p}" ${String(ui.classParallel) === String(p) ? "selected" : ""}>${p}-е классы</option>`).join("")}
      </select>
      <span class="spacer"></span>
      ${addBtn("add-class", "Добавить класс")}
    </div>
    <div id="list-zone">${classesZone()}</div>`;
}

function classesZone() {
  let list = classesSorted();
  if (ui.classParallel) list = list.filter(c => c.parallel === +ui.classParallel);
  const q = ui.classSearch.trim().toLowerCase();
  if (q) list = list.filter(c => {
    const t = teacherById(c.teacherId);
    return classLabel(c).toLowerCase().includes(q) ||
           (t && fio(t).toLowerCase().includes(q)) ||
           (c.room || "").toLowerCase().includes(q);
  });

  if (!DB.get("classes").length)
    return emptyState("Классов пока нет. Создайте первый класс — например, 5А.", "add-class", "Добавить класс");
  if (!list.length) return emptyState("Ничего не найдено. Измените поиск или фильтр.");

  const rows = list.map(c => {
    const t = teacherById(c.teacherId);
    const n = studentsOf(c.id).length;
    return `<tr>
      <td><button class="class-badge" data-action="open-class" data-id="${c.id}" title="Показать учеников класса">${classLabel(c)}</button></td>
      <td>${t ? esc(fio(t)) : '<span class="muted">не назначен</span>'}</td>
      <td>${esc(c.room || "—")}</td>
      <td><b>${n}</b></td>
      ${rowActions([
        { action: "print-class", id: c.id, icon: "print", title: "Печатный список класса", admin: false },
        { action: "edit-class", id: c.id, icon: "edit", title: "Изменить" },
        { action: "del-class", id: c.id, icon: "trash", title: "Удалить", danger: true }
      ])}
    </tr>`;
  }).join("");

  return `<div class="table-wrap"><table class="table">
    <thead><tr><th>Класс</th><th>Классный руководитель</th><th>Кабинет</th><th>Учеников</th><th class="actions-col"></th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <div class="list-count">Показано классов: ${list.length} из ${DB.get("classes").length}</div>`;
}

function classForm(c = null) {
  formModal(c ? `Класс ${classLabel(c)} — редактирование` : "Новый класс",
    `<div class="form-row">
       ${fSelect("Параллель", "parallel", range(1, 11).map(n => ({ v: n, t: n })), c ? c.parallel : 5, { required: true })}
       ${fSelect("Буква", "letter", ["А", "Б", "В", "Г", "Д"].map(l => ({ v: l, t: l })), c ? c.letter : "А", { required: true })}
     </div>
     ${fSelect("Классный руководитель", "teacherId", teacherOptions(), c ? c.teacherId : "", { empty: "— не назначен —" })}
     ${fInput("Кабинет", "room", { value: c ? c.room : "", placeholder: "например, 204" })}`,
    "Сохранить",
    fd => {
      const parallel = +fd.get("parallel"), letter = fd.get("letter");
      const dup = DB.get("classes").find(x => x.parallel === parallel && x.letter === letter && (!c || x.id !== c.id));
      if (dup) return `Класс ${parallel}${letter} уже существует — выберите другую букву или параллель.`;
      const obj = { parallel, letter, teacherId: fd.get("teacherId") || null, room: (fd.get("room") || "").trim() };
      if (c) { DB.update("classes", c.id, obj); toast(`Класс ${parallel}${letter} обновлён`); }
      else   { DB.insert("classes", obj);      toast(`Класс ${parallel}${letter} добавлен`); }
      render();
      return true;
    });
}

function deleteClass(c) {
  const n = studentsOf(c.id).length;
  if (n > 0) {
    toast(`Нельзя удалить ${classLabel(c)}: в классе ${n} учеников. Сначала переведите их в другие классы.`, "error");
    return;
  }
  confirmModal(`Удалить класс <b>${classLabel(c)}</b>? Вместе с ним будут удалены расписание и записи посещаемости этого класса.`, () => {
    DB.removeWhere("schedule", x => x.classId === c.id);
    DB.removeWhere("attendance", x => x.classId === c.id);
    DB.remove("classes", c.id);
    toast(`Класс ${classLabel(c)} удалён`);
    render();
  }, { danger: true });
}

/* ==================== УЧЕНИКИ ==================== */
function renderStudents() {
  return `
    <div class="toolbar">
      ${searchBox("student-search", "Поиск по ФИО…", ui.studentSearch)}
      <select class="select" data-filter="student-class">
        <option value="">Все классы</option>
        ${classesSorted().map(c => `<option value="${c.id}" ${ui.studentClass === c.id ? "selected" : ""}>${classLabel(c)}</option>`).join("")}
      </select>
      <span class="spacer"></span>
      ${addBtn("add-student", "Добавить ученика")}
    </div>
    <div id="list-zone">${studentsZone()}</div>`;
}

function studentsZone() {
  let list = studentsSorted();
  if (ui.studentClass) list = list.filter(s => s.classId === ui.studentClass);
  const q = ui.studentSearch.trim().toLowerCase();
  if (q) list = list.filter(s => fio(s).toLowerCase().includes(q));

  if (!DB.get("students").length)
    return emptyState("Учеников пока нет. Добавьте первого ученика.", "add-student", "Добавить ученика");
  if (!list.length) return emptyState("Ничего не найдено. Измените поиск или фильтр.");

  const rows = list.map((s, i) => `<tr>
    <td class="num">${i + 1}</td>
    <td><b>${esc(fio(s))}</b>${s.note ? `<br><span class="muted" style="font-size:12px">${esc(s.note)}</span>` : ""}</td>
    <td>${s.gender === "ж" ? "Ж" : "М"}</td>
    <td>${fmtDate(s.birthDate)}</td>
    <td><span class="class-badge">${classLabel(classById(s.classId))}</span></td>
    ${rowActions([
      { action: "transfer-student", id: s.id, icon: "transfer", title: "Перевести в другой класс" },
      { action: "edit-student", id: s.id, icon: "edit", title: "Изменить" },
      { action: "del-student", id: s.id, icon: "trash", title: "Удалить", danger: true }
    ])}
  </tr>`).join("");

  return `<div class="table-wrap"><table class="table">
    <thead><tr><th>№</th><th>ФИО</th><th>Пол</th><th>Дата рождения</th><th>Класс</th><th class="actions-col"></th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <div class="list-count">Показано: ${list.length} из ${DB.get("students").length}</div>`;
}

function studentForm(s = null) {
  if (!DB.get("classes").length) {
    toast("Сначала создайте хотя бы один класс в разделе «Классы»", "info");
    setPage("classes");
    return;
  }
  formModal(s ? "Ученик — редактирование" : "Новый ученик",
    `${fInput("Фамилия", "lastName", { value: s ? s.lastName : "", required: true, placeholder: "Иванов" })}
     <div class="form-row">
       ${fInput("Имя", "firstName", { value: s ? s.firstName : "", required: true, placeholder: "Пётр" })}
       ${fInput("Отчество", "middleName", { value: s ? s.middleName : "", placeholder: "Сергеевич" })}
     </div>
     <div class="form-row">
       ${fSelect("Пол", "gender", [{ v: "м", t: "Мужской" }, { v: "ж", t: "Женский" }], s ? s.gender : "м", { required: true })}
       ${fInput("Дата рождения", "birthDate", { value: s ? s.birthDate : "", type: "date" })}
     </div>
     ${fSelect("Класс", "classId", classOptions(), s ? s.classId : (ui.studentClass || ""), { required: true, empty: "— выберите класс —" })}
     ${fTextarea("Примечание", "note", s ? s.note : "")}`,
    "Сохранить",
    fd => {
      const lastName = (fd.get("lastName") || "").trim();
      const firstName = (fd.get("firstName") || "").trim();
      const classId = fd.get("classId");
      if (!lastName || !firstName) return "Заполните фамилию и имя ученика.";
      if (!classId || !classById(classId)) return "Выберите класс.";
      const obj = {
        lastName, firstName,
        middleName: (fd.get("middleName") || "").trim(),
        gender: fd.get("gender") === "ж" ? "ж" : "м",
        birthDate: fd.get("birthDate") || "",
        classId,
        note: (fd.get("note") || "").trim()
      };
      if (s) { DB.update("students", s.id, obj); toast("Данные ученика обновлены"); }
      else   { DB.insert("students", obj); toast(`Ученик ${lastName} ${firstName} добавлен в ${classLabel(classById(classId))}`); }
      render();
      return true;
    });
}

function transferStudent(s) {
  const others = classesSorted().filter(c => c.id !== s.classId);
  if (!others.length) { toast("Нет других классов для перевода — сначала создайте ещё один класс", "info"); return; }
  formModal(`Перевод ученика ${esc(fio(s))}`,
    `<p class="hint">Текущий класс: <b>${classLabel(classById(s.classId))}</b>. Выберите новый класс — ученик будет переведён.</p>
     ${fSelect("Новый класс", "classId", others.map(c => ({ v: c.id, t: classLabel(c) })), "", { required: true, empty: "— выберите класс —" })}`,
    "Перевести",
    fd => {
      const cid = fd.get("classId");
      if (!cid || !classById(cid)) return "Выберите класс.";
      DB.update("students", s.id, { classId: cid });
      toast(`${fio(s)} переведён(а) в ${classLabel(classById(cid))}`);
      render();
      return true;
    });
}

function deleteStudent(s) {
  confirmModal(`Удалить ученика <b>${esc(fio(s))}</b> (${classLabel(classById(s.classId))})? Отметки посещаемости этого ученика также будут удалены.`, () => {
    DB.get("attendance").forEach(a => { if (a.marks[s.id]) delete a.marks[s.id]; });
    DB.remove("students", s.id);
    toast("Ученик удалён");
    render();
  }, { danger: true });
}

/* ==================== УЧИТЕЛЯ ==================== */
function renderTeachers() {
  return `
    <div class="toolbar">
      ${searchBox("teacher-search", "Поиск по ФИО или предмету…", ui.teacherSearch)}
      <span class="spacer"></span>
      ${addBtn("add-teacher", "Добавить учителя")}
    </div>
    <div id="list-zone">${teachersZone()}</div>`;
}

function teachersZone() {
  let list = teachersSorted();
  const q = ui.teacherSearch.trim().toLowerCase();
  if (q) list = list.filter(t =>
    fio(t).toLowerCase().includes(q) ||
    t.subjectIds.some(id => (subjectById(id)?.name || "").toLowerCase().includes(q)));

  if (!DB.get("teachers").length)
    return emptyState("Учителей пока нет. Добавьте первого учителя.", "add-teacher", "Добавить учителя");
  if (!list.length) return emptyState("Ничего не найдено.");

  const rows = list.map(t => {
    const homeroom = classesSorted().filter(c => c.teacherId === t.id);
    const subjects = t.subjectIds.map(id => subjectById(id)).filter(Boolean);
    return `<tr>
      <td><b>${esc(fio(t))}</b></td>
      <td>${subjects.length ? subjects.map(s => `<span class="subj-badge">${esc(s.name)}</span>`).join("") : '<span class="muted">—</span>'}</td>
      <td>${homeroom.length ? homeroom.map(c => `<span class="class-badge">${classLabel(c)}</span>`).join(" ") : '<span class="muted">—</span>'}</td>
      <td>${esc(t.phone || "—")}</td>
      <td>${esc(t.email || "—")}</td>
      ${rowActions([
        { action: "edit-teacher", id: t.id, icon: "edit", title: "Изменить" },
        { action: "del-teacher", id: t.id, icon: "trash", title: "Удалить", danger: true }
      ])}
    </tr>`;
  }).join("");

  return `<div class="table-wrap"><table class="table">
    <thead><tr><th>ФИО</th><th>Предметы</th><th>Классное руководство</th><th>Телефон</th><th>Email</th><th class="actions-col"></th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <div class="list-count">Показано: ${list.length} из ${DB.get("teachers").length}</div>`;
}

function teacherForm(t = null) {
  formModal(t ? "Учитель — редактирование" : "Новый учитель",
    `${fInput("Фамилия", "lastName", { value: t ? t.lastName : "", required: true, placeholder: "Смирнова" })}
     <div class="form-row">
       ${fInput("Имя", "firstName", { value: t ? t.firstName : "", required: true, placeholder: "Елена" })}
       ${fInput("Отчество", "middleName", { value: t ? t.middleName : "", placeholder: "Викторовна" })}
     </div>
     <div class="form-row">
       ${fInput("Телефон", "phone", { value: t ? t.phone : "", placeholder: "+7 (___) ___-__-__" })}
       ${fInput("Email", "email", { value: t ? t.email : "", type: "email", placeholder: "teacher@school.ru" })}
     </div>
     ${fChecks("Преподаваемые предметы", "subjectIds", subjectOptions(), t ? t.subjectIds : [])}`,
    "Сохранить",
    fd => {
      const lastName = (fd.get("lastName") || "").trim();
      const firstName = (fd.get("firstName") || "").trim();
      if (!lastName || !firstName) return "Заполните фамилию и имя учителя.";
      const obj = {
        lastName, firstName,
        middleName: (fd.get("middleName") || "").trim(),
        phone: (fd.get("phone") || "").trim(),
        email: (fd.get("email") || "").trim(),
        subjectIds: fd.getAll("subjectIds")
      };
      if (t) { DB.update("teachers", t.id, obj); toast("Данные учителя обновлены"); }
      else   { DB.insert("teachers", obj); toast(`Учитель ${lastName} ${firstName} добавлен`); }
      render();
      return true;
    });
}

function deleteTeacher(t) {
  const homeroom = DB.get("classes").filter(c => c.teacherId === t.id);
  confirmModal(`Удалить учителя <b>${esc(fio(t))}</b>?${homeroom.length ? ` Классы ${homeroom.map(classLabel).join(", ")} останутся без классного руководителя.` : ""} Уроки в расписании останутся, но без указанного учителя.`, () => {
    DB.get("classes").forEach(c => { if (c.teacherId === t.id) c.teacherId = null; });
    DB.get("schedule").forEach(l => { if (l.teacherId === t.id) l.teacherId = ""; });
    DB.remove("teachers", t.id);
    toast("Учитель удалён");
    render();
  }, { danger: true });
}

/* ==================== ПРЕДМЕТЫ ==================== */
function renderSubjects() {
  return `
    <div class="toolbar">
      <span class="hint">Справочник предметов используется в карточках учителей и в расписании.</span>
      <span class="spacer"></span>
      ${addBtn("add-subject", "Добавить предмет")}
    </div>
    <div id="list-zone">${subjectsZone()}</div>`;
}

function subjectsZone() {
  const list = [...DB.get("subjects")].sort((a, b) => a.name.localeCompare(b.name, "ru"));
  if (!list.length) return emptyState("Предметов пока нет. Добавьте первый предмет.", "add-subject", "Добавить предмет");

  const rows = list.map(s => {
    const nTeachers = DB.get("teachers").filter(t => t.subjectIds.includes(s.id)).length;
    const nLessons = DB.get("schedule").filter(l => l.subjectId === s.id).length;
    return `<tr>
      <td><b>${esc(s.name)}</b></td>
      <td>${nTeachers}</td>
      <td>${nLessons}</td>
      ${rowActions([
        { action: "edit-subject", id: s.id, icon: "edit", title: "Переименовать" },
        { action: "del-subject", id: s.id, icon: "trash", title: "Удалить", danger: true }
      ])}
    </tr>`;
  }).join("");

  return `<div class="table-wrap"><table class="table">
    <thead><tr><th>Название</th><th>Учителей</th><th>Уроков в расписании</th><th class="actions-col"></th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

function subjectForm(s = null) {
  formModal(s ? "Предмет — переименование" : "Новый предмет",
    fInput("Название предмета", "name", { value: s ? s.name : "", required: true, placeholder: "например, Информатика" }),
    "Сохранить",
    fd => {
      const name = (fd.get("name") || "").trim();
      if (!name) return "Введите название предмета.";
      const dup = DB.get("subjects").find(x => x.name.toLowerCase() === name.toLowerCase() && (!s || x.id !== s.id));
      if (dup) return "Такой предмет уже есть в справочнике.";
      if (s) { DB.update("subjects", s.id, { name }); toast("Предмет переименован"); }
      else   { DB.insert("subjects", { name }); toast(`Предмет «${name}» добавлен`); }
      render();
      return true;
    });
}

function deleteSubject(s) {
  const nLessons = DB.get("schedule").filter(l => l.subjectId === s.id).length;
  confirmModal(`Удалить предмет <b>${esc(s.name)}</b>?${nLessons ? ` Из расписания будет удалено уроков: ${nLessons}.` : ""} У учителей предмет будет убран из списка.`, () => {
    DB.removeWhere("schedule", l => l.subjectId === s.id);
    DB.get("teachers").forEach(t => { t.subjectIds = t.subjectIds.filter(id => id !== s.id); });
    DB.remove("subjects", s.id);
    toast("Предмет удалён");
    render();
  }, { danger: true });
}

/* ==================== РАСПИСАНИЕ ==================== */
function renderSchedule() {
  if (!ui.schedClass && DB.get("classes").length) ui.schedClass = classesSorted()[0].id;
  return `
    <div class="toolbar">
      <select class="select" data-filter="sched-class">
        <option value="">— выберите класс —</option>
        ${classesSorted().map(c => `<option value="${c.id}" ${ui.schedClass === c.id ? "selected" : ""}>${classLabel(c)}</option>`).join("")}
      </select>
      <span class="hint">${isAdmin() ? "Нажмите на клетку, чтобы назначить или изменить урок." : "Режим просмотра."}</span>
    </div>
    <div id="list-zone">${scheduleZone()}</div>`;
}

function scheduleZone() {
  const cid = ui.schedClass;
  if (!cid) return emptyState("Выберите класс, чтобы посмотреть или заполнить расписание.");
  const c = classById(cid);
  if (!c) return emptyState("Класс не найден.");
  if (!DB.get("subjects").length)
    return emptyState("Сначала добавьте предметы в разделе «Предметы» — без них нельзя составить расписание.", "add-subject", "Добавить предмет");

  const head = `<tr><th style="width:46px">№</th>${WEEKDAYS_SHORT.map((d, i) => `<th title="${WEEKDAYS[i]}">${d}</th>`).join("")}</tr>`;
  const rows = range(1, 7).map(lesson => {
    const cells = range(1, 6).map(day => {
      const e = DB.get("schedule").find(x => x.classId === cid && x.day === day && x.lesson === lesson);
      const subj = e ? subjectById(e.subjectId) : null;
      const t = e && e.teacherId ? teacherById(e.teacherId) : null;
      const inner = e && subj
        ? `<span class="ls-subj">${esc(subj.name)}</span>
           ${t ? `<span class="ls-teacher">${esc(shortFio(t))}</span>` : ""}
           ${e.room ? `<span class="ls-room">каб. ${esc(e.room)}</span>` : ""}`
        : `<span class="ls-empty">—</span>`;
      return isAdmin()
        ? `<td><button class="lesson-cell ${e ? "filled" : ""}" data-action="lesson" data-day="${day}" data-lesson="${lesson}">${inner}</button></td>`
        : `<td><div class="lesson-cell readonly ${e ? "filled" : ""}">${inner}</div></td>`;
    }).join("");
    return `<tr><td class="lesson-num">${lesson}</td>${cells}</tr>`;
  }).join("");

  return `<div class="table-wrap"><table class="sched-table"><thead>${head}</thead><tbody>${rows}</tbody></table></div>
    <div class="list-count">Класс ${classLabel(c)} · кабинет ${esc(c.room || "—")}</div>`;
}

function lessonModal(day, lesson) {
  if (!requireAdmin()) return;
  const cid = ui.schedClass;
  const c = classById(cid);
  if (!c) return;
  const e = DB.get("schedule").find(x => x.classId === cid && x.day === day && x.lesson === lesson);
  formModal(`${classLabel(c)} · ${WEEKDAYS[day - 1]}, ${lesson}-й урок`,
    `${fSelect("Предмет", "subjectId", subjectOptions(), e ? e.subjectId : "", { empty: "— нет урока —" })}
     ${fSelect("Учитель", "teacherId", teacherOptions(), e ? e.teacherId : "", { empty: "— не указан —" })}
     ${fInput("Кабинет", "room", { value: e ? e.room : (c.room || ""), placeholder: "например, 204" })}
     <p class="hint">Чтобы убрать урок, выберите «— нет урока —» и нажмите «Сохранить».</p>`,
    "Сохранить",
    fd => {
      const subjectId = fd.get("subjectId");
      if (!subjectId) {
        if (e) { DB.remove("schedule", e.id); toast("Урок удалён из расписания"); }
        renderZone();
        return true;
      }
      const obj = { classId: cid, day, lesson, subjectId, teacherId: fd.get("teacherId") || "", room: (fd.get("room") || "").trim() };
      if (e) DB.update("schedule", e.id, obj);
      else DB.insert("schedule", obj);
      toast("Расписание обновлено");
      renderZone();
      return true;
    });
}

/* ==================== ПОСЕЩАЕМОСТЬ ==================== */
function loadAttMarks() {
  const rec = DB.get("attendance").find(a => a.classId === ui.att.classId && a.date === ui.att.date);
  ui.att.marks = rec ? { ...rec.marks } : {};
}

function renderAttendance() {
  if (!ui.att.classId && DB.get("classes").length) {
    ui.att.classId = classesSorted()[0].id;
    loadAttMarks();
  }
  return `
    <div class="toolbar">
      <select class="select" data-filter="att-class">
        <option value="">— выберите класс —</option>
        ${classesSorted().map(c => `<option value="${c.id}" ${ui.att.classId === c.id ? "selected" : ""}>${classLabel(c)}</option>`).join("")}
      </select>
      <input class="select" type="date" data-filter="att-date" value="${esc(ui.att.date)}" title="Дата урока">
      <span class="hint">${isAdmin() ? "Отметьте отсутствующих (Н) и опоздавших (О), остальные считаются присутствующими." : "Режим просмотра."}</span>
    </div>
    <div id="list-zone">${attendanceZone()}</div>`;
}

function attendanceZone() {
  const cid = ui.att.classId;
  if (!cid) return emptyState("Выберите класс для работы с посещаемостью.");
  const pupils = studentsOf(cid);
  if (!pupils.length) return emptyState("В этом классе пока нет учеников — добавьте их в разделе «Ученики».", "add-student", "Добавить ученика");

  const rec = DB.get("attendance").find(a => a.classId === cid && a.date === ui.att.date);
  const marks = ui.att.marks;
  const absentN = Object.values(marks).filter(v => v === "absent").length;
  const lateN = Object.values(marks).filter(v => v === "late").length;

  const rows = pupils.map(s => {
    const st = marks[s.id] || "present";
    const control = isAdmin()
      ? `<div class="seg">
           <button class="seg-btn present ${st === "present" ? "active" : ""}" data-action="att-status" data-sid="${s.id}" data-status="present" title="Присутствовал">Был</button>
           <button class="seg-btn absent ${st === "absent" ? "active" : ""}" data-action="att-status" data-sid="${s.id}" data-status="absent" title="Отсутствовал">Н</button>
           <button class="seg-btn late ${st === "late" ? "active" : ""}" data-action="att-status" data-sid="${s.id}" data-status="late" title="Опоздал">О</button>
         </div>`
      : (st === "present" ? '<span class="badge badge-green">Был</span>'
        : st === "absent" ? '<span class="badge badge-red">Н</span>'
        : '<span class="badge badge-amber">О</span>');
    return `<div class="att-row"><span class="att-name">${esc(fio(s))}</span>${control}</div>`;
  }).join("");

  /* итоги за месяц */
  const monthRecords = DB.get("attendance").filter(a => a.classId === cid && a.date.startsWith(ui.att.month));
  const summaryRows = pupils.map(s => {
    let abs = 0, late = 0;
    monthRecords.forEach(r => {
      if (r.marks[s.id] === "absent") abs++;
      if (r.marks[s.id] === "late") late++;
    });
    return { s, abs, late };
  });
  const totAbs = summaryRows.reduce((a, r) => a + r.abs, 0);
  const totLate = summaryRows.reduce((a, r) => a + r.late, 0);

  return `
    <div class="card">
      <div class="att-head">
        <h3>${classLabel(classById(cid))} · ${fmtDate(ui.att.date)}</h3>
        <span class="saved-badge ${rec ? "ok" : "no"}">${rec ? "✓ Сохранено" : "● Не сохранено"}</span>
        <span class="muted" style="font-size:13px">Отсутствуют: ${absentN} · Опоздали: ${lateN} · Всего: ${pupils.length}</span>
        <span class="spacer" style="flex:1"></span>
        <button class="btn btn-primary admin-only" data-action="att-save">${icon("attendance", 16)} Сохранить</button>
      </div>
      ${rows}
    </div>
    <div class="card">
      <div class="att-head">
        <h3>Итоги за месяц</h3>
        <input class="select" type="month" data-filter="att-month" value="${esc(ui.att.month)}">
        <span class="muted" style="font-size:13px">Сохранённых дней: ${monthRecords.length}</span>
      </div>
      <div class="table-wrap" style="box-shadow:none;border:none">
        <table class="summary-table">
          <thead><tr><th>Ученик</th><th class="c">Пропусков (дней)</th><th class="c">Опозданий</th></tr></thead>
          <tbody>
            ${summaryRows.map(r => `<tr><td>${esc(fio(r.s))}</td><td class="c">${r.abs ? `<b style="color:var(--danger)">${r.abs}</b>` : "0"}</td><td class="c">${r.late ? `<b style="color:var(--warn)">${r.late}</b>` : "0"}</td></tr>`).join("")}
            <tr><td><b>Итого по классу</b></td><td class="c"><b>${totAbs}</b></td><td class="c"><b>${totLate}</b></td></tr>
          </tbody>
        </table>
      </div>
    </div>`;
}

function saveAttendance() {
  if (!requireAdmin()) return;
  const cid = ui.att.classId, date = ui.att.date;
  if (!cid) { toast("Выберите класс", "error"); return; }
  const marks = {};
  Object.entries(ui.att.marks).forEach(([sid, st]) => { if (st === "absent" || st === "late") marks[sid] = st; });
  const rec = DB.get("attendance").find(a => a.classId === cid && a.date === date);
  if (rec) { rec.marks = marks; DB.save(); }
  else DB.insert("attendance", { classId: cid, date, marks });
  toast(`Посещаемость ${classLabel(classById(cid))} за ${fmtDate(date)} сохранена`);
  renderZone();
}

/* ==================== НАСТРОЙКИ ==================== */
function renderSettings() {
  const s = DB.all().settings;
  const persistent = Storage.persistent;
  return `
    <div class="settings-grid">
      <div>
        <div class="card">
          <h3>${icon("school", 16)} Школа</h3>
          <form id="school-form">
            ${fInput("Название школы (отображается в шапке и в печатных списках)", "schoolName", { value: s.schoolName, placeholder: "например, МБОУ СОШ № 15 г. Новосибирска" })}
            <button class="btn btn-primary" type="submit">Сохранить название</button>
          </form>
        </div>
        <div class="card">
          <h3>${icon("database", 16)} Хранилище данных</h3>
          <div class="storage-info">
            ${icon(persistent ? "info" : "warning", 20)}
            <p>${persistent
              ? "Данные хранятся в <b>localStorage</b> вашего браузера (ключ <code>schoolDB_v1</code>) и сохраняются между запусками. Они привязаны к конкретному браузеру и компьютеру. Для переноса или страховки используйте экспорт."
              : "<b>Внимание:</b> браузер запретил localStorage (режим предпросмотра). Данные хранятся в памяти и пропадут при перезагрузке. Откройте index.html в обычном браузере."}</p>
          </div>
        </div>
        <div class="card">
          <h3>${icon("info", 16)} О системе</h3>
          <table class="about-table">
            <tr><td>Название</td><td><b>Учёт классов школы</b>, версия 1.0</td></tr>
            <tr><td>Назначение</td><td>Учёт классов, учеников, учителей, расписания и посещаемости</td></tr>
            <tr><td>Технологии</td><td>HTML5, CSS3, JavaScript (ES6), localStorage</td></tr>
            <tr><td>Разработчик</td><td>Юдин Владислав Викторович, группа 400</td></tr>
            <tr><td>Учебное заведение</td><td>Новосибирский профессионально-педагогический колледж</td></tr>
            <tr><td>Год</td><td>2026</td></tr>
          </table>
        </div>
      </div>
      <div>
        <div class="card">
          <h3>${icon("database", 16)} Управление данными</h3>
          <p class="muted" style="font-size:13.5px;margin-bottom:14px">Резервная копия — это файл JSON со всеми данными системы. Его можно перенести на другой компьютер и импортировать обратно.</p>
          <div class="btn-row" style="margin-top:0">
            <button class="btn" data-action="export-json">${icon("download", 16)} Экспорт (резервная копия)</button>
            <button class="btn" data-action="import-json">${icon("upload", 16)} Импорт из файла</button>
            <input type="file" id="import-file" data-filter="import-file" accept=".json,application/json" class="hidden">
          </div>
          <hr style="border:none;border-top:1px solid var(--border);margin:18px 0">
          <div class="btn-row" style="margin-top:0">
            <button class="btn" data-action="load-demo">${icon("database", 16)} Загрузить демо-данные</button>
            <button class="btn btn-danger" data-action="clear-db">${icon("trash", 16)} Очистить базу</button>
          </div>
          <p class="muted" style="font-size:12.5px;margin-top:12px">Демо-данные и очистка полностью заменяют текущее содержимое базы. Перед этим рекомендуется сделать экспорт.</p>
        </div>
        <div class="card">
          <h3>${icon("teachers", 16)} Учётные записи</h3>
          <table class="about-table">
            <tr><td>Администратор</td><td><code>admin / admin123</code> — просмотр и редактирование</td></tr>
            <tr><td>Учитель</td><td><code>teacher / teacher123</code> — только просмотр</td></tr>
          </table>
          <p class="muted" style="font-size:12.5px;margin-top:10px">Учётные записи заданы в файле <code>js/app.js</code> (массив USERS). При переходе на серверную версию их следует хранить в базе данных с хешированием паролей.</p>
        </div>
      </div>
    </div>`;
}

function exportJSON() {
  const blob = new Blob([DB.exportJSON()], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `school-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast("Резервная копия сохранена в файл");
}

function importJSONFile(file) {
  if (!file || !requireAdmin()) return;
  file.text().then(text => {
    try {
      DB.importJSON(text);
      updateSchoolName();
      render();
      toast("Данные успешно импортированы");
    } catch (err) {
      toast("Ошибка импорта: " + err.message, "error");
    }
  });
}

function loadDemo() {
  if (!requireAdmin()) return;
  confirmModal("Загрузить демонстрационные данные? <b>Все текущие данные будут заменены</b> вымышленной школой с классами, учениками, учителями, расписанием и посещаемостью.", () => {
    DB.loadDemo();
    ui.att.classId = ""; ui.schedClass = ""; ui.studentClass = "";
    updateSchoolName();
    setPage("dashboard");
    toast("Демо-данные загрулены: школа, классы, ученики, расписание");
  }, { yesLabel: "Загрузить" });
}

function clearDB() {
  if (!requireAdmin()) return;
  confirmModal("Полностью очистить базу? Будут удалены <b>все</b> классы, ученики, учителя, предметы, расписание и посещаемость. Действие необратимо — сначала сделайте экспорт, если данные нужны.", () => {
    DB.reset();
    ui.att.classId = ""; ui.schedClass = ""; ui.studentClass = ""; ui.att.marks = {};
    updateSchoolName();
    render();
    toast("База очищена", "info");
  }, { danger: true, yesLabel: "Очистить всё" });
}

/* ==================== ПЕЧАТЬ СПИСКА КЛАССА ==================== */
function printClass(cid) {
  const c = classById(cid);
  if (!c) return;
  const t = teacherById(c.teacherId);
  const list = studentsOf(cid);
  $("#print-area").innerHTML = `
    <h2>${esc(DB.all().settings.schoolName)}</h2>
    <h3>Список учащихся ${esc(classLabel(c))} класса</h3>
    <p>Классный руководитель: ${t ? esc(fio(t)) : "не назначен"} · Кабинет: ${esc(c.room || "—")} · Учащихся: ${list.length}</p>
    <table class="print-table">
      <thead><tr><th style="width:36px">№</th><th>ФИО</th><th style="width:110px">Дата рождения</th><th style="width:50px">Пол</th></tr></thead>
      <tbody>${list.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(fio(s))}</td><td>${fmtDate(s.birthDate)}</td><td>${s.gender === "ж" ? "Ж" : "М"}</td></tr>`).join("")}</tbody>
    </table>
    <p class="print-sign">Дата: ${fmtDate(todayISO())} &nbsp;&nbsp;&nbsp; Подпись классного руководителя: ______________________</p>`;
  document.body.classList.add("printing");
  window.print();
}
window.addEventListener("afterprint", () => document.body.classList.remove("printing"));

/* ==================== АВТОРИЗАЦИЯ ==================== */
function showLogin() {
  session = null;
  $("#app").classList.add("hidden");
  $("#login-screen").classList.remove("hidden");
  document.body.classList.remove("role-admin", "role-teacher");
  $("#login-user").value = "";
  $("#login-pass").value = "";
  $("#login-error").classList.add("hidden");
}

function showApp() {
  $("#login-screen").classList.add("hidden");
  $("#app").classList.remove("hidden");
  document.body.classList.add("role-" + session.role);
  $("#user-name").textContent = session.name;
  const roleBadge = $("#user-role");
  roleBadge.textContent = isAdmin() ? "Администратор" : "Просмотр";
  roleBadge.className = "badge " + (isAdmin() ? "badge-blue" : "badge-green");
  updateSchoolName();
  $("#storage-banner").classList.toggle("hidden", Storage.persistent);
  setPage("dashboard");
}

function updateSchoolName() {
  $("#school-name").textContent = DB.all().settings.schoolName;
}

function login(loginStr, pass) {
  const u = USERS.find(u => u.login === loginStr.trim().toLowerCase() && u.pass === pass);
  if (!u) return false;
  session = { login: u.login, role: u.role, name: u.name };
  Storage.set(SESSION_KEY, JSON.stringify(session));
  return true;
}

function logout() {
  Storage.remove(SESSION_KEY);
  closeModal();
  showLogin();
  toast("Вы вышли из системы", "info");
}

/* ==================== ОБРАБОТЧИКИ СОБЫТИЙ ==================== */
/* Единый делегированный обработчик кликов по data-action */
document.addEventListener("click", e => {
  const overlay = e.target.id === "modal-overlay";
  if (overlay) { closeModal(); return; }
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const a = btn.dataset.action;
  const id = btn.dataset.id;

  switch (a) {
    case "nav":         setPage(btn.dataset.page); break;
    case "logout":      logout(); break;
    case "modal-close": closeModal(); break;

    case "add-class":  if (requireAdmin()) classForm(); break;
    case "edit-class": if (requireAdmin()) { const c = classById(id); if (c) classForm(c); } break;
    case "del-class":  if (requireAdmin()) { const c = classById(id); if (c) deleteClass(c); } break;
    case "print-class": printClass(id); break;
    case "open-class": ui.studentClass = id; ui.studentSearch = ""; setPage("students"); break;

    case "add-student":  if (requireAdmin()) studentForm(); break;
    case "edit-student": if (requireAdmin()) { const s = DB.byId("students", id); if (s) studentForm(s); } break;
    case "del-student":  if (requireAdmin()) { const s = DB.byId("students", id); if (s) deleteStudent(s); } break;
    case "transfer-student": if (requireAdmin()) { const s = DB.byId("students", id); if (s) transferStudent(s); } break;

    case "add-teacher":  if (requireAdmin()) teacherForm(); break;
    case "edit-teacher": if (requireAdmin()) { const t = teacherById(id); if (t) teacherForm(t); } break;
    case "del-teacher":  if (requireAdmin()) { const t = teacherById(id); if (t) deleteTeacher(t); } break;

    case "add-subject":  if (requireAdmin()) subjectForm(); break;
    case "edit-subject": if (requireAdmin()) { const s = subjectById(id); if (s) subjectForm(s); } break;
    case "del-subject":  if (requireAdmin()) { const s = subjectById(id); if (s) deleteSubject(s); } break;

    case "lesson": lessonModal(+btn.dataset.day, +btn.dataset.lesson); break;

    case "att-status": {
      if (!requireAdmin()) break;
      const { sid, status } = btn.dataset;
      if (status === "present") delete ui.att.marks[sid];
      else ui.att.marks[sid] = status;
      renderZone();
      break;
    }
    case "att-save": saveAttendance(); break;

    case "export-json": exportJSON(); break;
    case "import-json": if (requireAdmin()) $("#import-file").click(); break;
    case "load-demo": loadDemo(); break;
    case "clear-db": clearDB(); break;
  }
});

/* Фильтры и поиск: перерисовываем только область списка, чтобы не терять фокус */
document.addEventListener("input", e => {
  const f = e.target.dataset.filter;
  if (!f) return;
  if (f === "class-search")   ui.classSearch = e.target.value;
  if (f === "student-search") ui.studentSearch = e.target.value;
  if (f === "teacher-search") ui.teacherSearch = e.target.value;
  renderZone();
});

document.addEventListener("change", e => {
  const f = e.target.dataset.filter;
  if (!f) return;
  const v = e.target.value;
  switch (f) {
    case "class-parallel": ui.classParallel = v; break;
    case "student-class":  ui.studentClass = v; break;
    case "sched-class":    ui.schedClass = v; break;
    case "att-class":      ui.att.classId = v; loadAttMarks(); break;
    case "att-date":       ui.att.date = v || todayISO(); loadAttMarks(); break;
    case "att-month":      ui.att.month = v || todayISO().slice(0, 7); break;
    case "import-file":    importJSONFile(e.target.files[0]); e.target.value = ""; return;
  }
  renderZone();
});

/* Форма названия школы */
document.addEventListener("submit", e => {
  if (e.target.id !== "school-form") return;
  e.preventDefault();
  if (!requireAdmin()) return;
  DB.all().settings.schoolName = (e.target.schoolName.value || "").trim() || "Средняя общеобразовательная школа";
  DB.save();
  updateSchoolName();
  toast("Название школы сохранено");
});

/* Форма входа */
$("#login-form").addEventListener("submit", e => {
  e.preventDefault();
  const ok = login($("#login-user").value, $("#login-pass").value);
  if (ok) {
    showApp();
    toast(`Добро пожаловать, ${session.name.toLowerCase()}!`);
  } else {
    const er = $("#login-error");
    er.textContent = "Неверный логин или пароль. Проверьте данные и попробуйте снова.";
    er.classList.remove("hidden");
  }
});

/* Закрытие модального окна клавишей Esc */
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
});

/* ==================== ЗАПУСК ==================== */
(function init() {
  buildNav();
  const saved = Storage.get(SESSION_KEY);
  let restored = false;
  if (saved) {
    try {
      const s = JSON.parse(saved);
      const u = USERS.find(u => u.login === s.login && u.role === s.role);
      if (u) { session = { login: u.login, role: u.role, name: u.name }; restored = true; }
    } catch (err) { /* игнорируем повреждённую сессию */ }
  }
  restored ? showApp() : showLogin();
})();
