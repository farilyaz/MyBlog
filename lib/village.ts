import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import type { Shot } from "@/lib/shots";

const V = THREE.Vector3;
const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const WATER = -0.35;

export function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/** The river's centre line: it crosses the village, then bends into the hills. */
const riverZ = (x: number) => 6 + 1.1 * Math.sin(x * 0.2) - Math.max(0, x - 9) * 0.75;

function groundY(x: number, z: number) {
  const bank = smooth(Math.abs(z - riverZ(x)), 2.6, 4.4);
  const bumps = 0.14 * Math.sin(x * 0.9 + z * 0.4) + 0.12 * Math.sin(z * 1.1 - x * 0.35);
  const hills =
    smooth(Math.abs(x), 14, 38) * (4 + 1.6 * Math.sin(z * 0.16 + x * 0.1)) +
    smooth(-z, 13, 48) * (3.4 + 1.8 * Math.sin(x * 0.17 + 1)) +
    3.4 * Math.exp(-((x + 8.5) ** 2 + (z + 8) ** 2) / 22) +
    1.4 * Math.exp(-((x - 8) ** 2 + (z + 11) ** 2) / 30);
  return -1.3 + bank * (1.5 + bumps + hills);
}

/** Collects coloured primitives into a single mesh. */
export class Kit {
  parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute("uv");
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }
  box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }
  cyl(a: number, b: number, h: number, color: number, x = 0, y = 0, z = 0, sides = 8, rx = 0, rz = 0) {
    return this.add(new THREE.CylinderGeometry(a, b, h, sides), color, x, y, z, rx, 0, rz);
  }
  blob(r: number, color: number, x: number, y: number, z: number, detail = 1) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), color, x, y, z);
  }
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number) {
    const dir = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r, r, dir.length(), 5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir.normalize()));
    const m = a.clone().add(b).multiplyScalar(0.5);
    return this.add(g, color, m.x, m.y, m.z);
  }
  /** Moves everything added since `from`. */
  place(from: number, x: number, y: number, z: number, ry = 0, scale = 1) {
    const m = new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new V(scale, scale, scale));
    for (const g of this.parts.slice(from)) g.applyMatrix4(m);
  }
  mesh(material: THREE.Material, shadow = true) {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), material);
    this.parts.forEach((g) => g.dispose());
    mesh.castShadow = mesh.receiveShadow = shadow;
    return mesh;
  }
}

/** A gabled roof whose slopes curve outward at the eaves. */
export function curvedRoof(w: number, d: number, h: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-d / 2, -0.14);
  for (let i = 0; i <= 14; i++) {
    const t = i / 7 - 1;
    shape.lineTo((t * d) / 2, h * Math.pow(1 - Math.abs(t), 1.4));
  }
  shape.lineTo(d / 2, -0.14);
  const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
  return g.translate(0, 0, -w / 2).rotateY(Math.PI / 2);
}

export function pagodaRoof(r: number, h: number) {
  const points = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    points.push(new THREE.Vector2(0.12 + t * r, h * Math.pow(1 - t, 1.7) + (t === 1 ? 0.07 : 0)));
  }
  points.push(new THREE.Vector2(0.12, -0.08));
  return new THREE.LatheGeometry(points.reverse(), 4).rotateY(Math.PI / 4);
}

const skyShader = {
  vertex: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragment: `varying vec3 vDir; uniform float night, time;
  float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
  void main(){
    vec3 d = normalize(vDir); float y = max(d.y, 0.);
    vec3 day = mix(vec3(1.,.63,.36), vec3(.98,.74,.55), smoothstep(0.,.07,y));
    day = mix(day, vec3(.45,.68,.74), smoothstep(.05,.3,y));
    vec3 dark = mix(vec3(.11,.13,.3), vec3(.018,.027,.1), smoothstep(0.,.28,y));
    vec3 c = mix(day, dark, night);
    vec3 orb = normalize(mix(vec3(.2,.105,-1.), vec3(.17,.135,-1.), night));
    float a = distance(d, orb);
    float size = mix(.052,.032,night);
    c += mix(vec3(.6,.22,.06), vec3(.16,.2,.36), night) * exp(-a*mix(6.,9.,night));
    c = mix(c, mix(vec3(3.2,.36,.13), vec3(1.5,1.45,1.2), night), smoothstep(size,size-.004,a));
    vec2 p = vec2(atan(d.x,-d.z)*5., d.y*38.);
    float cloud = smoothstep(.55,.8, noise(p+vec2(time*.02,0.))*.65 + noise(p*2.3-vec2(time*.03,0.))*.35) * smoothstep(.015,.05,y);
    c = mix(c, mix(vec3(1.25,.82,.64), vec3(.12,.14,.29), night), cloud*.6);
    vec2 q = vec2(atan(d.x,-d.z)*70., d.y*70.); vec2 id=floor(q); float s=hash(id);
    c += night*step(.965,s)*smoothstep(.22,.05,length(fract(q)-.5))*(.5+.5*sin(time*2.+s*700.))*smoothstep(.03,.1,y);
    gl_FragColor = vec4(c,1.);
  }`,
};

const waterShader = {
  name: "Water",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, night: { value: 0 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vPos; void main(){ vUv = textureMatrix*vec4(position,1.); vPos=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, night; varying vec4 vUv; varying vec3 vPos;
  float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
  float ring(vec2 c, float s){ float r=length(vPos.xz-c), t=fract(time*s); return smoothstep(.06,.0,abs(r-t*1.3))*(1.-t); }
  void main(){
    float rz = 6.+1.1*sin(vPos.x*.2)-max(0.,vPos.x-9.)*.75;
    float shore = abs(vPos.z-rz);
    vec2 p = vec2(vPos.x-time*.75, vPos.z);
    float n = noise(p*vec2(.7,2.4)), m = noise(p*vec2(1.5,5.)+9.);
    vec2 uv = vUv.xy/vUv.w; uv.x += (n-.5)*.018; uv.y += (m-.5)*.03;
    vec3 refl = texture2D(tDiffuse, uv).rgb;
    vec3 deep = mix(vec3(.05,.3,.34), vec3(.015,.055,.14), night);
    vec3 c = mix(deep, refl, mix(.5,.62,night));
    c += mix(vec3(.2,.32,.3), vec3(.04,.07,.13), night)*smoothstep(3.1,3.75,shore);
    vec3 foam = mix(vec3(1.,.93,.8), vec3(.3,.4,.6), night);
    c += foam*.35*smoothstep(.79,.88,n*.6+m*.5);
    c += foam*.6*smoothstep(3.5,3.66,shore+.16*sin(vPos.x*2.+time*1.4)+.12*n);
    float churn = exp(-pow((vPos.x+3.2)*.55,2.)-pow((vPos.z-2.9)*1.1,2.));
    c += foam*churn*step(.48,noise(p*3.+time))*.8;
    c += foam*(ring(vec2(.7,6.5),.35)+ring(vec2(.7,6.5),.35*.73)*.6)*.6;
    gl_FragColor = vec4(c,1.);
  }`,
};

const brightShader = `uniform sampler2D map; varying vec2 vUv;
  void main(){ vec3 c=min(texture2D(map,vUv).rgb,vec3(4.)); float m=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.15,2.,m),1.); }`;

const blurShader = `uniform sampler2D map; uniform vec2 dir; varying vec2 vUv;
  void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-7;i<=7;i++){ float k=exp(-float(i*i)/18.); c+=texture2D(map,vUv+dir*float(i)).rgb*k; w+=k; } gl_FragColor=vec4(c/w,1.); }`;

const rayShader = `uniform sampler2D map; uniform vec2 sun; varying vec2 vUv;
  void main(){ vec2 d=(sun-vUv)/32.*.95, p=vUv; vec3 c=vec3(0.); float k=1.; for(int i=0;i<32;i++){ p+=d; if(p.x>=0.&&p.x<=1.&&p.y>=0.&&p.y<=1.) c+=texture2D(map,p).rgb*k; k*=.975; } gl_FragColor=vec4(c/32.,1.); }`;

const postShader = `uniform sampler2D map, bloom, rays; uniform vec2 res, cursor; uniform float night, intro, wave, hover, edge; varying vec2 vUv;
  float b2(vec2 a){ a=floor(a); return fract(a.x/2.+a.y*a.y*.75); }
  float bayer(vec2 a){ return b2(a*.25)*.0625+b2(a*.5)*.25+b2(a); }
  void main(){
    vec2 aspect = vec2(res.x/res.y,1.);
    float fromCentre = length((vUv-vec2(.5,.42))*aspect);
    // A ring of coarse pixels and bent light sweeps out when the light changes.
    float ring = exp(-pow((fromCentre-wave*1.6)*9.,2.))*(1.-smoothstep(.6,1.,wave));
    vec2 uv = vUv + normalize((vUv-.5)+1e-4)*ring*.012;
    float block = ring>.3 ? 5. : 1.;
    uv = (floor(uv*res/block)+.5)*block/res;
    vec3 c = texture2D(map,uv).rgb;
    c += texture2D(bloom,uv).rgb*mix(.22,1.05,night);
    c += texture2D(rays,uv).rgb*mix(vec3(1.25,.95,.65),vec3(.55,.65,1.),night)*mix(.4,.9,night);
    float cd = length((vUv-cursor)*aspect);
    c += hover*mix(vec3(.2,.11,.04),vec3(.34,.17,.06),night)*exp(-cd*cd*26.)*(c+.16)*2.4;
    c += ring*mix(vec3(.5,.24,.12),vec3(.15,.22,.5),night);
    c = 1.-exp(-c*1.5);
    c = pow(max(c,0.),vec3(1./2.2));
    float g = dot(c,vec3(.299,.587,.114));
    c = max(mix(vec3(g),c,1.45),0.);
    // Split tone: cool shadows, warm highlights.
    c *= mix(mix(vec3(.9,.9,1.16),vec3(.82,.9,1.25),night), vec3(1.05,1.,.92), smoothstep(.1,.75,g));
    vec2 q = vUv-.5; c *= 1.-dot(q,q)*mix(.3,.6,night);
    float l = max(max(c.r,max(c.g,c.b)),.001);
    float steps = 6.;
    float k = min(floor(l*steps + bayer(gl_FragCoord.xy)*.96+.02)/steps,1.);
    c *= mix(1.,k/l,.82);
    vec3 ink = mix(vec3(.075,.035,.1),vec3(.02,.022,.065),night);
    c = ink*(1.-c)+c;
    float reveal = intro*1.9 - fromCentre*.8;
    // Dissolve into whatever is behind the canvas, and into the page below it.
    float cell = bayer(floor(gl_FragCoord.xy/2.));
    float keep = step(cell,reveal) * (edge>0. ? step(cell+.01,smoothstep(0.,edge,vUv.y)) : 1.);
    gl_FragColor = vec4(clamp(c,0.,1.)*keep,keep);
  }`;

type Framing = { from: [number, number, number]; to: [number, number, number]; fov: number; narrow: number };

const framings: Record<Exclude<Shot, "home">, Framing> = {
  fisherman: { from: [-4.5, 3.6, 20], to: [1.2, 1.1, 3], fov: 27, narrow: 34 },
  wheel: { from: [0.5, 3.9, 21], to: [-2.8, 1.4, 0], fov: 27, narrow: 34 },
  windmill: { from: [-13.5, 8, 17], to: [-7.6, 4.3, -8], fov: 31, narrow: 38 },
  torii: { from: [2.5, 4, 23], to: [7, 2.2, -2], fov: 27, narrow: 36 },
};

export function mountVillage(canvas: HTMLCanvasElement, startAtNight: boolean, shot: Shot = "home") {
  const framing = shot === "home" ? null : framings[shot];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const random = seeded(77);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 46, 135);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400);
  const shared = { night: { value: startAtNight ? 1 : 0 }, time: { value: 0 } };

  const matte = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });

  scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), new THREE.ShaderMaterial({ uniforms: shared, vertexShader: skyShader.vertex, fragmentShader: skyShader.fragment, side: THREE.BackSide, depthWrite: false, fog: false })));

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-17, 18, 20);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -25, right: 25, top: 22, bottom: -20, near: 1, far: 80 });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.05;
  scene.add(hemi, key);

  // Land
  {
    const g = new THREE.PlaneGeometry(170, 130, 190, 150).rotateX(-Math.PI / 2).translate(0, 0, -38).toNonIndexed();
    g.deleteAttribute("uv");
    const p = g.attributes.position;
    const colors = new Float32Array(p.count * 3);
    const palette = [0x6f8f45, 0x7c9a4a, 0x5f8445, 0x88a04f].map((c) => new THREE.Color(c));
    const sand = new THREE.Color(0xd9b983);
    const path = new THREE.Color(0xd0aa78);
    for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)));
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      let c = palette[Math.floor(random() * 4)];
      const shore = Math.abs(z - riverZ(x));
      if (shore < 4.25) c = sand;
      else if (Math.abs(z - (-0.6 + 0.5 * Math.sin(x * 0.4))) < 0.6 && Math.abs(x) < 13) c = path;
      for (let j = 0; j < 3; j++) c.toArray(colors, (i + j) * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const land = new THREE.Mesh(g, matte);
    land.receiveShadow = true;
    scene.add(land);
  }

  // Mountain
  {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      pts.push(new THREE.Vector2(2.6 + 52 * Math.pow(t, 1.55), 26 * (1 - t)));
    }
    const g = new THREE.LatheGeometry(pts.reverse(), 40).toNonIndexed();
    g.deleteAttribute("uv");
    const p = g.attributes.position;
    const colors = new Float32Array(p.count * 3);
    const snow = new THREE.Color(0xffffff);
    const rock = new THREE.Color(0x6f82b5);
    const haze = new THREE.Color(0xb08c96);
    const mixed = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const angle = Math.atan2(p.getZ(i), p.getX(i));
      const line = 16.5 + 2.2 * Math.sin(angle * 9) + 1.2 * Math.sin(angle * 17);
      mixed.copy(haze).lerp(p.getY(i) > line ? snow : rock, smooth(p.getY(i), 2, 15)).toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const mountain = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, side: THREE.DoubleSide }));
    mountain.position.set(-13, -2, -105);
    scene.add(mountain);
  }

  const town = new Kit();
  const lit = new Kit();
  const lights: THREE.Vector3[] = [];
  const chimneys: THREE.Vector3[] = [];
  const WOOD = 0x5a3828;
  const DARK = 0x35262a;
  const CREAM = 0xf2dfbd;
  const RED = 0xc8432f;

  function house(x: number, z: number, w: number, d: number, ry: number, roof: number, chimney = false) {
    const a = town.parts.length;
    const b = lit.parts.length;
    const h = 1.35;
    town.box(w + 0.35, 0.8, d + 0.35, 0x8b8178, 0, -0.2, 0).box(w, h, d, CREAM, 0, h / 2 + 0.2, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) town.box(0.13, h, 0.13, DARK, (sx * w) / 2, h / 2 + 0.2, (sz * d) / 2);
    for (const y of [0.28, h + 0.12]) town.box(w + 0.14, 0.11, d + 0.1, WOOD, 0, y, 0);
    for (let i = 0; i < 3; i++) {
      const px = (i - 1) * w * 0.3;
      lit.box(w * 0.22, 0.75, 0.05, 0xffc268, px, 0.86, d / 2 + 0.02);
      for (const k of [-0.5, 0, 0.5]) town.box(0.045, 0.78, 0.05, DARK, px + k * w * 0.22, 0.86, d / 2 + 0.05);
      town.box(w * 0.22, 0.045, 0.05, DARK, px, 0.9, d / 2 + 0.05);
    }
    lit.box(0.05, 0.6, d * 0.35, 0xffc268, w / 2 + 0.02, 0.9, 0);
    town.add(curvedRoof(w + 1, d + 1.35, 1.75), roof, 0, h + 0.28, 0);
    town.box(w + 1.15, 0.2, 0.28, DARK, 0, h + 1.98, 0);
    for (const s of [-1, 1]) {
      town.box(0.09, 0.75, 0.09, DARK, s * (w / 2 + 0.42), h + 2.1, 0, 0.55);
      town.box(0.09, 0.75, 0.09, DARK, s * (w / 2 + 0.42), h + 2.1, 0, -0.55);
    }
    if (chimney) town.box(0.3, 0.6, 0.3, 0x6f625d, w * 0.25, h + 1.8, -0.4);
    const y = groundY(x, z);
    town.place(a, x, y, z, ry);
    lit.place(b, x, y, z, ry);
    if (chimney) chimneys.push(new V(w * 0.25, h + 2.2, -0.4).applyAxisAngle(new V(0, 1, 0), ry).add(new V(x, y, z)));
  }

  const millZ = riverZ(-3) - 6.15;
  house(-3, millZ, 3.2, 2.5, 0.12, 0x8c6446, true);
  house(-8.2, -2.3, 2.9, 2.2, 0.75, 0x46586b);
  house(2.3, -3.6, 3.1, 2.3, -0.5, 0x51606a, true);
  house(-2.5, -7.2, 2.8, 2.2, 1.1, 0x8c6446);
  house(6.2, -4.4, 2.5, 2, 1.2, 0x8c6446);
  house(-13, -4.5, 3, 2.2, 0.45, 0x51606a, true);
  house(3, -10.5, 2.6, 2, -0.6, 0x46586b);
  house(-5.5, -13, 2.6, 2, 0.2, 0x51606a);

  // Pagoda
  {
    const a = town.parts.length;
    const b = lit.parts.length;
    town.box(3.4, 0.9, 3.4, 0x8b8178, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const s = 1 - i * 0.16;
      const y = 0.45 + i * 1.5;
      town.box(2.1 * s, 1.2, 2.1 * s, RED, 0, y + 0.55, 0);
      lit.box(0.85 * s, 0.6, 2.13 * s, 0xffb454, 0, y + 0.6, 0);
      town.box(0.08, 0.65, 2.18 * s, DARK, 0, y + 0.6, 0);
      town.add(pagodaRoof(2.35 * s, 0.75), 0x3e5360, 0, y + 1.15, 0);
    }
    town.cyl(0.05, 0.09, 1.6, 0xe2b04e, 0, 7.5, 0, 6);
    for (let i = 0; i < 4; i++) town.cyl(0.2, 0.2, 0.05, 0xe2b04e, 0, 7.1 + i * 0.22, 0);
    town.place(a, 9.5, groundY(9.5, -11), -11, 0.2);
    lit.place(b, 9.5, groundY(9.5, -11), -11, 0.2);
  }

  // Torii in the river
  {
    const a = town.parts.length;
    for (const s of [-1, 1]) {
      town.cyl(0.17, 0.22, 4.2, RED, s * 1.45, 0.9, 0, 8, 0, s * 0.045);
      town.cyl(0.29, 0.29, 0.5, DARK, s * 1.55, -0.45, 0);
    }
    town.box(3.6, 0.24, 0.25, RED, 0, 2.25, 0).box(0.35, 0.55, 0.2, DARK, 0, 2.6, 0.05);
    for (let i = 0; i < 9; i++) {
      const t = i / 4 - 1;
      const y = 2.95 + t * t * 0.28;
      town.box(0.56, 0.25, 0.36, RED, t * 2.1, y, 0, 0, 0, t * 0.22).box(0.58, 0.12, 0.5, DARK, t * 2.1, y + 0.18, 0, 0, 0, t * 0.22);
    }
    town.place(a, 7.2, 0, riverZ(7.2) - 0.8, -0.1);
  }

  // Arched bridge
  {
    const bx = -10.5;
    const bz = riverZ(bx);
    for (let i = 0; i < 25; i++) {
      const t = i / 12 - 1;
      const y = 0.35 + 1.35 * (1 - t * t);
      town.box(1.7, 0.14, 0.42, 0x93583a, bx, y, bz + t * 4.6, Math.atan(0.587 * t));
      for (const s of [-1, 1]) {
        town.box(0.12, 0.12, 0.46, RED, bx + s * 0.85, y + 0.8, bz + t * 4.6, Math.atan(0.587 * t));
        if (i % 3 === 0) town.box(0.12, 0.85, 0.12, RED, bx + s * 0.85, y + 0.4, bz + t * 4.6);
      }
    }
    for (const t of [-0.45, 0.45]) for (const s of [-1, 1]) town.cyl(0.1, 0.12, 2.6, RED, bx + s * 0.65, 0, bz + t * 4.6);
  }

  function lantern(x: number, z: number, y = groundY(x, z)) {
    town.cyl(0.12, 0.2, 0.7, 0x8d8a84, x, y + 0.35, z, 6).box(0.5, 0.12, 0.5, 0x8d8a84, x, y + 0.72, z);
    lit.box(0.28, 0.32, 0.28, 0xffb347, x, y + 0.94, z);
    town.cyl(0.04, 0.48, 0.32, 0x77756f, x, y + 1.25, z, 4);
    lights.push(new V(x, y + 0.95, z));
  }
  lantern(0.6, 1.2);
  lantern(5.2, 0.8);
  lantern(-6.4, 1.0);
  lantern(-8.9, 11.6);
  lantern(4.6, 10.9);

  function paperLantern(p: THREE.Vector3) {
    lit.add(new THREE.SphereGeometry(0.19, 8, 6), 0xff5a30, p.x, p.y, p.z);
    town.cyl(0.08, 0.08, 0.07, DARK, p.x, p.y + 0.19, p.z);
    lights.push(p);
  }

  // Power poles: the river wheel lights the village
  const poles: [number, number][] = [[-5.2, 0.3], [-0.2, -1.4], [4.4, -1.8], [8, -2.6], [-10.2, 0.2]];
  const tops = poles.map(([x, z]) => {
    const y = groundY(x, z);
    town.cyl(0.07, 0.1, 3.9, WOOD, x, y + 1.9, z, 6).box(1.1, 0.09, 0.09, WOOD, x, y + 3.5, z);
    for (const s of [-0.45, 0.45]) town.cyl(0.06, 0.06, 0.17, 0xe8e2d2, x + s, y + 3.63, z, 6);
    return new V(x, y + 3.7, z);
  });
  const millTop = new V(-3, groundY(-3, millZ) + 2.3, millZ + 1.4);
  const wires = [[tops[0], millTop], [millTop, tops[1]], [tops[1], tops[2]], [tops[2], tops[3]], [tops[0], tops[4]]].map(([a, b]) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.65;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    town.add(new THREE.TubeGeometry(curve, 10, 0.025, 4), DARK);
    for (const t of [0.3, 0.7]) {
      const p = curve.getPoint(t);
      p.y -= 0.26;
      paperLantern(p);
    }
    return curve;
  });
  town.box(0.75, 0.75, 0.6, 0x566c70, -0.95, groundY(-1, millZ + 1.7) + 0.45, millZ + 1.7);
  lit.box(0.12, 0.12, 0.05, 0x7dffb0, -0.95, groundY(-1, millZ + 1.7) + 0.6, millZ + 2.02);

  // Trees
  function pine(x: number, z: number, s: number) {
    const y = groundY(x, z);
    town.cyl(0.1 * s, 0.18 * s, 1.2 * s, WOOD, x, y + 0.5 * s, z, 6);
    for (let i = 0; i < 4; i++) town.add(new THREE.ConeGeometry((1.15 - i * 0.22) * s, 1.15 * s, 7), [0x31594a, 0x3a654d, 0x477551, 0x568257][i], x, y + (1.25 + i * 0.65) * s, z, 0, i + x);
  }
  function cherry(x: number, z: number, s: number) {
    const y = groundY(x, z);
    const top = new V(x + 0.25 * s, y + 1.7 * s, z);
    town.rod(new V(x, y - 0.2, z), top, 0.17 * s, 0x5b3733);
    for (let i = 0; i < 3; i++) town.rod(top, top.clone().add(new V((i - 1) * 0.9 * s, 0.8 * s, (i % 2) * 0.5 * s)), 0.09 * s, 0x5b3733);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const r = Math.sqrt(i / 13) * 1.5 * s;
      town.blob((0.55 + random() * 0.35) * s, [0xf7a8b8, 0xffc3c9, 0xeb8fa8, 0xffd7d5][i % 4], top.x + Math.cos(a) * r, top.y + (0.85 + (1 - i / 13) * 0.7 + random() * 0.25) * s, top.z + Math.sin(a) * r * 0.8);
    }
  }
  cherry(-6, 0.6, 0.85);
  cherry(0.9, -0.2, 0.8);
  cherry(8, 0.4, 0.9);
  cherry(-13.4, 12.2, 1.5);
  cherry(12.8, 10.2, 1.45);
  cherry(-0.8, -9.8, 0.9);
  cherry(5.6, -8, 0.95);
  cherry(-11.7, -1, 0.95);
  for (let i = 0; i < 190; i++) {
    const x = (random() - 0.5) * 80;
    const z = -9 - random() * 46;
    const inVillage = Math.abs(x) < 11.5 && z > -17;
    if (inVillage || Math.abs(z - riverZ(x)) < 5.5) continue;
    pine(x, z, 0.8 + random() * 0.9);
  }
  for (const [x, z] of [[-16, 2], [-18, -1], [-15, -7], [14.5, -9], [16.5, 8], [-17, 11]] as const) if (Math.abs(z - riverZ(x)) > 4.3) pine(x, z, 1.25);

  // Banks: stones, reeds and grass
  for (let i = 0; i < 130; i++) {
    const x = (random() - 0.5) * 34;
    const side = random() < 0.5 ? -1 : 1;
    const z = riverZ(x) + side * (3.35 + random() * 0.8);
    if (side < 0 && x > -5 && x < -1) continue;
    const y = groundY(x, z);
    if (random() < 0.55) town.blob(0.13 + random() * 0.28, [0x84848a, 0x9c958b, 0x6d7480][i % 3], x, y + 0.03, z, 0);
    else for (let k = 0; k < 4; k++) town.add(new THREE.ConeGeometry(0.035, 0.6 + random() * 0.6, 3), 0x839b4c, x + random() * 0.3, y + 0.35, z + random() * 0.3, 0, 0, (random() - 0.5) * 0.4);
  }
  for (let i = 0; i < 420; i++) {
    const x = (random() - 0.5) * 36;
    const z = riverZ(x) + 4.6 + random() * 7;
    town.add(new THREE.ConeGeometry(0.05, 0.25 + random() * 0.35, 3), [0x789447, 0x8ea653, 0x5e8245][i % 3], x, groundY(x, z) + 0.12, z, 0, 0, (random() - 0.5) * 0.5);
    if (i % 9 === 0) town.blob(0.07, [0xffd46b, 0xffece0, 0xf18ea1][i % 3], x + 0.1, groundY(x, z) + 0.32, z, 0);
  }

  // Dock and boat
  const dockX = 2.6;
  const dockEnd = riverZ(dockX) + 0.75;
  for (let i = 0; i < 12; i++) town.box(1.5, 0.11, 0.27, i % 2 ? 0x98694a : 0x875c42, dockX, 0.12, dockEnd + i * 0.31);
  for (const s of [-0.65, 0.65]) for (const z of [0.1, 1.7, 3.2]) town.cyl(0.09, 0.09, 1.9, WOOD, dockX + s, -0.4, dockEnd + z);
  town.cyl(0.24, 0.19, 0.34, 0xb27a4d, dockX + 0.45, 0.34, dockEnd + 0.75);
  const boatKit = new Kit();
  boatKit.add(new THREE.CylinderGeometry(0.55, 0.4, 0.4, 4).rotateY(Math.PI / 4).scale(2.1, 1, 0.9), 0x734734).box(1.35, 0.06, 0.56, 0x3d2925, 0, 0.19, 0);
  boatKit.box(0.12, 0.08, 0.65, 0xb9835c, 0.25, 0.25, 0).box(1.6, 0.05, 0.08, 0xb9835c, 0.1, 0.3, 0.1, 0, 0.4, 0.06);
  const boat = boatKit.mesh(matte);
  scene.add(boat);

  // Windmill
  const wm = new V(-8.5, groundY(-8.5, -8), -8);
  town.cyl(0.95, 1.55, 4.8, 0xe7d4b4, wm.x, wm.y + 2.2, wm.z, 8);
  for (const y of [0.3, 2, 3.7]) town.cyl(1.53 - y * 0.12, 1.57 - y * 0.12, 0.14, WOOD, wm.x, wm.y + y, wm.z, 8);
  town.cyl(0.05, 1.35, 1.3, 0x485b68, wm.x, wm.y + 5.2, wm.z, 8).box(0.6, 1.15, 0.2, DARK, wm.x, wm.y + 0.5, wm.z + 1.4);
  lit.box(0.42, 0.55, 0.15, 0xffbd60, wm.x, wm.y + 3, wm.z + 1.08);
  const sailKit = new Kit();
  for (let i = 0; i < 4; i++) {
    const a = sailKit.parts.length;
    sailKit.box(0.12, 3.5, 0.1, DARK, 0, 1.75, 0).box(0.75, 2.5, 0.035, 0xfff0d2, 0.42, 2.1, -0.02);
    for (let k = 0; k < 6; k++) sailKit.box(0.85, 0.05, 0.07, WOOD, 0.42, 0.9 + k * 0.49, 0.02);
    sailKit.box(0.05, 2.5, 0.07, WOOD, 0.82, 2.1, 0.02);
    for (const g of sailKit.parts.slice(a)) g.rotateZ((i * Math.PI) / 2);
  }
  sailKit.cyl(0.24, 0.24, 0.5, WOOD, 0, 0, 0, 8, Math.PI / 2);
  const sails = sailKit.mesh(matte);
  sails.position.set(wm.x, wm.y + 4.15, wm.z + 1.45);
  scene.add(sails);

  // Water wheel
  const wheelKit = new Kit();
  for (const z of [-0.4, 0.4]) {
    wheelKit.add(new THREE.TorusGeometry(1.65, 0.1, 5, 24), WOOD, 0, 0, z).add(new THREE.TorusGeometry(1.2, 0.05, 4, 20), WOOD, 0, 0, z);
    for (let i = 0; i < 4; i++) wheelKit.box(0.1, 3.3, 0.09, 0x835438, 0, 0, z, 0, 0, (i * Math.PI) / 4);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    wheelKit.box(0.07, 0.6, 0.9, 0xa66d45, Math.sin(a) * 1.6, Math.cos(a) * 1.6, 0, 0, 0, -a);
  }
  wheelKit.cyl(0.13, 0.13, 2.4, DARK, 0, 0, -0.5, 8, Math.PI / 2);
  const wheel = wheelKit.mesh(matte);
  const wheelAt = new V(-3, 0.85, riverZ(-3) - 2.85);
  wheel.position.copy(wheelAt);
  scene.add(wheel);

  // Fisherman, facing down-river
  const man = new THREE.Group();
  const body = new Kit();
  body.add(new THREE.CylinderGeometry(0.23, 0.34, 0.72, 7), 0x315a83, 0, 0.52, 0, 0, 0, 0.1);
  body.blob(0.2, 0xe2a77e, -0.06, 1.03, 0).add(new THREE.ConeGeometry(0.54, 0.34, 10), 0xe5bd68, -0.06, 1.25, 0, 0, 0, 0.08);
  body.box(0.48, 0.17, 0.17, 0x263d58, -0.3, 0.27, 0.14).box(0.48, 0.17, 0.17, 0x263d58, -0.3, 0.27, -0.14);
  body.box(0.15, 0.5, 0.15, 0x263d58, -0.52, 0.02, 0.14).box(0.15, 0.5, 0.15, 0x263d58, -0.52, 0.02, -0.14);
  body.rod(new V(-0.08, 0.76, 0.2), new V(-0.52, 0.67, 0.05), 0.075, 0x315a83).rod(new V(-0.08, 0.76, -0.2), new V(-0.52, 0.67, -0.02), 0.075, 0x315a83);
  man.add(body.mesh(matte));
  const rod = new THREE.Group();
  rod.add(new Kit().rod(new V(0.2, -0.1, 0), new V(-1.75, 1.2, 0), 0.028, 0x7b4c2d).mesh(matte));
  rod.position.set(-0.5, 0.68, 0);
  man.add(rod);
  man.position.set(dockX - 0.35, 0.17, dockEnd + 0.4);
  man.scale.setScalar(1.5);
  scene.add(man);
  const lineGeometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
  const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: 0xfff1d5 }));
  line.frustumCulled = false;
  scene.add(line);
  const bobAt = new V(0.7, WATER, 6.5);
  const bobber = new Kit().blob(0.11, 0xf04a30, 0, 0, 0).blob(0.07, 0xffffff, 0, 0.11, 0).mesh(matte);
  scene.add(bobber);
  const fishKit = new Kit();
  fishKit.add(new THREE.SphereGeometry(0.22, 8, 6).scale(1.8, 1, 0.7), 0xff8a4c).add(new THREE.ConeGeometry(0.2, 0.32, 4), 0xffd2a4, 0.48, 0, 0, 0, 0, Math.PI / 2);
  const fish = fishKit.mesh(matte);
  fish.visible = false;
  scene.add(fish);

  scene.add(town.mesh(matte), lit.mesh(glow, false));

  const water = new Reflector(new THREE.PlaneGeometry(90, 70), { textureWidth: 512, textureHeight: 512, clipBias: 0.003, shader: waterShader });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, WATER, -10);
  scene.add(water);
  const waterUniforms = (water.material as THREE.ShaderMaterial).uniforms;

  // Mist, drawn as dithered holes rather than soft transparency
  const mistMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vPos; void main(){ vUv=uv; vPos=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float time, night; varying vec2 vUv; varying vec3 vPos;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
    float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
    float b2(vec2 a){ a=floor(a); return fract(a.x/2.+a.y*a.y*.75); }
    float bayer(vec2 a){ return b2(a*.25)*.0625+b2(a*.5)*.25+b2(a); }
    void main(){ vec2 p=vec2(vPos.x*.16-time*.1+vPos.z,vPos.y*.6); float n=noise(p)*.65+noise(p*2.7)*.35;
      float a=smoothstep(.35,.8,n)*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.3,vUv.y)*smoothstep(0.,.15,vUv.x)*smoothstep(1.,.85,vUv.x);
      if(a*mix(.36,.34,night)<bayer(gl_FragCoord.xy)) discard;
      gl_FragColor=vec4(mix(vec3(1.,.78,.64),vec3(.15,.2,.42),night),1.); }`,
  });
  for (const [z, y, h, w] of [[-19, 3.6, 5, 64], [-31, 6, 7, 90], [1.9, 0.5, 1.5, 44]]) {
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mistMaterial);
    mist.position.set(0, y, z);
    scene.add(mist);
  }

  const lamps = [new V(0.6, 1.8, 1.4), new V(-6, 2.2, 1.2), new V(4.8, 1.9, 0.8), new V(dockX - 0.2, 1.7, dockEnd + 1.6), new V(8.5, 4, -8), new V(-8, 2.2, 11.4)].map((p) => {
    const l = new THREE.PointLight(0xff9a45, 0, 13, 1.6);
    l.position.copy(p);
    scene.add(l);
    return l;
  });

  // Lantern halos, fireflies and the current running along the wires
  const FLIES = 46;
  const PULSES = wires.length * 2;
  const haloCount = lights.length + FLIES + PULSES;
  const haloPos = new Float32Array(haloCount * 3);
  const haloSize = new Float32Array(haloCount);
  lights.forEach((p, i) => {
    p.toArray(haloPos, i * 3);
    haloSize[i] = 1.9;
  });
  const flies = Array.from({ length: FLIES }, () => {
    const x = (random() - 0.5) * 24;
    const z = riverZ(x) + (random() < 0.5 ? -1 : 1) * (3 + random() * 3.5);
    return { x, z, y: 0.5 + random() * 1.5, o: random() * 9 };
  });
  haloSize.fill(0.32, lights.length, lights.length + FLIES);
  haloSize.fill(0.8, lights.length + FLIES);
  const haloGeometry = new THREE.BufferGeometry();
  haloGeometry.setAttribute("position", new THREE.BufferAttribute(haloPos, 3));
  haloGeometry.setAttribute("size", new THREE.BufferAttribute(haloSize, 1));
  const haloUniforms = { ...shared, height: { value: 400 } };
  const halos = new THREE.Points(
    haloGeometry,
    new THREE.ShaderMaterial({
      uniforms: haloUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float size; uniform float height; varying float s; void main(){ s=size; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=max(2.,size*height*1.6/-p.z); }`,
      fragmentShader: `uniform float night; varying float s; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*4.)*smoothstep(1.,.6,d); vec3 c=s<.5?vec3(.85,1.,.35):vec3(1.,.48,.16); float k=s<.5?night*1.3:(s<1.?.8:mix(.16,.6,night)); gl_FragColor=vec4(c*a*k,1.); }`,
    }),
  );
  halos.frustumCulled = false;
  scene.add(halos);

  const petalData = Array.from({ length: 170 }, () => ({ x: random() * 40 - 20, y: random() * 10, z: random() * 26 - 12, s: 0.4 + random(), o: random() * 7 }));
  const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 5), new THREE.MeshBasicMaterial({ color: 0xffb4c4, side: THREE.DoubleSide }), petalData.length);
  petals.frustumCulled = false;
  scene.add(petals);
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshBasicMaterial({ color: 0xffead7, transparent: true, opacity: 0.32, depthWrite: false }), chimneys.length * 8);
  smoke.frustumCulled = false;
  scene.add(smoke);

  // Post
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
  const small = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const bright = small();
  const blurA = small();
  const blurB = small();
  const rayTarget = small();
  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ uniforms, fragmentShader, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`, depthTest: false, depthWrite: false });
  const postUniforms = {
    map: { value: target.texture },
    bloom: { value: blurB.texture },
    rays: { value: rayTarget.texture },
    res: { value: new THREE.Vector2() },
    cursor: { value: new THREE.Vector2(0.5, 0.5) },
    intro: { value: calm ? 2 : 0 },
    wave: { value: 1 },
    hover: { value: 0 },
    edge: { value: framing ? 0.34 : 0 },
    night: shared.night,
  };
  const blurUniforms = { map: { value: bright.texture }, dir: { value: new THREE.Vector2() } };
  const rayUniforms = { map: { value: bright.texture }, sun: { value: new THREE.Vector2() } };
  const passes = {
    bright: pass(brightShader, { map: { value: target.texture } }),
    blur: pass(blurShader, blurUniforms),
    rays: pass(rayShader, rayUniforms),
    final: pass(postShader, postUniforms),
  };
  const quad = new THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>(new THREE.PlaneGeometry(2, 2), passes.final);
  quad.frustumCulled = false;
  postScene.add(quad);
  function draw(material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(postScene, postCamera);
  }

  function resize() {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    const px = w > 1500 ? 3 : 2;
    const rw = Math.ceil(w / px);
    const rh = Math.ceil(h / px);
    renderer.setSize(rw, rh, false);
    target.setSize(rw, rh);
    for (const buffer of [bright, blurA, blurB, rayTarget]) buffer.setSize(Math.ceil(rw / 2), Math.ceil(rh / 2));
    postUniforms.res.value.set(rw, rh);
    haloUniforms.height.value = rh;
    camera.aspect = rw / rh;
    if (framing) camera.fov = camera.aspect < 1.6 ? framing.narrow : framing.fov;
    else camera.fov = camera.aspect < 1 ? 47 : camera.aspect < 1.4 ? 38 : 32;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const mouse = new THREE.Vector2();
  const look = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const cursorTo = new THREE.Vector2(0.5, 0.5);
  let hovering = false;
  let gust = 0;
  let catchT = -1;
  const toMouse = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  };
  // Generous targets, so they are easy to tap on a phone.
  const millTarget = new THREE.Sphere(sails.position.clone(), 3.6);
  const manTarget = new THREE.Sphere(man.position.clone().add(new V(-0.6, 0.8, 0)), 1.8);
  const hit = (e: PointerEvent) => {
    ray.setFromCamera(toMouse(e), camera);
    return ray.ray.intersectsSphere(manTarget) ? "man" : ray.ray.intersectsSphere(millTarget) ? "mill" : null;
  };
  const onMove = (e: PointerEvent) => {
    mouse.copy(toMouse(e));
    cursorTo.set(mouse.x * 0.5 + 0.5, mouse.y * 0.5 + 0.5);
    hovering = true;
    canvas.style.cursor = hit(e) ? "pointer" : "";
  };
  const onClick = (e: MouseEvent) => {
    const what = hit(e as PointerEvent);
    if (what === "mill") gust = 1;
    if (what === "man" && catchT < 0) catchT = 0;
  };
  canvas.addEventListener("pointermove", onMove);
  const onLeave = () => {
    hovering = false;
  };
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);

  let wantNight = startAtNight ? 1 : 0;
  const day = { fog: new THREE.Color(0xe9a98a), sky: new THREE.Color(0xe5edff), ground: new THREE.Color(0x6b7a70), key: new THREE.Color(0xffce94), white: new THREE.Color(0xffd7c9) };
  const dark = { fog: new THREE.Color(0x141a3d), sky: new THREE.Color(0x4a60b0), ground: new THREE.Color(0x151a35), key: new THREE.Color(0x8fa9ff), white: new THREE.Color(0x8b86ad) };
  const dummy = new THREE.Object3D();
  const tip = new V();
  const sunAt = new V();
  const up = new V(-1.75, 1.2, 0);
  let frame = 0;
  let onScreen = true;
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
  });
  visibility.observe(canvas);
  let last = performance.now();
  let t = 8;

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (!onScreen) {
      last = now;
      return;
    }
    // Transitions keep real time even when frames are throttled.
    const real = Math.min(0.5, Math.max(0, (now - last) / 1000));
    const dt = Math.min(0.05, real);
    last = now;
    const step = calm ? 0 : dt;
    if (!calm) {
      postUniforms.intro.value = Math.min(2, postUniforms.intro.value + real * (framing ? 1.3 : 0.75));
      postUniforms.wave.value = Math.min(1, postUniforms.wave.value + real * 0.6);
    }
    postUniforms.hover.value = lerp(postUniforms.hover.value, hovering ? 1 : 0, 1 - Math.exp(-dt * 5));
    postUniforms.cursor.value.lerp(cursorTo, 1 - Math.exp(-dt * 9));
    t += step;
    const n = (shared.night.value = calm ? wantNight : lerp(shared.night.value, wantNight, 1 - Math.exp(-real * 2.6)));
    shared.time.value = t;
    waterUniforms.time.value = t;
    waterUniforms.night.value = n;
    gust *= Math.exp(-step * 0.5);

    (scene.fog as THREE.Fog).color.lerpColors(day.fog, dark.fog, n);
    hemi.color.lerpColors(day.sky, dark.sky, n);
    hemi.groundColor.lerpColors(day.ground, dark.ground, n);
    hemi.intensity = lerp(1.15, 0.75, n);
    key.color.lerpColors(day.key, dark.key, n);
    key.intensity = lerp(2.9, 0.9, n);
    glow.color.setScalar(lerp(0.75, 1.9, n));
    lamps.forEach((l, i) => (l.intensity = n * (19 + Math.sin(t * 3 + i * 2) * 1.5)));
    smoke.material.color.lerpColors(day.white, dark.white, n).multiplyScalar(lerp(1, 0.55, n));
    (petals.material as THREE.MeshBasicMaterial).color.lerpColors(day.white, dark.white, n);

    sails.rotation.z -= step * (0.55 + gust * 5);
    wheel.rotation.z += step * 0.75;

    boat.position.set(-6.6 + Math.sin(t * 0.25) * 0.25, WATER + 0.13 + Math.sin(t * 1.3) * 0.04, riverZ(-6.6) + 1.3);
    boat.rotation.set(Math.sin(t * 1.1) * 0.04, 0.25, Math.sin(t * 0.9) * 0.03);

    // Fishing: a tap brings one leaping out of the water.
    let pull = Math.sin(t * 1.2) * 0.03;
    const dip = Math.max(0, Math.sin(t * 0.9)) ** 14 * 0.1;
    fish.visible = catchT >= 0;
    if (catchT >= 0) {
      catchT += dt / 1.7;
      const k = Math.min(catchT, 1);
      pull = -Math.sin(k * Math.PI) * 0.5;
      fish.position.set(bobAt.x - k * 1.6, WATER - 0.3 + Math.sin(k * Math.PI) * 2.5, bobAt.z - 0.5);
      fish.rotation.z = -1 + k * 2.1;
      if (catchT >= 1) catchT = -1;
    }
    rod.rotation.z = pull;
    man.updateMatrixWorld();
    tip.copy(up);
    rod.localToWorld(tip);
    bobber.position.set(bobAt.x, WATER + 0.05 + Math.sin(t * 2) * 0.035 - dip, bobAt.z);
    const lp = lineGeometry.attributes.position as THREE.BufferAttribute;
    lp.setXYZ(0, tip.x, tip.y, tip.z);
    lp.setXYZ(1, bobber.position.x, bobber.position.y + 0.1, bobber.position.z);
    lp.needsUpdate = true;

    flies.forEach((f, i) => {
      const k = (lights.length + i) * 3;
      haloPos[k] = f.x + Math.sin(t * 0.5 + f.o) * 0.9;
      haloPos[k + 1] = f.y + Math.sin(t * 0.9 + f.o * 2) * 0.35;
      haloPos[k + 2] = f.z + Math.cos(t * 0.4 + f.o) * 0.7;
    });
    wires.forEach((curve, i) => {
      for (let j = 0; j < 2; j++) curve.getPoint((t * 0.3 + i * 0.17 + j * 0.5) % 1, dummy.position).toArray(haloPos, (lights.length + FLIES + i * 2 + j) * 3);
    });
    haloGeometry.attributes.position.needsUpdate = true;

    petalData.forEach((p, i) => {
      p.x += step * (0.5 + gust * 7) * p.s;
      p.y -= step * 0.35 * p.s;
      if (p.y < -0.3) p.y = 9;
      if (p.x > 20) p.x = -20;
      dummy.position.set(p.x + Math.sin(t + p.o) * 0.5, p.y, p.z);
      dummy.rotation.set(t * p.s + p.o, t * 0.7 + p.o, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
    chimneys.forEach((c, i) => {
      for (let j = 0; j < 8; j++) {
        const k = (t * 0.11 + j / 8 + i * 0.07) % 1;
        dummy.position.set(c.x + k * 1.7 + Math.sin(k * 7 + i) * 0.2, c.y + k * 3.2, c.z);
        dummy.rotation.set(0, k * 3, 0);
        dummy.scale.setScalar(Math.sin(k * Math.PI) * (0.6 + k * 1.1));
        dummy.updateMatrix();
        smoke.setMatrixAt(i * 8 + j, dummy.matrix);
      }
    });
    smoke.instanceMatrix.needsUpdate = true;

    look.lerp(calm ? look : mouse, 1 - Math.exp(-dt * 2));
    const portrait = camera.aspect < 1;
    const yaw = 0.16 + look.x * 0.1 + (calm ? 0 : Math.sin(t * 0.13) * 0.03);
    const radius = 39;
    if (framing) {
      const [x, y, z] = framing.from;
      const drift = calm ? 0 : Math.sin(t * 0.17) * 0.35;
      camera.position.set(x + look.x * 1.1 + drift, y + look.y * 0.35, z);
      camera.lookAt(...framing.to);
    } else {
    camera.position.set(Math.sin(yaw) * radius, 10.4 + look.y * 0.8, Math.cos(yaw) * radius - 1);
    camera.lookAt(portrait ? -0.8 : 0, portrait ? 4.2 : 4.7, -1);
    }

    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    draw(passes.bright, bright);
    blurUniforms.map.value = bright.texture;
    blurUniforms.dir.value.set(2 / target.width, 0);
    draw(passes.blur, blurA);
    blurUniforms.map.value = blurA.texture;
    blurUniforms.dir.value.set(0, 2 / target.height);
    draw(passes.blur, blurB);
    sunAt.set(lerp(0.2, 0.17, n), lerp(0.105, 0.135, n), -1).normalize().multiplyScalar(290).project(camera);
    rayUniforms.sun.value.set(sunAt.x * 0.5 + 0.5, sunAt.y * 0.5 + 0.5);
    draw(passes.rays, rayTarget);
    draw(passes.final, null);
  }
  frame = requestAnimationFrame(tick);

  return {
    setNight(value: boolean) {
      const next = value ? 1 : 0;
      if (next !== wantNight && !calm) postUniforms.wave.value = 0;
      wantNight = next;
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      });
      quad.geometry.dispose();
      Object.values(passes).forEach((material) => material.dispose());
      [bright, blurA, blurB, rayTarget].forEach((buffer) => buffer.dispose());
      water.dispose();
      petals.dispose();
      smoke.dispose();
      key.shadow.dispose();
      target.dispose();
      renderer.dispose();
    },
  };
}
