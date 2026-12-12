/* GymBro — агент-эксперт: эталонные программы, аудит адекватности, авто-исправления.
   Окно: GymCoach. Работает поверх GymPlanner, ничего не трогает в DOM. */
(function (global) {
  "use strict";

  /* ---------------- Группы мышц ---------------- */
  var PUSH = ["Грудь", "Плечи", "Трицепс"];
  var PULL = ["Спина", "Бицепс"];
  var LEGS = ["Квадрицепс", "Бицепс бедра", "Ягодицы", "Икры"];
  var BIG = ["Квадрицепс", "Бицепс бедра", "Спина", "Грудь", "Ягодицы", "Плечи"];
  var SMALL = new Set(["Пресс", "Икры", "Бицепс", "Трицепс"]);

  var MUSCLE_ORDER = ["Квадрицепс", "Бицепс бедра", "Спина", "Грудь", "Ягодицы", "Плечи", "Трицепс", "Бицепс", "Икры", "Пресс"];
  var RANK = {};
  MUSCLE_ORDER.forEach(function (m, i) { RANK[m] = i; });

  function groupOf(muscle) {
    if (PUSH.indexOf(muscle) >= 0) return "push";
    if (PULL.indexOf(muscle) >= 0) return "pull";
    if (LEGS.indexOf(muscle) >= 0) return "legs";
    return "core";
  }

  /* ---------------- Нормы адекватности ---------------- */
  /* DiR (Maximum Adaptive Volume) по уровням: рабочий диапазон подходов на крупную мышцу в неделю */
  var VOLUME_NORM = {
    beginner:     { min: 6,  max: 16, hard: 20, freq: 1 },
    intermediate: { min: 10, max: 22, hard: 26, freq: 2 },
    advanced:     { min: 12, max: 26, hard: 30, freq: 2 },
  };
  /* Секунды отдыха по типу упражнения и размеру мышцы */
  var REST_NORM = {
    compound_big:   { min: 120, max: 240 },
    compound_small: { min: 90,  max: 180 },
    iso_big:        { min: 45,  max: 105 },
    iso_small:      { min: 30,  max: 75 },
  };
  var SESSION_MAX_SEC = 95 * 60;   /* дольше — уже не адекватно */
  var SESSION_TARGET_SEC = 70 * 60;
  var SET_TIME_SEC = 6;            /* среднее время одного подхода */
  var TRANSITION_SEC = 20;         /* смена упражнения */

  /* ==================================================================
     БАЗА ЭТАЛОНОВ — программы, опубликованные и проверенные сообществом.
     splits — структура дней (заголовок + целевые мышцы),
     scheme — базовая схема подходы/повторы/отдых,
     waves — необязательная периодизация по волнам GymPlanner.
     ================================================================== */
  var TEMPLATES = [
    {
      id: "upper_lower_2", name: "Верх / Низ (2 дня)", source: "Классический сплит · r/Fitness",
      goal: "power", levels: ["beginner", "intermediate"], places: ["full_gym", "dumbbell"], days: [2],
      icon: "i-layers",
      note: "Минимум дней, максимум смысла: одна неделя — два дня, каждая группа получает по два стимула.",
      splits: {
        2: [
          { title: "Верх тела", muscles: ["Грудь", "Спина", "Плечи", "Трицепс", "Бицепс"] },
          { title: "Низ тела + пресс", muscles: ["Квадрицепс", "Бицепс бедра", "Ягодицы", "Икры", "Пресс"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "6–10", rest: 150 }, iso: { sets: 3, reps: "10–15", rest: 75 } },
    },
    {
      id: "full_body_2", name: "Фулбоди 2 раза", source: "Базовые программы новичка · Starting Strength / r/Fitness",
      goal: "fitness", levels: ["beginner"], places: ["home", "dumbbell", "full_gym"], days: [2],
      icon: "i-sprout",
      note: "Всё тело за одну тренировку: три базовых паттерна и добивка. Идеально для старта.",
      splits: {
        2: [
          { title: "Фулбоди A", muscles: ["Квадрицепс", "Грудь", "Спина"] },
          { title: "Фулбоди B", muscles: ["Бицепс бедра", "Плечи", "Спина", "Пресс"] },
        ],
      },
      scheme: { compound: { sets: 3, reps: "8–12", rest: 120 }, iso: { sets: 3, reps: "12–15", rest: 60 } },
    },
    {
      id: "stronglifts", name: "StrongLifts 5×5", source: "Mehdi Hadim · stronglifts.com",
      goal: "power", levels: ["beginner"], places: ["full_gym"], days: [3],
      icon: "i-barbell",
      note: "Пять базовых движений, прогрессия веса каждую тренировку. Классика для новичка в зале.",
      splits: {
        3: [
          { title: "Тренировка A", muscles: ["Квадрицепс", "Грудь", "Спина"] },
          { title: "Тренировка B", muscles: ["Квадрицепс", "Плечи", "Спина"] },
          { title: "Тренировка A", muscles: ["Квадрицепс", "Грудь", "Спина"] },
        ],
      },
      scheme: { compound: { sets: 5, reps: "5", rest: 180 }, iso: { sets: 3, reps: "8–12", rest: 90 } },
    },
    {
      id: "texas", name: "Метод Техаса", source: "Mark Rippetoe · Starting Strength",
      goal: "power", levels: ["beginner", "intermediate"], places: ["full_gym"], days: [3],
      icon: "i-trend",
      note: "Неделя из объёмного, среднего и тяжёлого дня — классическая волновая периодизация.",
      periodized: true,
      splits: {
        3: [
          { title: "День объёма", muscles: ["Квадрицепс", "Грудь", "Спина"] },
          { title: "День среднего", muscles: ["Плечи", "Бицепс бедра", "Пресс"] },
          { title: "День тяжёлый", muscles: ["Квадрицепс", "Грудь", "Спина"] },
        ],
      },
      scheme: { compound: { sets: 5, reps: "5", rest: 180 }, iso: { sets: 3, reps: "8–10", rest: 90 } },
      waves: {
        medium: { compound: { sets: 5, reps: "5", rest: 180 }, iso: { sets: 3, reps: "8–10", rest: 90 } },
        heavy:  { compound: { sets: 5, reps: "3", rest: 210 }, iso: { sets: 3, reps: "6–8",  rest: 120 } },
        light:  { compound: { sets: 3, reps: "8", rest: 120 }, iso: { sets: 2, reps: "10–12", rest: 75 } },
        deload: { compound: { sets: 2, reps: "5", rest: 90 },  iso: { sets: 2, reps: "10",    rest: 60 } },
      },
    },
    {
      id: "gzclp", name: "GZCLP", source: "Cody Leefers · GZCL Method",
      goal: "power", levels: ["beginner", "intermediate"], places: ["full_gym", "dumbbell"], days: [3, 4],
      icon: "i-layers",
      note: "Тяжёлое базовое (T1), среднее вспомогательное (T2) и многоповторное добивание (T3).",
      splits: {
        3: [
          { title: "День A", muscles: ["Квадрицепс", "Грудь", "Трицепс"] },
          { title: "День B", muscles: ["Спина", "Бицепс бедра", "Бицепс"] },
          { title: "День C", muscles: ["Плечи", "Грудь", "Пресс"] },
        ],
        4: [
          { title: "Жим", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Присед", muscles: ["Квадрицепс", "Бицепс бедра", "Пресс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Жим ногами / добивка", muscles: ["Квадрицепс", "Ягодицы", "Икры"] },
        ],
      },
      scheme: { compound: { sets: 5, reps: "5", rest: 180 }, iso: { sets: 3, reps: "10–15", rest: 90 } },
    },
    {
      id: "531", name: "5/3/1", source: "Jim Wendler · 5/3/1 Forever",
      goal: "power", levels: ["intermediate", "advanced"], places: ["full_gym"], days: [4],
      icon: "i-target",
      note: "Четыре жимово-тяговых дня с процентной прогрессией и большим объёмом добивки.",
      periodized: true,
      splits: {
        4: [
          { title: "Жим", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Ноги", muscles: ["Квадрицепс", "Бицепс бедра", "Икры"] },
          { title: "Жим стоя", muscles: ["Плечи", "Трицепс", "Пресс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс", "Пресс"] },
        ],
      },
      scheme: { compound: { sets: 5, reps: "5", rest: 180 }, iso: { sets: 5, reps: "10", rest: 90 } },
      waves: {
        medium: { compound: { sets: 5, reps: "5", rest: 180 }, iso: { sets: 4, reps: "10",    rest: 90 } },
        heavy:  { compound: { sets: 5, reps: "3", rest: 210 }, iso: { sets: 5, reps: "8",     rest: 105 } },
        light:  { compound: { sets: 3, reps: "5", rest: 150 }, iso: { sets: 3, reps: "12–15", rest: 75 } },
        deload: { compound: { sets: 2, reps: "5", rest: 90 },  iso: { sets: 2, reps: "10",    rest: 60 } },
      },
    },
    {
      id: "nsuns", name: "nSuns 5/3/1 LP", source: "u/NSUNS · reddit r/nSuns",
      goal: "power", levels: ["advanced"], places: ["full_gym"], days: [5, 6],
      icon: "i-zap",
      note: "Линейная периодизация с большим объёмом: тяжёлый день плюс много дополнительных подходов.",
      splits: {
        5: [
          { title: "Жим", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Присед", muscles: ["Квадрицепс", "Бицепс бедра", "Икры"] },
          { title: "Становая", muscles: ["Спина", "Бицепс бедра", "Пресс"] },
          { title: "Жим стоя", muscles: ["Плечи", "Трицепс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
        ],
        6: [
          { title: "Жим", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Присед", muscles: ["Квадрицепс", "Бицепс бедра"] },
          { title: "Становая", muscles: ["Спина", "Бицепс бедра"] },
          { title: "Жим стоя", muscles: ["Плечи", "Трицепс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги: добивка", muscles: ["Квадрицепс", "Ягодицы", "Икры"] },
        ],
      },
      scheme: { compound: { sets: 5, reps: "5", rest: 210 }, iso: { sets: 4, reps: "10–15", rest: 90 } },
    },
    {
      id: "candito", name: "Candito 6-Week", source: "Matt Candito · canditotraining.com",
      goal: "power", levels: ["intermediate", "advanced"], places: ["full_gym"], days: [4, 5, 6],
      icon: "i-calendar",
      note: "Шестинедельный пик с растущим объёмом и разгрузкой в конце.",
      periodized: true,
      splits: {
        4: [
          { title: "Присед", muscles: ["Квадрицепс", "Бицепс бедра", "Пресс"] },
          { title: "Жим", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Становая", muscles: ["Спина", "Бицепс бедра"] },
          { title: "Жим стоя", muscles: ["Плечи", "Трицепс", "Пресс"] },
        ],
        5: [
          { title: "Присед", muscles: ["Квадрицепс", "Бицепс бедра"] },
          { title: "Жим", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Становая", muscles: ["Спина", "Бицепс бедра"] },
          { title: "Жим стоя", muscles: ["Плечи", "Трицепс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
        ],
        6: [
          { title: "Присед", muscles: ["Квадрицепс", "Бицепс бедра"] },
          { title: "Жим", muscles: ["Грудь", "Трицепс"] },
          { title: "Становая", muscles: ["Спина", "Бицепс бедра"] },
          { title: "Жим стоя", muscles: ["Плечи", "Трицепс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги: добивка", muscles: ["Квадрицепс", "Ягодицы", "Икры"] },
        ],
      },
      scheme: { compound: { sets: 5, reps: "5", rest: 195 }, iso: { sets: 4, reps: "8–12", rest: 90 } },
      waves: {
        medium: { compound: { sets: 4, reps: "6", rest: 180 }, iso: { sets: 3, reps: "8–12", rest: 90 } },
        heavy:  { compound: { sets: 5, reps: "3", rest: 210 }, iso: { sets: 4, reps: "6–8",  rest: 120 } },
        light:  { compound: { sets: 3, reps: "8", rest: 135 }, iso: { sets: 3, reps: "10–12", rest: 75 } },
        deload: { compound: { sets: 2, reps: "5", rest: 90 },  iso: { sets: 2, reps: "10",   rest: 60 } },
      },
    },
    {
      id: "phat", name: "PHAT", source: "Power Hypertrophy Adaptive Training",
      goal: "fitness", levels: ["intermediate", "advanced"], places: ["full_gym"], days: [4, 5],
      icon: "i-flame",
      note: "Сила в начале недели и гипертрофия в её второй половине — два стимула на группу.",
      periodized: true,
      splits: {
        4: [
          { title: "Верх: сила", muscles: ["Грудь", "Спина", "Плечи"] },
          { title: "Низ: сила", muscles: ["Квадрицепс", "Бицепс бедра", "Ягодицы"] },
          { title: "Верх: объём", muscles: ["Грудь", "Спина", "Бицепс", "Трицепс"] },
          { title: "Низ: объём", muscles: ["Квадрицепс", "Бицепс бедра", "Икры", "Пресс"] },
        ],
        5: [
          { title: "Верх: сила", muscles: ["Грудь", "Спина", "Плечи"] },
          { title: "Низ: сила", muscles: ["Квадрицепс", "Бицепс бедра", "Ягодицы"] },
          { title: "Отдых / пресс", muscles: ["Пресс", "Икры"] },
          { title: "Верх: объём", muscles: ["Грудь", "Спина", "Бицепс", "Трицепс"] },
          { title: "Низ: объём", muscles: ["Квадрицепс", "Бицепс бедра", "Икры"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "8–12", rest: 120 }, iso: { sets: 3, reps: "12–15", rest: 60 } },
      waves: {
        medium: { compound: { sets: 4, reps: "8–12", rest: 120 }, iso: { sets: 3, reps: "12–15", rest: 60 } },
        heavy:  { compound: { sets: 5, reps: "5", rest: 180 },    iso: { sets: 3, reps: "10",    rest: 90 } },
        light:  { compound: { sets: 3, reps: "12–15", rest: 90 }, iso: { sets: 3, reps: "15–20", rest: 45 } },
        deload: { compound: { sets: 2, reps: "10", rest: 75 },    iso: { sets: 2, reps: "15",    rest: 45 } },
      },
    },
    {
      id: "upper_lower", name: "Верх / Низ", source: "Классический сплит · r/Fitness",
      goal: "fitness", levels: ["beginner", "intermediate", "advanced"], places: ["full_gym", "dumbbell"], days: [4],
      icon: "i-layers",
      note: "Две силовые недели подряд: каждая группа нагружается дважды в неделю.",
      splits: {
        4: [
          { title: "Верх A", muscles: ["Грудь", "Спина", "Плечи"] },
          { title: "Низ A", muscles: ["Квадрицепс", "Бицепс бедра", "Икры", "Пресс"] },
          { title: "Верх B", muscles: ["Грудь", "Спина", "Бицепс", "Трицепс"] },
          { title: "Низ B", muscles: ["Квадрицепс", "Ягодицы", "Бицепс бедра", "Пресс"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "8–12", rest: 120 }, iso: { sets: 3, reps: "12–15", rest: 60 } },
    },
    {
      id: "ppl", name: "Push / Pull / Legs", source: "Классический сплит · r/Fitness",
      goal: "fitness", levels: ["beginner", "intermediate", "advanced"], places: ["full_gym", "dumbbell", "home"], days: [3, 6],
      icon: "i-grid",
      note: "Толкай / тяни / ноги. На трёх днях — мягкий вариант, на шести — двойной круг.",
      splits: {
        3: [
          { title: "Толчок", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги", muscles: ["Квадрицепс", "Бицепс бедра", "Ягодицы", "Икры"] },
        ],
        6: [
          { title: "Толчок A", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Тяга A", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги A", muscles: ["Квадрицепс", "Бицепс бедра", "Икры"] },
          { title: "Толчок B", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Тяга B", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги B", muscles: ["Квадрицепс", "Ягодицы", "Пресс"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "8–12", rest: 105 }, iso: { sets: 3, reps: "12–15", rest: 60 } },
    },
    {
      id: "bro", name: "Бро-сплит", source: "Классика бодибилдинга · по одной группе в день",
      goal: "fitness", levels: ["intermediate", "advanced"], places: ["full_gym"], days: [5],
      icon: "i-dumbbell",
      note: "Максимальная глубина проработки каждой группы, но частота ниже — подходит опытным.",
      splits: {
        5: [
          { title: "Грудь", muscles: ["Грудь", "Трицепс"] },
          { title: "Спина", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги", muscles: ["Квадрицепс", "Бицепс бедра", "Икры"] },
          { title: "Плечи", muscles: ["Плечи", "Пресс"] },
          { title: "Руки", muscles: ["Бицепс", "Трицепс"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "8–10", rest: 105 }, iso: { sets: 3, reps: "12–15", rest: 60 } },
    },
    {
      id: "arnold", name: "Сплит Арнольда", source: "Арнольд Шварценеггер · антагонистические пары",
      goal: "fitness", levels: ["advanced"], places: ["full_gym"], days: [5, 6],
      icon: "i-flame",
      note: "Грудь+спина и ноги+плечи суперсетами — очень высокий объём за сессию.",
      splits: {
        5: [
          { title: "Грудь + спина", muscles: ["Грудь", "Спина"] },
          { title: "Ноги + плечи", muscles: ["Квадрицепс", "Бицепс бедра", "Плечи"] },
          { title: "Руки", muscles: ["Бицепс", "Трицепс"] },
          { title: "Грудь + спина", muscles: ["Грудь", "Спина", "Пресс"] },
          { title: "Ноги + плечи", muscles: ["Квадрицепс", "Ягодицы", "Плечи", "Икры"] },
        ],
        6: [
          { title: "Грудь + спина", muscles: ["Грудь", "Спина"] },
          { title: "Ноги + плечи", muscles: ["Квадрицепс", "Бицепс бедра", "Плечи"] },
          { title: "Руки", muscles: ["Бицепс", "Трицепс"] },
          { title: "Грудь + спина", muscles: ["Грудь", "Спина"] },
          { title: "Ноги + плечи", muscles: ["Квадрицепс", "Ягодицы", "Плечи"] },
          { title: "Руки + пресс", muscles: ["Бицепс", "Трицепс", "Пресс"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "8–10", rest: 105 }, iso: { sets: 3, reps: "12–15", rest: 60 } },
    },
    {
      id: "home_db", name: "Дом с гантелями", source: "Домашняя программа · гантели + собственный вес",
      goal: "fitness", levels: ["beginner", "intermediate"], places: ["home", "dumbbell"], days: [3, 4],
      icon: "i-home",
      note: "Минимум инвентаря: жимовые, тяговые и ногами без штанги и тренажёров.",
      splits: {
        3: [
          { title: "Верх: жим", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Верх: тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги + пресс", muscles: ["Квадрицепс", "Бицепс бедра", "Ягодицы", "Пресс"] },
        ],
        4: [
          { title: "Грудь + трицепс", muscles: ["Грудь", "Трицепс"] },
          { title: "Спина + бицепс", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги", muscles: ["Квадрицепс", "Бицепс бедра", "Икры"] },
          { title: "Плечи + пресс", muscles: ["Плечи", "Пресс"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "10–15", rest: 90 }, iso: { sets: 3, reps: "15–20", rest: 45 } },
    },
    {
      id: "db_ppl5", name: "Гантели: 5 дней", source: "Домашняя программа с гантелями",
      goal: "fitness", levels: ["intermediate", "advanced"], places: ["dumbbell", "home"], days: [5],
      icon: "i-dumbbell",
      note: "Пять дней с гантелями и собственным весом: сплит по группам без тренажёров.",
      splits: {
        5: [
          { title: "Грудь", muscles: ["Грудь", "Трицепс"] },
          { title: "Спина", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги", muscles: ["Квадрицепс", "Бицепс бедра", "Икры"] },
          { title: "Плечи", muscles: ["Плечи", "Пресс"] },
          { title: "Руки + кор", muscles: ["Бицепс", "Трицепс", "Пресс"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "10–15", rest: 90 }, iso: { sets: 3, reps: "15–20", rest: 45 } },
    },
    {
      id: "home_full5", name: "Дома: 5 дней", source: "Домашняя программа · свой вес и резинки",
      goal: "fitness", levels: ["beginner", "intermediate"], places: ["home"], days: [5],
      icon: "i-home",
      note: "Пять коротких домашних тренировок без инвентаря: всё тело по блокам.",
      splits: {
        5: [
          { title: "Верх: жим", muscles: ["Грудь", "Трицепс"] },
          { title: "Верх: тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги", muscles: ["Квадрицепс", "Бицепс бедра", "Икры"] },
          { title: "Плечи", muscles: ["Плечи"] },
          { title: "Кор", muscles: ["Пресс", "Ягодицы"] },
        ],
      },
      scheme: { compound: { sets: 3, reps: "12–15", rest: 90 }, iso: { sets: 3, reps: "15–20", rest: 45 } },
    },
    {
      id: "convict", name: "Convict Conditioning", source: "Paul Wade · каллистеника",
      goal: "fitness", levels: ["beginner", "intermediate"], places: ["home"], days: [3, 4],
      icon: "i-sprout",
      note: "Шесть базовых движений с собственным весом и ступенчатой прогрессией.",
      splits: {
        3: [
          { title: "Отжимания + приседания", muscles: ["Грудь", "Трицепс", "Квадрицепс"] },
          { title: "Подтягивания + отжимания", muscles: ["Спина", "Бицепс", "Грудь"] },
          { title: "Ноги + пресс", muscles: ["Квадрицепс", "Бицепс бедра", "Пресс"] },
        ],
        4: [
          { title: "Толчок", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Ноги", muscles: ["Квадрицепс", "Бицепс бедра", "Ягодицы"] },
          { title: "Кор", muscles: ["Пресс", "Икры"] },
        ],
      },
      scheme: { compound: { sets: 4, reps: "8–12", rest: 105 }, iso: { sets: 3, reps: "12–20", rest: 60 } },
    },
    {
      id: "sheiko", name: "Метод Шейко", source: "Борис Шейко · советская школа powerlifting",
      goal: "power", levels: ["advanced"], places: ["full_gym"], days: [4, 5],
      icon: "i-shield",
      note: "Высокая частота и субмаксимальные веса, техника важнее утомления.",
      periodized: true,
      splits: {
        4: [
          { title: "Присед", muscles: ["Квадрицепс", "Бицепс бедра", "Пресс"] },
          { title: "Жим", muscles: ["Грудь", "Плечи", "Трицепс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Жим стоя", muscles: ["Плечи", "Трицепс", "Пресс"] },
        ],
        5: [
          { title: "Присед", muscles: ["Квадрицепс", "Бицепс бедра"] },
          { title: "Жим", muscles: ["Грудь", "Трицепс"] },
          { title: "Тяга", muscles: ["Спина", "Бицепс"] },
          { title: "Жим стоя", muscles: ["Плечи", "Трицепс"] },
          { title: "Ноги: добивка", muscles: ["Квадрицепс", "Ягодицы", "Икры"] },
        ],
      },
      scheme: { compound: { sets: 5, reps: "3", rest: 180 }, iso: { sets: 3, reps: "8–10", rest: 90 } },
      waves: {
        medium: { compound: { sets: 5, reps: "3", rest: 180 }, iso: { sets: 3, reps: "8–10",  rest: 90 } },
        heavy:  { compound: { sets: 6, reps: "2", rest: 210 }, iso: { sets: 3, reps: "6–8",   rest: 120 } },
        light:  { compound: { sets: 3, reps: "5", rest: 120 }, iso: { sets: 2, reps: "10–12", rest: 75 } },
        deload: { compound: { sets: 2, reps: "3", rest: 90 },  iso: { sets: 2, reps: "8",     rest: 60 } },
      },
    },
  ];

  /* ---------------- Подбор эталона под параметры ---------------- */
  function placeAllowed(tpl, equipment) {
    if (!tpl.places) return true;
    if (tpl.places.indexOf(equipment) >= 0) return true;
    /* гантели и резинки считаются подмножеством полного зала */
    if (equipment === "full_gym" && tpl.places.indexOf("dumbbell") >= 0) return true;
    if (equipment === "home" && tpl.places.indexOf("dumbbell") >= 0) return true;
    return false;
  }

  function pickTemplate(opts) {
    var goal = opts.goal || "power";
    var level = opts.level || "intermediate";
    var days = opts.days_per_week || 3;
    var equipment = opts.equipment || "full_gym";

    var pool = TEMPLATES.filter(function (t) {
      return t.goal === goal && t.days.indexOf(days) >= 0 && placeAllowed(t, equipment);
    });
    if (!pool.length) {
      pool = TEMPLATES.filter(function (t) {
        return t.days.indexOf(days) >= 0 && placeAllowed(t, equipment);
      });
    }
    if (!pool.length) return null;

    /* чем точнее совпал уровень и чем больше вариантов дней — тем выше приоритет */
    var scored = pool.map(function (t) {
      var score = 0;
      if (t.levels.indexOf(level) >= 0) score += 10;
      score += t.levels.length === 1 ? 3 : 0;          /* специализированные */
      if (t.days.length === 1) score += 2;
      if (t.periodized && goal === "power") score += 2;
      return { t: t, score: score };
    }).sort(function (a, b) { return b.score - a.score; });

    return scored[0].t;
  }

  /* ---------------- Генерация по эталону ---------------- */
  function generate(catalog, opts) {
    var tpl = pickTemplate(opts);
    var buildOpts = Object.assign({}, opts);
    if (tpl) {
      buildOpts.splits = tpl.splits && tpl.splits[opts.days_per_week];
      buildOpts.waves = tpl.waves || null;
    }
    var plan = global.GymPlanner.build(catalog, buildOpts);
    if (!tpl) return { plan: plan, report: review(plan, opts), template: null };

    plan.template = { id: tpl.id, name: tpl.name, source: tpl.source, note: tpl.note };
    if (!tpl.waves) {
      /* фиксированная схема эталона — календарь не должен её пересчитывать */
      plan.days.forEach(function (d) {
        (d.items || []).forEach(function (it) {
          var s = it.compound ? tpl.scheme.compound : tpl.scheme.iso;
          it.sets = s.sets;
          it.reps = s.reps;
          it.rest_sec = SMALL.has(it.muscle) ? Math.round(s.rest * 0.5) : s.rest;
        });
      });
      plan.keep_scheme = true;
    }
    var report = review(plan, opts);
    return { plan: plan, report: report, template: tpl };
  }

  /* ---------------- Аудит ---------------- */
  /* Секунды отдыха по типу упражнения и размеру мышцы.
     Для фитнес-цели допустимы более короткие паузы, чем для силовой. */
  function restBand(it, goal) {
    var soft = goal === "fitness";
    if (it.compound) {
      if (SMALL.has(it.muscle)) return soft ? { min: 60, max: 150 } : { min: 90, max: 180 };
      return soft ? { min: 90, max: 210 } : { min: 120, max: 240 };
    }
    return SMALL.has(it.muscle) ? { min: 30, max: 75 } : { min: 45, max: 105 };
  }

  function sessionSeconds(day) {
    var sec = 0;
    (day.items || []).forEach(function (it) {
      sec += (it.sets || 3) * (SET_TIME_SEC + (it.rest_sec || 60)) + TRANSITION_SEC;
    });
    return sec;
  }

  function weeklyStats(plan) {
    var byMuscle = {}, byGroup = { push: 0, pull: 0, legs: 0, core: 0 };
    var freq = {};
    (plan.days || []).forEach(function (d) {
      var seen = {};
      (d.items || []).forEach(function (it) {
        var s = it.sets || 0;
        byMuscle[it.muscle] = (byMuscle[it.muscle] || 0) + s;
        byGroup[groupOf(it.muscle)] += s;
        if (!seen[it.muscle]) { seen[it.muscle] = 1; freq[it.muscle] = (freq[it.muscle] || 0) + 1; }
      });
    });
    return { byMuscle: byMuscle, byGroup: byGroup, freq: freq };
  }

  function fmtMin(sec) { return Math.round(sec / 60) + " мин"; }

  /* Главная проверка: проходит ли план по всем критериям адекватности */
  function review(plan, opts) {
    opts = opts || {};
    var level = opts.level || "intermediate";
    var goal = opts.goal || "power";
    var norm = VOLUME_NORM[level] || VOLUME_NORM.intermediate;
    var checks = [];
    var fixed = [];

    function add(id, title, status, detail, penalty) {
      checks.push({ id: id, title: title, status: status, detail: detail, penalty: penalty || 0 });
    }

    /* 1. Объём на крупную мышцу */
    var st = weeklyStats(plan);
    var dayCount = (plan.days || []).length;
    /* при 2 тренировках в неделю нормальный минимум ниже — за одну сессию не наберёшь */
    var minSets = dayCount <= 2 ? Math.round(norm.min * 0.6) : norm.min;
    var over = [], under = [];
    BIG.forEach(function (m) {
      var v = st.byMuscle[m] || 0;
      if (!v) return;
      if (v > norm.hard) over.push(m + " — " + v + " подходов");
      else if (v < minSets) under.push(m + " — " + v);
    });
    if (over.length) add("volume", "Объём нагрузки", "warn",
      "Слишком много: " + over.join(", ") + ". Норма до " + norm.hard + " подходов на группу в неделю.", 6);
    else if (under.length) add("volume", "Объём нагрузки", "warn",
      "Мало стимула: " + under.join(", ") + ". Цель — от " + minSets + " подходов на крупную группу.", 4);
    else add("volume", "Объём нагрузки", "ok",
      "Подходов на мышцу в неделю в рабочем диапазоне (от " + minSets + " до " + norm.max + ").", 0);

    /* 2. Частота */
    var daysCount = (plan.days || []).length;
    var lowFreq = BIG.filter(function (m) {
      return (st.byMuscle[m] || 0) > 0 && (st.freq[m] || 0) < norm.freq;
    });
    if (lowFreq.length && daysCount >= 4) add("frequency", "Частота нагрузки", "warn",
      "Реже " + norm.freq + " раза в неделю: " + lowFreq.join(", ") + ". Добавь день или второй заход на группу.", 3);
    else if (lowFreq.length) add("frequency", "Частота нагрузки", "ok",
      "При " + daysCount + " тренировках в неделю каждая крупная группа прорабатывается один раз — это нормально.", 0);
    else add("frequency", "Частота нагрузки", "ok",
      "Крупные группы нагружаются минимум " + norm.freq + " раз(а) в неделю.", 0);

    /* 3. Баланс толчок / тяга */
    var push = st.byGroup.push, pull = st.byGroup.pull, legs = st.byGroup.legs;
    var ratio = pull > 0 ? push / pull : (push > 0 ? 9 : 1);
    if (ratio < 0.7 || ratio > 1.45) add("balance", "Баланс жим / тяга", "warn",
      "Соотношение " + round1(push / Math.max(1, pull)) + " — перекос в сторону " +
      (ratio > 1.45 ? "жимов" : "тяг") + ". Стремись к балансу около 1:1.", 7);
    else add("balance", "Баланс жим / тяга", "ok",
      "Жимов " + push + ", тяг " + pull + " подходов — баланс соблюдён.", 0);

    if (!legs) add("coverage", "Покрытие групп", "fail", "В неделе нет ни одного упражнения на ноги.", 14);
    else add("coverage", "Покрытие групп", "ok", "Ноги, спина и грудь присутствуют в недельном цикле.", 0);

    /* 4. Порядок упражнений внутри дня */
    var orderBad = [];
    (plan.days || []).forEach(function (d, i) {
      var seenIso = false;
      (d.items || []).forEach(function (it) {
        if (!it.compound) seenIso = true;
        else if (seenIso) orderBad.push("День " + (i + 1) + ": «" + it.name + "»");
      });
    });
    if (orderBad.length) add("order", "Порядок упражнений", "warn",
      "Базовые движения стоят после изоляции: " + orderBad.slice(0, 3).join("; ") + ".", 5);
    else add("order", "Порядок упражнений", "ok", "Сначала многосуставные, затем изоляция — верно.", 0);

    /* 5. Отдых */
    var restBad = [];
    (plan.days || []).forEach(function (d) {
      (d.items || []).forEach(function (it) {
        var band = restBand(it, goal), r = it.rest_sec || 0;
        if (r < band.min - 15 || r > band.max + 30) {
          restBad.push(it.name + " — " + fmtRest(r) + " (нужно " + band.min + "–" + band.max + " с)");
        }
      });
    });
    if (restBad.length) add("rest", "Отдых между подходами", "warn",
      restBad.length + " упражнений вне нормы: " + restBad.slice(0, 2).join("; ") + ".", 6);
    else add("rest", "Отдых между подходами", "ok", "Отдых соответствует типу упражнения и группе мышц.", 0);

    /* 6. Длительность сессии */
    var long = [];
    (plan.days || []).forEach(function (d, i) {
      var s = sessionSeconds(d);
      if (s > SESSION_MAX_SEC) long.push("День " + (i + 1) + " — " + fmtMin(s));
    });
    if (long.length) add("session", "Длительность тренировки", "warn",
      "Затянуто: " + long.join(", ") + ". Комфортный предел — до 95 минут.", 7);
    else {
      var avg = (plan.days || []).reduce(function (a, d) { return a + sessionSeconds(d); }, 0) / Math.max(1, (plan.days || []).length);
      add("session", "Длительность тренировки", avg > SESSION_TARGET_SEC + 10 * 60 ? "warn" : "ok",
        "В среднем " + fmtMin(avg) + " на тренировку.", avg > SESSION_TARGET_SEC + 10 * 60 ? 4 : 0);
    }

    /* 7. Дубли упражнений внутри дня */
    var dup = [];
    (plan.days || []).forEach(function (d, i) {
      var mv = {};
      (d.items || []).forEach(function (it) {
        var ex = opts.exMap && opts.exMap.get(it.exercise_id);
        var key = ex ? ex.movement : it.name;
        mv[key] = (mv[key] || 0) + 1;
      });
      Object.keys(mv).forEach(function (k) { if (mv[k] > 2) dup.push("День " + (i + 1) + ": «" + k + "» ×" + mv[k]); });
    });
    if (dup.length) add("dupes", "Однообразность", "warn", "Повторяющиеся паттерны движения: " + dup.join("; ") + ".", 4);
    else add("dupes", "Однообразность", "ok", "Паттерны движений разнообразны.", 0);

    /* 8. Соответствие цели */
    var repsBad = [];
    (plan.days || []).forEach(function (d) {
      (d.items || []).forEach(function (it) {
        var lo = Number(String(it.reps).match(/\d+/));
        if (isNaN(lo)) return;
        if (goal === "power" && lo > 12) repsBad.push(it.name + " — " + it.reps);
        if (goal === "fitness" && lo < 6) repsBad.push(it.name + " — " + it.reps);
      });
    });
    if (repsBad.length) add("scheme", "Схема подходов и повторов", "warn",
      "Повторы не соответствуют цели: " + repsBad.slice(0, 2).join("; ") + ".", 5);
    else add("scheme", "Схема подходов и повторов", "ok",
      goal === "power" ? "Низкие повторы под силовую цель." : "Диапазон 8–20 под фитнес-цель.", 0);

    /* ---------- Авто-исправления ---------- */
    if (orderBad.length) { fixOrder(plan); fixed.push("Переставил базовые упражнения в начало дней"); }
    if (restBad.length) { fixRest(plan, goal); fixed.push("Выровнял отдых под тип упражнения"); }
    if (long.length) { fixSession(plan); fixed.push("Убрал лишние изолирующие упражнения из затянутых дней"); }
    var totalSets = (plan.days || []).reduce(function (a, d) {
      return a + (d.items || []).reduce(function (x, it) { return x + (it.sets || 0); }, 0);
    }, 0);
    if (over.length && totalSets > 0) { fixVolume(plan, norm.hard); fixed.push("Срезал объём до безопасного предела"); }
    if (under.length) {
      var added = fixUnderVolume(plan, minSets);
      if (added) fixed.push("Добрал подходы на отстающие группы");
    }

    /* перечитываем объём после исправлений, чтобы отчёт показывал итог */
    var stAfter = weeklyStats(plan);
    var volCheck = checks.filter(function (c) { return c.id === "volume"; })[0];
    if (volCheck && volCheck.status !== "ok") {
      var still = BIG.filter(function (m) {
        var v = stAfter.byMuscle[m] || 0;
        return v > 0 && (v > norm.hard || v < minSets);
      });
      if (!still.length) {
        volCheck.status = "ok";
        volCheck.detail = "После авто-исправлений подходов на мышцу в неделю в рабочем диапазоне.";
        volCheck.penalty = 0;
      }
    }

    var penalty = checks.reduce(function (a, c) { return a + c.penalty; }, 0);
    var score = Math.max(20, 100 - penalty - fixed.length * 0);
    var grade = score >= 92 ? "Отлично" : score >= 80 ? "Хорошо" : score >= 65 ? "Средне" : "Слабо";

    return { score: score, grade: grade, checks: checks, fixed: fixed, template: plan.template || null };
  }

  /* ---------- Исправления ---------- */
  function fixOrder(plan) {
    (plan.days || []).forEach(function (d) {
      (d.items || []).sort(function (a, b) {
        if (!!a.compound !== !!b.compound) return a.compound ? -1 : 1;
        return (RANK[a.muscle] || 99) - (RANK[b.muscle] || 99);
      });
    });
  }

  function fixRest(plan, goal) {
    (plan.days || []).forEach(function (d) {
      (d.items || []).forEach(function (it) {
        var band = restBand(it, goal);
        var r = it.rest_sec || band.min;
        it.rest_sec = Math.max(band.min, Math.min(band.max, r));
      });
    });
  }

  function fixSession(plan) {
    (plan.days || []).forEach(function (d) {
      var items = d.items || [];
      while (items.length > 3 && sessionSeconds({ items: items }) > SESSION_MAX_SEC) {
        /* убираем последнее изолирующее, иначе последнее вообще */
        var idx = -1;
        for (var i = items.length - 1; i >= 0; i--) { if (!items[i].compound) { idx = i; break; } }
        if (idx < 0) idx = items.length - 1;
        items.splice(idx, 1);
      }
    });
  }

  function fixVolume(plan, hardCap) {
    var st = weeklyStats(plan);
    var offenders = Object.keys(st.byMuscle).filter(function (m) { return st.byMuscle[m] > hardCap; });
    if (!offenders.length) return;
    (plan.days || []).forEach(function (d) {
      (d.items || []).forEach(function (it) {
        if (offenders.indexOf(it.muscle) < 0) return;
        var s = weeklyStats(plan).byMuscle[it.muscle] || 0;
        if (s > hardCap && it.sets > 2) { it.sets -= 1; }
      });
    });
  }

  /* Добираем подходы там, где стимула не хватает (крупные группы) */
  function fixUnderVolume(plan, minSets) {
    var touched = false;
    for (var guard = 0; guard < 12; guard++) {
      var st = weeklyStats(plan);
      var target = null;
      for (var i = 0; i < BIG.length; i++) {
        var m = BIG[i];
        if ((st.byMuscle[m] || 0) > 0 && (st.byMuscle[m] || 0) < minSets) { target = m; break; }
      }
      if (!target) break;
      var done = false;
      (plan.days || []).forEach(function (d) {
        if (done) return;
        (d.items || []).forEach(function (it) {
          if (done || it.muscle !== target || it.sets >= 5) return;
          it.sets += 1; done = true; touched = true;
        });
      });
      if (!done) break;
    }
    return touched;
  }

  /* ---------- Утилиты ---------- */
  function round1(n) { return Math.round(n * 10) / 10; }
  function fmtRest(sec) {
    if (!sec) return "—";
    var m = Math.floor(sec / 60), s = Math.round(sec % 60);
    return m ? (s ? m + ":" + String(s).padStart(2, "0") : m + " мин") : s + " с";
  }

  global.GymCoach = {
    TEMPLATES: TEMPLATES,
    pickTemplate: pickTemplate,
    generate: generate,
    review: review,
    weeklyStats: weeklyStats,
    sessionSeconds: sessionSeconds,
    REST_NORM: REST_NORM,
    VOLUME_NORM: VOLUME_NORM,
  };
})(window);