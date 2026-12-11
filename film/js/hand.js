/* Rechterhand die een telefoon vasthoudt.
   Model: generic-hand uit @webxr-input-profiles/assets (MIT, © 2019 Amazon), zie assets/HAND-LICENSE.md.
   De gewrichten in dit model hangen los onder de Armature (WebXR-stijl). Wij rekenen de houding
   zelf uit: vingers met forward kinematics om de rand van de telefoon, en de duim met een kleine
   numerieke IK zodat de duimtop precies op het scherm landt.
   Conventie per gewricht: lokale -Z wijst langs het bot, +Y is de rugzijde van de hand. */

export async function loadHand(THREE, GLTFLoader, url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene;
  const bones = {};
  root.traverse(o => { if (o.isBone || /wrist|finger|thumb/.test(o.name)) bones[o.name] = o; });
  let mesh = null;
  root.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  mesh.frustumCulled = false;
  mesh.material = new THREE.MeshPhysicalMaterial({
    color: 0x7a4c3a, roughness: .6, metalness: 0,
    sheen: .3, sheenColor: new THREE.Color(0xff9c84), sheenRoughness: .55,
    clearcoat: .08, clearcoatRoughness: .7
  });
  mesh.castShadow = false; mesh.receiveShadow = false;

  // rustpositie onthouden (armature-ruimte)
  const rest = {};
  Object.entries(bones).forEach(([n, b]) => (rest[n] = { p: b.position.clone(), q: b.quaternion.clone() }));

  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const Q = () => new THREE.Quaternion();
  const AX = V(1, 0, 0), AY = V(0, 1, 0);
  const FINGERS = ["index-finger", "middle-finger", "ring-finger", "pinky-finger"];
  const PH = ["metacarpal", "phalanx-proximal", "phalanx-intermediate", "phalanx-distal", "tip"];
  const TH = ["thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"];

  // relatieve stukjes van elke keten in rust
  function chainRel(names, parent) {
    const out = [];
    let prev = rest[parent];
    names.forEach(n => {
      const r = rest[n], inv = prev.q.clone().invert();
      out.push({ n, off: r.p.clone().sub(prev.p).applyQuaternion(inv), rel: inv.clone().multiply(r.q) });
      prev = r;
    });
    return out;
  }
  const fingerRel = {};
  FINGERS.forEach(f => (fingerRel[f] = chainRel(PH.map(p => f + "-" + p), "wrist")));
  const thumbRel = chainRel(TH, "wrist");

  // plaatsing van de hand t.o.v. de telefoon (armature-ruimte → telefoon-ruimte)
  // armature +X (rug) → telefoon -Z, armature +Y → telefoon +X, armature +Z → telefoon -Y
  const base = new THREE.Matrix4().makeBasis(V(0, 0, -1), V(1, 0, 0), V(0, -1, 0));
  const place = { rot: new THREE.Euler(0, 0, 0), pos: V() };
  const handQ = Q(), handP = V();
  function setPlacement(rx, ry, rz, px, py, pz) {
    place.rot.set(rx, ry, rz); place.pos.set(px, py, pz);
    handQ.setFromRotationMatrix(base).premultiply(Q().setFromEuler(place.rot));
    handP.copy(place.pos);
  }
  // alternatief: zet de hand zo neer dat de duimbasis op punt `anchor` (telefoon-ruimte) staat
  function setPlacementAnchor(rx, ry, rz, ax, ay, az) {
    setPlacement(rx, ry, rz, 0, 0, 0);
    const tm = rest["thumb-metacarpal"].p.clone().applyQuaternion(handQ);
    handP.set(ax, ay, az).sub(tm);
  }

  const W = { q: Q(), p: V() };
  function toPhone(p, q, outP, outQ) {
    outP.copy(p).applyQuaternion(handQ).add(handP);
    outQ.copy(handQ).multiply(q);
  }

  // forward kinematics voor een keten
  const tq = Q(), tp = V();
  function runChain(rel, startP, startQ, flex, spread, write) {
    let P = startP.clone(), Qc = startQ.clone();
    rel.forEach((r, i) => {
      const P2 = P.clone().add(r.off.clone().applyQuaternion(Qc));
      let Q2 = Qc.clone().multiply(r.rel);
      const f = flex[i] || 0, s = spread[i] || 0;
      if (s) Q2.multiply(tq.setFromAxisAngle(AY, s));
      if (f) Q2.multiply(tq.setFromAxisAngle(AX, f));
      write && write(r.n, P2, Q2);
      P = P2; Qc = Q2;
    });
    return { P, Q: Qc };
  }
  const setBone = (n, p, q) => { toPhone(p, q, bones[n].position, bones[n].quaternion); };

  // de houding
  const pose = {
    fingers: { // buiging per gewricht: [metacarpal, knokkel, midden, top, -]
      "index-finger": [0, -1.05, -1.25, -.55, 0],
      "middle-finger": [0, -1.15, -1.3, -.55, 0],
      "ring-finger": [0, -1.2, -1.3, -.55, 0],
      "pinky-finger": [0, -1.25, -1.25, -.5, 0]
    },
    thumb: [0, 0, 0, 0],      // [metacarpal-flex, proximal-flex, distal-flex]
    thumbSpread: [0, 0, 0, 0]
  };

  // vingers: per vinger twee hoeken zoeken zodat de vingertop net om de linkerrand van de telefoon krult
  const fParams = {};
  FINGERS.forEach(f => (fParams[f] = [-.3, -1.2]));
  const fingerFlex = p => [0, p[0], p[1], p[1] * .55, 0];
  function fingerEnd(f, p) {
    const r = runChain(fingerRel[f], rest.wrist.p, rest.wrist.q, fingerFlex(p), [], null);
    return V().copy(r.P).applyQuaternion(handQ).add(handP);
  }
  function applyFingers(edgeX = -.0415, frontZ = .0015, ySpread = null) {
    const wr = rest.wrist;
    toPhone(wr.p, wr.q, bones.wrist.position, bones.wrist.quaternion);
    FINGERS.forEach((f, i) => {
      const natural = fingerEnd(f, [0, 0]);
      const ty = ySpread ? ySpread[i] : natural.y;
      fParams[f] = ik2(p => fingerEnd(f, p), fParams[f], V(edgeX, ty, frontZ));
      runChain(fingerRel[f], wr.p, wr.q, fingerFlex(fParams[f]), [], setBone);
    });
  }
  // gedempte Gauss-Newton met 2 parameters, op x en z (y blijft vrij)
  function ik2(fn, p0, target) {
    const p = p0.slice(), eps = 1e-3;
    for (let it = 0; it < 12; it++) {
      const c = fn(p), ex = target.x - c.x, ez = target.z - c.z;
      if (ex * ex + ez * ez < 1e-9) break;
      const J = [0, 1].map(k => { const q = p.slice(); q[k] += eps; const d = fn(q); return [(d.x - c.x) / eps, (d.z - c.z) / eps]; });
      const a = J[0][0] ** 2 + J[0][1] ** 2 + 1e-4, bb = J[0][0] * J[1][0] + J[0][1] * J[1][1], d = J[1][0] ** 2 + J[1][1] ** 2 + 1e-4;
      const g0 = J[0][0] * ex + J[0][1] * ez, g1 = J[1][0] * ex + J[1][1] * ez, det = a * d - bb * bb || 1e-9;
      p[0] = clamp(p[0] + clamp((d * g0 - bb * g1) / det, -.3, .3), -1.7, .4);
      p[1] = clamp(p[1] + clamp((a * g1 - bb * g0) / det, -.3, .3), -1.9, 0);
    }
    return p;
  }

  // duim-IK: drie hoeken zoeken zodat de duimtop op `target` (telefoon-ruimte) landt
  let tParams = [0, 0, -.2];          // [metacarpal-spread, metacarpal-flex, proximal+distal-flex]
  const tmpP = V(), tmpQ = Q();
  function thumbTip(params) {
    const r = runChain(thumbRel, rest.wrist.p, rest.wrist.q,
      [params[1], params[2], params[2] * .8, 0], [params[0], 0, 0, 0], null);
    return tmpP.copy(r.P).applyQuaternion(handQ).add(handP).clone();
  }
  function solveThumb(target) {
    const eps = 1e-3;
    for (let it = 0; it < 8; it++) {
      const cur = thumbTip(tParams), err = target.clone().sub(cur);
      if (err.lengthSq() < 1e-8) break;
      // Jacobiaan met eindige verschillen
      const J = [0, 1, 2].map(k => { const p2 = tParams.slice(); p2[k] += eps; return thumbTip(p2).sub(cur).divideScalar(eps); });
      // gedempte kleinste kwadraten (3x3)
      const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], g = [0, 0, 0], lam = 1e-4;
      for (let a = 0; a < 3; a++) { g[a] = J[a].dot(err); for (let b = 0; b < 3; b++) A[a][b] = J[a].dot(J[b]) + (a === b ? lam : 0); }
      const d = solve3(A, g);
      for (let k = 0; k < 3; k++) tParams[k] = clamp(tParams[k] + clamp(d[k], -.3, .3), -1.6, 1.6);
    }
    runChain(thumbRel, rest.wrist.p, rest.wrist.q,
      [tParams[1], tParams[2], tParams[2] * .8, 0], [tParams[0], 0, 0, 0], setBone);
  }
  function solve3(A, b) {
    const m = A.map((r, i) => [...r, b[i]]);
    for (let i = 0; i < 3; i++) {
      let p = i; for (let r = i + 1; r < 3; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r;
      [m[i], m[p]] = [m[p], m[i]];
      const d = m[i][i] || 1e-9;
      for (let r = 0; r < 3; r++) if (r !== i) { const f = m[r][i] / d; for (let c = i; c < 4; c++) m[r][c] -= f * m[i][c]; }
    }
    return [m[0][3] / (m[0][0] || 1e-9), m[1][3] / (m[1][1] || 1e-9), m[2][3] / (m[2][2] || 1e-9)];
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // armature zelf op identiteit, zodat bot-posities in telefoon-ruimte staan
  root.traverse(o => { if (o.name === "Armature") { o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); } });

  return { root, mesh, bones, pose, setPlacement, setPlacementAnchor, applyFingers, solveThumb, thumbTip, fingerEnd, get thumbParams() { return tParams; }, get fingerParams() { return fParams; } };
}
