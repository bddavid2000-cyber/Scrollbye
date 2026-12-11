/* Een telefoon in een rechterhand. De feed op het scherm en de duim bewegen samen:
   elke pixel die de bezoeker scrolt, schuift de duim omhoog en de feed mee. */
import { lerp, easeInOut, rnd } from "./util.js";
import { loadHand } from "./hand.js";

const W = .074, H = .156, R = .011;
const CARD = 300;
const PALS = {
  mix:  [["#3b5bdb", "#0b1d4a"], ["#ff6b57", "#4a1209"], ["#f2c14e", "#3d2a05"], ["#2bb39a", "#06322a"], ["#9b5de5", "#22093f"], ["#e9e5da", "#3b3934"]],
  news: [["#3a0d0a", "#0c0c10"], ["#5a5f6e", "#121318"], ["#8a1c12", "#14090a"], ["#2d3341", "#0b0d12"], ["#ff6b57", "#2a0a06"]],
  life: [["#ffb36b", "#ff5e7e"], ["#4fd1c5", "#1e6fd9"], ["#ffd86b", "#ff8a3d"], ["#7bdff2", "#b2f7ef"], ["#f78fb3", "#c56cf0"], ["#9be15d", "#00b4a0"]]
};
const TAGS = { mix: ["voorbeeld", "voor jou", "trending", "voorbeeld"], news: ["live", "nieuws", "breaking", "update"], life: ["voorbeeld", "vakantie", "weekend", "story"] };

export async function makeHeldPhone(THREE, GLTFLoader, { palette = "mix", handUrl = "assets/hand-right.glb", light = 0xa9c8ff } = {}) {
  const group = new THREE.Group();
  const phone = new THREE.Group(); group.add(phone);

  // behuizing
  const s = new THREE.Shape();
  s.moveTo(-W / 2 + R, -H / 2); s.lineTo(W / 2 - R, -H / 2); s.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + R);
  s.lineTo(W / 2, H / 2 - R); s.quadraticCurveTo(W / 2, H / 2, W / 2 - R, H / 2); s.lineTo(-W / 2 + R, H / 2);
  s.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - R); s.lineTo(-W / 2, -H / 2 + R); s.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + R, -H / 2);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .007, bevelEnabled: true, bevelSize: .0015, bevelThickness: .0015, bevelSegments: 3, curveSegments: 10 }),
    new THREE.MeshStandardMaterial({ color: 0x16181d, metalness: .6, roughness: .35 }));
  body.position.z = -.0085; phone.add(body);

  // scherm
  const cv = document.createElement("canvas"); cv.width = 384; cv.height = 820;
  const f = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const scrMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W - .006, H - .006), scrMat);
  screen.position.z = .0003; phone.add(screen);

  // licht van het scherm op hand, gezicht, dekbed
  const glow = new THREE.PointLight(light, .7, 1.4, 1.2); glow.position.set(0, .02, .06); phone.add(glow);

  // hand
  let hand = null;
  try {
    hand = await loadHand(THREE, GLTFLoader, handUrl);
    phone.add(hand.root);
    hand.setPlacementAnchor(0, -.5, -.3, .043, -.05, -.008);
    hand.applyFingers();
  } catch (e) { console.warn("Hand niet geladen, telefoon zonder hand.", e); }

  const pal = PALS[palette] || PALS.mix, tags = TAGS[palette] || TAGS.mix;
  const rr = (x, y, w, h, r) => { f.beginPath(); f.roundRect(x, y, w, h, r); };

  function drawFeed(off, o) {
    f.fillStyle = o.off ? "#000" : "#0d1017"; f.fillRect(0, 0, 384, 820);
    if (o.off) { tex.needsUpdate = true; return; }
    f.save(); f.translate(0, -(off % CARD) + 70);
    const first = Math.floor(off / CARD);
    for (let k = -1; k < 4; k++) {
      const i = first + k, y = k * CARD, p = pal[Math.floor(rnd(i, 1) * pal.length)];
      const g = f.createLinearGradient(0, y + 46, 384, y + 260); g.addColorStop(0, p[0]); g.addColorStop(1, p[1]);
      f.fillStyle = "#1a1f2b"; f.beginPath(); f.arc(36, y + 22, 14, 0, 7); f.fill();
      f.fillStyle = "#4a5266"; rr(60, y + 12, 90 + rnd(i, 2) * 60, 9, 5); f.fill();
      f.fillStyle = "#2e3444"; rr(60, y + 26, 54, 7, 4); f.fill();
      f.fillStyle = g; rr(14, y + 46, 356, 196, 18); f.fill();
      f.globalAlpha = .32; f.fillStyle = "#fff";
      if (palette === "life") { // horizon en zon: lijkt op een vakantiefoto
        f.beginPath(); f.arc(110 + rnd(i, 3) * 160, y + 120, 26, 0, 7); f.fill();
        f.globalAlpha = .25; f.fillStyle = "#000"; f.fillRect(14, y + 175 + rnd(i, 4) * 25, 356, 67);
      } else {
        f.beginPath(); f.arc(80 + rnd(i, 3) * 220, y + 110 + rnd(i, 4) * 80, 30 + rnd(i, 5) * 40, 0, 7); f.fill();
      }
      f.globalAlpha = 1;
      if (palette === "news") { f.fillStyle = "#ff6b57"; rr(28, y + 60, 58, 22, 6); f.fill(); f.fillStyle = "#14141a"; f.font = "700 13px Inter, system-ui"; f.fillText(tags[((i % tags.length) + tags.length) % tags.length].toUpperCase(), 34, y + 76);
        f.fillStyle = "rgba(255,255,255,.85)"; rr(28, y + 196, 250, 12, 6); f.fill(); rr(28, y + 216, 180, 12, 6); f.fill(); }
      if (rnd(i, 6) > .55) { f.fillStyle = "rgba(0,0,0,.45)"; f.beginPath(); f.arc(192, y + 144, 28, 0, 7); f.fill();
        f.fillStyle = "#fff"; f.beginPath(); f.moveTo(184, y + 130); f.lineTo(206, y + 144); f.lineTo(184, y + 158); f.fill(); }
      f.fillStyle = "#3a4152"; rr(14, y + 254, 300, 9, 5); f.fill(); rr(14, y + 270, 210, 9, 5); f.fill();
      f.fillStyle = "#6b7389"; f.font = "600 13px Inter, system-ui"; f.fillText(tags[((i % tags.length) + tags.length) % tags.length], 296, y + 30);
    }
    f.restore();
    // statusbalk
    f.fillStyle = "#0d1017"; f.fillRect(0, 0, 384, 58);
    f.fillStyle = "#e9e5da"; f.font = "600 22px Inter, system-ui"; f.fillText(o.clock || "", 30, 40);
    f.fillStyle = "#e9e5da"; rr(300, 26, 40, 16, 4); f.fill();
    f.fillStyle = o.battery ?? "#ff6b57"; rr(302, 28, o.batteryW ?? 7, 12, 2); f.fill();
    // "Je bent bij."
    if (o.end > 0) {
      f.globalAlpha = o.end; f.fillStyle = "rgba(13,16,23,.82)"; f.fillRect(0, 58, 384, 762);
      f.fillStyle = "#c9f73a"; rr(24, 300, 336, 180, 26); f.fill();
      f.fillStyle = "#14141a"; f.textAlign = "center"; f.font = "700 46px 'Space Grotesk', system-ui"; f.fillText("Je bent bij.", 192, 384);
      f.font = "500 18px Inter, system-ui"; f.fillText("Dat was alles van je vrienden.", 192, 428);
      f.textAlign = "start"; f.globalAlpha = 1;
    }
    // bericht van een vriend
    if (o.notif > 0) {
      const y = lerp(-90, 74, easeInOut(Math.min(1, o.notif)));
      f.fillStyle = "#e9e5da"; rr(16, y, 352, 84, 20); f.fill();
      f.fillStyle = "#14141a"; f.beginPath(); f.arc(52, y + 42, 20, 0, 7); f.fill();
      f.fillStyle = "#c9f73a"; f.font = "700 20px 'Space Grotesk', system-ui"; f.textAlign = "center"; f.fillText(o.notifFrom?.[0] || "M", 52, y + 49); f.textAlign = "start";
      f.fillStyle = "#14141a"; f.font = "700 18px Inter, system-ui"; f.fillText(o.notifFrom || "Mila", 86, y + 36);
      f.font = "500 18px Inter, system-ui"; f.fillText(o.notifText || "", 86, y + 62);
    }
    if (o.reply > 0) {
      f.globalAlpha = Math.min(1, o.reply);
      f.fillStyle = "#c9f73a"; rr(150, 180, 214, 56, 22); f.fill();
      f.fillStyle = "#14141a"; f.font = "600 20px Inter, system-ui"; f.fillText(o.replyText || "", 172, 216);
      f.globalAlpha = 1;
    }
    tex.needsUpdate = true;
  }

  const A = new THREE.Vector3(.006, -.018, .0088), B = new THREE.Vector3(-.002, .02, .0088), T = new THREE.Vector3();
  let feed = 0, swipe = 0;
  /* step: pixels om de feed te verschuiven. o: zie drawFeed + {tap: 0..1 voor tikken, thumbRest: duim rust} */
  function update(step, time, o = {}) {
    feed += step; swipe += step / CARD;
    if (hand) {
      if (o.thumbRest) {
        T.set(.016, -.03, .016 + Math.sin(time * 1.3) * .001);
      } else if (o.tap) {
        const k = Math.max(0, Math.sin(o.tap * Math.PI * 2));
        T.set(-.004, -.045, .0088 + (1 - k) * .01);
      } else {
        const ph = swipe % 1, touch = ph < .7;
        if (touch) T.lerpVectors(A, B, easeInOut(ph / .7));
        else { const k = (ph - .7) / .3; T.lerpVectors(B, A, easeInOut(k)); T.z += Math.sin(k * Math.PI) * .014; }
        T.x += Math.sin(time * .7) * .0015;
      }
      hand.solveThumb(T);
    }
    drawFeed(feed, o);
    glow.intensity = o.off ? 0 : (o.glow ?? .7) * (.88 + .12 * Math.sin(feed * .02) * Math.sin(time * 3.1));
  }
  update(0, 0, {});
  return { group, phone, hand, update, glow, W, H, get feed() { return feed; } };
}
