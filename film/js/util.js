export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const rnd = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export const NOISE = /* glsl */`
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;

/* Een zacht, rond lichtvlekje als textuur (voor bokeh en gloed op gezichten) */
export function glowTexture(THREE, inner = "rgba(255,255,255,1)") {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(.35, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* Silhouet van een zittende of staande persoon: romp, schouders, hoofd. Bewust zonder gezicht. */
export function figure(THREE, { color = 0x0d1018, sitting = false, bow = .35, scale = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .9 });
  const g = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.17, sitting ? .32 : .5, 6, 14), m);
  torso.scale.set(1, 1, .62);
  torso.position.y = sitting ? .62 : .98;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 16), m);
  head.scale.set(.9, 1.08, 1);
  const neck = new THREE.Group(); neck.position.y = sitting ? .98 : 1.43; neck.add(head); head.position.set(0, .13, 0);
  neck.rotation.x = bow;   // hoofd omlaag
  g.add(torso, neck);
  if (!sitting) {
    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .6, 6, 12), m);
    legs.scale.set(1.25, 1, .7); legs.position.y = .42; g.add(legs);
  }
  g.scale.setScalar(scale);
  g.userData = { torso, neck, head, mat: m };
  return g;
}
