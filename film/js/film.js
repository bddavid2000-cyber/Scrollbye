/* DOOMSCROLL · scroll-film
   De scroll is de camera. Zeven scènes: aarde, Sam, Noor, Daan, Mila, jouw getal, de ommekeer. */

const FILM = {
  title: "DOOMSCROLL",           // werktitel van de film: alleen hier aanpassen
  app: "Unfeed",                 // werktitel van de app
  waitlistEndpoint: ""           // bv. een Formspree-link; leeg = er wordt niets opgeslagen
};
document.querySelectorAll("[data-film]").forEach(e => (e.textContent = FILM.title));
document.querySelectorAll("[data-app]").forEach(e => (e.textContent = FILM.app));
document.title = FILM.title + " · een film over scrollen";

import { clamp, lerp, smooth, easeOut } from "./util.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = s => document.querySelector(s);

const scenes = [...document.querySelectorAll(".scene")].map(el => ({
  el, beats: [...el.querySelectorAll(".beat")].map(b => ({ el: b, from: +b.dataset.from, to: +b.dataset.to })), t: 0, visible: false
}));
const LENS = ["260vh", "300vh", "300vh", "280vh", "300vh", "220vh", "340vh"];
scenes.forEach((s, i) => s.el.style.setProperty("--len", LENS[i] || "260vh"));

/* ───────── scroll ───────── */
let lastY = scrollY, vel = 0, active = 0;
function measure() {
  const vh = innerHeight;
  scenes.forEach((s, i) => {
    const r = s.el.getBoundingClientRect();
    s.t = clamp(-r.top / Math.max(1, r.height - vh));
    s.visible = r.top < vh && r.bottom > 0;
    if (r.top <= vh * .5) active = i;
  });
  const y = scrollY; vel = lerp(vel, y - lastY, .35); lastY = y;
}
function beats() {
  scenes.forEach(s => s.beats.forEach(b => b.el.classList.toggle("on", s.visible && s.t >= b.from && s.t <= b.to)));
}

/* ───────── tekst die met de film meeloopt ───────── */
const countEl = $("#count"), clockTxt = $("#clockTxt");
const clockAt = t => (t < .36 ? "02:13" : t < .66 ? "02:41" : "03:20");

/* ───────── jouw getal (werkt ook zonder WebGL) ───────── */
const age = $("#age"), hours = $("#hours");
const fmt = (n, d = 0) => n.toLocaleString("nl-NL", { minimumFractionDigits: d, maximumFractionDigits: d });
function calc() {
  const a = +age.value, h = +hours.value;
  $("#ageOut").textContent = a; $("#hoursOut").textContent = fmt(h, 1).replace(",0", "");
  const perYear = h * 365;
  $("#oWeeks").textContent = fmt(perYear / 112, 1);          // 16 wakkere uren × 7 dagen = 112 uur per week
  $("#oEC").textContent = fmt(perYear / 28);                 // 1 EC = 28 uur
  $("#oYears").textContent = fmt(Math.max(0, 80 - a));
  $("#oLife").textContent = fmt(Math.max(0, 80 - a) * perYear / 112);
  $("#oStudy").textContent = fmt(perYear / 28 / 60, 1);      // studiejaar = 60 EC
}
[age, hours].forEach(i => i.addEventListener("input", calc)); calc();

/* ───────── wachtlijst ───────── */
$("#wl").addEventListener("submit", async e => {
  e.preventDefault();
  const mail = $("#wlMail"), msg = $("#wlMsg");
  if (!mail.checkValidity()) { msg.textContent = "Vul een geldig e-mailadres in."; mail.focus(); return; }
  if (!FILM.waitlistEndpoint) { msg.textContent = "Dank je. Dit is nog een demo: je adres is niet opgeslagen."; return; }
  try {
    const r = await fetch(FILM.waitlistEndpoint, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ email: mail.value }) });
    msg.textContent = r.ok ? "Je staat op de lijst. We mailen je als het zover is." : "Dat lukte niet. Probeer het later nog eens.";
  } catch { msg.textContent = "Dat lukte niet. Probeer het later nog eens."; }
});

/* ───────── modus kiezen ───────── */
function webglOK() { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } }
function stillsMode() {
  document.documentElement.classList.remove("gl"); document.documentElement.classList.add("rm");
  countEl.textContent = "141";
  const loop = () => { measure(); beats(); clockTxt.textContent = clockAt(scenes[1].t); requestAnimationFrame(loop); };
  loop();
}
if (reduce || !webglOK()) stillsMode();
else startFilm().catch(err => { console.warn("WebGL-film niet gestart, val terug op stilstaande beelden.", err); stillsMode(); });

async function startFilm() {
  const THREE = await import("three");
  const { GLTFLoader } = await import("../vendor/jsm/loaders/GLTFLoader.js");
  const { buildEarth } = await import("./earth.js");
  const R = await import("./rooms.js");
  document.documentElement.classList.add("gl");

  let lenis = null;
  if (window.Lenis) lenis = new window.Lenis({ lerp: .085, smoothWheel: true });

  const renderer = new THREE.WebGLRenderer({ canvas: $("#gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x05070c, 1);

  // werelden: de aarde meteen, de kamers zodra je in de buurt komt
  const earth = buildEarth(THREE);
  const worlds = { earth, sam: null, train: null, party: null, lecture: null };
  const builders = { sam: R.buildSam, train: R.buildTrain, party: R.buildParty, lecture: R.buildLecture };
  const pending = {};
  function need(name) {
    if (worlds[name] || pending[name]) return;
    pending[name] = builders[name](THREE, GLTFLoader).then(w => { worlds[name] = w; fit(w); w.update && compile(w); })
      .catch(e => console.warn("Kamer niet gebouwd:", name, e));
  }
  const compile = w => { try { renderer.compile(w.scene, w.cam); } catch {} };
  need("sam");

  function fit(w) { w.cam.aspect = innerWidth / innerHeight; w.cam.updateProjectionMatrix(); w.fit && w.fit(innerWidth / innerHeight); }
  function resize() { renderer.setSize(innerWidth, innerHeight, false); Object.values(worlds).forEach(w => w && fit(w)); }
  addEventListener("resize", resize); resize();

  const veil = $("#veil"), haze = $("#haze");
  const clock = new THREE.Clock();
  let frames = 0, acc = 0;
  const fadeIO = t => Math.max(1 - smooth(0, .06, t), smooth(.95, 1, t));

  function draw(w, cam) { renderer.render(w, cam); }
  function frame(now) {
    lenis && lenis.raf(now);
    measure(); beats();
    const dt = Math.min(clock.getDelta(), .05), time = clock.elapsedTime;
    frames++; acc += dt; if (acc > 1) { window.__fps = Math.round(frames / acc); frames = 0; acc = 0; }

    // vooruit bouwen
    if (active >= 0) need("sam");
    if (active >= 1) need("train");
    if (active >= 2) need("party");
    if (active >= 3) need("lecture");

    const s = scenes[active], t = s.t, v = s.visible ? vel : 0;
    let veilO = 0, hazeO = 0;
    const room = name => {
      const w = worlds[name];
      if (!w) { veilO = 1; return null; }
      return w;
    };
    switch (active) {
      case 0: {
        countEl.textContent = Math.round(141 * easeOut(smooth(.18, .5, t)));
        earth.update(t, time, dt); draw(earth.scene, earth.cam);
        hazeO = smooth(.82, .93, t) * (1 - smooth(.96, 1, t)); veilO = smooth(.93, 1, t);
        break;
      }
      case 1: { const w = room("sam"); clockTxt.textContent = clockAt(t); if (w) { w.update(t, time, dt, v); draw(w.scene, w.cam); veilO = Math.max(veilO, fadeIO(t)); } break; }
      case 2: { const w = room("train"); if (w) { w.update(t, time, dt, v); draw(w.scene, w.cam); veilO = Math.max(veilO, fadeIO(t)); } break; }
      case 3: { const w = room("party"); if (w) { w.update(t, time, dt, v); draw(w.scene, w.cam); veilO = Math.max(veilO, fadeIO(t)); } break; }
      case 4: { const w = room("lecture"); if (w) { w.update(t, time, dt, v); draw(w.scene, w.cam); veilO = Math.max(veilO, fadeIO(t)); } break; }
      case 5: { earth.tally(t, time, dt, +hours.value); draw(earth.scene, earth.cam); veilO = fadeIO(t); break; }
      case 6: {
        const split = .72;
        if (t < split) {
          const w = room("sam");
          if (w) { w.turn(t / split, time, dt, v); draw(w.scene, w.cam); }
          veilO = Math.max(veilO, 1 - smooth(0, .04, t), smooth(.66, split, t));
        } else {
          const u = (t - split) / (1 - split);
          earth.ending(u, time, dt); draw(earth.scene, earth.cam);
          veilO = 1 - smooth(0, .15, u);
        }
        break;
      }
    }
    veil.style.opacity = veilO.toFixed(3); haze.style.opacity = hazeO.toFixed(3);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__film = { worlds, scenes };
}
