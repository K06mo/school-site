"use strict";
/* ============================================================
   db.js — модуль хранения данных («локальная база данных»)
   Данные хранятся в localStorage браузера в формате JSON.
   Если localStorage недоступен (например, предпросмотр в
   песочнице), включается запасное хранилище в памяти — сайт
   остаётся работоспособным, но данные живут до перезагрузки.
   ============================================================ */

/* ---------- Обёртка над хранилищем ---------- */
const Storage = (() => {
  let persistent = true;
  try {
    const k = "__storage_test__";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
  } catch (e) {
    persistent = false;
  }
  const memory = {};
  return {
    persistent,
    get(key) {
      try { return persistent ? localStorage.getItem(key) : (memory[key] ?? null); }
      catch (e) { return memory[key] ?? null; }
    },
    set(key, value) {
      try { persistent ? localStorage.setItem(key, value) : (memory[key] = value); }
      catch (e) { memory[key] = value; }
    },
    remove(key) {
      try { persistent ? localStorage.removeItem(key) : delete memory[key]; }
      catch (e) { delete memory[key]; }
    }
  };
})();

/* ---------- База данных ---------- */
const DB = (() => {
  const KEY = "schoolDB_v1";

  const emptyData = () => ({
    settings:   { schoolName: "Средняя общеобразовательная школа" },
    classes:    [],   // {id, parallel, letter, teacherId, room}
    students:   [],   // {id, lastName, firstName, middleName, gender, birthDate, classId, note}
    teachers:   [],   // {id, lastName, firstName, middleName, phone, email, subjectIds[]}
    subjects:   [],   // {id, name}
    schedule:   [],   // {id, classId, day(1-6), lesson(1-7), subjectId, teacherId, room}
    attendance: []    // {id, classId, date("YYYY-MM-DD"), marks:{studentId:"absent"|"late"}}
  });

  let data = load();

  function load() {
    try {
      const raw = Storage.get(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return Object.assign(emptyData(), parsed);
        }
      }
    } catch (e) { /* повреждённые данные — начинаем заново */ }
    return emptyData();
  }

  function save() { Storage.set(KEY, JSON.stringify(data)); }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- CRUD-операции ---------- */
  function get(collection) { return data[collection]; }
  function byId(collection, id) { return data[collection].find(x => x.id === id) || null; }
  function insert(collection, obj) {
    const rec = Object.assign({ id: uid() }, obj);
    data[collection].push(rec);
    save();
    return rec;
  }
  function update(collection, id, patch) {
    const rec = byId(collection, id);
    if (rec) { Object.assign(rec, patch); save(); }
    return rec;
  }
  function remove(collection, id) {
    data[collection] = data[collection].filter(x => x.id !== id);
    save();
  }
  function removeWhere(collection, pred) {
    data[collection] = data[collection].filter(x => !pred(x));
    save();
  }

  /* ---------- Экспорт / импорт / сброс ---------- */
  function exportJSON() { return JSON.stringify(data, null, 2); }

  function importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") throw new Error("неверный формат файла");
    const required = ["classes", "students", "teachers", "subjects"];
    for (const k of required) {
      if (!Array.isArray(parsed[k])) throw new Error("в файле нет коллекции «" + k + "»");
    }
    data = Object.assign(emptyData(), parsed);
    save();
  }

  function reset() { data = emptyData(); save(); }

  /* ============================================================
     Демонстрационные данные (кнопка «Загрузить демо-данные»).
     Школа и ФИО вымышленные — для показа работы системы.
     ============================================================ */
  function loadDemo() {
    const rnd = arr => arr[Math.floor(Math.random() * arr.length)];
    const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const year = new Date().getFullYear();

    data = emptyData();
    data.settings.schoolName = "Средняя школа № 15 (демо-данные)";

    /* --- предметы --- */
    const subjectNames = [
      "Математика", "Русский язык", "Литература", "История", "Обществознание",
      "География", "Биология", "Физика", "Химия", "Информатика",
      "Английский язык", "Физкультура", "ИЗО", "Музыка", "Технология", "ОБЖ"
    ];
    const subj = {};
    subjectNames.forEach(n => { subj[n] = insert("subjects", { name: n }).id; });

    /* --- учителя --- */
    const teacherDefs = [
      ["Смирнова",  "Елена",    "Викторовна",  ["Математика"],                    "204"],
      ["Кузнецов",  "Андрей",   "Петрович",    ["Физика", "Информатика"],         "301"],
      ["Попова",    "Ольга",    "Николаевна",  ["Русский язык", "Литература"],    "205"],
      ["Соколов",   "Дмитрий",  "Александрович", ["История", "Обществознание"],   "208"],
      ["Лебедева",  "Татьяна",  "Сергеевна",   ["География", "Биология"],         "210"],
      ["Новикова",  "Ирина",    "Павловна",    ["Химия", "Биология"],             "303"],
      ["Морозов",   "Сергей",   "Игоревич",    ["Информатика", "Математика"],     "302"],
      ["Волкова",   "Наталья",  "Андреевна",   ["Английский язык"],               "207"],
      ["Петров",    "Алексей",  "Олегович",    ["Физкультура", "ОБЖ"],            "спортзал"],
      ["Васильева", "Марина",   "Владимировна",["ИЗО", "Музыка"],                 "106"],
      ["Зайцева",   "Анна",     "Дмитриевна",  ["Начальные классы" ],             "102"],
      ["Павлова",   "Светлана", "Юрьевна",     ["Начальные классы"],              "103"],
      ["Семёнов",   "Виктор",   "Степанович",  ["Технология"],                    "108"],
      ["Богданова", "Юлия",     "Романовна",   ["Математика", "Литература"],      "206"]
    ];
    // «Начальные классы» — тоже предмет
    if (!subj["Начальные классы"]) subj["Начальные классы"] = insert("subjects", { name: "Начальные классы" }).id;

    const teachers = teacherDefs.map((t, i) => insert("teachers", {
      lastName: t[0], firstName: t[1], middleName: t[2],
      phone: "+7 (913) " + ri(200, 999) + "-" + String(ri(0, 99)).padStart(2, "0") + "-" + String(ri(0, 99)).padStart(2, "0"),
      email: "teacher" + (i + 1) + "@school15.demo",
      subjectIds: t[3].map(n => subj[n]).filter(Boolean)
    }));

    /* --- классы --- */
    const classDefs = [
      [1, "А", "102"], [1, "Б", "103"], [2, "А", "104"], [3, "А", "105"],
      [4, "А", "107"], [5, "А", "204"], [5, "Б", "205"], [6, "А", "206"],
      [7, "А", "208"], [8, "А", "210"], [9, "А", "301"], [9, "Б", "302"],
      [10, "А", "303"], [11, "А", "305"]
    ];
    const classes = classDefs.map((c, i) => insert("classes", {
      parallel: c[0], letter: c[1], room: c[2],
      teacherId: teachers[i % teachers.length].id
    }));

    /* --- ученики --- */
    const mNames = ["Александр", "Дмитрий", "Максим", "Иван", "Артём", "Никита", "Михаил", "Егор", "Кирилл", "Андрей", "Денис", "Тимофей", "Матвей", "Роман", "Владислав", "Сергей"];
    const fNames = ["Анна", "Мария", "София", "Алиса", "Дарья", "Полина", "Елизавета", "Виктория", "Ксения", "Валерия", "Арина", "Екатерина", "Ульяна", "Маргарита", "Вероника", "Алёна"];
    const surnames = ["Иванов", "Смирнов", "Кузнецов", "Попов", "Соколов", "Лебедев", "Козлов", "Новиков", "Морозов", "Петров", "Волков", "Соловьёв", "Васильев", "Зайцев", "Павлов", "Семёнов", "Голубев", "Виноградов", "Богданов", "Воробьёв", "Фёдоров", "Михайлов", "Беляев", "Тарасов", "Белов", "Комаров", "Орлов", "Киселёв", "Макаров", "Андреев"];
    const mPatr = ["Александрович", "Дмитриевич", "Сергеевич", "Андреевич", "Алексеевич", "Игоревич", "Олегович", "Владимирович", "Николаевич", "Павлович"];
    const fPatr = ["Александровна", "Дмитриевна", "Сергеевна", "Андреевна", "Алексеевна", "Игоревна", "Олеговна", "Владимировна", "Николаевна", "Павловна"];

    classes.forEach(c => {
      const count = ri(13, 21);
      for (let i = 0; i < count; i++) {
        const male = Math.random() < 0.5;
        const age = 6 + c.parallel + ri(0, 1);
        insert("students", {
          lastName: rnd(surnames) + (male ? "" : "а"),
          firstName: male ? rnd(mNames) : rnd(fNames),
          middleName: male ? rnd(mPatr) : rnd(fPatr),
          gender: male ? "м" : "ж",
          birthDate: (year - age) + "-" + String(ri(1, 12)).padStart(2, "0") + "-" + String(ri(1, 28)).padStart(2, "0"),
          classId: c.id,
          note: ""
        });
      }
    });

    /* --- расписание для 5А и 9А (Пн–Пт) --- */
    const lessonPlan = {
      1: ["Русский язык", "Математика", "История", "Английский язык", "Физкультура", "Литература"],
      2: ["Математика", "Математика", "Русский язык", "Биология", "География", "ИЗО"],
      3: ["Литература", "Английский язык", "Физика", "Математика", "Информатика", "Музыка"],
      4: ["История", "Русский язык", "Математика", "Химия", "Технология", "Обществознание"],
      5: ["Английский язык", "География", "Литература", "Физкультура", "ОБЖ", ""]
    };
    ["5А", "9А"].forEach(label => {
      const c = classes.find(x => `${x.parallel}${x.letter}` === label);
      if (!c) return;
      for (let day = 1; day <= 5; day++) {
        lessonPlan[day].forEach((name, idx) => {
          if (!name) return;
          const sid = subj[name];
          const t = teachers.find(t => t.subjectIds.includes(sid));
          insert("schedule", {
            classId: c.id, day, lesson: idx + 1,
            subjectId: sid,
            teacherId: t ? t.id : "",
            room: t ? (teacherDefs[teachers.indexOf(t)][4] || c.room) : c.room
          });
        });
      }
    });

    /* --- посещаемость 5А за последние учебные дни --- */
    const c5a = classes.find(x => x.parallel === 5 && x.letter === "А");
    if (c5a) {
      const pupils = data.students.filter(s => s.classId === c5a.id);
      const d = new Date();
      let added = 0;
      while (added < 5) {
        d.setDate(d.getDate() - 1);
        const dow = d.getDay();
        if (dow === 0 || dow === 6) continue;
        const iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        const marks = {};
        if (Math.random() < 0.8) marks[rnd(pupils).id] = "absent";
        if (Math.random() < 0.5) marks[rnd(pupils).id] = "late";
        insert("attendance", { classId: c5a.id, date: iso, marks });
        added++;
      }
    }
    save();
  }

  return {
    all: () => data,
    get, byId, insert, update, remove, removeWhere,
    save, exportJSON, importJSON, reset, loadDemo, uid
  };
})();
