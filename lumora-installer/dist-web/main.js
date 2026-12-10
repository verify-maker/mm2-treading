(() => {
  const T = window.__TAURI__;
  const isTauri = !!T;
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const STEPS = ["welcome", "install", "done", "tutorial"];
  const ICON = (p) => `<svg viewBox="0 0 24 24">${p}</svg>`;
  const SLIDES = [
    { tag: "Konto", title: "Ein Konto für alles",
      text: "Melde dich einmal an – alle Tabs in Lumora gehören automatisch zu deinem Konto.",
      icon: ICON('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>') },
    { tag: "Home", title: "Deine Startseite",
      text: "Auf Home siehst du deine Freunde und Reihen mit Spielen – schnell finden, was du spielen willst.",
      icon: ICON('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>') },
    { tag: "Spiele & Spieler", title: "Suchen und entdecken",
      text: "Öffne Spielseiten, schau dir Spielerprofile an und nutze die Suche, um alles sofort zu finden.",
      icon: ICON('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>') },
    { tag: "Freunde", title: "Freundschaftsanfragen",
      text: "Sende und beantworte Freundschaftsanfragen direkt in Lumora und bleib mit deinen Leuten verbunden.",
      icon: ICON('<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.6 3-6 7-6s7 2.4 7 6"/><path d="M19 8v6M16 11h6"/>') },
    { tag: "Garderobe", title: "Dein Look",
      text: "In der Garderobe passt du deinen Körper und deine Lumora-Looks an. Mit Vollbild wird alles noch größer.",
      icon: ICON('<path d="M12 4a2 2 0 1 1 2 2c-1.1.4-2 1-2 2v1"/><path d="M12 9L3 15a1.5 1.5 0 0 0 .9 2.7h16.2A1.5 1.5 0 0 0 21 15z"/>') },
  ];

  /* ---------- Fenster-Steuerung ---------- */
  const win = isTauri && T.window ? T.window.getCurrentWindow() : null;
  $("#btn-min").onclick = () => win && win.minimize();
  $("#btn-close").onclick = () => (win ? win.close() : null);

  /* ---------- Screens ---------- */
  const dots = $("#dots");
  dots.innerHTML = STEPS.map(() => "<i></i>").join("");
  function show(name) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.dataset.screen === name));
    const idx = STEPS.indexOf(name);
    [...dots.children].forEach((d, i) => d.classList.toggle("on", i === (idx < 0 ? 1 : idx)));
  }

  /* ---------- Fortschritt ---------- */
  const C = 339.29;
  function setProgress(p, text) {
    p = Math.max(0, Math.min(100, p));
    $("#ring-bar").style.strokeDashoffset = C * (1 - p / 100);
    $("#bar-fill").style.width = p + "%";
    $("#pct").textContent = Math.round(p);
    if (text !== undefined) $("#bytes").textContent = text;
  }
  const mb = (n) => (n / 1048576).toFixed(1) + " MB";
  function setStage(stage) {
    const wrap = document.querySelector(".ring-wrap");
    if (stage === "download") {
      wrap.classList.remove("spin");
      $("#stage-title").textContent = "Lumora wird heruntergeladen";
      $("#stage-sub").textContent = "Wir holen die neueste Version für dich.";
    } else if (stage === "install") {
      wrap.classList.add("spin");
      $("#pct").textContent = "…";
      $("#stage-title").textContent = "Lumora wird installiert";
      $("#stage-sub").textContent = "Gleich geschafft – bitte das Fenster offen lassen.";
      $("#bytes").textContent = " ";
    }
  }

  async function simulate() {
    setStage("download");
    for (let i = 0; i <= 100; i += 2) { setProgress(i, `${mb(i * 0.42 * 1048576 / 10)} von ${mb(42 * 1048576 / 10)}`); await sleep(45); }
    setStage("install");
    await sleep(2200);
  }

  async function startInstall() {
    show("install");
    $(".ring-wrap").classList.remove("spin");
    setProgress(0, " ");
    $("#stage-title").textContent = "Verbinde …";
    $("#stage-sub").textContent = "Einen Moment bitte.";
    try {
      if (isTauri) await T.core.invoke("install");
      else await simulate();
      $(".ring-wrap").classList.remove("spin");
      setProgress(100, " ");
      $("#pct").textContent = "100";
      await sleep(500);
      show("done");
    } catch (e) {
      $("#errmsg").textContent = String(e);
      show("error");
    }
  }

  if (isTauri && T.event) {
    T.event.listen("stage", (e) => setStage(e.payload));
    T.event.listen("progress", (e) => {
      const p = e.payload;
      setProgress(p.percent, `${mb(p.downloaded)} von ${mb(p.total)}`);
    });
  }

  /* ---------- Tutorial ---------- */
  let cur = 0;
  const slidesEl = $("#slides");
  slidesEl.innerHTML = SLIDES.map((s, i) => `
    <div class="slide" data-i="${i}">
      <div class="ico">${s.icon}</div>
      <div class="step-tag">${i + 1} / ${SLIDES.length} · ${s.tag}</div>
      <h2>${s.title}</h2>
      <p class="sub">${s.text}</p>
    </div>`).join("");
  function renderSlide() {
    slidesEl.querySelectorAll(".slide").forEach((el, i) => {
      el.classList.toggle("active", i === cur);
      el.classList.toggle("prev", i < cur);
    });
    $("#btn-back").style.visibility = cur === 0 ? "hidden" : "visible";
    $("#btn-next").textContent = cur === SLIDES.length - 1 ? "Fertig" : "Weiter";
  }

  async function finish() {
    if ($("#chk-launch").checked && isTauri) {
      try { await T.core.invoke("launch_app"); } catch (_) { /* App nicht gefunden – egal */ }
    }
    if (win) win.close(); else location.reload();
  }

  /* ---------- Buttons ---------- */
  $("#btn-install").onclick = startInstall;
  $("#btn-retry").onclick = startInstall;
  $("#btn-skip").onclick = finish;
  $("#btn-tour").onclick = () => { cur = 0; renderSlide(); show("tutorial"); };
  $("#btn-back").onclick = () => { if (cur > 0) { cur--; renderSlide(); } };
  $("#btn-next").onclick = () => { if (cur < SLIDES.length - 1) { cur++; renderSlide(); } else finish(); };

  /* ---------- Version anzeigen ---------- */
  show("welcome");
  renderSlide();
  if (isTauri) {
    T.core.invoke("fetch_latest").then((v) => {
      $("#ver-text").textContent = "Neueste Version " + v.version;
      $("#ver-pill").hidden = false;
    }).catch(() => {});
  } else {
    $("#ver-text").textContent = "Neueste Version 0.1.9";
    $("#ver-pill").hidden = false;
    window.__preview = { show, startInstall };
  }
})();
