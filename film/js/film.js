/* DOOMSCROLL · scroll-film
   De scroll is de camera. Scène 0 (aarde) en 1 (Sam) zijn gebouwd; 2–6 volgen. */

const FILM = { title: "DOOMSCROLL" };   // werktitel: alleen hier aanpassen
document.querySelectorAll("[data-film]").forEach(e => (e.textContent = FILM.title));
document.title = FILM.title + " · een film over scrollen";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = s => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const scenes = [...document.querySelectorAll(".scene")].map(el => ({
  el, beats: [...el.querySelectorAll(".beat")].map(b => ({ el: b, from: +b.dataset.from, to: +b.dataset.to })), t: 0
}));
const lens = ["260vh", "300vh"];
scenes.forEach((s, i) => s.el.style.setProperty("--len", lens[i] || "260vh"));

/* ───────── scroll-meting ───────── */
let lastY = scrollY, vel = 0;
function measure() {
  const vh = innerHeight;
  scenes.forEach(s => {
    const r = s.el.getBoundingClientRect();
    s.t = clamp(-r.top / Math.max(1, r.height - vh));
    s.visible = r.top < vh && r.bottom > 0;
  });
  const y = scrollY; vel = lerp(vel, y - lastY, .35); lastY = y;
}
function beats() {
  scenes.forEach(s => s.beats.forEach(b => b.el.classList.toggle("on", s.visible && s.t >= b.from && s.t <= b.to)));
}

/* teller 0 → 141, gekoppeld aan scène 0 */
const countEl = $("#count");
const clockTxt = $("#clockTxt");
const clockAt = t => (t < .36 ? "02:13" : t < .66 ? "02:41" : "03:20");

/* ───────── modus kiezen ───────── */
function webglOK() {
  try { const c = document.createElement("canvas"); return !!c.getContext("webgl2"); } catch { return false; }
}
if (reduce || !webglOK()) {
  document.documentElement.classList.add("rm");
  countEl.textContent = "141";
  const loop = () => { measure(); beats(); clockTxt.textContent = clockAt(scenes[1].t); requestAnimationFrame(loop); };
  loop();
} else {
  startFilm().catch(err => {
    console.warn("WebGL-film niet gestart, val terug op stilstaande beelden.", err);
    document.documentElement.classList.remove("gl"); document.documentElement.classList.add("rm");
  });
}

async function startFilm() {
  const THREE = await import("../vendor/three.module.min.js");
  document.documentElement.classList.add("gl");

  /* Lenis: soepel scrollen (lokaal meegeleverd, vaste versie 1.3.11) */
  let lenis = null;
  if (window.Lenis) { lenis = new window.Lenis({ lerp: .085, smoothWheel: true }); }

  const canvas = $("#gl");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x05070c, 1);

  const earth = buildEarth(THREE);
  const room = buildRoom(THREE);

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    [earth.cam, room.cam].forEach(c => { c.aspect = w / h; c.updateProjectionMatrix(); });
    room.fit(w / h);
  }
  addEventListener("resize", resize); resize();

  const veil = $("#veil"), haze = $("#haze");
  const clock = new THREE.Clock();
  let fps = 0, frames = 0, acc = 0;

  function frame(now) {
    lenis && lenis.raf(now);
    measure(); beats();
    const dt = Math.min(clock.getDelta(), .05), time = clock.elapsedTime;
    frames++; acc += dt; if (acc > 1) { fps = Math.round(frames / acc); frames = 0; acc = 0; window.__fps = fps; }

    const [s0, s1] = scenes;
    // welke wereld is actief?
    const inRoom = s1.el.getBoundingClientRect().top < innerHeight * .5;

    if (!inRoom) {
      const t = s0.t;
      countEl.textContent = Math.round(141 * easeOut(smooth(.18, .5, t)));
      earth.update(t, time, dt);
      renderer.render(earth.scene, earth.cam);
      haze.style.opacity = (smooth(.82, .93, t) * (1 - smooth(.96, 1, t))).toFixed(3);
      veil.style.opacity = smooth(.93, 1, t).toFixed(3);
    } else {
      const t = s1.t;
      clockTxt.textContent = clockAt(t);
      room.update(t, time, dt, s1.visible ? vel : 0);
      renderer.render(room.scene, room.cam);
      haze.style.opacity = 0;
      // fade in bij binnenkomst, uit naar het einde
      veil.style.opacity = Math.max(1 - smooth(0, .06, t), smooth(.97, 1, t)).toFixed(3);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
const easeOut = t => 1 - Math.pow(1 - t, 3);

/* ═════════════════ Scène 0 · de aarde ═════════════════ */
const NOISE = /* glsl */`
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;

function buildEarth(THREE) {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(34, 1, .01, 100);

  const uni = { uTime: { value: 0 }, uOn: { value: 0 }, uStreet: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      varying vec3 vObj; varying vec3 vN; varying vec3 vV;
      void main(){ vObj=normalize(position); vec4 w=modelMatrix*vec4(position,1.);
        vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz);
        gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform float uTime,uOn,uStreet; varying vec3 vObj; varying vec3 vN; varying vec3 vV;
      ${NOISE}
      void main(){
        vec3 n=vObj;
        float c=fbm(n*1.6+vec3(0.,0.,2.));
        float land=smoothstep(.50,.54,c);
        float coast=smoothstep(.47,.52,c)*(1.-land);
        vec3 col=mix(vec3(.0012,.0028,.008),vec3(.004,.005,.007),land);
        col+=coast*vec3(.003,.008,.02);
        // maanlicht van links-boven
        float moon=clamp(dot(vN,normalize(vec3(-.6,.55,.45))),0.,1.);
        col+=moon*mix(vec3(.002,.005,.013),vec3(.005,.006,.008),land);
        // lichtpunten = schermen
        float cluster=smoothstep(.38,.62,fbm(n*4.5+vec3(4.,1.,7.)))*land;
        vec3 p=n*150.; vec3 id=floor(p), f=fract(p);
        vec3 o=vec3(h3(id),h3(id+7.1),h3(id+3.3))*.7+.15;
        float d=length(f-o), hh=h3(id+1.7);
        float on=step(hh,uOn*cluster*1.15);
        float tw=.75+.25*sin(uTime*2.3+hh*60.);
        float pt=smoothstep(.22,.0,d)*on*tw;
        float glow=cluster*uOn*.012;
        vec3 lite=vec3(.55,.74,1.);
        col+=lite*(pt*3.+glow);
        // de straat: één punt licht feller op tijdens de duik
        float rim=pow(1.-clamp(dot(vN,vV),0.,1.),3.);
        col+=rim*vec3(.02,.07,.24);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 160), mat);
  scene.add(globe);

  // atmosfeer-gloed
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 96), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vP; void main(){ vec3 v=normalize(cameraPosition-vP); float i=pow(clamp(.72+dot(vN,v),0.,1.),5.); gl_FragColor=vec4(vec3(.16,.38,.95)*i*1.4,i); }`
  }));
  scene.add(atm);

  // wolken (dun, alleen zichtbaar dichtbij)
  const cloudU = { uTime: { value: 0 }, uA: { value: 0 } };
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 128, 128), new THREE.ShaderMaterial({
    uniforms: cloudU, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vO; void main(){ vO=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime,uA; varying vec3 vO; ${NOISE}
      void main(){ float c=fbm(vO*6.+vec3(uTime*.01,0.,0.)); float a=smoothstep(.52,.75,c)*uA; gl_FragColor=vec4(vec3(.55,.62,.75),a*.55); }`
  }));
  scene.add(clouds);

  // sterren
  const sg = new THREE.BufferGeometry(), N = 1600, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 20);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x9fb3d9, size: .06, sizeAttenuation: true, transparent: true, opacity: .55, depthWrite: false })));

  // de straat waar we heen duiken
  const target = new THREE.Vector3(.22, .42, .88).normalize();
  const spin = new THREE.Group(); scene.add(spin);
  [globe, atm, clouds].forEach(m => { scene.remove(m); spin.add(m); });

  const tmp = new THREE.Vector3(), look = new THREE.Vector3();
  let drift = -0.55;
  function update(t, time, dt) {
    uni.uTime.value = time; cloudU.uTime.value = time;
    uni.uOn.value = .08 + .92 * easeOut(smooth(.16, .55, t));
    // langzaam draaien tot de duik, daarna vast
    const dive = smooth(.62, 1, t);
    drift += dt * .02 * (1 - dive);
    spin.rotation.y = drift * (1 - dive) + 0 * dive;
    spin.rotation.x = .08 * (1 - dive);
    const e = easeInOut(dive);
    const far = 4.4 * Math.max(1, .95 / cam.aspect);
    const dist = lerp(far, 1.022, e);
    const dir = tmp.copy(target).lerp(new THREE.Vector3(0, .1, 1).normalize(), 1 - e).normalize();
    cam.position.copy(dir).multiplyScalar(dist);
    look.set(0, 0, 0).lerp(target, e * .98);
    cam.lookAt(look);
    cam.fov = lerp(34, 52, e); cam.updateProjectionMatrix();
    cloudU.uA.value = smooth(.7, .9, t);
  }
  return { scene, cam, update };
}

/* ═════════════════ Scène 1 · Sam, 02:13 ═════════════════ */
function buildRoom(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060b);
  scene.fog = new THREE.FogExp2(0x04060b, .32);
  const cam = new THREE.PerspectiveCamera(42, 1, .01, 30);

  // licht: bijna niets, behalve het scherm en een streep maan
  scene.add(new THREE.HemisphereLight(0x2a3d5e, 0x05060a, .6));
  const moon = new THREE.DirectionalLight(0x8aa6de, 1.1); moon.position.set(-2.2, 1.8, -.6); scene.add(moon);
  const screenLight = new THREE.PointLight(0xa9c8ff, .7, 1.4, 1.2); scene.add(screenLight);

  // dekbed met plooien
  const dg = new THREE.PlaneGeometry(5, 4, 160, 128); dg.rotateX(-Math.PI / 2);
  const p = dg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const y = .045 * Math.sin(x * 3.1 + z * 1.7) + .03 * Math.sin(x * 7.3 - z * 4.1) + .018 * Math.sin(x * 13. + z * 9.) +
      .12 * Math.exp(-((x + .1) ** 2 * 1.6 + (z - .45) ** 2 * 3.2));   // knieën onder het dekbed
    p.setY(i, y);
  }
  dg.computeVertexNormals();
  const duvet = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: 0x2b3346, roughness: .96 }));
  scene.add(duvet);

  // kussen achter de schouder, muur, raam met maanlicht
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: 0x0e121b, roughness: 1 }));
  wall.position.set(0, 1.4, -1.6); scene.add(wall);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.2), new THREE.MeshBasicMaterial({ color: 0x3a5684 }));
  win.position.set(-1.55, 1.25, -1.58); scene.add(win);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.2, .02), new THREE.MeshStandardMaterial({ color: 0x0a0d14 }));
  bar.position.set(-1.55, 1.25, -1.56); scene.add(bar);
  const bar2 = bar.clone(); bar2.rotation.z = Math.PI / 2; bar2.scale.y = .75; scene.add(bar2); bar2.position.copy(bar.position);

  // nachtkastje + klok
  const stand = new THREE.Mesh(new THREE.BoxGeometry(.55, .5, .45), new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: .8 }));
  stand.position.set(.78, .1, -.85); scene.add(stand);
  const ccv = document.createElement("canvas"); ccv.width = 256; ccv.height = 96;
  const cctx = ccv.getContext("2d"); const ctex = new THREE.CanvasTexture(ccv); ctex.colorSpace = THREE.SRGBColorSpace;
  const clockBox = new THREE.Mesh(new THREE.BoxGeometry(.24, .09, .08), [
    ...Array(4).fill(new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: .6 })),
    new THREE.MeshBasicMaterial({ map: ctex }), new THREE.MeshStandardMaterial({ color: 0x0b0b0e })]);
  clockBox.position.set(.7, .4, -.78); clockBox.rotation.y = -.4; scene.add(clockBox);
  const clockGlow = new THREE.PointLight(0xffd8cf, .12, .6, 2); clockGlow.position.set(.66, .42, -.68); scene.add(clockGlow);
  let shown = "";
  function drawClock(txt, flick) {
    const key = txt + flick; if (key === shown) return; shown = key;
    cctx.fillStyle = "#050506"; cctx.fillRect(0, 0, 256, 96);
    cctx.fillStyle = flick ? "#5a3a34" : "#ff8a78";
    cctx.shadowColor = "#ff6b57"; cctx.shadowBlur = 14;
    cctx.font = "600 64px 'Space Grotesk', system-ui"; cctx.textAlign = "center"; cctx.textBaseline = "middle";
    cctx.fillText(txt, 128, 52); ctex.needsUpdate = true;
  }

  // telefoon
  const phone = new THREE.Group(); scene.add(phone);
  const W = .074, H = .156, R = .011;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2 + R, -H / 2); shape.lineTo(W / 2 - R, -H / 2); shape.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + R);
  shape.lineTo(W / 2, H / 2 - R); shape.quadraticCurveTo(W / 2, H / 2, W / 2 - R, H / 2); shape.lineTo(-W / 2 + R, H / 2);
  shape.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - R); shape.lineTo(-W / 2, -H / 2 + R); shape.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + R, -H / 2);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .007, bevelEnabled: true, bevelSize: .0015, bevelThickness: .0015, bevelSegments: 3, curveSegments: 10 }),
    new THREE.MeshStandardMaterial({ color: 0x16181d, metalness: .6, roughness: .35 }));
  body.position.z = -.0085; phone.add(body);

  const fcv = document.createElement("canvas"); fcv.width = 384; fcv.height = 820;
  const f = fcv.getContext("2d"); const ftex = new THREE.CanvasTexture(fcv);
  ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W - .006, H - .006), new THREE.MeshBasicMaterial({ map: ftex, toneMapped: false }));
  screen.position.z = .0003; phone.add(screen);

  // feed: verzonnen kaarten, geen echte merken of apps
  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const PALS = [["#3b5bdb", "#0b1d4a"], ["#ff6b57", "#4a1209"], ["#f2c14e", "#3d2a05"], ["#2bb39a", "#06322a"], ["#9b5de5", "#22093f"], ["#e9e5da", "#3b3934"], ["#5c7cfa", "#c9f73a"]];
  const NAMES = ["voorbeeld", "nieuws", "trending", "voor jou", "voorbeeld", "live"];
  const CARD = 300;
  function rr(x, y, w, h, r) { f.beginPath(); f.roundRect(x, y, w, h, r); }
  function drawFeed(off, end) {
    f.fillStyle = "#0d1017"; f.fillRect(0, 0, 384, 820);
    f.save(); f.translate(0, -(off % CARD) + 70);
    const first = Math.floor(off / CARD);
    for (let k = -1; k < 4; k++) {
      const i = first + k, y = k * CARD;
      const pal = PALS[Math.floor(rnd(i, 1) * PALS.length)];
      const g = f.createLinearGradient(0, y + 46, 384, y + 260); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
      f.fillStyle = "#1a1f2b"; f.beginPath(); f.arc(36, y + 22, 14, 0, 7); f.fill();
      f.fillStyle = "#4a5266"; rr(60, y + 12, 90 + rnd(i, 2) * 60, 9, 5); f.fill();
      f.fillStyle = "#2e3444"; rr(60, y + 26, 54, 7, 4); f.fill();
      f.fillStyle = g; rr(14, y + 46, 356, 196, 18); f.fill();
      // vorm in het beeld, zodat het op een foto lijkt
      f.globalAlpha = .35; f.fillStyle = "#fff"; f.beginPath();
      f.arc(80 + rnd(i, 3) * 220, y + 110 + rnd(i, 4) * 80, 30 + rnd(i, 5) * 40, 0, 7); f.fill(); f.globalAlpha = 1;
      if (rnd(i, 6) > .55) { f.fillStyle = "rgba(0,0,0,.45)"; f.beginPath(); f.arc(192, y + 144, 28, 0, 7); f.fill();
        f.fillStyle = "#fff"; f.beginPath(); f.moveTo(184, y + 130); f.lineTo(206, y + 144); f.lineTo(184, y + 158); f.fill(); }
      f.fillStyle = "#3a4152"; rr(14, y + 254, 300, 9, 5); f.fill(); rr(14, y + 270, 210, 9, 5); f.fill();
      f.fillStyle = "#6b7389"; f.font = "600 13px Inter, system-ui"; f.fillText(NAMES[i % NAMES.length], 300, y + 30);
    }
    f.restore();
    // statusbalk
    f.fillStyle = "#0d1017"; f.fillRect(0, 0, 384, 58);
    f.fillStyle = "#e9e5da"; f.font = "600 22px Inter, system-ui"; f.fillText(clockShown, 30, 40);
    f.fillStyle = "#e9e5da"; rr(300, 26, 40, 16, 4); f.fill();
    f.fillStyle = "#ff6b57"; rr(302, 28, 7, 12, 2); f.fill();          // batterij bijna leeg
    if (end > 0) {
      f.globalAlpha = end; f.fillStyle = "#c9f73a"; rr(24, 320, 336, 170, 26); f.fill();
      f.fillStyle = "#14141a"; f.font = "700 44px 'Space Grotesk', system-ui"; f.textAlign = "center";
      f.fillText("Je bent bij.", 192, 400); f.font = "500 18px Inter, system-ui"; f.fillText("Dat was alles van je vrienden.", 192, 442);
      f.textAlign = "start"; f.globalAlpha = 1;
    }
    ftex.needsUpdate = true;
  }
  let clockShown = "02:13";

  // hand: palm achter de telefoon, vingers langs de rand, de duim op het scherm
  const skin = new THREE.MeshStandardMaterial({ color: 0x553a2f, roughness: .74, metalness: 0 });
  const hand = new THREE.Group(); phone.add(hand);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), skin);
  palm.scale.set(.042, .058, .02); palm.position.set(.02, -.05, -.032); hand.add(palm);
  for (let i = 0; i < 3; i++) {
    const fing = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin);
    fing.scale.set(.007, .0095, .008); fing.position.set(-W / 2 - .002, -.012 - i * .021, -.004); hand.add(fing);
  }
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
  const thumbA = new THREE.Mesh(cyl, skin), thumbB = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1, 1, 16, 1, true), skin);
  const jBase = new THREE.Mesh(new THREE.SphereGeometry(.0105, 16, 12), skin);
  const jKnuck = new THREE.Mesh(new THREE.SphereGeometry(.0102, 16, 12), skin);
  const jTip = new THREE.Mesh(new THREE.SphereGeometry(.0095, 16, 12), skin);
  hand.add(jBase, jKnuck, jTip);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshStandardMaterial({ color: 0x5e4239, roughness: .4 }));
  nail.scale.set(.0062, .0085, .002);
  hand.add(thumbA, thumbB, nail);
  const up = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3();
  function bone(mesh, a, b, r) {
    va.subVectors(b, a); const len = va.length();
    mesh.scale.set(r, len, r);
    mesh.position.copy(a).addScaledVector(va, .5);
    mesh.quaternion.setFromUnitVectors(up, va.normalize());
  }
  const base = new THREE.Vector3(.052, -.085, -.004), knuckle = new THREE.Vector3(), tip = new THREE.Vector3();

  // camera-houding: hand vóór je, dekbed eronder
  let aspect = 1;
  const camFar = new THREE.Vector3(.12, .95, .78), camNear = new THREE.Vector3(.02, .66, .36);
  const camAt = new THREE.Vector3(0, .38, -.02);
  phone.position.set(0, .38, 0); phone.rotation.set(-.78, .12, .05);

  let feed = 0, swipe = 0, auto = 0, flickUntil = 0;
  function update(t, time, dt, v) {
    // jouw scroll = zijn duim. Ook als je stilstaat, gaat hij heel langzaam door.
    const push = Math.max(0, v) * 1.35;
    auto = lerp(auto, 18, dt * .6);
    const step = (push + auto * dt) * (t < .94 ? 1 : 0);
    feed += step; swipe += step / CARD;

    // duim-cyclus: 0..0.72 op het scherm omhoog, daarna loslaten en terug
    const ph = swipe % 1, touch = ph < .72;
    const s = touch ? ph / .72 : 1 - (ph - .72) / .28;
    const lift = touch ? 0 : Math.sin((ph - .72) / .28 * Math.PI) * .012;
    tip.set(-.004 + .006 * Math.sin(time * .7), lerp(-.045, .03, easeInOut(s)), .007 + lift);
    knuckle.set(.04, lerp(-.07, -.035, s * .7), .012 + lift * .6);
    bone(thumbA, base, knuckle, .0103); bone(thumbB, knuckle, tip, .0097);
    jBase.position.copy(base); jKnuck.position.copy(knuckle); jTip.position.copy(tip);
    nail.position.copy(tip).add(new THREE.Vector3(0, -.002, .0075));
    nail.quaternion.copy(thumbB.quaternion);

    const c = clockAt(t);
    if (c !== clockShown) { clockShown = c; flickUntil = time + .14; }
    drawClock(c, time < flickUntil);
    drawFeed(feed, 0);

    // de ene grote beweging: de camera kruipt langzaam naar het scherm
    const e = easeInOut(smooth(.02, .98, t));
    cam.position.lerpVectors(camFar, camNear, e);
    cam.position.x += Math.sin(time * .31) * .006; cam.position.y += Math.sin(time * .43) * .004;   // ademhaling
    cam.lookAt(camAt.x, camAt.y + e * .01, camAt.z);
    cam.fov = lerp(aspect < .8 ? 58 : 42, aspect < .8 ? 44 : 30, e); cam.updateProjectionMatrix();

    // het scherm verlicht het gezicht/dekbed, flikkert met de inhoud
    const fl = .85 + .15 * Math.sin(feed * .02) * Math.sin(time * 3.1);
    screenLight.position.copy(phone.position).add(new THREE.Vector3(0, .05, .05));
    screenLight.intensity = .7 * fl;
    phone.rotation.z = .05 + Math.sin(time * .5) * .01;
  }
  function fit(a) { aspect = a; }
  drawClock("02:13", false);
  return { scene, cam, update, fit };
}
