/* GymBro — клиентская логика: программы, тренировки, статистика, профиль. */
(() => {
  "use strict";

  /* ================= Метаданные ================= */
  const GOAL_META = {
    power:   { label: "Силовые",        icon: "i-barbell", desc: "Периодизация: тяжёлые / средние / лёгкие недели" },
    fitness: { label: "Фитнес",         icon: "i-heart",   desc: "Много повторов, короткий отдых — тонус" },
    custom:  { label: "Своя программа", icon: "i-pencil",  desc: "Собираешь сам: упражнения, подходы, повторы" },
  };
  const EQUIP_META = {
    full_gym: { label: "Полный зал", icon: "i-building", desc: "Штанги, тренажёры, блоки" },
    dumbbell: { label: "Гантели",    icon: "i-dumbbell", desc: "Гантели и собственный вес" },
    home:     { label: "Дома",       icon: "i-home",     desc: "Свой вес, гантели, резинки" },
  };
  const EX_EQUIP_LABEL = { full_gym: "Полный зал", dumbbell: "Гантели", no_equipment: "Свой вес", band: "Резинки" };
  const MUSCLE_COLOR = {
    "Грудь": "var(--accent)", "Спина": "var(--accent)", "Плечи": "var(--accent)", "Квадрицепс": "var(--accent)",
    "Бицепс бедра": "var(--accent)", "Ягодицы": "var(--accent)", "Бицепс": "var(--accent)",
    "Трицепс": "var(--accent)", "Пресс": "var(--accent)", "Икры": "var(--accent)",
  };
  const DAYS_HINT = {
    2: "Верх / Низ — два сбалансированных дня.",
    3: "Жим · Тяга · Ноги — золотой стандарт.",
    4: "Четыре фокусных дня: грудь, спина, ноги, плечи.",
    5: "Пять дней — каждая группа отдельно.",
    6: "Максимальная частота: шесть узких дней.",
  };

  const KEYS = {
    plans: "gymbro.plans",
    settings: "gymbro.settings",
    profile: "gymbro.profile",
    history: "gymbro.history",
    customEx: "gymbro.customEx",
    nutrition: "gymbro.nutrition",
  };

  /* ================= Состояние ================= */
  const state = {
    exercises: [], exMap: new Map(),
    customEx: [],
    programs: [],
    plans: [],
    history: [],
    profile: { name: "", sex: "m", age: "", height: "", weight: "" },
    plan: null,
    day: 0,
    view: "days",
    catalogSel: null,
    catalogQ: "",
    catalogTag: "all",
    settings: { theme: "system", anim: true },
    wiz: { step: 0, draft: { goal: null, days_per_week: 3, equipment: "full_gym", title: "" }, busy: false },
    build: null,
    buildDay: 0,
    pick: { q: "", muscle: "all" },
    exedit: null,
    nutrition: { log: [], targets: null, meal: "Завтрак", q: "", tab: "search" },
    guideTab: "ios",
    workout: null,
    screen: "home",
  };

  /* ================= DOM ================= */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const dom = {
    screens: {
      home: $("#screen-home"), catalog: $("#screen-catalog"), stats: $("#screen-stats"),
      profile: $("#screen-profile"), plan: $("#screen-plan"), build: $("#screen-build"),
      workout: $("#screen-workout"), nutrition: $("#screen-nutrition"),
    },
    tabbar: $("#tabbar"),
    homeGreeting: $("#home-greeting"), homeHero: $("#home-hero"), homeMetrics: $("#home-metrics"),
    plansList: $("#plans-list"), plansCount: $("#plans-count"), plansSection: $("#plans-section"),
    homeEmpty: $("#home-empty"),
    catalogScroll: $("#catalog-scroll"), catalogAbTitle: $("#catalog-ab-title"), catalogBack: $("#btn-catalog-back"),
    statsScroll: $("#stats-scroll"), statTotal: $("#stat-total"), statStreak: $("#stat-streak"),
    statsPrs: $("#stats-prs"),
    statsHistory: $("#stats-history"), statsEmpty: $("#stats-empty"),
    profileAvatar: $("#profile-avatar"), profileName: $("#profile-name"), profileSub: $("#profile-sub"),
    profileAge: $("#profile-age"), profileHeight: $("#profile-height"), profileWeight: $("#profile-weight"),
    profileBmi: $("#profile-bmi"), profileBmiNote: $("#profile-bmi-note"),
    planAbTitle: $("#plan-ab-title"), planHero: $("#plan-hero"), dayTabs: $("#day-tabs"),
    waveTabs: $("#wave-tabs"), planScroll: $("#plan-scroll"), planViewToggle: $("#plan-view-toggle"),
    workoutAbTitle: $("#workout-ab-title"), workoutSub: $("#workout-sub"),
    workoutTimer: $("#workout-timer"), workoutScroll: $("#workout-scroll"),
    buildTitle: $("#build-title"), buildInpTitle: $("#inp-build-title"),
    buildDayTabs: $("#build-day-tabs"), buildScroll: $("#build-scroll"),
    pickOverlay: $("#pick-overlay"), sheetPick: $("#sheet-pick"),
    pickSearch: $("#inp-pick-search"), pickFilters: $("#pick-muscle-filters"), pickList: $("#pick-list"),
    wizOverlay: $("#wiz-overlay"), sheetWizard: $("#sheet-wizard"), wizBody: $("#wizard-body"),
    wizNext: $("#wiz-next"), wizCancel: $("#wiz-cancel"),
    infoOverlay: $("#info-overlay"), sheetEx: $("#sheet-exercise"), exBody: $("#exercise-body"),
    guideOverlay: $("#guide-overlay"), sheetGuide: $("#sheet-guide"), guideTabs: $("#guide-tabs"), guideBody: $("#guide-body"),
    alertWrap: $("#alert-wrap"), alertIcon: $("#alert-icon"), alertTitle: $("#alert-title"),
    alertMsg: $("#alert-msg"), alertActions: $("#alert-actions"),
    hud: $("#hud"), hudText: $("#hud-text"),
  };

  /* ================= Утилиты ================= */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const svg = (id, cls = "ic") => `<svg class="${cls}"><use href="#${id}"/></svg>`;
  const tile = (iconId, color, sm) =>
    `<div class="tile${sm ? " sm" : ""}" style="background:${color}">${svg(iconId)}</div>`;

  const fmtRest = (sec) => {
    if (!sec) return "—";
    const m = Math.floor(sec / 60), s = Math.round(sec % 60);
    return m ? (s ? `${m}:${String(s).padStart(2, "0")}` : `${m} мин`) : `${s} с`;
  };
  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  };
  const dayWord = (n) => plural(n, "день", "дня", "дней");
  const exWord = (n) => plural(n, "упражнение", "упражнения", "упражнений");
  const setWord = (n) => plural(n, "подход", "подхода", "подходов");
  const fmtDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  };
  const fmtShortDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("ru-RU", { weekday: "short", day: "numeric", month: "short" });
  };
  const num = (v) => {
    const n = parseFloat(String(v).replace(",", "."));
    return isNaN(n) ? 0 : n;
  };
  const round1 = (n) => Math.round(n * 10) / 10;
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  /* ================= Хранилище ================= */
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const v = JSON.parse(raw);
      return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { hud("Память браузера переполнена"); return false; }
  }
  const readPlans = () => { const a = readJSON(KEYS.plans, []); return Array.isArray(a) ? a : []; };
  const writePlans = () => writeJSON(KEYS.plans, state.plans.slice(0, 100));
  const readHistory = () => { const a = readJSON(KEYS.history, []); return Array.isArray(a) ? a : []; };
  const writeHistory = () => writeJSON(KEYS.history, state.history.slice(-400));

  function readSettings() {
    const raw = readJSON(KEYS.settings, {});
    state.settings.theme = ["light", "dark", "system"].includes(raw.theme) ? raw.theme : "system";
    state.settings.anim = true; /* анимации всегда включены */
  }
  const writeSettings = () => writeJSON(KEYS.settings, state.settings);

  function readProfile() {
    const raw = readJSON(KEYS.profile, {});
    state.profile = {
      name: typeof raw.name === "string" ? raw.name : "",
      sex: raw.sex === "f" ? "f" : "m",
      age: raw.age ?? "", height: raw.height ?? "", weight: raw.weight ?? "",
    };
  }
  const writeProfile = () => writeJSON(KEYS.profile, state.profile);

  const newId = () => GymPlanner.newId();

  /* ================= HUD / Alert / Sheet ================= */
  let hudTimer;
  function hud(text) {
    dom.hudText.textContent = text;
    dom.hud.hidden = false;
    void dom.hud.offsetHeight; /* reflow: анимация без зависимости от rAF */
    dom.hud.classList.add("open");
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => {
      dom.hud.classList.remove("open");
      setTimeout(() => { dom.hud.hidden = true; }, 300);
    }, 2400);
  }

  function showAlert({ title, message = "", actions = [{ label: "ОК" }], icon = null }) {
    return new Promise((resolve) => {
      dom.alertTitle.textContent = title;
      dom.alertMsg.textContent = message;
      dom.alertMsg.hidden = !message;
      dom.alertIcon.hidden = !icon;
      if (icon) dom.alertIcon.innerHTML = svg(icon);
      dom.alertActions.innerHTML = "";
      let settled = false;
      const done = (v) => { if (!settled) { settled = true; cleanup(); resolve(v); } };
      actions.forEach((a) => {
        const b = document.createElement("button");
        b.textContent = a.label;
        if (a.danger) b.classList.add("danger");
        b.onclick = () => done(a.value !== undefined ? a.value : a.label);
        dom.alertActions.appendChild(b);
      });
      dom.alertWrap.hidden = false;
      void dom.alertWrap.offsetHeight;
      dom.alertWrap.classList.add("open");
      const onKey = (e) => { if (e.key === "Escape") done(null); };
      const onClick = (e) => { if (e.target === dom.alertWrap) done(null); };
      function cleanup() {
        dom.alertWrap.classList.remove("open");
        setTimeout(() => { dom.alertWrap.hidden = true; }, 260);
        dom.alertWrap.removeEventListener("click", onClick);
        document.removeEventListener("keydown", onKey);
      }
      dom.alertWrap.addEventListener("click", onClick);
      document.addEventListener("keydown", onKey);
    });
  }

  function openSheet(overlay, sheet) {
    overlay.hidden = false; sheet.hidden = false;
    void sheet.offsetHeight; /* reflow: transition стартует гарантированно */
    overlay.classList.add("open"); sheet.classList.add("open");
  }
  function closeSheet(overlay, sheet) {
    overlay.classList.remove("open"); sheet.classList.remove("open");
    setTimeout(() => { overlay.hidden = true; sheet.hidden = true; }, 400);
  }

  /* ================= Тема ================= */
  function resolvedTheme() {
    const p = state.settings.theme;
    return p === "system"
      ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : p;
  }
  function applyTheme() {
    const t = resolvedTheme();
    document.documentElement.dataset.theme = t;
    document.documentElement.dataset.anim = state.settings.anim ? "on" : "off";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "dark" ? "#0B0B0C" : "#FFFFFF");
    syncSettingsUI();
  }
  function syncSettingsUI() {
    $$("[data-th]").forEach((b) => b.classList.toggle("on", b.dataset.th === state.settings.theme));
  }
  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => { if (state.settings.theme === "system") applyTheme(); };
    if (mq.addEventListener) mq.addEventListener("change", onChange); else mq.addListener(onChange);
  }

  /* ================= Миграция ================= */
  const GOAL_MIGRATE = { muscle: "power", strength: "power", weight_loss: "fitness", health: "fitness" };
  function migratePlan(p) {
    if (!p) return p;
    if (GOAL_MIGRATE[p.goal]) p.goal = GOAL_MIGRATE[p.goal];
    if (!p.kind) p.kind = p.goal === "custom" ? "custom" : "generated";
    (p.days || []).forEach((d) => (d.items || []).forEach((it) => {
      if (it.compound === undefined) {
        const ex = state.exMap.get(it.exercise_id);
        it.compound = ex ? !!ex.compound : true;
      }
    }));
    return p;
  }

  /* ================= Навигация ================= */
  const TAB_SCREENS = new Set(["home", "catalog", "stats", "profile", "nutrition"]);

  function navigate(name) {
    state.screen = name;
    Object.entries(dom.screens).forEach(([k, el]) => { if (el) el.hidden = k !== name; });
    const withTabs = TAB_SCREENS.has(name) && !(name === "catalog" && state.catalogSel);
    dom.tabbar.hidden = !withTabs;
    Object.values(dom.screens).forEach((el) => {
      if (el) el.classList.toggle("with-tabs", withTabs);
    });
    $$(".tab").forEach((t) => t.classList.toggle("on", t.dataset.tab === name));
    const sc = dom.screens[name] && dom.screens[name].querySelector(".scroll");
    if (sc) sc.scrollTop = 0;
    requestAnimationFrame(() => {
      const bar = dom.screens[name] && dom.screens[name].querySelector(".app-bar");
      if (bar) bar.classList.toggle("scrolled", false);
    });
  }

  // тень у шапки при скролле
  Object.values(dom.screens).forEach((scr) => {
    const sc = scr && scr.querySelector(".scroll");
    const bar = scr && scr.querySelector(".app-bar");
    if (sc && bar) {
      sc.addEventListener("scroll", () => bar.classList.toggle("scrolled", sc.scrollTop > 6), { passive: true });
    }
  });

  $$(".tab").forEach((t) => t.addEventListener("click", () => {
    const name = t.dataset.tab;
    if (name === "catalog") { state.catalogSel = null; renderCatalog(); }
    if (name === "stats") renderStats();
    if (name === "profile") renderProfile();
    if (name === "home") renderHome();
    if (name === "nutrition") renderNutrition();
    navigate(name);
  }));

  /* ================= ГЛАВНАЯ ================= */
  function weeklyDone() {
    const now = new Date();
    const dow = (now.getDay() + 6) % 7; // пн = 0
    const monday = new Date(now); monday.setDate(now.getDate() - dow); monday.setHours(0, 0, 0, 0);
    return state.history.filter((h) => {
      const d = new Date(h.finishedAt || h.date);
      return !isNaN(d) && d >= monday;
    }).length;
  }

  function renderHome() {
    const plans = state.plans;
    const target = plans[0] ? plans[0].days_per_week : 3;
    const done = weeklyDone();
    const pct = Math.min(100, Math.round((done / Math.max(1, target)) * 100));
    const C = 2 * Math.PI * 40;

    dom.homeGreeting.textContent = new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });

    const next = plans[0];
    dom.homeHero.innerHTML = `
      <div class="hero-info">
        <span class="hero-eyebrow">${svg("i-target")} Эта неделя</span>
        <h2 class="hero-title">${done} из ${target} ${dayWord(target)}</h2>
        <p class="hero-sub">${pct >= 100 ? "Неделя закрыта. Отличная работа." : next ? "Продолжай — осталось " + Math.max(0, target - done) : "Начни с готовой программы из каталога"}</p>
        <div class="hero-actions">
          ${next
            ? `<button class="btn btn-primary" id="hero-continue">${svg("i-play")}Тренировка</button>`
            : `<button class="btn btn-primary" id="hero-start">${svg("i-grid")}Каталог</button>`}
        </div>
      </div>
      <div class="ring-wrap">
        <svg width="92" height="92" viewBox="0 0 92 92">
          <circle class="ring-track" cx="46" cy="46" r="40" fill="none" stroke-width="7"/>
          <circle class="ring-fill" cx="46" cy="46" r="40" fill="none" stroke-width="7" stroke-linecap="round"
            stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/>
        </svg>
        <div class="ring-center"><div><b>${pct}%</b><span>план</span></div></div>
      </div>`;

    const totalVol = state.history.reduce((a, h) => a + (h.volume || 0), 0) / 1000;
    const prs = countPRs();
    dom.homeMetrics.innerHTML = `
      <div class="metric accent"><b>${state.history.length}</b><span>тренировок</span></div>
      <div class="metric"><b>${round1(totalVol)}</b><span>тонн объёма</span></div>
      <div class="metric"><b>${prs}</b><span>рекордов</span></div>`;

    dom.plansCount.textContent = plans.length ? `${plans.length}` : "";
    dom.plansSection.hidden = plans.length === 0;
    dom.homeEmpty.hidden = plans.length > 0;

    dom.plansList.innerHTML = plans.map((p, i) => {
      const g = GOAL_META[p.goal] || GOAL_META.fitness;
      const items = (p.days || []).reduce((a, d) => a + ((d.items || []).length), 0);
      const isCat = p.kind === "generated" || p.program_src;
      return `
      <button class="plan-card rise" style="--i:${i}" data-plan="${esc(p.id)}">
        ${tile(g.icon, "var(--accent)")}
        <div class="plan-main">
          <div class="plan-title">${esc(p.title)}</div>
          <div class="plan-meta">
            <span>${p.days_per_week} ${dayWord(p.days_per_week)}</span>
            <i>·</i><span>${items} ${exWord(items)}</span>
          </div>
        </div>
        ${isCat ? `<span class="plan-badge">${p.keep_scheme ? "каталог" : "план"}</span>` : ""}
        <span class="chev">${svg("i-chev-r")}</span>
      </button>`;
    }).join("");

    dom.plansList.querySelectorAll("[data-plan]").forEach((b) =>
      b.addEventListener("click", () => openPlan(b.dataset.plan)));

    const hc = $("#hero-continue");
    if (hc) hc.addEventListener("click", () => { openPlan(plans[0].id); });
    const hs = $("#hero-start");
    if (hs) hs.addEventListener("click", () => { state.catalogSel = null; renderCatalog(); navigate("catalog"); });
  }

  function countPRs() {
    const best = {};
    state.history.forEach((h) => (h.items || []).forEach((it) => {
      (it.sets || []).forEach((s) => {
        if (!s.done) return;
        const w = num(s.weight);
        if (w > (best[it.exercise_id] || 0)) best[it.exercise_id] = w;
      });
    }));
    return Object.keys(best).length;
  }

  /* ================= КАТАЛОГ ================= */
  function openCatalog() { state.catalogSel = null; renderCatalog(); navigate("catalog"); }

  const CATALOG_TAGS = [
    { id: "all", label: "Все" },
    { id: "gym", label: "Зал" },
    { id: "home", label: "Дома" },
    { id: "beginner", label: "Новичок" },
    { id: "power", label: "Силовые" },
    { id: "fitness", label: "Фитнес" },
  ];

  function catalogFiltered() {
    const q = state.catalogQ.trim().toLowerCase();
    return state.programs.filter((p) => {
      if (state.catalogTag === "gym" && p.place !== "gym") return false;
      if (state.catalogTag === "home" && p.place !== "home" && p.place !== "any") return false;
      if (state.catalogTag === "beginner" && p.level !== "beginner") return false;
      if (state.catalogTag === "power" && p.goal !== "power") return false;
      if (state.catalogTag === "fitness" && p.goal !== "fitness") return false;
      if (!q) return true;
      const hay = [p.name, p.desc, p.source, (p.tags || []).join(" ")].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function renderCatalog() {
    if (state.catalogSel) return renderCatalogDetail();
    dom.catalogAbTitle.textContent = "Каталог";
    dom.catalogBack.hidden = true;
    $("#btn-prog-add").hidden = true;

    const list = catalogFiltered();
    dom.catalogScroll.innerHTML = `
      <p class="catalog-lead">29 проверенных программ со всего интернета — добавляются в один тап, схема сохраняется как есть.</p>
      <div class="catalog-tools">
        <div class="input-card">
          <input id="inp-cat-search" maxlength="40" placeholder="Поиск программы…" autocomplete="off" value="${esc(state.catalogQ)}">
          <button class="clear" id="btn-cat-clear" aria-label="Очистить">${svg("i-x")}</button>
        </div>
        <div class="chip-row" id="cat-tags">
          ${CATALOG_TAGS.map((t) => `<button class="chip ${state.catalogTag === t.id ? "on" : ""}" data-ctag="${t.id}">${t.label}</button>`).join("")}
        </div>
      </div>
      <div class="prog-grid">${list.map((pr, i) => `
        <button class="prog-card rise" style="--i:${i}" data-prog="${esc(pr.id)}">
          <span class="prog-strip" style="background:${esc(pr.grad || "var(--accent)")}"></span>
          <div class="prog-body">
            <div class="prog-head">
              <div class="prog-icon">${svg(pr.icon)}</div>
              <span class="prog-days">${pr.days_per_week}×/нед</span>
            </div>
            <h4>${esc(pr.name)}</h4>
            <p>${esc(pr.desc)}</p>
            <div class="tag-row">${(pr.tags || []).slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
          </div>
        </button>`).join("")}</div>
      ${list.length ? "" : `<div class="empty"><div class="empty-badge">${svg("i-search")}</div><h3>Ничего не нашлось</h3><p>Попробуй другой запрос или сбрось фильтры.</p></div>`}`;

    const inp = $("#inp-cat-search");
    if (inp) {
      inp.addEventListener("input", () => { state.catalogQ = inp.value; renderCatalog(); });
      inp.addEventListener("focus", () => setTimeout(() => inp.setSelectionRange(inp.value.length, inp.value.length), 0));
    }
    const clr = $("#btn-cat-clear");
    if (clr) clr.addEventListener("click", () => { state.catalogQ = ""; renderCatalog(); });
    $$("#cat-tags [data-ctag]").forEach((b) =>
      b.addEventListener("click", () => { state.catalogTag = b.dataset.ctag; renderCatalog(); }));
    dom.catalogScroll.querySelectorAll("[data-prog]").forEach((b) =>
      b.addEventListener("click", () => { state.catalogSel = b.dataset.prog; renderCatalog(); navigate("catalog"); }));
  }

  function renderCatalogDetail() {
    const pr = state.programs.find((x) => x.id === state.catalogSel);
    if (!pr) { state.catalogSel = null; return renderCatalog(); }
    dom.catalogAbTitle.textContent = pr.name;
    dom.catalogBack.hidden = false;
    $("#btn-prog-add").hidden = false;
    const total = pr.days.reduce((a, d) => a + d.items.length, 0);

    dom.catalogScroll.innerHTML = `
      <div class="hero-card prog-hero rise">
        <div class="prog-hero-icon">${svg(pr.icon)}</div>
        <h2>${esc(pr.name)}</h2>
        <p class="hero-sub">${esc(pr.desc)}</p>
        <div class="hero-stats">
          <div class="hero-stat">${svg("i-calendar")}<b>${pr.days_per_week}</b><span>${dayWord(pr.days_per_week)}</span></div>
          <div class="hero-stat">${svg("i-layers")}<b>${total}</b><span>упр.</span></div>
          <div class="hero-stat">${svg("i-list")}<b>${pr.days.length}</b><span>дн. в цикле</span></div>
        </div>
        ${pr.source ? `<p class="prog-src">${svg("i-info")}<span>${esc(pr.source)}</span></p>` : ""}
      </div>
      ${pr.days.map((d, di) => `
        <div class="card rise" style="--i:${di};margin-top:12px">
          <div class="day-head">${esc(d.title)}</div>
          <div class="day-items">
            ${d.items.map((it) => {
              const ex = state.exMap.get(it.ex);
              const color = MUSCLE_COLOR[(ex || {}).muscle] || "#64748B";
              return `<div class="ex-item">
                ${tile("i-dumbbell", color, true)}
                <div style="min-width:0;flex:1">
                  <div class="ex-name">${esc((ex || {}).name || it.ex)}</div>
                  <div class="ex-muscle">${esc((ex || {}).muscle || "")}</div>
                </div>
                <div class="ex-scheme">${it.sets} × ${esc(it.reps)}<small>${fmtRest(it.rest_sec)}</small></div>
              </div>`;
            }).join("")}
          </div>
        </div>`).join("")}`;
  }

  function importProgram(prg) {
    const days = prg.days.map((d, i) => ({
      day_num: i + 1, title: d.title,
      items: d.items.map((it) => {
        const ex = state.exMap.get(it.ex);
        if (!ex) return null;
        return {
          exercise_id: ex.id, name: ex.name, muscle: ex.muscle,
          compound: !!ex.compound, sets: it.sets, reps: it.reps, rest_sec: it.rest_sec,
        };
      }).filter(Boolean),
    }));
    if (!days.some((d) => d.items.length)) { hud("Каталог упражнений не загружен"); return; }
    const plan = {
      id: newId(), title: prg.name, kind: "generated", goal: prg.goal,
      level: prg.level || "intermediate", equipment: prg.place === "home" ? "home" : "full_gym",
      days_per_week: prg.days_per_week, created_at: new Date().toISOString(),
      keep_scheme: true, program_src: prg.source || "", days,
    };
    state.plans = [plan, ...state.plans];
    writePlans(); renderHome();
    hud("Добавлено в мои программы");
    state.catalogSel = null;
    openPlan(plan.id);
  }

  /* ================= ПЛАН ================= */
  function openPlan(id) {
    const p = state.plans.find((x) => String(x.id) === String(id));
    if (!p) { hud("Программа не найдена"); return; }
    state.plan = p; state.day = 0; state.view = "days";
    dom.planAbTitle.textContent = p.title;
    renderPlan();
    navigate("plan");
  }

  function renderPlan() {
    const p = state.plan;
    const g = GOAL_META[p.goal] || GOAL_META.fitness;
    const eq = EQUIP_META[p.equipment] || EQUIP_META.full_gym;
    const isPower = p.goal === "power" && p.kind === "generated";

    dom.planViewToggle.hidden = !isPower;
    if (isPower) {
      dom.planViewToggle.querySelectorAll("[data-pv]").forEach((b) =>
        b.classList.toggle("on", b.dataset.pv === state.view));
    }

    const items = (p.days || []).reduce((a, d) => a + ((d.items || []).length), 0);
    const sets = (p.days || []).reduce((a, d) => a + (d.items || []).reduce((x, i) => x + (i.sets || 0), 0), 0);
    dom.planHero.innerHTML = `
      <div class="hero-card">
        <h2>${esc(p.title)}</h2>
        <p class="hero-sub">${g.label} · ${eq.label}${p.created_at ? " · с " + fmtDate(p.created_at) : ""}</p>
        <div class="hero-stats">
          <div class="hero-stat">${svg("i-calendar")}<b>${p.days_per_week}</b><span>${dayWord(p.days_per_week)}</span></div>
          <div class="hero-stat">${svg("i-layers")}<b>${items}</b><span>упр.</span></div>
          <div class="hero-stat">${svg("i-check")}<b>${sets}</b><span>подходов</span></div>
        </div>
        ${p.program_src ? `<p class="prog-src">${svg("i-info")}<span>${esc(p.program_src)}</span></p>` : ""}
      </div>
      ${p.review ? `<button class="plan-check" id="btn-plan-check">
        <span class="pc-ic">${svg("i-cpu")}</span>
        <span class="pc-main"><b>Проверка эксперта · ${p.review.score}/100</b>
          <span>${esc(p.review.grade)}${p.review.template ? " · эталон «" + esc(p.review.template.name) + "»" : ""}</span></span>
        <span class="chev">${svg("i-chev-r")}</span>
      </button>` : ""}`;
    const chk = $("#btn-plan-check");
    if (chk) chk.addEventListener("click", () => showReport(p.review));

    if (isPower && state.view === "weeks") { renderCalendar(); return; }

    dom.waveTabs.hidden = true;
    dom.dayTabs.hidden = false;
    dom.dayTabs.innerHTML = (p.days || []).map((d, i) =>
      `<button data-day="${i}" class="${i === state.day ? "on" : ""}">${i + 1}</button>`).join("");
    dom.dayTabs.querySelectorAll("[data-day]").forEach((b) =>
      b.addEventListener("click", () => {
        state.day = Number(b.dataset.day);
        dom.dayTabs.querySelectorAll("button").forEach((x, i) => x.classList.toggle("on", i === state.day));
        renderDay();
      }));
    renderDay();
  }

  function renderCalendar() {
    const p = state.plan;
    dom.dayTabs.hidden = true;
    dom.waveTabs.hidden = false;
    const cal = GymPlanner.buildCalendar(p, p.created_at || new Date().toISOString());
    const weeks = [];
    for (let w = 1; w <= GymPlanner.MESO_WEEKS; w++) weeks.push(cal.filter((s) => s.week === w));

    dom.waveTabs.innerHTML = weeks.map((wk, i) => {
      const wave = wk[0] ? wk[0].wave : GymPlanner.DELOAD;
      return `<button data-week="${i}" class="${i === 0 ? "on" : ""}">
        <b>Нед ${i + 1}</b><span>${p.keep_scheme ? "Цикл" : wave.label}</span></button>`;
    }).join("");
    dom.waveTabs.querySelectorAll("[data-week]").forEach((b) =>
      b.addEventListener("click", () => {
        dom.waveTabs.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        renderCalendarWeek(Number(b.dataset.week));
      }));
    renderCalendarWeek(0);
  }

  function renderCalendarWeek(weekIdx) {
    const p = state.plan;
    const cal = GymPlanner.buildCalendar(p, p.created_at || new Date().toISOString());
    const sessions = cal.filter((s) => s.week === weekIdx + 1);
    dom.planScroll.innerHTML = sessions.map((s, i) => `
      <div class="cal-session rise" style="--i:${i}">
        <div class="cal-session-head" style="border-left-color:${s.wave.color}">
          <div class="cal-wave-badge" style="background:${s.wave.color}">${s.wave.short}</div>
          <div class="cal-session-info">
            <b>${esc(s.title)}</b>
            <span>${fmtShortDate(s.date)} · ${s.wave.label} · ${s.wave.pct}</span>
          </div>
        </div>
        <div class="card cal-items">
          ${s.items.map((it) => `<div class="cal-item">
            <span class="cal-ex-name">${esc(it.name)}</span>
            <span class="cal-ex-scheme">${it.sets}×${esc(it.reps)} · ${fmtRest(it.rest_sec)}</span>
          </div>`).join("")}
        </div>
      </div>`).join("");
  }

  function renderDay() {
    const p = state.plan;
    const day = (p.days || [])[state.day];
    if (!day) { dom.planScroll.innerHTML = ""; return; }
    const list = (day.items || []).map((it, i) => {
      const color = MUSCLE_COLOR[it.muscle] || "#64748B";
      return `<div class="ex-item rise" style="--i:${i}" data-ex="${esc(it.exercise_id)}">
        ${tile("i-dumbbell", color, true)}
        <div style="min-width:0;flex:1">
          <div class="ex-name">${esc(it.name)}</div>
          <div class="ex-muscle">${esc(it.muscle)}</div>
        </div>
        <div class="ex-scheme">${it.sets} × ${esc(it.reps)}<small>${fmtRest(it.rest_sec)}</small></div>
      </div>`;
    }).join("");
    dom.planScroll.innerHTML = `
      <h3 class="section-label" style="margin:14px 2px 9px">${esc(day.title || `День ${state.day + 1}`)}</h3>
      <div class="card ex-list">${list || `<div class="empty"><p>Нет упражнений</p></div>`}</div>`;
    dom.planScroll.querySelectorAll("[data-ex]").forEach((el) =>
      el.addEventListener("click", () => openExercise(el.dataset.ex)));
  }

  /* ================= Sheet упражнения ================= */
  function openExercise(id) {
    const ex = state.exMap.get(id);
    const p = state.plan;
    const dayItems = ((p.days || [])[state.day] || {}).items || [];
    const sch = dayItems.find((x) => x.exercise_id === id);
    if (!ex && !sch) { hud("Нет данных"); return; }
    const info = ex || { name: sch.name, muscle: sch.muscle, equipment: "", tips: "" };
    const color = MUSCLE_COLOR[info.muscle] || "#64748B";
    const pr = bestFor(id);
    dom.exBody.innerHTML = `
      <div style="display:flex;gap:14px;align-items:flex-start;margin-bottom:10px">
        ${tile("i-dumbbell", color)}
        <div style="min-width:0">
          <h3 class="sheet-title" style="margin:0 0 4px;font-size:22px">${esc(info.name)}</h3>
          <span style="font-size:14px;color:${color};font-weight:600">${esc(info.muscle)}</span>
          ${info.equipment ? `<span style="font-size:13px;color:var(--text2)"> · ${esc(EX_EQUIP_LABEL[info.equipment] || info.equipment)}</span>` : ""}
        </div>
      </div>
      <div class="stat-hero" style="margin:0 0 12px">
        <div class="stat-big"><b>${sch ? sch.sets : "—"}</b><span>подходы</span></div>
        <div class="stat-big"><b>${sch ? esc(sch.reps) : "—"}</b><span>повторы</span></div>
        <div class="stat-big"><b>${sch && sch.rest_sec ? fmtRest(sch.rest_sec) : "—"}</b><span>отдых</span></div>
      </div>
      ${pr ? `<div class="card"><div class="row">${svg("i-trophy")}<span class="k">Личный рекорд</span><span class="v">${pr.weight > 0 ? pr.weight + " кг × " + pr.reps : pr.reps + " повт."}</span></div></div>` : ""}
      ${info.tips ? `<div class="card" style="margin-top:10px"><div class="row"><span style="color:var(--accent)">${svg("i-info")}</span><span style="font-size:14px;line-height:1.5">${esc(info.tips)}</span></div></div>` : ""}`;
    openSheet(dom.infoOverlay, dom.sheetEx);
  }

  function bestFor(exId) {
    let best = null;
    state.history.forEach((h) => (h.items || []).forEach((it) => {
      if (it.exercise_id !== exId) return;
      (it.sets || []).forEach((s) => {
        if (!s.done) return;
        const w = num(s.weight), r = num(s.reps);
        if (!best || w > best.weight || (w === best.weight && r > best.reps)) best = { weight: w, reps: r };
      });
    }));
    return best;
  }

  /* ================= ТРЕНИРОВКА ================= */
  function lastWeight(exId) {
    for (let i = state.history.length - 1; i >= 0; i--) {
      const it = (state.history[i].items || []).find((x) => x.exercise_id === exId);
      if (it) {
        const done = (it.sets || []).filter((s) => s.done && num(s.weight) > 0);
        if (done.length) return num(done[done.length - 1].weight);
      }
    }
    return 0;
  }

  function startWorkout(dayIdx) {
    const p = state.plan;
    if (!p) return;
    const di = dayIdx === undefined ? state.day : dayIdx;
    const day = (p.days || [])[di];
    if (!day || !(day.items || []).length) { hud("В этом дне нет упражнений"); return; }

    state.workout = {
      planId: p.id, planTitle: p.title, dayTitle: day.title || `День ${di + 1}`,
      startedAt: Date.now(), items: day.items.map((it) => ({
        exercise_id: it.exercise_id, name: it.name, muscle: it.muscle,
        rest_sec: it.rest_sec || 60,
        sets: Array.from({ length: it.sets || 3 }, () => ({
          weight: lastWeight(it.exercise_id) || 0,
          reps: num(String(it.reps).match(/\d+/)) || 10,
          done: false,
        })),
      })),
      restTimer: null, restLeft: 0, tick: null,
    };

    dom.workoutAbTitle.textContent = p.title;
    dom.workoutSub.textContent = state.workout.dayTitle;
    renderWorkout();
    navigate("workout");

    clearInterval(state.workout.tick);
    state.workout.tick = setInterval(tickWorkout, 1000);
    tickWorkout();
  }

  function tickWorkout() {
    const w = state.workout;
    if (!w) return;
    const el = dom.workoutTimer && dom.workoutTimer.querySelector("span");
    if (el) {
      const s = Math.floor((Date.now() - w.startedAt) / 1000);
      el.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    }
    if (w.restLeft > 0) {
      w.restLeft--;
      const bar = $("#rest-bar");
      if (bar) {
        const b = bar.querySelector("b");
        if (b) b.textContent = `${String(Math.floor(w.restLeft / 60)).padStart(2, "0")}:${String(w.restLeft % 60).padStart(2, "0")}`;
        if (w.restLeft === 0) { hud("Отдых закончен"); setTimeout(() => bar.remove(), 1200); }
      }
    }
  }

  function renderWorkout() {
    const w = state.workout;
    if (!w) return;
    dom.workoutScroll.innerHTML = w.items.map((it, ei) => {
      const color = MUSCLE_COLOR[it.muscle] || "#64748B";
      return `<div class="w-ex rise" style="--i:${ei}" data-exi="${ei}">
        <div class="w-ex-head">
          ${tile("i-dumbbell", color, true)}
          <div class="w-name">${esc(it.name)}</div>
          <div class="w-target">${it.sets.length} × ${it.sets[0] ? it.sets[0].reps : ""}</div>
        </div>
        <div class="w-sets">
          <div class="w-col-labels"><span></span><span>кг</span><span>повт</span><span></span></div>
          ${it.sets.map((s, si) => `
            <div class="w-set ${s.done ? "done" : ""}" data-set="${si}">
              <span class="w-set-num">${si + 1}</span>
              <input class="w-inp" type="number" inputmode="decimal" step="0.5" min="0" data-f="weight" value="${s.weight || ""}" placeholder="0">
              <input class="w-inp" type="number" inputmode="numeric" min="0" data-f="reps" value="${s.reps || ""}" placeholder="—">
              <button class="w-check ${s.done ? "on" : ""}" data-check="${si}" aria-label="Готово">${svg("i-check")}</button>
            </div>`).join("")}
        </div>
      </div>`;
    }).join("");

    dom.workoutScroll.querySelectorAll(".w-inp").forEach((inp) =>
      inp.addEventListener("input", () => {
        const box = inp.closest("[data-exi]"), setEl = inp.closest("[data-set]");
        const ei = Number(box.dataset.exi), si = Number(setEl.dataset.set);
        const s = state.workout.items[ei].sets[si];
        if (inp.dataset.f === "weight") s.weight = num(inp.value);
        else s.reps = num(inp.value);
      }));

    dom.workoutScroll.querySelectorAll("[data-check]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const box = btn.closest("[data-exi]"), setEl = btn.closest("[data-set]");
        const ei = Number(box.dataset.exi), si = Number(setEl.dataset.set);
        const it = state.workout.items[ei], s = it.sets[si];
        s.done = !s.done;
        setEl.classList.toggle("done", s.done);
        btn.classList.toggle("on", s.done);
        if (s.done) startRest(it.rest_sec);
      }));
  }

  function startRest(sec) {
    const w = state.workout;
    if (!w) return;
    let bar = $("#rest-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "rest-bar";
      bar.className = "rest-bar";
      bar.innerHTML = `<b>00:00</b><span>Отдых</span><button id="rest-skip">Пропустить</button>`;
      dom.workoutScroll.appendChild(bar);
      bar.querySelector("#rest-skip").addEventListener("click", () => {
        w.restLeft = 0;
        const b = bar.querySelector("b");
        if (b) b.textContent = "00:00";
        bar.remove();
      });
    }
    w.restLeft = sec;
    const b = bar.querySelector("b");
    if (b) b.textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
    bar.querySelector("span").textContent = `Отдых ${fmtRest(sec)}`;
  }

  function workoutSummary() {
    const w = state.workout;
    let volume = 0, setsDone = 0, reps = 0;
    w.items.forEach((it) => it.sets.forEach((s) => {
      if (!s.done) return;
      setsDone++;
      reps += num(s.reps);
      volume += num(s.weight) * num(s.reps);
    }));
    return { volume: Math.round(volume), setsDone, reps };
  }

  async function finishWorkout() {
    const w = state.workout;
    if (!w) return;
    const sum = workoutSummary();
    if (sum.setsDone === 0) {
      const ok = await showAlert({
        title: "Нет отмеченных подходов",
        message: "Отметь галочкой хотя бы один подход или выйди без сохранения.",
        actions: [{ label: "Отмена", value: false }, { label: "Выйти", value: true, danger: true }],
      });
      if (!ok) return;
      cancelWorkout(true);
      return;
    }
    const entry = {
      id: newId(),
      planId: w.planId, planTitle: w.planTitle, dayTitle: w.dayTitle,
      date: todayISO(), finishedAt: new Date().toISOString(),
      durationSec: Math.floor((Date.now() - w.startedAt) / 1000),
      items: w.items.map((it) => ({
        exercise_id: it.exercise_id, name: it.name, muscle: it.muscle,
        sets: it.sets.map((s) => ({ weight: num(s.weight), reps: num(s.reps), done: !!s.done })),
      })),
      volume: sum.volume, setsDone: sum.setsDone, repsTotal: sum.reps,
    };
    state.history.push(entry);
    writeHistory();
    stopWorkoutTimers();
    state.workout = null;
    renderHome();
    renderStats();
    navigate("stats");
    hud(`Тренировка сохранена · ${(sum.volume / 1000).toFixed(1)} т`);
  }

  function cancelWorkout(silent) {
    const doCancel = () => {
      stopWorkoutTimers();
      state.workout = null;
      if (state.plan) openPlan(state.plan.id); else navigate("home");
    };
    if (silent) return doCancel();
    showAlert({
      title: "Прервать тренировку?",
      message: "Отмеченные подходы не сохранятся.",
      actions: [{ label: "Продолжить", value: false }, { label: "Прервать", value: true, danger: true }],
    }).then((ok) => { if (ok) doCancel(); });
  }

  function stopWorkoutTimers() {
    const w = state.workout;
    if (w && w.tick) clearInterval(w.tick);
    const bar = $("#rest-bar");
    if (bar) bar.remove();
  }

  /* ================= ПРОГРЕСС ================= */
  function streakDays() {
    const days = new Set(state.history.map((h) => h.date));
    if (!days.size) return 0;
    let streak = 0;
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (!days.has(isoOf(d))) d.setDate(d.getDate() - 1);
    while (days.has(isoOf(d))) { streak++; d.setDate(d.getDate() - 1); }
    return streak;
  }
  function isoOf(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function renderStats() {
    const h = state.history;
    dom.statsEmpty.hidden = h.length > 0;
    dom.statTotal.textContent = h.length;
    dom.statStreak.textContent = streakDays();

    renderCalMonth();

    // Рекорды
    const best = {};
    h.forEach((x) => (x.items || []).forEach((it) => (it.sets || []).forEach((s) => {
      if (!s.done) return;
      const w = num(s.weight), r = num(s.reps);
      const cur = best[it.exercise_id];
      if (!cur || w > cur.weight || (w === cur.weight && r > cur.reps)) {
        best[it.exercise_id] = { name: it.name, muscle: it.muscle, weight: w, reps: r };
      }
    })));
    const prs = Object.values(best).filter((b) => b.weight > 0).sort((a, b) => b.weight - a.weight).slice(0, 8);
    dom.statsPrs.innerHTML = prs.length
      ? prs.map((b) => `<div class="pr-row">
          <span style="color:var(--accent)">${svg("i-trophy")}</span>
          <span class="ex-muscle">${esc(b.name)}</span>
          <b>${b.weight} кг × ${b.reps}</b>
        </div>`).join("")
      : `<div class="empty" style="padding:22px 14px"><p style="margin:0">Рекорды появятся после первых подходов с весом.</p></div>`;

    // История
    dom.statsHistory.innerHTML = h.slice().reverse().slice(0, 30).map((x) => {
      const d = new Date(x.finishedAt || x.date);
      const dayNum = isNaN(d) ? "—" : d.getDate();
      const mon = isNaN(d) ? "" : d.toLocaleDateString("ru-RU", { month: "short" }).replace(".", "");
      return `<div class="hist-item">
        <div class="hist-date"><b>${dayNum}</b><span>${mon}</span></div>
        <div class="hist-main">
          <b>${esc(x.dayTitle || x.planTitle || "Тренировка")}</b>
          <span>${x.setsDone || 0} подходов · ${Math.round((x.durationSec || 0) / 60)} мин</span>
        </div>
        <div class="hist-vol">${round1((x.volume || 0) / 1000)} т</div>
      </div>`;
    }).join("");
  }

  /* ---------- Календарь месяца: стабильность тренировок ---------- */
  let statsCalOffset = 0;

  function renderCalMonth() {
    const box = $("#cal-month");
    if (!box) return;
    const base = new Date(); base.setDate(1); base.setHours(0, 0, 0, 0);
    base.setMonth(base.getMonth() + statsCalOffset);
    const y = base.getFullYear(), m = base.getMonth();

    const counts = {};
    state.history.forEach((h) => { if (h.date) counts[h.date] = (counts[h.date] || 0) + 1; });
    const todayIso = isoOf(new Date());

    const firstDow = (new Date(y, m, 1).getDay() + 6) % 7; // пн = 0
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    let cells = "";
    for (let i = 0; i < firstDow; i++) cells += `<span class="cal-cell empty"></span>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const c = counts[iso] || 0;
      const cls = ["cal-cell", c ? "done" : "", iso === todayIso ? "today" : ""].filter(Boolean).join(" ");
      cells += `<span class="${cls}"${c ? ` title="${c} тренировк${plural(c, "а", "и", "")}"` : ""}>${d}${c ? `<i>${c}</i>` : ""}</span>`;
    }

    const label = base.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
    $("#cal-month-label").textContent = label.charAt(0).toUpperCase() + label.slice(1);
    $("#btn-cal-prev").disabled = false;
    $("#btn-cal-next").disabled = statsCalOffset >= 0;

    const streak = streakDays();
    box.innerHTML = `
      <div class="cal-weekdays">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((w) => `<span>${w}</span>`).join("")}</div>
      <div class="cal-grid">${cells}</div>
      <div class="cal-legend">
        <span><i class="on"></i>тренировка</span>
        <span><i></i>день отдыха</span>
      </div>
      ${streak > 1 ? `<div class="cal-streak-note">${svg("i-zap")} Серия: ${streak} ${dayWord(streak)} подряд — так держать!</div>` : ""}`;
  }

  $("#btn-cal-prev").addEventListener("click", () => { statsCalOffset--; renderCalMonth(); });
  $("#btn-cal-next").addEventListener("click", () => { if (statsCalOffset < 0) { statsCalOffset++; renderCalMonth(); } });

  /* ================= ПРОФИЛЬ ================= */
  function renderProfile() {
    const p = state.profile;
    dom.profileName.value = p.name || "";
    dom.profileAge.value = p.age ?? "";
    dom.profileHeight.value = p.height ?? "";
    dom.profileWeight.value = p.weight ?? "";
    dom.profileAvatar.textContent = (p.name || "G").trim().charAt(0).toUpperCase() || "G";
    dom.profileSub.textContent = [
      p.sex === "f" ? "жен." : "муж.",
      p.age ? p.age + " лет" : "", p.height ? p.height + " см" : "", p.weight ? p.weight + " кг" : "",
    ].filter(Boolean).join(" · ") || "Данные хранятся только на устройстве";
    $$("[data-sex]").forEach((b) => b.classList.toggle("on", b.dataset.sex === (p.sex || "m")));
    updateBmi();
    syncSettingsUI();
  }

  function updateBmi() {
    const h = num(state.profile.height), w = num(state.profile.weight);
    if (h > 60 && w > 20) {
      const bmi = w / Math.pow(h / 100, 2);
      dom.profileBmi.textContent = round1(bmi);
      dom.profileBmiNote.textContent =
        bmi < 18.5 ? "недостаток" : bmi < 25 ? "норма" : bmi < 30 ? "избыток" : "ожирение";
    } else {
      dom.profileBmi.textContent = "—";
      dom.profileBmiNote.textContent = "";
    }
  }

  function bindProfile() {
    const save = () => { writeProfile(); renderProfile(); };
    $$("[data-sex]").forEach((b) => b.addEventListener("click", () => {
      state.profile.sex = b.dataset.sex === "f" ? "f" : "m";
      writeProfile();
      renderProfile();
    }));
    dom.profileName.addEventListener("input", () => {
      state.profile.name = dom.profileName.value.slice(0, 24);
      dom.profileAvatar.textContent = (state.profile.name || "G").trim().charAt(0).toUpperCase() || "G";
      writeProfile();
    });
    dom.profileName.addEventListener("blur", save);
    [["age", dom.profileAge], ["height", dom.profileHeight], ["weight", dom.profileWeight]].forEach(([k, el]) => {
      el.addEventListener("input", () => {
        state.profile[k] = el.value === "" ? "" : num(el.value);
        updateBmi();
        writeProfile();
      });
      el.addEventListener("blur", save);
    });
  }

  /* ================= МАСТЕР ================= */
  const wizLastStep = () => (state.wiz.draft.goal === "custom" ? 1 : 3);

  function openWizard() {
    state.wiz = { step: 0, draft: { goal: null, days_per_week: 3, equipment: "full_gym", title: "" }, busy: false };
    renderWizard();
    openSheet(dom.wizOverlay, dom.sheetWizard);
  }
  function closeWizard() { closeSheet(dom.wizOverlay, dom.sheetWizard); }

  function renderWizard() {
    const { step, draft } = state.wiz;
    const last = wizLastStep();
    for (let i = 1; i <= 4; i++) {
      const d = document.getElementById(`wiz-dot-${i}`);
      if (d) d.classList.toggle("on", i <= step + 1);
    }
    dom.wizNext.textContent = step === last ? (draft.goal === "custom" ? "Начать сборку" : "Создать план") : "Далее";
    dom.wizNext.disabled = (step === 0 && !draft.goal) || state.wiz.busy;

    const titles = draft.goal === "custom"
      ? ["Тип программы", "Сколько дней"]
      : ["Тип программы", "Сколько дней", "Где тренируешься", "Название"];
    let inner = `<div class="title-row">${step > 0 ? `<button class="step-back" aria-label="Назад">${svg("i-chev-l")}</button>` : ""}<h3 class="sheet-title">${titles[step]}</h3></div>`;

    if (step === 0) {
      inner += `<div class="field-label">Что будешь делать</div><div class="card">` +
        Object.entries(GOAL_META).map(([k, v]) => `
          <button class="option ${draft.goal === k ? "sel" : ""}" data-goal="${k}">
            ${tile(v.icon, "var(--accent)")}
            <div class="opt-text"><b>${v.label}</b><span>${v.desc}</span></div>
            <div class="opt-check">${svg("i-check")}</div>
          </button>`).join("") + `</div>`;
    } else if (step === 1) {
      inner += `<div class="field-label">Тренировок в неделю</div>
        <div class="segmented static" id="seg-days">
          ${[2, 3, 4, 5, 6].map((n) => `<button data-days="${n}" class="${draft.days_per_week === n ? "on" : ""}">${n}</button>`).join("")}
        </div>
        <div class="card"><div class="row"><span style="color:var(--accent)">${svg("i-info")}</span><span style="font-size:13.5px;line-height:1.45;color:var(--text2)">${DAYS_HINT[draft.days_per_week] || ""}</span></div></div>`;
    } else if (step === 2) {
      inner += `<div class="field-label">Где тренируешься</div><div class="card">` +
        Object.entries(EQUIP_META).map(([k, v]) => `
          <button class="option ${draft.equipment === k ? "sel" : ""}" data-equip="${k}">
            ${tile(v.icon, "var(--accent)")}
            <div class="opt-text"><b>${v.label}</b><span>${v.desc}</span></div>
            <div class="opt-check">${svg("i-check")}</div>
          </button>`).join("") + `</div>`;
    } else {
      const g = GOAL_META[draft.goal] || GOAL_META.fitness;
      inner += `
        <div class="field-label">Название программы</div>
        <div class="input-card">
          <input id="inp-title" maxlength="60" placeholder="${esc(suggestTitle())}" value="${esc(draft.title)}" autocomplete="off">
          <button class="clear" id="btn-clear-title" aria-label="Очистить">${svg("i-x")}</button>
        </div>
        <div class="field-label">Итог</div>
        <div class="card">
          <div class="row">${svg(g.icon)}<span class="k">Тип</span><span class="v">${g.label}</span></div>
          <div class="row">${svg("i-calendar")}<span class="k">Частота</span><span class="v">${draft.days_per_week} ${dayWord(draft.days_per_week)}</span></div>
          <div class="row">${svg((EQUIP_META[draft.equipment] || {}).icon || "i-building")}<span class="k">Место</span><span class="v">${(EQUIP_META[draft.equipment] || {}).label || ""}</span></div>
        </div>`;
    }

    const wrap = document.createElement("div");
    wrap.className = "step-anim";
    wrap.innerHTML = inner;
    dom.wizBody.innerHTML = "";
    dom.wizBody.appendChild(wrap);
    bindWizard(wrap);
  }

  function suggestTitle() {
    const d = state.wiz.draft;
    const g = GOAL_META[d.goal];
    return `${g ? g.label : "Программа"} · ${d.days_per_week} ${dayWord(d.days_per_week)}`;
  }

  function bindWizard(wrap) {
    wrap.querySelectorAll("[data-goal]").forEach((b) => b.addEventListener("click", () => {
      state.wiz.draft.goal = b.dataset.goal;
      wrap.querySelectorAll("[data-goal]").forEach((x) => x.classList.toggle("sel", x === b));
      dom.wizNext.disabled = false;
      dom.wizNext.textContent = state.wiz.step === wizLastStep()
        ? (b.dataset.goal === "custom" ? "Начать сборку" : "Создать план") : "Далее";
    }));
    wrap.querySelectorAll("[data-days]").forEach((b) => b.addEventListener("click", () => {
      state.wiz.draft.days_per_week = Number(b.dataset.days);
      renderWizard();
    }));
    wrap.querySelectorAll("[data-equip]").forEach((b) => b.addEventListener("click", () => {
      state.wiz.draft.equipment = b.dataset.equip;
      wrap.querySelectorAll("[data-equip]").forEach((x) => x.classList.toggle("sel", x === b));
      dom.wizNext.disabled = false;
    }));
    const inp = wrap.querySelector("#inp-title");
    if (inp) {
      inp.addEventListener("input", () => { state.wiz.draft.title = inp.value; });
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") submitWizard(); });
      setTimeout(() => inp.focus({ preventScroll: true }), 400);
      wrap.querySelector("#btn-clear-title").addEventListener("click", () => {
        inp.value = ""; state.wiz.draft.title = ""; inp.focus();
      });
    }
  }

  function submitWizard() {
    const d = state.wiz.draft;
    if (!d.goal) return;
    if (d.goal === "custom") {
      closeWizard();
      openBuilder(null, d.days_per_week);
      return;
    }
    if (!state.exercises.length) { hud("Каталог упражнений не загружен"); return; }
    state.wiz.busy = true;
    dom.wizNext.disabled = true;
    dom.wizNext.textContent = "Собираю…";

    setTimeout(() => {
      try {
        const gen = GymCoach.generate(state.exercises, {
          goal: d.goal, level: "intermediate", days_per_week: d.days_per_week,
          equipment: d.equipment, seed: Math.floor(Math.random() * 1e9),
        });
        const built = gen.plan;
        if (!built.days.some((x) => x.items.length)) { hud("Под этот инвентарь упражнений не нашлось"); return; }
        const plan = Object.assign(
          { id: newId(), title: (d.title || "").trim() || suggestTitle(), created_at: new Date().toISOString() },
          built);
        plan.review = gen.report;
        state.plans = [plan, ...state.plans];
        writePlans(); renderHome(); closeWizard(); openPlan(plan.id);
        hud(gen.template ? `Собрано по эталону «${gen.template.name}»` : "Программа готова");
        if (gen.report) showReport(gen.report);
      } catch (e) {
        showAlert({ title: "Ошибка", message: String((e && e.message) || e), actions: [{ label: "Закрыть" }] });
      } finally {
        state.wiz.busy = false;
        dom.wizNext.textContent = "Создать план";
        dom.wizNext.disabled = false;
      }
    }, 380);
  }

  /* ================= КОНСТРУКТОР ================= */
  function openBuilder(plan, nDays) {
    state.build = plan ? JSON.parse(JSON.stringify(plan)) : GymPlanner.emptyPlan(null, nDays || 1);
    state.buildDay = 0;
    dom.buildInpTitle.value = state.build.title || "";
    dom.buildTitle.textContent = state.build.title || "Своя программа";
    renderBuilder();
    navigate("build");
  }

  function renderBuilder() {
    const b = state.build;
    if (!b) return;
    dom.buildDayTabs.innerHTML = (b.days || []).map((d, i) =>
      `<button data-bd="${i}" class="${i === state.buildDay ? "on" : ""}">
        <b>${i + 1}</b><span>${esc(d.title || "День " + (i + 1))}</span>
      </button>`).join("");
    dom.buildDayTabs.querySelectorAll("[data-bd]").forEach((btn) =>
      btn.addEventListener("click", () => { state.buildDay = Number(btn.dataset.bd); renderBuilder(); }));
    renderBuildDay();
  }

  function renderBuildDay() {
    const b = state.build;
    const day = (b.days || [])[state.buildDay];
    if (!day) { dom.buildScroll.innerHTML = ""; return; }

    // Сводка по программе
    const days = b.days || [];
    const totalEx = days.reduce((a, d) => a + (d.items || []).length, 0);
    const totalSets = days.reduce((a, d) => a + (d.items || []).reduce((s2, it) => s2 + (it.sets || 0), 0), 0);
    const summary = `<div class="build-summary">
      <span class="tag">${svg("i-calendar")}${days.length} ${dayWord(days.length)}</span>
      <span class="tag">${svg("i-dumbbell")}${totalEx} ${exWord(totalEx)}</span>
      <span class="tag">${svg("i-check")}${totalSets} ${setWord(totalSets)} / нед</span>
    </div>`;

    const items = (day.items || []).map((it, i) => {
      const color = MUSCLE_COLOR[it.muscle] || "#64748B";
      return `<div class="build-row rise" style="--i:${i}" data-bi="${i}">
        <div class="build-row-head">
          ${tile("i-dumbbell", color, true)}
          <div class="build-row-info">
            <div class="ex-name">${esc(it.name)}</div>
            <div class="ex-muscle">${esc(it.muscle)}</div>
          </div>
          <div class="row-move">
            <button data-move="up" data-mi="${i}" aria-label="Выше">${svg("i-up")}</button>
            <button data-move="down" data-mi="${i}" aria-label="Ниже">${svg("i-down")}</button>
            <button data-copy-ex="${i}" aria-label="Дублировать">${svg("i-copy")}</button>
          </div>
        </div>
        <div class="build-row-controls">
          <div class="b-stepper">
            <button class="b-step" data-bact="dec" data-bi="${i}" data-bf="sets">${svg("i-minus")}</button>
            <input class="b-inp" type="number" min="1" max="20" value="${it.sets}" data-bi="${i}" data-bf="sets">
            <button class="b-step" data-bact="inc" data-bi="${i}" data-bf="sets">${svg("i-plus")}</button>
          </div>
          <input class="b-inp b-reps" type="text" value="${esc(it.reps)}" placeholder="10–12" data-bi="${i}" data-bf="reps">
          <div class="b-stepper">
            <button class="b-step" data-bact="dec" data-bi="${i}" data-bf="rest_sec">${svg("i-minus")}</button>
            <input class="b-inp" type="number" min="10" max="600" step="15" value="${it.rest_sec}" data-bi="${i}" data-bf="rest_sec">
            <button class="b-step" data-bact="inc" data-bi="${i}" data-bf="rest_sec">${svg("i-plus")}</button>
          </div>
          <button class="b-del" data-bi="${i}" aria-label="Удалить">${svg("i-x")}</button>
        </div>
      </div>`;
    }).join("");

    dom.buildScroll.innerHTML = `
      ${summary}
      <input class="day-title-inp" id="inp-day-title" maxlength="60" placeholder="Название дня (например: Грудь и трицепс)" value="${esc(day.title || "")}">
      <h3 class="section-label" style="margin:4px 2px 9px">День ${state.buildDay + 1} · ${(day.items || []).length} ${exWord((day.items || []).length)}</h3>
      <div class="build-list">${items || `<div class="card empty" style="padding:30px 14px"><p style="margin:0">Нажми «Добавить упражнение»</p></div>`}</div>`;

    const titleInp = $("#inp-day-title");
    titleInp.addEventListener("input", () => { day.title = titleInp.value; });
    titleInp.addEventListener("blur", () => renderBuilder());

    dom.buildScroll.querySelectorAll("[data-bact]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.bi), field = btn.dataset.bf;
        const step = btn.dataset.bact === "inc" ? 1 : -1;
        const it = state.build.days[state.buildDay].items[idx];
        if (!it) return;
        if (field === "sets") it.sets = Math.max(1, Math.min(20, it.sets + step));
        if (field === "rest_sec") it.rest_sec = Math.max(10, Math.min(600, it.rest_sec + step * 15));
        renderBuildDay();
      }));

    dom.buildScroll.querySelectorAll(".b-inp").forEach((inp) =>
      inp.addEventListener("change", () => {
        const idx = Number(inp.dataset.bi), field = inp.dataset.bf;
        const it = state.build.days[state.buildDay].items[idx];
        if (!it) return;
        if (field === "sets") it.sets = Math.max(1, Math.min(20, Number(inp.value) || 3));
        if (field === "reps") it.reps = inp.value.trim() || "10–12";
        if (field === "rest_sec") it.rest_sec = Math.max(10, Math.min(600, Number(inp.value) || 60));
        renderBuildDay();
      }));

    dom.buildScroll.querySelectorAll(".b-del").forEach((btn) =>
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.bi);
        const day2 = state.build.days[state.buildDay];
        if (day2 && day2.items) { day2.items.splice(idx, 1); renderBuildDay(); }
      }));

    dom.buildScroll.querySelectorAll("[data-move]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.mi);
        const arr = state.build.days[state.buildDay].items;
        const to = btn.dataset.move === "up" ? idx - 1 : idx + 1;
        if (to < 0 || to >= arr.length) return;
        const tmp = arr[idx]; arr[idx] = arr[to]; arr[to] = tmp;
        renderBuildDay();
      }));

    dom.buildScroll.querySelectorAll("[data-copy-ex]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.copyEx);
        const arr = state.build.days[state.buildDay].items;
        const copy = JSON.parse(JSON.stringify(arr[idx]));
        arr.splice(idx + 1, 0, copy);
        renderBuildDay();
      }));
  }

  /* ================= ПАЛИТРА ================= */
  function openPicker() {
    state.pick = { q: "", muscle: "all" };
    dom.pickSearch.value = "";
    renderPicker();
    openSheet(dom.pickOverlay, dom.sheetPick);
  }

  function renderPicker() {
    const muscles = ["all", ...Object.keys(MUSCLE_COLOR)];
    dom.pickFilters.innerHTML = muscles.map((m) =>
      `<button class="chip ${state.pick.muscle === m ? "on" : ""}" data-mf="${esc(m)}">${m === "all" ? "Все" : esc(m)}</button>`).join("");
    dom.pickFilters.querySelectorAll("[data-mf]").forEach((b) =>
      b.addEventListener("click", () => { state.pick.muscle = b.dataset.mf; renderPicker(); }));

    let list = state.exercises;
    if (state.pick.muscle !== "all") list = list.filter((e) => e.muscle === state.pick.muscle);
    if (state.pick.q) {
      const q = state.pick.q.toLowerCase();
      list = list.filter((e) => e.name.toLowerCase().includes(q) || e.muscle.toLowerCase().includes(q));
    }

    /* умная палитра: сначала то, что уже тренировал и что есть в этой программе */
    const dayItems = ((state.build.days[state.buildDay] || {}).items || []);
    const used = new Set(dayItems.map((x) => x.exercise_id));
    const inProgram = new Set((state.build.days || []).flatMap((d) => (d.items || []).map((x) => x.exercise_id)));
    const trained = new Set();
    state.history.forEach((h) => (h.items || []).forEach((it) => trained.add(it.exercise_id)));
    const score = (e) =>
      (used.has(e.id) ? -100 : 0) +
      (state.pick.muscle !== "all" && e.muscle === state.pick.muscle ? -50 : 0) +
      (trained.has(e.id) ? -20 : 0) +
      (inProgram.has(e.id) ? -10 : 0) +
      (e.custom ? -30 : 0);
    list = list.slice().sort((a, b) => score(a) - score(b));

    dom.pickList.innerHTML = list.slice(0, 90).map((ex, i) => {
      const color = MUSCLE_COLOR[ex.muscle] || "#64748B";
      const added = used.has(ex.id);
      return `<div class="pick-row rise" style="--i:${i};opacity:${added ? .45 : 1}" data-pe="${esc(ex.id)}">
        ${tile("i-dumbbell", color, true)}
        <div class="pick-info"><div class="ex-name">${esc(ex.name)}${ex.custom ? `<span class="custom-badge">моё</span>` : ""}</div><div class="ex-muscle">${esc(ex.muscle)}</div></div>
        <button class="pick-add">${svg(added ? "i-check" : "i-plus")}</button>
      </div>`;
    }).join("");
    if (!list.length) dom.pickList.innerHTML = `<div class="empty" style="padding:40px 0"><p>Ничего не найдено</p></div>`;

    dom.pickList.querySelectorAll("[data-pe]").forEach((el) =>
      el.addEventListener("click", () => {
        const ex = state.exMap.get(el.dataset.pe);
        if (!ex) return;
        const day = state.build.days[state.buildDay];
        if (day.items.some((it) => it.exercise_id === ex.id)) { hud("Уже в этом дне"); return; }
        day.items.push(GymPlanner.fromCatalog(ex));
        renderBuildDay();
        renderPicker();
      }));
  }

  /* ================= Свои упражнения ================= */
  const readCustomEx = () => {
    const a = readJSON(KEYS.customEx, []);
    return Array.isArray(a) ? a : [];
  };
  const writeCustomEx = () => writeJSON(KEYS.customEx, state.customEx.slice(0, 200));

  function rebuildCatalog() {
    state.exercises = state.customEx.concat(state.baseExercises || []);
    state.exMap = new Map(state.exercises.map((e) => [String(e.id), e]));
  }

  const EXEDIT_OVERLAY = $("#exedit-overlay"), EXEDIT_SHEET = $("#sheet-exedit"), exeditBody = $("#exedit-body");
  const MYEX_OVERLAY = $("#myex-overlay"), MYEX_SHEET = $("#sheet-myex"), myexBody = $("#myex-body");

  function openExEditor(id) {
    const ex = id ? state.exMap.get(id) : null;
    state.exedit = {
      id: ex ? ex.id : null,
      name: ex ? ex.name : "",
      muscle: ex ? ex.muscle : "Грудь",
      movement: ex ? (ex.movement || "") : "",
      equipment: ex ? ex.equipment : "full_gym",
      compound: ex ? !!ex.compound : true,
      tips: ex ? (ex.tips || "") : "",
    };
    renderExEditor();
    openSheet(EXEDIT_OVERLAY, EXEDIT_SHEET);
  }

  function renderExEditor() {
    const f = state.exedit;
    const isCustom = !!state.customEx.find((e) => e.id === f.id);
    exeditBody.innerHTML = `
      <div class="step-anim">
        <h3 class="sheet-title">${isCustom ? "Изменить упражнение" : "Своё упражнение"}</h3>
        <div class="exedit-grid">
          <label class="exedit-field full"><span>Название</span>
            <input id="ee-name" maxlength="60" placeholder="Например: Жим гантелей под углом" value="${esc(f.name)}"></label>
          <label class="exedit-field"><span>Группа мышц</span>
            <select id="ee-muscle">
              ${Object.keys(MUSCLE_COLOR).map((m) => `<option ${f.muscle === m ? "selected" : ""}>${m}</option>`).join("")}
            </select></label>
          <label class="exedit-field"><span>Паттерн движения</span>
            <input id="ee-movement" maxlength="30" placeholder="Жим / Тяга / Присед…" value="${esc(f.movement)}"></label>
          <label class="exedit-field"><span>Инвентарь</span>
            <select id="ee-equipment">
              ${Object.keys(EX_EQUIP_LABEL).map((k) => `<option value="${k}" ${f.equipment === k ? "selected" : ""}>${EX_EQUIP_LABEL[k]}</option>`).join("")}
            </select></label>
          <label class="exedit-field"><span>Тип</span>
            <select id="ee-compound">
              <option value="1" ${f.compound ? "selected" : ""}>Базовое (многосуставное)</option>
              <option value="0" ${!f.compound ? "selected" : ""}>Изолирующее</option>
            </select></label>
          <label class="exedit-field full"><span>Подсказка по технике (необязательно)</span>
            <input id="ee-tips" maxlength="140" placeholder="Короткая подсказка, которая появится в карточке" value="${esc(f.tips)}"></label>
        </div>
        ${isCustom ? "" : `<div class="guide-note">${svg("i-info")}<span>Каталожное упражнение — при сохранении будет создан твой вариант с этим названием. Оригинал не изменится.</span></div>`}
      </div>`;
    $("#ee-name").focus({ preventScroll: true });
  }

  function saveExEditor() {
    const f = state.exedit;
    const name = ($("#ee-name").value || "").trim();
    if (!name) { hud("Введи название упражнения"); return; }
    const ex = {
      id: f.id && state.exMap.get(f.id) && String(f.id).indexOf("custom_") !== 0 && !state.customEx.find((e) => e.id === f.id)
        ? "custom_" + newId()
        : (f.id && String(f.id).indexOf("custom_") === 0 ? f.id : "custom_" + newId()),
      name: name.slice(0, 60),
      muscle: $("#ee-muscle").value,
      movement: ($("#ee-movement").value || "").trim() || $("#ee-muscle").value,
      equipment: $("#ee-equipment").value,
      compound: $("#ee-compound").value === "1",
      tips: ($("#ee-tips").value || "").trim().slice(0, 140),
      custom: true,
    };
    const idx = state.customEx.findIndex((e) => e.id === ex.id);
    if (idx >= 0) state.customEx[idx] = ex; else state.customEx.push(ex);
    writeCustomEx();
    rebuildCatalog();
    closeSheet(EXEDIT_OVERLAY, EXEDIT_SHEET);
    hud(idx >= 0 ? "Упражнение обновлено" : "Упражнение добавлено");
    renderMyEx();
    if (state.build) { renderBuildDay(); renderPicker(); }
    syncMyExCount();
  }

  function syncMyExCount() {
    const el = $("#myex-count");
    if (el) el.textContent = state.customEx.length ? String(state.customEx.length) : "";
  }

  function renderMyEx() {
    const list = state.customEx.slice().sort((a, b) => a.name.localeCompare(b.name, "ru"));
    myexBody.innerHTML = list.length ? `
      <div class="step-anim">
        <h3 class="sheet-title">Мои упражнения</h3>
        ${list.map((ex) => `
          <div class="myex-row">
            ${tile("i-dumbbell", MUSCLE_COLOR[ex.muscle] || "var(--accent)", true)}
            <div class="mx-info"><b>${esc(ex.name)}</b><span>${esc(ex.muscle)} · ${esc(EX_EQUIP_LABEL[ex.equipment] || "")}</span></div>
            <button class="myex-edit" data-mx-edit="${esc(ex.id)}" aria-label="Изменить">${svg("i-pencil")}</button>
            <button class="myex-del" data-mx-del="${esc(ex.id)}" aria-label="Удалить">${svg("i-trash")}</button>
          </div>`).join("")}
      </div>`
      : `<div class="empty step-anim">
          <div class="empty-badge">${svg("i-dumbbell")}</div>
          <h3>Своих упражнений пока нет</h3>
          <p>Добавь упражнение — и оно появится в палитре при составлении программ.</p>
          <button class="btn btn-primary" id="btn-myex-first">${svg("i-plus")}Создать</button>
        </div>`;
    const first = $("#btn-myex-first");
    if (first) first.addEventListener("click", () => { closeSheet(MYEX_OVERLAY, MYEX_SHEET); setTimeout(() => openExEditor(null), 220); });
    myexBody.querySelectorAll("[data-mx-edit]").forEach((b) =>
      b.addEventListener("click", () => { closeSheet(MYEX_OVERLAY, MYEX_SHEET); setTimeout(() => openExEditor(b.dataset.mxEdit), 220); }));
    myexBody.querySelectorAll("[data-mx-del]").forEach((b) =>
      b.addEventListener("click", async () => {
        const ex = state.customEx.find((e) => e.id === b.dataset.mxDel);
        if (!ex) return;
        const ok = await showAlert({
          title: "Удалить упражнение?",
          message: `«${ex.name}» исчезнет из палитры. В уже сохранённых программах оно останется.`,
          icon: "i-trash",
          actions: [{ label: "Отмена", value: false }, { label: "Удалить", value: true, danger: true }],
        });
        if (!ok) return;
        state.customEx = state.customEx.filter((e) => e.id !== ex.id);
        writeCustomEx(); rebuildCatalog(); renderMyEx(); syncMyExCount();
        hud("Удалено");
      }));
  }

  $("#btn-open-myex").addEventListener("click", () => { renderMyEx(); openSheet(MYEX_OVERLAY, MYEX_SHEET); });
  $("#btn-myex-close").addEventListener("click", () => closeSheet(MYEX_OVERLAY, MYEX_SHEET));
  MYEX_OVERLAY.addEventListener("click", () => closeSheet(MYEX_OVERLAY, MYEX_SHEET));
  $("#btn-myex-new").addEventListener("click", () => { closeSheet(MYEX_OVERLAY, MYEX_SHEET); setTimeout(() => openExEditor(null), 220); });
  $("#btn-exedit-cancel").addEventListener("click", () => closeSheet(EXEDIT_OVERLAY, EXEDIT_SHEET));
  EXEDIT_OVERLAY.addEventListener("click", () => closeSheet(EXEDIT_OVERLAY, EXEDIT_SHEET));
  $("#btn-exedit-save").addEventListener("click", saveExEditor);
  $("#btn-pick-new-ex").addEventListener("click", () => { closeSheet(dom.pickOverlay, dom.sheetPick); setTimeout(() => openExEditor(null), 220); });

  /* ================= ГАЙД ================= */
  const GUIDE = {
    ios: {
      steps: [
        "Открой сайт в <b>Safari</b> (в браузере из Telegram/VK кнопки не будет).",
        "Нажми <b>«Поделиться»</b> — квадрат со стрелкой вверх в нижней панели.",
        "Пролистай меню и выбери <b>«На экран Домой»</b>.",
        "Подтверди — GymBro появится среди приложений и откроется во весь экран.",
      ],
      note: "Работает на iOS 12.2+. Программа доступна офлайн — даже без интернета в зале.",
    },
    android: {
      steps: [
        "Открой сайт в <b>Chrome</b>.",
        "Нажми <b>⋮</b> (три точки) в правом верхнем углу.",
        "Выбери <b>«Установить приложение»</b> или «Добавить на главный экран».",
        "Подтверди — появится иконка GymBro без адресной строки.",
      ],
      note: "Если пункта «Установить» нет — обнови Chrome или используй «Добавить на главный экран».",
    },
    desktop: {
      steps: [
        "Открой сайт в <b>Chrome</b> или <b>Edge</b>.",
        "В адресной строке справа нажми иконку <b>монитора со стрелкой</b> — «Установить».",
        "Или меню <b>⋮</b> → «Готово к установке» → «Установить GymBro».",
        "Приложение откроется в отдельном окне и добавится в меню Пуск.",
      ],
      note: "На macOS в Chrome/Edge аналогично; в Safari: Файл → «Добавить в Dock».",
    },
  };

  function openGuide(plat) {
    state.guideTab = plat || state.guideTab || "ios";
    renderGuide();
    openSheet(dom.guideOverlay, dom.sheetGuide);
  }
  function closeGuide() { closeSheet(dom.guideOverlay, dom.sheetGuide); }

  function renderGuide() {
    const key = state.guideTab || "ios";
    dom.guideTabs.querySelectorAll("[data-gp]").forEach((b) => b.classList.toggle("on", b.dataset.gp === key));
    const g = GUIDE[key];
    dom.guideBody.innerHTML = `
      <div class="step-anim">
        <h3 class="sheet-title">На рабочий стол</h3>
        <ol class="guide-steps">${g.steps.map((s, i) => `<li><span class="guide-num">${i + 1}</span><div>${s}</div></li>`).join("")}</ol>
        <div class="guide-note">${svg("i-info")}<span>${g.note}</span></div>
      </div>`;
  }

  /* ================= ПОДЕЛИТЬСЯ ================= */
  function planToText(p) {
    const L = [];
    L.push(`${p.title}`);
    const g = GOAL_META[p.goal] || {};
    L.push(`${g.label || p.goal} · ${p.days_per_week} ${dayWord(p.days_per_week)} · ${(EQUIP_META[p.equipment] || {}).label || p.equipment}`);
    L.push("");
    (p.days || []).forEach((d) => {
      L.push(`День ${d.day_num}. ${d.title}`);
      (d.items || []).forEach((it) => L.push(`• ${it.name} — ${it.sets}×${it.reps}, отдых ${fmtRest(it.rest_sec)}`));
      L.push("");
    });
    return L.join("\n").trim();
  }

  async function sharePlan() {
    const p = state.plan;
    if (!p) return;
    const text = planToText(p);
    if (navigator.share) {
      try { await navigator.share({ title: p.title, text }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); hud("Скопировано"); }
    catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.cssText = "position:fixed;top:-1000px";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); hud("Скопировано"); } catch (e2) { hud("Не удалось скопировать"); }
      document.body.removeChild(ta);
    }
  }

  async function deletePlan() {
    const p = state.plan;
    if (!p) return;
    const ok = await showAlert({
      title: "Удалить программу?",
      message: `«${p.title}» будет удалена с этого устройства. История тренировок останется.`,
      icon: "i-trash",
      actions: [{ label: "Отмена", value: false }, { label: "Удалить", value: true, danger: true }],
    });
    if (!ok) return;
    state.plans = state.plans.filter((x) => x.id !== p.id);
    writePlans(); state.plan = null;
    renderHome(); navigate("home"); hud("Удалено");
  }

  /* ================= ПИТАНИЕ ================= */
  const NUTR_OVERLAY = $("#food-overlay"), NUTR_SHEET = $("#sheet-food"), foodBody = $("#food-body");
  const NTARGET_OVERLAY = $("#ntarget-overlay"), NTARGET_SHEET = $("#sheet-ntarget"), ntargetBody = $("#ntarget-body");
  const nutritionScroll = $("#nutrition-scroll");

  const readNutrition = () => {
    const raw = readJSON(KEYS.nutrition, {});
    state.nutrition.log = Array.isArray(raw.log) ? raw.log : [];
    state.nutrition.targets = raw.targets && raw.targets.kcal ? raw.targets : null;
  };
  const writeNutrition = () => writeJSON(KEYS.nutrition, {
    log: state.nutrition.log.slice(-2000),
    targets: state.nutrition.targets,
  });

  function effectiveTargets() {
    const t = state.nutrition.targets;
    if (t) return t;
    /* авто-расчёт из профиля, если нормы не заданы вручную */
    const auto = GymNutrition.calcTargets(state.profile, 2, "maintain");
    return auto || { kcal: 2200, protein: 120, fat: 70, carbs: 250 };
  }

  function dayEntries(iso) {
    return state.nutrition.log.filter((e) => e.date === iso);
  }
  function sumMacros(entries) {
    return entries.reduce((a, e) => ({
      kcal: a.kcal + e.kcal, p: a.p + e.p, f: a.f + e.f, c: a.c + e.c,
    }), { kcal: 0, p: 0, f: 0, c: 0 });
  }

  function renderNutrition() {
    const iso = todayISO();
    const entries = dayEntries(iso);
    const sum = sumMacros(entries);
    const t = effectiveTargets();
    const C = 2 * Math.PI * 54;
    const pct = Math.min(1, sum.kcal / Math.max(1, t.kcal));
    const manual = !!state.nutrition.targets;

    const macro = (label, val, target, color) => {
      const p = Math.min(100, Math.round((val / Math.max(1, target)) * 100));
      return `<div class="macro-card">
        <b>${Math.round(val)}<span style="font-size:11px;color:var(--text2)"> / ${target} г</span></b>
        <span>${label}</span>
        <div class="macro-track"><i style="width:${p}%;background:${color}"></i></div>
      </div>`;
    };

    let mealsHtml = "";
    GymNutrition.MEALS.forEach((meal) => {
      const items = entries.filter((e) => e.meal === meal);
      if (!items.length) return;
      const ms = sumMacros(items);
      mealsHtml += `
        <div class="meal-block">
          <div class="meal-head">${svg("i-utensils")}<b>${meal}</b><span>${ms.kcal} ккал · Б ${Math.round(ms.p)} Ж ${Math.round(ms.f)} У ${Math.round(ms.c)}</span></div>
          <div class="card">
            ${items.map((e) => `
              <div class="food-item">
                <div class="fi-main">
                  <b>${esc(e.name)}</b>
                  <span>${e.grams} г · Б ${e.p} Ж ${e.f} У ${e.c}</span>
                </div>
                <span class="fi-kcal">${e.kcal} ккал</span>
                <button class="food-del" data-del="${esc(e.id)}" aria-label="Удалить">${svg("i-x")}</button>
              </div>`).join("")}
          </div>
        </div>`;
    });

    /* история за 7 дней */
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      days.push(isoOf(d));
    }
    const histHtml = days.map((d) => {
      const s = sumMacros(dayEntries(d));
      const p = Math.min(100, Math.round((s.kcal / Math.max(1, t.kcal)) * 100));
      const dt = new Date(d);
      return `<div class="nutr-hist-row">
        <span class="nutr-hist-day">${dt.toLocaleDateString("ru-RU", { weekday: "short" })}</span>
        <div class="macro-track" style="flex:1"><i style="width:${p}%;background:${s.kcal > t.kcal * 1.1 ? "var(--danger)" : "var(--ok)"}"></i></div>
        <b>${s.kcal ? s.kcal : "—"}</b>
      </div>`;
    }).join("");

    nutritionScroll.innerHTML = `
      <div class="kcal-hero rise">
        <div class="kcal-ring">
          <svg width="120" height="120" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="9"/>
            <circle cx="60" cy="60" r="54" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"
              stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" style="transition:stroke-dashoffset .8s var(--ease)"/>
          </svg>
          <div style="min-width:0">
            <h2>${sum.kcal} <span style="font-size:15px;font-weight:600">/ ${t.kcal} ккал</span></h2>
            <p class="kcal-sub">${manual ? "Твои нормы" : "Авто-нормы из профиля"} · осталось ${Math.max(0, t.kcal - sum.kcal)} ккал</p>
          </div>
        </div>
      </div>
      <div class="kcal-macro-row rise" style="--i:1">
        ${macro("Белки", sum.p, t.protein, "var(--accent)")}
        ${macro("Жиры", sum.f, t.fat, "#F59E0B")}
        ${macro("Углеводы", sum.c, t.carbs, "var(--ok)")}
      </div>
      <div class="section-head"><h3 class="section-label">Сегодня</h3><span class="section-count">${entries.length} ${plural(entries.length, "запись", "записи", "записей")}</span></div>
      ${mealsHtml || `<div class="card nutr-empty-day">Пока ничего не записано.<br>Нажми «Добавить еду» — это быстро.</div>`}
      <div class="section-head"><h3 class="section-label">Неделя</h3></div>
      <div class="card" style="padding:6px 14px">${histHtml}</div>`;

    nutritionScroll.querySelectorAll("[data-del]").forEach((b) =>
      b.addEventListener("click", () => {
        state.nutrition.log = state.nutrition.log.filter((e) => e.id !== b.dataset.del);
        writeNutrition(); renderNutrition();
      }));
  }

  /* ---------- Шит добавления еды ---------- */
  function openFoodSheet() {
    state.nutrition.q = "";
    $("#inp-food-search").value = "";
    renderFoodTabs();
    renderFoodBody();
    openSheet(NUTR_OVERLAY, NUTR_SHEET);
  }

  function renderFoodTabs() {
    $$("#food-tabs [data-ft]").forEach((b) =>
      b.classList.toggle("on", b.dataset.ft === state.nutrition.tab));
    $("#food-search-wrap").hidden = state.nutrition.tab !== "search";
    $("#food-meal-chips").innerHTML = GymNutrition.MEALS.map((m) =>
      `<button class="chip ${state.nutrition.meal === m ? "on" : ""}" data-meal="${esc(m)}">${esc(m)}</button>`).join("");
    $$("#food-meal-chips [data-meal]").forEach((b) =>
      b.addEventListener("click", () => { state.nutrition.meal = b.dataset.meal; renderFoodTabs(); }));
  }

  function renderFoodBody() {
    if (state.nutrition.tab === "search") {
      const q = state.nutrition.q.toLowerCase();
      let list = GymNutrition.FOODS;
      if (q) list = list.filter((f) => f.name.toLowerCase().includes(q) || f.cat.toLowerCase().includes(q));
      foodBody.innerHTML = list.length ? list.map((f) => `
        <div class="food-row" data-food="${esc(f.id)}">
          <div class="fr-info"><b>${esc(f.name)}</b><span>${esc(f.cat)} · Б ${f.p} Ж ${f.f} У ${f.c}</span></div>
          <span class="fr-kcal">${f.k} ккал</span>
          <button class="pick-add" aria-label="Добавить">${svg("i-plus")}</button>
        </div>`).join("")
        : `<div class="empty" style="padding:40px 0"><p>Ничего не найдено — добавь своё на вкладке «Своё»</p></div>`;
      foodBody.querySelectorAll("[data-food]").forEach((el) =>
        el.addEventListener("click", () => addFood(GymNutrition.FOOD_MAP.get(el.dataset.food), 100)));
    } else {
      foodBody.innerHTML = `
        <div class="step-anim">
          <div class="field-label">Название</div>
          <div class="input-card"><input id="nf-name" maxlength="60" placeholder="Например: пельмени" autocomplete="off"></div>
          <div class="field-label">КБЖУ на 100 г</div>
          <div class="exedit-grid">
            <label class="exedit-field"><span>Ккал</span><input id="nf-k" type="number" min="0" max="999" placeholder="0"></label>
            <label class="exedit-field"><span>Белки, г</span><input id="nf-p" type="number" min="0" max="100" placeholder="0"></label>
            <label class="exedit-field"><span>Жиры, г</span><input id="nf-f" type="number" min="0" max="100" placeholder="0"></label>
            <label class="exedit-field"><span>Углеводы, г</span><input id="nf-c" type="number" min="0" max="100" placeholder="0"></label>
          </div>
          <div class="field-label">Порция</div>
          <div class="exedit-grid">
            <label class="exedit-field"><span>Вес, г</span><input id="nf-grams" type="number" min="1" max="2000" value="100"></label>
          </div>
          <button class="btn btn-primary" id="btn-nf-add" style="width:100%;margin-top:16px">${svg("i-plus")}Добавить в дневник</button>
        </div>`;
      $("#btn-nf-add").addEventListener("click", () => {
        const name = ($("#nf-name").value || "").trim();
        if (!name) { hud("Введи название"); return; }
        const grams = Math.max(1, num($("#nf-grams").value) || 100);
        addFood({
          name, cat: "Своё",
          k: num($("#nf-k").value), p: num($("#nf-p").value),
          f: num($("#nf-f").value), c: num($("#nf-c").value),
        }, grams, name);
      });
    }
  }

  function addFood(food, grams, customName) {
    if (!food) return;
    const s = GymNutrition.scale(food, grams);
    state.nutrition.log.push({
      id: newId(), date: todayISO(), meal: state.nutrition.meal,
      name: customName || food.name, grams,
      kcal: s.kcal, p: s.p, f: s.f, c: s.c,
    });
    writeNutrition();
    hud(`${food.name}: ${s.kcal} ккал · ${state.nutrition.meal.toLowerCase()}`);
    closeSheet(NUTR_OVERLAY, NUTR_SHEET);
    renderNutrition();
  }

  $("#btn-nutr-add").addEventListener("click", openFoodSheet);
  NUTR_OVERLAY.addEventListener("click", () => closeSheet(NUTR_OVERLAY, NUTR_SHEET));
  $$("#food-tabs [data-ft]").forEach((b) =>
    b.addEventListener("click", () => { state.nutrition.tab = b.dataset.ft; renderFoodTabs(); renderFoodBody(); }));
  $("#inp-food-search").addEventListener("input", () => { state.nutrition.q = $("#inp-food-search").value.trim(); renderFoodBody(); });
  $("#btn-clear-food-search").addEventListener("click", () => { $("#inp-food-search").value = ""; state.nutrition.q = ""; renderFoodBody(); });

  /* ---------- Нормы ---------- */
  function openTargetsSheet() {
    const t = effectiveTargets();
    const manual = state.nutrition.targets || {};
    const sex = state.profile.sex === "f" ? "f" : "m";
    ntargetBody._sex = sex;
    ntargetBody.innerHTML = `
      <div class="step-anim">
        <h3 class="sheet-title">Нормы КБЖУ</h3>
        <p class="catalog-lead" style="margin:0 0 12px">Формула Миффлина — Сан Жеора с поправкой на активность. Возраст, рост и вес берутся из профиля.</p>
        <div class="field-label">Пол</div>
        <div class="segmented static" id="nt-sex">
          <button data-ns="m" class="${sex === "m" ? "on" : ""}">Мужской</button>
          <button data-ns="f" class="${sex === "f" ? "on" : ""}">Женский</button>
        </div>
        <div class="field-label">Цель</div>
        <div class="segmented static" id="nt-goal">
          <button data-ng="cut" class="${(manual.goal || "maintain") === "cut" ? "on" : ""}">Сушка</button>
          <button data-ng="maintain" class="${(manual.goal || "maintain") === "maintain" ? "on" : ""}">Поддержание</button>
          <button data-ng="bulk" class="${(manual.goal || "maintain") === "bulk" ? "on" : ""}">Масса</button>
        </div>
        <div class="field-label">Активность</div>
        <div class="segmented static" id="nt-act">
          ${[1, 2, 3, 4, 5].map((n) => `<button data-na="${n}" class="${(manual.activity || 2) === n ? "on" : ""}">${n}</button>`).join("")}
        </div>
        <div class="card" id="nt-preview" style="margin-top:4px"></div>
        <div class="field-label">Или задай вручную</div>
        <div class="exedit-grid">
          <label class="exedit-field"><span>Ккал</span><input id="nt-kcal" type="number" min="800" max="6000" value="${manual.kcal || ""}" placeholder="авто"></label>
          <label class="exedit-field"><span>Белки, г</span><input id="nt-p" type="number" min="20" max="400" value="${manual.protein || ""}" placeholder="авто"></label>
          <label class="exedit-field"><span>Жиры, г</span><input id="nt-f" type="number" min="10" max="300" value="${manual.fat || ""}" placeholder="авто"></label>
          <label class="exedit-field"><span>Углеводы, г</span><input id="nt-c" type="number" min="0" max="900" value="${manual.carbs || ""}" placeholder="авто"></label>
        </div>
        <button class="btn btn-quiet danger" id="btn-nt-reset" style="width:100%;margin-top:14px">Считать автоматически</button>
      </div>`;
    const preview = () => {
      const goal = ntargetBody.querySelector("#nt-goal .on")?.dataset.ng || "maintain";
      const act = Number(ntargetBody.querySelector("#nt-act .on")?.dataset.na || 2);
      const calc = GymNutrition.calcTargets(
        Object.assign({}, state.profile, { sex: ntargetBody._sex }), act, goal) || t;
      const pctP = Math.round(calc.protein * 4 / Math.max(1, calc.kcal) * 100);
      const pctF = Math.round(calc.fat * 9 / Math.max(1, calc.kcal) * 100);
      const pctC = Math.round(calc.carbs * 4 / Math.max(1, calc.kcal) * 100);
      ntargetBody.querySelector("#nt-preview").innerHTML = `
        <div class="row">${svg("i-scale")}<span class="k">Базовый обмен</span><span class="v">${calc.bmr || "—"} ккал</span></div>
        <div class="row">${svg("i-zap")}<span class="k">С активностью</span><span class="v">${calc.tdee || "—"} ккал</span></div>
        <div class="row">${svg("i-flame")}<span class="k">Цель по калориям</span><span class="v"><b>${calc.kcal}</b> ккал</span></div>
        <div class="row">${svg("i-bowl")}<span class="k">Б / Ж / У</span><span class="v">${calc.protein} / ${calc.fat} / ${calc.carbs} г</span></div>
        <div class="row">${svg("i-info")}<span class="k" style="font-size:13px;color:var(--text2)">
          ${pctP}% белки · ${pctF}% жиры · ${pctC}% углеводы</span></div>`;
      ntargetBody._calc = calc;
    };
    preview();
    ntargetBody.querySelectorAll("#nt-sex [data-ns]").forEach((b) =>
      b.addEventListener("click", () => {
        ntargetBody.querySelectorAll("#nt-sex button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        ntargetBody._sex = b.dataset.ns;
        preview();
      }));
    ntargetBody.querySelectorAll("#nt-goal [data-ng]").forEach((b) =>
      b.addEventListener("click", () => {
        ntargetBody.querySelectorAll("#nt-goal button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on"); preview();
      }));
    ntargetBody.querySelectorAll("#nt-act [data-na]").forEach((b) =>
      b.addEventListener("click", () => {
        ntargetBody.querySelectorAll("#nt-act button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on"); preview();
      }));
    $("#btn-nt-reset").addEventListener("click", () => {
      state.nutrition.targets = null;
      writeNutrition(); closeSheet(NTARGET_OVERLAY, NTARGET_SHEET); renderNutrition();
      hud("Нормы считаются автоматически");
    });
    ntargetBody._applyManual = () => {
      const calc = ntargetBody._calc;
      state.profile.sex = ntargetBody._sex === "f" ? "f" : "m";
      writeProfile();
      state.nutrition.targets = {
        kcal: num($("#nt-kcal").value) || calc.kcal,
        protein: num($("#nt-p").value) || calc.protein,
        fat: num($("#nt-f").value) || calc.fat,
        carbs: num($("#nt-c").value) || calc.carbs,
        goal: ntargetBody.querySelector("#nt-goal .on")?.dataset.ng || "maintain",
        activity: Number(ntargetBody.querySelector("#nt-act .on")?.dataset.na || 2),
      };
    };
    openSheet(NTARGET_OVERLAY, NTARGET_SHEET);
  }
  $("#btn-nutr-targets").addEventListener("click", openTargetsSheet);
  $("#btn-ntarget-cancel").addEventListener("click", () => closeSheet(NTARGET_OVERLAY, NTARGET_SHEET));
  NTARGET_OVERLAY.addEventListener("click", () => closeSheet(NTARGET_OVERLAY, NTARGET_SHEET));
  $("#btn-ntarget-save").addEventListener("click", () => {
    if (ntargetBody._applyManual) ntargetBody._applyManual();
    writeNutrition();
    closeSheet(NTARGET_OVERLAY, NTARGET_SHEET);
    renderNutrition();
    hud("Нормы сохранены");
  });

  /* ================= ОТЧЁТ АГЕНТА-ЭКСПЕРТА ================= */
  const reportOverlay = $("#report-overlay"), reportSheet = $("#sheet-report"), reportBody = $("#report-body");
  const STATUS_META = {
    ok:   { icon: "i-check",  color: "var(--ok)",     label: "Норма" },
    warn: { icon: "i-info",   color: "#F59E0B",       label: "Внимание" },
    fail: { icon: "i-x",      color: "var(--danger)", label: "Проблема" },
  };

  function showReport(rep) {
    if (!rep || !rep.checks) return;
    const gradeColor = rep.score >= 80 ? "var(--ok)" : rep.score >= 65 ? "#F59E0B" : "var(--danger)";
    reportBody.innerHTML = `
      <div class="step-anim">
        <div class="title-row">${svg("i-cpu")}<h3 class="sheet-title" style="margin:0">Проверка программы</h3></div>
        <p class="catalog-lead" style="margin:2px 0 12px">
          Агент-эксперт сверил план с опубликованными протоколами тренировок и нормами тренировочного объёма.
          ${rep.template ? `Эталон: <b>${esc(rep.template.name)}</b> (${esc(rep.template.source)}).` : ""}
        </p>
        <div class="report-score">
          <div class="report-score-num" style="color:${gradeColor}">${rep.score}</div>
          <div>
            <b>${esc(rep.grade)}</b>
            <span>${rep.checks.filter((c) => c.status === "ok").length} из ${rep.checks.length} критериев пройдено</span>
          </div>
        </div>
        ${rep.fixed && rep.fixed.length ? `
          <div class="card" style="margin:12px 0">
            <div class="row"><span style="color:var(--accent)">${svg("i-wand")}</span>
              <span class="k" style="font-weight:600">Авто-исправления</span></div>
            ${rep.fixed.map((f) => `<div class="report-fixed">${svg("i-check")}<span>${esc(f)}</span></div>`).join("")}
          </div>` : ""}
        <div class="card report-checks">
          ${rep.checks.map((c) => {
            const m = STATUS_META[c.status] || STATUS_META.warn;
            return `<div class="report-check">
              <span class="report-check-ic" style="color:${m.color}">${svg(m.icon)}</span>
              <div class="report-check-text">
                <b>${esc(c.title)}</b>
                <span>${esc(c.detail)}</span>
              </div>
            </div>`;
          }).join("")}
        </div>
        <div class="guide-note">${svg("i-info")}<span>Проверка носит образовательный характер и не заменяет консультацию тренера или врача.</span></div>
      </div>`;
    openSheet(reportOverlay, reportSheet);
  }
  $("#btn-report-close").addEventListener("click", () => closeSheet(reportOverlay, reportSheet));
  reportOverlay.addEventListener("click", () => closeSheet(reportOverlay, reportSheet));

  /* ================= ОБРАБОТЧИКИ ================= */
  $("#btn-new-plan").addEventListener("click", openWizard);
  $("#btn-empty-new").addEventListener("click", openWizard);

  $("#btn-catalog-back").addEventListener("click", () => {
    if (state.catalogSel) { state.catalogSel = null; renderCatalog(); navigate("catalog"); }
    else navigate("home");
  });
  $("#btn-prog-add").addEventListener("click", () => {
    const pr = state.programs.find((x) => x.id === state.catalogSel);
    if (pr) importProgram(pr);
  });

  $("#btn-back-home").addEventListener("click", () => { state.plan = null; navigate("home"); });
  $("#btn-share-plan").addEventListener("click", sharePlan);
  $("#btn-delete-plan").addEventListener("click", deletePlan);
  $("#btn-edit-plan").addEventListener("click", () => { if (state.plan) openBuilder(state.plan); });
  $("#btn-start-workout").addEventListener("click", () => startWorkout());

  $("#btn-workout-cancel").addEventListener("click", () => cancelWorkout(false));
  $("#btn-workout-finish").addEventListener("click", finishWorkout);

  dom.planViewToggle.querySelectorAll("[data-pv]").forEach((b) =>
    b.addEventListener("click", () => {
      state.view = b.dataset.pv;
      dom.planViewToggle.querySelectorAll("[data-pv]").forEach((x) => x.classList.toggle("on", x === b));
      renderPlan();
    }));

  dom.buildInpTitle.addEventListener("input", () => {
    state.build.title = dom.buildInpTitle.value;
    dom.buildTitle.textContent = state.build.title || "Своя программа";
  });
  $("#btn-clear-build-title").addEventListener("click", () => {
    dom.buildInpTitle.value = ""; state.build.title = "";
    dom.buildTitle.textContent = "Своя программа";
    dom.buildInpTitle.focus();
  });
  $("#btn-build-back").addEventListener("click", () => {
    if (state.plan) openPlan(state.plan.id); else navigate("home");
  });
  $("#btn-build-save").addEventListener("click", () => {
    const b = state.build;
    if (!b) return;
    b.days_per_week = b.days.length;
    const idx = state.plans.findIndex((p) => p.id === b.id);
    if (idx >= 0) state.plans[idx] = b; else state.plans = [b, ...state.plans];
    writePlans(); renderHome();
    state.plan = b;
    openPlan(b.id);
    hud("Сохранено");
  });
  $("#btn-build-add-ex").addEventListener("click", openPicker);
  $("#btn-build-add-day").addEventListener("click", () => {
    const b = state.build;
    if (b.days.length >= 7) { hud("Максимум 7 дней"); return; }
    const n = b.days.length + 1;
    b.days.push({ day_num: n, title: "День " + n, items: [] });
    state.buildDay = b.days.length - 1;
    renderBuilder();
  });
  $("#btn-build-copy-day").addEventListener("click", () => {
    const b = state.build;
    if (b.days.length >= 7) { hud("Максимум 7 дней"); return; }
    const src = b.days[state.buildDay];
    const copy = JSON.parse(JSON.stringify(src));
    copy.day_num = b.days.length + 1;
    copy.title = src.title + " (копия)";
    b.days.push(copy);
    state.buildDay = b.days.length - 1;
    renderBuilder();
    hud("День скопирован");
  });
  $("#btn-build-del-day").addEventListener("click", async () => {
    const b = state.build;
    if (b.days.length <= 1) { hud("Нужен хотя бы один день"); return; }
    const ok = await showAlert({
      title: "Удалить день?",
      message: `«${b.days[state.buildDay].title}» и все его упражнения будут удалены.`,
      icon: "i-trash",
      actions: [{ label: "Отмена", value: false }, { label: "Удалить", value: true, danger: true }],
    });
    if (!ok) return;
    b.days.splice(state.buildDay, 1);
    b.days.forEach((d, i) => { d.day_num = i + 1; });
    state.buildDay = Math.min(state.buildDay, b.days.length - 1);
    renderBuilder();
  });

  dom.pickSearch.addEventListener("input", () => { state.pick.q = dom.pickSearch.value.trim(); renderPicker(); });
  $("#btn-clear-pick-search").addEventListener("click", () => { dom.pickSearch.value = ""; state.pick.q = ""; renderPicker(); dom.pickSearch.focus(); });
  $("#btn-pick-done").addEventListener("click", () => closeSheet(dom.pickOverlay, dom.sheetPick));
  dom.pickOverlay.addEventListener("click", () => closeSheet(dom.pickOverlay, dom.sheetPick));

  $("#btn-close-info").addEventListener("click", () => closeSheet(dom.infoOverlay, dom.sheetEx));
  dom.infoOverlay.addEventListener("click", () => closeSheet(dom.infoOverlay, dom.sheetEx));

  dom.wizNext.addEventListener("click", () => {
    const w = state.wiz;
    if (w.step === 0 && !w.draft.goal) return;
    if (w.step === wizLastStep()) return submitWizard();
    w.step++; renderWizard();
  });
  dom.wizBody.addEventListener("click", (e) => {
    if (e.target.closest(".step-back")) { state.wiz.step = Math.max(0, state.wiz.step - 1); renderWizard(); }
  });
  dom.wizCancel.addEventListener("click", closeWizard);
  dom.wizOverlay.addEventListener("click", closeWizard);

  dom.guideTabs.querySelectorAll("[data-gp]").forEach((b) =>
    b.addEventListener("click", () => { state.guideTab = b.dataset.gp; renderGuide(); }));
  $("#btn-close-guide").addEventListener("click", closeGuide);
  dom.guideOverlay.addEventListener("click", closeGuide);
  $("#btn-open-guide").addEventListener("click", () => openGuide());

  $$("[data-th]").forEach((b) => b.addEventListener("click", () => {
    state.settings.theme = b.dataset.th;
    writeSettings(); applyTheme();
  }));
  $("#btn-reset-data").addEventListener("click", async () => {
    const ok = await showAlert({
      title: "Удалить все данные?",
      message: "Программы, история тренировок и профиль будут стёрты безвозвратно.",
      icon: "i-trash",
      actions: [{ label: "Отмена", value: false }, { label: "Удалить всё", value: true, danger: true }],
    });
    if (!ok) return;
    [KEYS.plans, KEYS.history, KEYS.profile, KEYS.customEx, KEYS.nutrition].forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
    location.reload();
  });

  /* ================= ДАННЫЕ ================= */
  async function loadExercises() {
    try {
      const res = await fetch("./data/exercises.json");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      state.baseExercises = data.exercises || [];
    } catch (e) { hud("Не удалось загрузить каталог упражнений"); }
    state.customEx = readCustomEx();
    rebuildCatalog();
  }
  async function loadPrograms() {
    try {
      const res = await fetch("./data/programs.json");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      state.programs = data.programs || [];
    } catch (e) { /* не критично */ }
  }

  async function boot() {
    readSettings(); readProfile(); applyTheme();
    bindProfile();
    readNutrition();
    state.plans = readPlans().map(migratePlan);
    state.history = readHistory();
    state.customEx = readCustomEx();
    rebuildCatalog();
    renderHome();
    syncMyExCount();
    navigate("home");
    await Promise.all([loadExercises(), loadPrograms()]);
    renderHome();
  }

  boot();
})();
