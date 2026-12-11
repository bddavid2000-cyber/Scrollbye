/* De vier kamers. Elke kamer: { scene, cam, update(t, time, dt, vel) }.
   Eén grote beweging per kamer, de rest is rustig. */
import { clamp, lerp, smooth, easeInOut, rnd, glowTexture, figure } from "./util.js";
import { makeHeldPhone } from "./phone.js";

const scrollStep = (vel, dt, autoRef, t) => {
  autoRef.v = lerp(autoRef.v, 18, dt * .6);
  return (Math.max(0, vel) * 1.35 + autoRef.v * dt);
};
const aim = (THREE, held, pos, camPos, roll = 0) => {
  held.group.position.copy(pos); held.group.lookAt(camPos); held.group.rotateZ(roll);
};

/* ═════════════ Sam, 02:13 (scène 1 en 6) ═════════════ */
export async function buildSam(THREE, GLTFLoader) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060b);
  scene.fog = new THREE.FogExp2(0x04060b, .32);
  const cam = new THREE.PerspectiveCamera(42, 1, .01, 30);
  scene.add(new THREE.HemisphereLight(0x2a3d5e, 0x05060a, .6));
  const moon = new THREE.DirectionalLight(0x8aa6de, 1.1); moon.position.set(-2.2, 1.8, -.6); scene.add(moon);

  // dekbed met plooien en knieën eronder
  const dg = new THREE.PlaneGeometry(5, 4, 160, 128); dg.rotateX(-Math.PI / 2);
  const p = dg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, .045 * Math.sin(x * 3.1 + z * 1.7) + .03 * Math.sin(x * 7.3 - z * 4.1) + .018 * Math.sin(x * 13 + z * 9) +
      .12 * Math.exp(-((x + .1) ** 2 * 1.6 + (z - .45) ** 2 * 3.2)));
  }
  dg.computeVertexNormals();
  scene.add(new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: 0x2b3346, roughness: .96 })));

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: 0x0e121b, roughness: 1 }));
  wall.position.set(0, 1.4, -1.6); scene.add(wall);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.2), new THREE.MeshBasicMaterial({ color: 0x3a5684 }));
  win.position.set(-1.55, 1.25, -1.58); scene.add(win);
  const barM = new THREE.MeshStandardMaterial({ color: 0x0a0d14 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.2, .02), barM); bar.position.set(-1.55, 1.25, -1.56); scene.add(bar);
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(.9, .03, .02), barM); bar2.position.copy(bar.position); scene.add(bar2);

  // nachtkastje met wekker
  const stand = new THREE.Mesh(new THREE.BoxGeometry(.55, .5, .45), new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: .8 }));
  stand.position.set(.78, .1, -.85); scene.add(stand);
  const ccv = document.createElement("canvas"); ccv.width = 256; ccv.height = 96;
  const cctx = ccv.getContext("2d"), ctex = new THREE.CanvasTexture(ccv); ctex.colorSpace = THREE.SRGBColorSpace;
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: .6 });
  const clockBox = new THREE.Mesh(new THREE.BoxGeometry(.24, .09, .08), [dark, dark, dark, dark, new THREE.MeshBasicMaterial({ map: ctex }), dark]);
  clockBox.position.set(.7, .4, -.78); clockBox.rotation.y = -.4; scene.add(clockBox);
  const cglow = new THREE.PointLight(0xffd8cf, .12, .6, 2); cglow.position.set(.66, .42, -.68); scene.add(cglow);
  let shown = "";
  function drawClock(txt, flick) {
    const key = txt + flick; if (key === shown) return; shown = key;
    cctx.fillStyle = "#050506"; cctx.fillRect(0, 0, 256, 96);
    cctx.fillStyle = flick ? "#5a3a34" : "#ff8a78"; cctx.shadowColor = "#ff6b57"; cctx.shadowBlur = 14;
    cctx.font = "600 64px 'Space Grotesk', system-ui"; cctx.textAlign = "center"; cctx.textBaseline = "middle";
    cctx.fillText(txt, 128, 52); ctex.needsUpdate = true;
  }

  const held = await makeHeldPhone(THREE, GLTFLoader, { palette: "mix" });
  scene.add(held.group);
  const phonePos = new THREE.Vector3(0, .38, 0);
  const camFar = new THREE.Vector3(.12, .95, .78), camNear = new THREE.Vector3(.02, .62, .32), camAt = new THREE.Vector3(0, .38, -.02);
  const lowPos = new THREE.Vector3(.2, .12, -.1);
  let aspect = 1, clockShown = "", flickUntil = 0;
  const auto = { v: 0 };

  function place(e, time) {
    cam.position.lerpVectors(camFar, camNear, e);
    cam.position.x += Math.sin(time * .31) * .006; cam.position.y += Math.sin(time * .43) * .004;
    cam.lookAt(camAt.x, camAt.y + e * .01, camAt.z);
    const portrait = aspect < .8;
    cam.fov = lerp(portrait ? 58 : 42, portrait ? 44 : 30, e); cam.updateProjectionMatrix();
  }
  function clockFx(c, time) {
    if (c !== clockShown) { clockShown = c; flickUntil = time + .14; }
    drawClock(c, time < flickUntil);
  }

  // scène 1
  const clockAt = t => (t < .36 ? "02:13" : t < .66 ? "02:41" : "03:20");
  function update(t, time, dt, vel) {
    const e = easeInOut(smooth(.02, .98, t));
    place(e, time);
    aim(THREE, held, phonePos, camNear, .1 + Math.sin(time * .5) * .01);
    const c = clockAt(t); clockFx(c, time);
    held.update(t < .97 ? scrollStep(vel, dt, auto, t) : 0, time, { clock: c });
  }

  // scène 6: dezelfde kamer, een andere feed
  function turn(t, time, dt, vel) {
    place(.55, time);
    clockFx("02:13", time);
    const feedOn = t < .12;
    const end = smooth(.1, .22, t), notif = smooth(.28, .36, t), reply = smooth(.46, .52, t);
    const lower = easeInOut(smooth(.56, .74, t));
    const pos = phonePos.clone().lerp(lowPos, lower);
    aim(THREE, held, pos, camNear, .1 + lower * .5);
    held.group.rotateX(-lower * 1.1);
    const tap = t > .4 && t < .5 ? ((t - .4) / .1) * 3 % 1 : 0;
    held.update(feedOn ? scrollStep(vel, dt, auto, t) : 0, time, {
      clock: "02:13", end, notif, notifFrom: "Mila", notifText: "Slaap je al?",
      reply, replyText: "Nu wel. Truste.", tap, thumbRest: !feedOn && !tap, off: t > .8,
      battery: "#e9e5da", batteryW: 14
    });
  }
  return { scene, cam, update, turn, fit: a => (aspect = a) };
}

/* ═════════════ Noor, in de trein ═════════════ */
export async function buildTrain(THREE, GLTFLoader) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03040a);
  scene.fog = new THREE.FogExp2(0x05070d, .11);
  const cam = new THREE.PerspectiveCamera(50, 1, .01, 60);
  scene.add(new THREE.HemisphereLight(0x6d7f9f, 0x14141c, .9));
  const L = 16, Wd = 2.8, Hh = 2.3;
  const wallM = new THREE.MeshStandardMaterial({ color: 0x1a1f2b, roughness: .8 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(Wd, L), new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: .9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -L / 2 + 1.5; scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(Wd, L), new THREE.MeshStandardMaterial({ color: 0x232936, roughness: .8 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, Hh, -L / 2 + 1.5); scene.add(ceil);
  // lichtstrip aan het plafond (gedimd, avondstand)
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(.22, L), new THREE.MeshBasicMaterial({ color: 0x55617c }));
  strip.rotation.x = Math.PI / 2; strip.position.set(0, Hh - .01, -L / 2 + 1.5); scene.add(strip);
  [-1, -5, -9].forEach(z => { const l = new THREE.PointLight(0xc4d0ea, 2.2, 6, 1.4); l.position.set(0, Hh - .2, z); scene.add(l); });
  // zijwanden: onder en boven het raam, raam zelf is open naar buiten
  for (const sx of [-1, 1]) {
    const lo = new THREE.Mesh(new THREE.PlaneGeometry(L, .95), wallM); lo.position.set(sx * Wd / 2, .475, -L / 2 + 1.5); lo.rotation.y = -sx * Math.PI / 2; scene.add(lo);
    const hi = new THREE.Mesh(new THREE.PlaneGeometry(L, .55), wallM); hi.position.set(sx * Wd / 2, Hh - .275, -L / 2 + 1.5); hi.rotation.y = -sx * Math.PI / 2; scene.add(hi);
    for (let z = 1; z > -L + 1.5; z -= 1.8) { // raamstijlen
      const post = new THREE.Mesh(new THREE.BoxGeometry(.06, .82, .12), wallM); post.position.set(sx * (Wd / 2 - .02), 1.36, z); scene.add(post);
    }
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, L, 8), new THREE.MeshStandardMaterial({ color: 0x9aa3b5, metalness: .8, roughness: .3 }));
    rail.rotation.x = Math.PI / 2; rail.position.set(sx * .55, 1.95, -L / 2 + 1.5); scene.add(rail);
  }
  // stoelen
  const seatM = new THREE.MeshStandardMaterial({ color: 0x1f2a44, roughness: .95 });
  const seatBack = new THREE.BoxGeometry(1.0, .7, .1), seatCush = new THREE.BoxGeometry(1.0, .12, .48);
  for (let z = -.6; z > -L + 2; z -= .95) for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(seatBack, seatM); b.position.set(sx * .82, .82, z); scene.add(b);
    const c = new THREE.Mesh(seatCush, seatM); c.position.set(sx * .82, .45, z - .3); scene.add(c);
  }
  // reizigers: allemaal hoofd omlaag, blauw licht van een scherm
  const gtex = glowTexture(THREE);
  const people = [];
  const seats = [[-1, -1.55], [1, -2.5], [-1, -3.45], [1, -4.4], [-1, -5.35], [1, -6.3], [1, -1.55], [-1, -7.25], [1, -8.2]];
  seats.forEach(([sx, z], i) => {
    const fig = figure(THREE, { sitting: true, bow: .55 + rnd(i) * .15, color: 0x0b0d14 });
    fig.position.set(sx * (.6 + rnd(i, 2) * .4), .12, z - .25); scene.add(fig);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, color: 0x6f98ff, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(.5, .4, 1); halo.position.set(fig.position.x, .98, fig.position.z - .22); scene.add(halo);
    people.push({ fig, halo, k: rnd(i, 3) });
  });
  // twee mensen tegenover je, gezicht verlicht van onderen
  for (const sx of [-.42, .98]) {
    const fig = figure(THREE, { sitting: true, bow: .6, color: 0x2a2f3c });
    fig.rotation.y = Math.PI; fig.position.set(sx, .12, -1.25); scene.add(fig);
    const l = new THREE.PointLight(0x8fb3ff, .35, .9, 1.5); l.position.set(sx, .9, -.9); scene.add(l);
  }
  // buiten: straatlantaarns en lichten die voorbij schieten
  const outM = [new THREE.MeshBasicMaterial({ color: 0xffb066 }), new THREE.MeshBasicMaterial({ color: 0xdfe8ff }), new THREE.MeshBasicMaterial({ color: 0xff6b57 })];
  const outside = [];
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.12 + rnd(i) * .3, .05 + rnd(i, 1) * .08), outM[i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0]);
    const sx = rnd(i, 2) > .5 ? 1 : -1;
    m.position.set(sx * (2.2 + rnd(i, 3) * 9), .8 + rnd(i, 4) * 2.2, -rnd(i, 5) * 40);
    m.rotation.y = -sx * Math.PI / 2; scene.add(m); outside.push(m);
  }
  // perron met bordje: haar halte
  const station = new THREE.Group(); scene.add(station);
  const scv = document.createElement("canvas"); scv.width = 512; scv.height = 128;
  const sc = scv.getContext("2d"); sc.fillStyle = "#1b3fa0"; sc.fillRect(0, 0, 512, 128);
  sc.fillStyle = "#fff"; sc.font = "700 54px Inter, system-ui"; sc.textBaseline = "middle"; sc.fillText("Westhaven", 30, 66);
  const stex = new THREE.CanvasTexture(scv); stex.colorSpace = THREE.SRGBColorSpace;
  for (const sx of [-1, 1]) {
    const plat = new THREE.Mesh(new THREE.BoxGeometry(1.2, .1, 30), new THREE.MeshStandardMaterial({ color: 0x3b3f48 }));
    plat.position.set(sx * 2.6, .55, 0); station.add(plat);
    for (let z = -14; z < 14; z += 3.5) {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(.9, .08), new THREE.MeshBasicMaterial({ color: 0xf3f6ff }));
      lamp.position.set(sx * 2.4, 2.4, z); lamp.rotation.x = Math.PI / 2; station.add(lamp);
      if (z % 7 === 0) { const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .35), new THREE.MeshBasicMaterial({ map: stex })); sign.position.set(sx * 2.3, 1.75, z + 1.2); sign.rotation.y = -sx * Math.PI / 2; station.add(sign); }
    }
  }
  const flash = new THREE.PointLight(0xe8eeff, 0, 6, 1.4); flash.position.set(0, 1.6, -.5); scene.add(flash);

  const held = await makeHeldPhone(THREE, GLTFLoader, { palette: "news" });
  scene.add(held.group);
  const C = new THREE.Vector3(.5, 1.22, .15);
  const auto = { v: 0 };
  let aspect = 1, speed = 0;
  function update(t, time, dt, vel) {
    // de ene grote beweging: de trein versnelt, het perron schiet voorbij
    speed = lerp(14, 26, smooth(.2, .55, t));
    outside.forEach(m => { m.position.z += speed * dt; if (m.position.z > 6) m.position.z -= 46; });
    const st = smooth(.55, .82, t);
    station.position.z = lerp(-42, 46, st);
    station.visible = st > 0 && st < 1;
    flash.intensity = station.visible ? 1.6 * (.6 + .4 * Math.sin(time * 22)) * Math.sin(st * Math.PI) : 0;
    people.forEach(pp => { pp.halo.material.opacity = .45 + .15 * Math.sin(time * (2 + pp.k * 3) + pp.k * 9); });
    // camera: zitplaats, licht schommelen van de trein
    const sway = Math.sin(time * 1.7) * .006 + Math.sin(time * 4.3) * .002;
    const portrait = aspect < .8;
    cam.position.set(C.x + sway, C.y + Math.sin(time * 2.9) * .003, C.z);
    const look = new THREE.Vector3(.32, 1.02, -3).lerp(new THREE.Vector3(.46, .98, -1), easeInOut(smooth(.05, .5, t)));
    cam.lookAt(look);
    cam.fov = portrait ? 66 : 50; cam.updateProjectionMatrix();
    const phonePos = portrait ? new THREE.Vector3(C.x - .01, C.y - .12, C.z - .36) : new THREE.Vector3(C.x + .085, C.y - .115, C.z - .33);
    aim(THREE, held, phonePos, C, .12 + sway * 2);
    held.update(scrollStep(vel, dt, auto, t), time, { clock: "23:40", battery: "#e9e5da", batteryW: 22, glow: .45 });
  }
  return { scene, cam, update, fit: a => (aspect = a) };
}

/* ═════════════ Daan, op het feest ═════════════ */
export async function buildParty(THREE, GLTFLoader) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0510);
  scene.fog = new THREE.FogExp2(0x140812, .11);
  const cam = new THREE.PerspectiveCamera(46, 1, .01, 50);
  scene.add(new THREE.HemisphereLight(0x7a5070, 0x140a10, .9));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x1a1218, roughness: .55, metalness: .1 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const crowd = new THREE.Group(); scene.add(crowd);
  const lights = [0xff7a59, 0xff4fa3, 0xffc36b].map((c, i) => { const l = new THREE.PointLight(c, 8, 10, 1.2); crowd.add(l); return l; });
  const people = [];
  for (let i = 0; i < 22; i++) {
    const a = rnd(i) * Math.PI * 2, r = 1.3 + rnd(i, 1) * 3.4;
    const fig = figure(THREE, { sitting: false, bow: -.1 - rnd(i, 2) * .25, color: [0x4a3340, 0x3d2c38, 0x553a48][i % 3], scale: .92 + rnd(i, 3) * .16 });
    fig.position.set(Math.sin(a) * r, 0, -Math.cos(a) * r - .6); fig.rotation.y = rnd(i, 4) * 6.28;
    crowd.add(fig); people.push({ fig, k: rnd(i, 5) });
  }
  // bokeh: lampjes in de verte
  const gtex = glowTexture(THREE);
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, color: [0xffb36b, 0xff6b9a, 0xfff1c9][i % 3], transparent: true, opacity: .35 + rnd(i, 7) * .3, depthWrite: false, blending: THREE.AdditiveBlending }));
    const a = rnd(i, 8) * Math.PI * 2, r = 5 + rnd(i, 9) * 4;
    s.position.set(Math.sin(a) * r, 1.6 + rnd(i, 10) * 1.6, -Math.cos(a) * r); s.scale.setScalar(.25 + rnd(i, 11) * .5); crowd.add(s);
  }
  // Daan staat in zijn eigen koude licht
  const cold = new THREE.PointLight(0x8fb3ff, .5, 1.2, 1.5); scene.add(cold);
  const held = await makeHeldPhone(THREE, GLTFLoader, { palette: "life" });
  scene.add(held.group);
  const C = new THREE.Vector3(0, 1.6, .2);
  const auto = { v: 0 };
  let aspect = 1;
  function update(t, time, dt, vel) {
    // de ene grote beweging: de kamer draait om hem heen
    crowd.rotation.y = lerp(-1.0, 1.0, easeInOut(t)) + Math.sin(time * .2) * .02;
    lights.forEach((l, i) => { const a = time * (.4 + i * .17) + i * 2; l.position.set(Math.sin(a) * 2.6, 2.4, -Math.cos(a) * 2.6 - 1); l.intensity = 7 + 3 * Math.sin(time * 3 + i); });
    people.forEach(pp => { const b = Math.sin(time * (3.6 + pp.k) + pp.k * 10); pp.fig.position.y = Math.max(0, b) * .05; pp.fig.userData.neck.rotation.x = -.2 - Math.max(0, Math.sin(time * 1.3 + pp.k * 20)) * .35; });
    const portrait = aspect < .8;
    cam.position.set(C.x + Math.sin(time * .5) * .004, C.y, C.z);
    cam.lookAt(0, 1.42, -1.6);
    cam.fov = portrait ? 64 : 46; cam.updateProjectionMatrix();
    const phonePos = portrait ? new THREE.Vector3(C.x, C.y - .12, C.z - .37) : new THREE.Vector3(C.x + .095, C.y - .125, C.z - .34);
    aim(THREE, held, phonePos, C, .1);
    cold.position.copy(phonePos).add(new THREE.Vector3(0, .1, .1));
    held.update(scrollStep(vel, dt, auto, t), time, { clock: "00:30", battery: "#e9e5da", batteryW: 18, glow: .55 });
  }
  return { scene, cam, update, fit: a => (aspect = a) };
}

/* ═════════════ Mila, in de collegezaal ═════════════ */
export async function buildLecture(THREE, GLTFLoader) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060a);
  scene.fog = new THREE.FogExp2(0x07080d, .07);
  const cam = new THREE.PerspectiveCamera(48, 1, .01, 60);
  scene.add(new THREE.HemisphereLight(0x7a85a0, 0x101016, .8));
  const deskLight = new THREE.PointLight(0xdfe4f0, 1.2, 2.2, 1.5); deskLight.position.set(.1, 1.9, -.3); scene.add(deskLight);
  // getrapte vloer met lange banken, naar voren aflopend
  const woodM = new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: .7 });
  const stepM = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: .95 });
  const laptopM = new THREE.MeshBasicMaterial({ color: 0x9db8ff });
  const gtex = glowTexture(THREE);
  for (let r = 0; r < 9; r++) {
    const z = -1.1 - r * 1.1, y = -r * .3;
    const step = new THREE.Mesh(new THREE.BoxGeometry(14, .3, 1.1), stepM); step.position.set(0, y - .15, z + .2); scene.add(step);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(12, .05, .45), woodM); desk.position.set(0, y + .76, z - .35); scene.add(desk);
    for (let s = 0; s < 7; s++) {
      if (rnd(r * 7 + s) < .45) continue;
      const x = -5 + s * 1.6 + rnd(r, s) * .6;
      const fig = figure(THREE, { sitting: true, bow: .35 + rnd(r, s + 3) * .3, color: 0x14161e });
      fig.position.set(x, y + .02, z + .1); scene.add(fig);
      if (rnd(r, s + 9) > .45) { // laptop of telefoon
        const lp = new THREE.Mesh(new THREE.PlaneGeometry(.32, .2), laptopM); lp.position.set(x, y + .9, z - .3); lp.rotation.x = -.25; scene.add(lp);
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, color: 0x6f98ff, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending }));
        h.position.set(x, y + 1.05, z - .15); h.scale.set(.7, .5, 1); scene.add(h);
      }
    }
  }
  // het projectiescherm
  const pcv = document.createElement("canvas"); pcv.width = 1024; pcv.height = 576;
  const pc = pcv.getContext("2d");
  pc.fillStyle = "#f5f3ee"; pc.fillRect(0, 0, 1024, 576);
  pc.fillStyle = "#14141a"; pc.font = "700 54px 'Space Grotesk', system-ui"; pc.fillText("College 4 · Kostprijzen", 70, 120);
  pc.fillStyle = "#4a4d57"; [210, 270, 330, 390].forEach((y, i) => { pc.fillRect(90, y - 14, 18, 18); pc.fillRect(130, y - 16, 520 - i * 70, 22); });
  pc.fillStyle = "#c9cbd2"; pc.fillRect(700, 190, 250, 230);
  const ptex = new THREE.CanvasTexture(pcv); ptex.colorSpace = THREE.SRGBColorSpace;
  const proj = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), new THREE.MeshBasicMaterial({ map: ptex, toneMapped: false }));
  proj.position.set(0, 1.4, -12.5); scene.add(proj);
  const pl = new THREE.PointLight(0xf5f3ee, 4, 14, 1.2); pl.position.set(0, 1.2, -11); scene.add(pl);
  const lect = figure(THREE, { sitting: false, bow: .1, color: 0x1d2028 }); lect.position.set(-3.6, -2.7, -11.4); lect.rotation.y = .5; scene.add(lect);
  // Mila's bank: schrift open, leeg
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, .05, .5), woodM); desk.position.set(0, .76, -.38); scene.add(desk);
  const ncv = document.createElement("canvas"); ncv.width = 512; ncv.height = 360;
  const nc = ncv.getContext("2d"); nc.fillStyle = "#e9e5da"; nc.fillRect(0, 0, 512, 360);
  nc.strokeStyle = "#b9c4d6"; nc.lineWidth = 2; for (let y = 50; y < 360; y += 26) { nc.beginPath(); nc.moveTo(0, y); nc.lineTo(512, y); nc.stroke(); }
  nc.fillStyle = "#c9c3b4"; nc.fillRect(254, 0, 4, 360);
  nc.fillStyle = "#3a3d47"; nc.font = "500 20px Inter, system-ui"; nc.fillText("college 4", 30, 38);
  const ntex = new THREE.CanvasTexture(ncv); ntex.colorSpace = THREE.SRGBColorSpace;
  const book = new THREE.Mesh(new THREE.PlaneGeometry(.42, .3), new THREE.MeshStandardMaterial({ map: ntex, roughness: .9 }));
  book.rotation.x = -Math.PI / 2; book.position.set(-.08, .787, -.4); book.rotation.z = .06; scene.add(book);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .14, 8), new THREE.MeshStandardMaterial({ color: 0x1b3fa0 }));
  pen.rotation.set(Math.PI / 2, 0, .9); pen.position.set(.2, .795, -.42); scene.add(pen);

  const held = await makeHeldPhone(THREE, GLTFLoader, { palette: "mix" });
  scene.add(held.group);
  const C = new THREE.Vector3(.02, 1.18, .42);
  const auto = { v: 0 };
  let aspect = 1;
  function update(t, time, dt, vel) {
    // de ene grote beweging: van het college omlaag naar de telefoon onder de bank
    const e = easeInOut(smooth(.06, .55, t));
    const portrait = aspect < .8;
    cam.position.set(C.x, lerp(C.y, 1.1, e), lerp(C.z, .34, e));
    const look = new THREE.Vector3(0, 1.4, -12.5).lerp(new THREE.Vector3(.03, .64, -.14), e);
    cam.lookAt(look);
    cam.fov = portrait ? lerp(62, 58, e) : lerp(44, 40, e); cam.updateProjectionMatrix();
    const phonePos = portrait ? new THREE.Vector3(.04, .64, .02) : new THREE.Vector3(.16, .67, .03);
    aim(THREE, held, phonePos, cam.position.clone().setY(1.12), .15);
    held.update(scrollStep(vel, dt, auto, t), time, { clock: "10:15", battery: "#e9e5da", batteryW: 26, glow: .5 });
  }
  return { scene, cam, update, fit: a => (aspect = a) };
}
