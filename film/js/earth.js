import { clamp, lerp, smooth, easeInOut, easeOut, NOISE, glowTexture } from "./util.js";

export function buildEarth(THREE) {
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

  // één lichtje: het huis van Sam
  const spot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE), color: 0xbfd6ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  spot.position.copy(target).multiplyScalar(1.004); spot.scale.setScalar(.035); spot.material.opacity = 0; spin.add(spot);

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
  // scène 5: de camera trekt terug, de lichtjes reageren op jouw getal
  let shownOn = .5;
  function tally(t, time, dt, hours) {
    uni.uTime.value = time; cloudU.uTime.value = time; cloudU.uA.value = 0;
    const want = Math.min(1, .12 + hours / 6.5);
    shownOn = lerp(shownOn, want, Math.min(1, dt * 3));
    uni.uOn.value = shownOn;
    drift += dt * .03; spin.rotation.set(.12, drift, 0);
    const e = easeInOut(smooth(0, .35, t));
    const far = 4.4 * Math.max(1, .95 / cam.aspect);
    cam.position.set(0, .25, 1).normalize().multiplyScalar(lerp(1.6, far * (1 + hours * .015), e));
    cam.lookAt(0, 0, 0); cam.fov = 34; cam.updateProjectionMatrix();
    spot.material.opacity = 0;
  }
  // scène 6: dicht bij de straat, één lichtje gaat uit, de camera trekt terug
  function ending(t, time, dt) {
    uni.uTime.value = time; cloudU.uTime.value = time; cloudU.uA.value = 0;
    uni.uOn.value = 1; spin.rotation.set(0, 0, 0);
    const out = smooth(.35, .55, t), back = easeInOut(smooth(.45, 1, t));
    spot.material.opacity = (1 - out) * (.85 + .15 * Math.sin(time * 4));
    spot.scale.setScalar(lerp(.03, .045, back));
    const far = 4.4 * Math.max(1, .95 / cam.aspect);
    cam.position.copy(target).multiplyScalar(lerp(1.35, far, back));
    look.copy(target).multiplyScalar(1 - back);
    cam.lookAt(look); cam.fov = lerp(38, 34, back); cam.updateProjectionMatrix();
  }
  return { scene, cam, update, tally, ending };
}

