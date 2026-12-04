import * as THREE from "three";
import { Kit, curvedRoof, pagodaRoof, seeded } from "@/lib/village";

const V = THREE.Vector3;
const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const WATER = -0.32;

/* ------------------------------------------------------------------ shape */

/** A squarish distance, so the island reads as a rounded tile from above. */
const roundR = (x: number, z: number) => Math.pow(x ** 4 + z ** 4, 0.25) * 0.75 + Math.hypot(x, z) * 0.25;
const edgeR = (x: number, z: number) => {
  const a = Math.atan2(z, x);
  return 18.5 + 1.3 * Math.sin(3 * a + 1) + 0.8 * Math.sin(7 * a) + 0.5 * Math.sin(13 * a + 2);
};
/** How far inside the ragged edge a point lies. */
const margin = (x: number, z: number) => edgeR(x, z) - roundR(x, z);

type P = [number, number];
const RIVER: P[] = [[24, -7], [12, -1], [4, 3.5], [-4, 6.5], [-12, 8], [-24, 8.5]];
const PATHS: P[][] = [
  [[-2, -2], [-4, 0], [-6, 3.8]],
  [[-6, 10], [-4.5, 12.2], [-2, 13.2]],
  [[-6, 10], [-9.2, 10.6]],
  [[-4, 0], [-9, 0.6], [-13.4, 1]],
  [[-4, 0], [-8, -4], [-10.4, -7.2]],
  [[-2, -2], [2.4, -1.4]],
  [[-0.5, -5], [6.5, -10.6]],
];
const SITES: [number, number, number][] = [
  [-2, -3.5, 3], [-7, -2.4, 2], [4.6, -4.2, 2], [4.4, 0, 2.2], [-15, 1, 2.4], [-11, -9.6, 3.3],
  [8.6, -12.6, 2.2], [-2, 14, 3.2], [-10, 9.6, 1.4], [-4.6, -7.6, 2], [11, 9.5, 4.6], [-6, 7, 3],
];

function segDist(x: number, z: number, a: P, b: P) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
function lineDist(x: number, z: number, line: P[]) {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) d = Math.min(d, segDist(x, z, line[i - 1], line[i]));
  return d;
}
const riverDist = (x: number, z: number) => lineDist(x, z, RIVER);
const pathDist = (x: number, z: number) => Math.min(...PATHS.map((p) => lineDist(x, z, p)));
const POND: P = [-4.6, -7.6];
const POOLS: [number, number, number][] = [[-11, -9.2, 1.35], [-9.1, -11.2, 1]];

function groundY(x: number, z: number) {
  const r = riverDist(x, z);
  const pond = Math.hypot(x - POND[0], z - POND[1]);
  let y = 0.06 * Math.sin(x * 0.8 + z * 0.3) + 0.05 * Math.sin(z * 1.3 - x * 0.4);
  y += 1.7 * Math.exp(-((x + 15) ** 2 + (z - 1) ** 2) / 12);
  y += 0.9 * Math.exp(-((x - 8.6) ** 2 + (z + 12.6) ** 2) / 10);
  y += 0.5 * Math.exp(-((x + 11) ** 2 + (z + 10) ** 2) / 14);
  y = lerp(y, 0.12, smooth(1.4 - Math.abs(z - 15.4), 0, 0.8));
  y -= 0.75 * (1 - smooth(r, 0.9, 2.1));
  y -= 0.55 * (1 - smooth(pond, 1.1, 1.8));
  return y;
}

/** Where the river runs, and which way, at a given x. */
function riverAt(x: number) {
  for (let i = 1; i < RIVER.length; i++) {
    const [ax, az] = RIVER[i - 1], [bx, bz] = RIVER[i];
    if (x <= ax && x >= bx) {
      const t = (ax - x) / (ax - bx);
      return { z: az + (bz - az) * t, dir: new V(bx - ax, 0, bz - az).normalize() };
    }
  }
  return { z: 8, dir: new V(-1, 0, 0) };
}

/* ---------------------------------------------------------------- shaders */

const VERT_DECL = /* glsl */ `
uniform float uReveal, uSnow, uTime;
varying vec3 vWorld;`;

const SHARED = /* glsl */ `
uniform float uReveal, uSnow, uTime;
varying vec3 vWorld;
float ihash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float bayer2(vec2 a){ a=floor(a); return fract(dot(a,vec2(.5,a.y*.75))); }
float bayer4(vec2 a){ return bayer2(.5*a)*.25+bayer2(a); }
float bayer8(vec2 a){ return bayer4(.5*a)*.25+bayer2(a); }
float edgeR(vec2 p){ float a=atan(p.y,p.x); return 18.5+1.3*sin(3.*a+1.)+.8*sin(7.*a)+.5*sin(13.*a+2.); }
float roundR(vec2 p){ return pow(pow(abs(p.x),4.)+pow(abs(p.y),4.),.25)*.75+length(p)*.25; }
void edgeCut(){
  vec2 p = vWorld.xz;
  float m = edgeR(p)*uReveal - roundR(p) + (1.-uReveal)*2.;
  if (m < 2.6*ihash(floor(p*3.)) - .5) discard;
}`;

const WORLD_VERTEX = /* glsl */ `
  vec4 wp4 = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  wp4 = instanceMatrix * wp4;
  #endif
  vWorld = (modelMatrix * wp4).xyz;`;

type Uniforms = { uReveal: { value: number }; uSnow: { value: number }; uTime: { value: number } };

/** Lambert, with the ragged island edge and dithered snow on anything facing up. */
function islandMaterial(u: Uniforms, opts: THREE.MeshLambertMaterialParameters = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...opts });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", `${VERT_DECL}\nvarying float vUp;\nvoid main() {`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${WORLD_VERTEX}`)
      .replace(
        "#include <defaultnormal_vertex>",
        "#include <defaultnormal_vertex>\n vUp = dot(normalize(transformedNormal), normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${SHARED}\nvarying float vUp;\nvoid main() {\n edgeCut();`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float snowy = uSnow * smoothstep(.35, .8, vUp) * (.75 + .25*ihash(floor(vWorld.xz*4.)));
        if (bayer8(gl_FragCoord.xy) < snowy) diffuseColor.rgb = mix(vec3(.9,.93,1.), vec3(1.), ihash(floor(vWorld.xz*7.))*.5);`,
      );
  };
  return m;
}

const waterShader = {
  vertex: /* glsl */ `
    uniform float uReveal, uSnow, uTime; varying vec3 vWorld; varying vec2 vUv;
    void main(){ vUv = uv; vec3 transformed = position; ${WORLD_VERTEX}
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.); }`,
  fragment: /* glsl */ `
    ${SHARED}
    varying vec2 vUv; uniform vec3 deep, shallow, hi; uniform float hot, night;
    void main(){
      edgeCut();
      float across = abs(vUv.y*2.-1.);
      vec3 c = mix(deep, shallow, smoothstep(.25, 1., across));
      float flow = vUv.x*1.6 - uTime*(hot > .5 ? .15 : 1.1);
      float ripple = sin(flow*5. + sin(vUv.y*9. + uTime*.7)*1.4) * .5 + .5;
      ripple *= ihash(floor(vWorld.xz*vec2(3.,6.)) + floor(uTime*2.)) ;
      float b = bayer4(gl_FragCoord.xy);
      if (ripple > .7 + b*.28) c = mix(c, hi, .8);
      if (across > .82 && b < .5) c = mix(c, hi, .5);
      float ice = uSnow * smoothstep(.62,1.,across) * .8 * (1.-hot);
      if (b < ice) c = mix(c, vec3(.88,.93,1.), .8);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
};

const fujiShader = {
  vertex: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragment: /* glsl */ `
    varying vec2 vUv; uniform vec3 lit, shade, snow, snowShade, mist; uniform float uReveal, haze;
    float bayer2(vec2 a){ a=floor(a); return fract(dot(a,vec2(.5,a.y*.75))); }
    float bayer4(vec2 a){ return bayer2(.5*a)*.25+bayer2(a); }
    float bayer8(vec2 a){ return bayer4(.5*a)*.25+bayer2(a); }
    void main(){
      float x = vUv.x*2.-1., y = vUv.y;
      float ax = abs(x);
      float top = min(.93, 1.04*pow(max(0., 1.-ax), 2.3));
      if (y > top) discard;
      float ridge = .018*sin(y*31.+1.) + .012*sin(y*73.);
      bool lighted = x < ridge - .04*(1.-y);
      float line = .58 + .1*abs(sin(x*19.+.6)) * smoothstep(.02,.2,ax) + .05*sin(x*47.);
      bool snowy = y > line;
      vec3 c = snowy ? (lighted ? snow : snowShade) : (lighted ? lit : shade);
      if (!snowy && fract(x*28.+y*3.) < .14 && y > .2) c = mix(c, shade, .55);
      float b = bayer8(gl_FragCoord.xy);
      c = mix(c, mist, haze*smoothstep(.75, .1, y));
      float fade = smoothstep(.04, .5, y) * smoothstep(.0, .9, uReveal*1.3 - (1.-y)*.3);
      if (fade < b) discard;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
};

const postShader = {
  vertex: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragment: /* glsl */ `
    uniform sampler2D tColor, tDepth; uniform vec2 res; uniform float glow, night, flash; uniform vec3 bg;
    varying vec2 vUv;
    float bayer2(vec2 a){ a=floor(a); return fract(dot(a,vec2(.5,a.y*.75))); }
    float bayer4(vec2 a){ return bayer2(.5*a)*.25+bayer2(a); }
    float bayer8(vec2 a){ return bayer4(.5*a)*.25+bayer2(a); }
    vec3 enc(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
    void main(){
      vec2 px = 1./res;
      vec3 c = enc(texture2D(tColor, vUv).rgb);
      float d = texture2D(tDepth, vUv).r;
      if (d < 1.) {
        float edge = 0.;
        for (int i = 0; i < 4; i++) {
          vec2 o = i==0 ? vec2(px.x,0.) : i==1 ? vec2(-px.x,0.) : i==2 ? vec2(0.,px.y) : vec2(0.,-px.y);
          float n = texture2D(tDepth, vUv+o).r;
          if (n < 1. && n - d > .0014) edge = 1.;
        }
        c *= 1. - edge*.38;
      }
      if (glow > 0.) {
        vec3 bloom = vec3(0.);
        for (int i = 0; i < 16; i++) {
          float a = float(i)*2.39996, r = 1.5 + float(i)*.55;
          vec3 s = enc(texture2D(tColor, vUv + vec2(cos(a),sin(a))*r*px).rgb);
          bloom += max(s - .78, 0.) * (1. - float(i)/18.);
        }
        c += bloom * glow * (.22 + night*.5);
      }
      c = mix(c, vec3(1.), flash);
      float b = bayer8(gl_FragCoord.xy);
      c = floor(c*22. + b) / 22.;
      gl_FragColor = vec4(c, 1.);
    }`,
};

/* ------------------------------------------------------------------ moods */

type Mood = {
  name: string;
  sun: number; sunI: number; sunDir: [number, number, number];
  sky: number; ground: number; hemiI: number;
  fuji: [number, number, number, number]; mist: number; haze: number;
  water: [number, number, number]; night: number;
};

export const MOODS: Mood[] = [
  {
    name: "Morning mist", sun: 0xfff0dc, sunI: 2.3, sunDir: [-0.55, 1, 0.15], sky: 0xe6eeff, ground: 0x9aa673, hemiI: 1.35,
    fuji: [0x93aacd, 0x6c83ad, 0xffffff, 0xd3ddef], mist: 0xffffff, haze: 0.55,
    water: [0x3f93c4, 0x86d2df, 0xffffff], night: 0,
  },
  {
    name: "Red Fuji", sun: 0xffa06a, sunI: 2.6, sunDir: [-0.8, 0.55, -0.1], sky: 0xffd2bd, ground: 0x7a5d4c, hemiI: 1.05,
    fuji: [0xd1573c, 0x8f3326, 0xffe4cf, 0xe8a48d], mist: 0xfff3ea, haze: 0.3,
    water: [0x4f638f, 0xdb9677, 0xfff1dc], night: 0.12,
  },
  {
    name: "Moonlight", sun: 0x9ab4ff, sunI: 1.5, sunDir: [-0.4, 1, -0.35], sky: 0x5a6ca6, ground: 0x262e52, hemiI: 1.45,
    fuji: [0x4c5f93, 0x324272, 0xd9e3f8, 0x98acd6], mist: 0xffffff, haze: 0.35,
    water: [0x1e2f5c, 0x3a5a8e, 0xd4e4ff], night: 1,
  },
];

export const AREAS = [
  { name: "Village", x: -1.5, z: -1, zoom: 1, status: "A small island that keeps its own hours." },
  { name: "Windmill", x: -14.5, z: 0.5, zoom: 2.3, status: "The windmill grinds when the wind remembers to blow. Tap it." },
  { name: "River", x: -8.5, z: 8.2, zoom: 2.4, status: "The fisherman has been here since dawn. Tap him to reel in." },
  { name: "Onsen", x: -11, z: -10, zoom: 2.3, status: "Two hot springs under the bamboo. Tap the water." },
  { name: "Shrine", x: 5.5, z: -9.5, zoom: 2.1, status: "A row of gates up to the pagoda. Tap the pagoda to ring its bell." },
  { name: "Station", x: -2, z: 14, zoom: 2.3, status: "The little train comes round every half minute. Tap it." },
] as const;

export type IslandEvent = "catch" | "gust" | "horn" | "bell" | "splash" | "steam" | "lights";

type Options = {
  onCatch?: (count: number) => void;
  onEvent?: (event: IslandEvent) => void;
  onStatus?: (text: string) => void;
  onAreaLeft?: () => void;
};

/* ------------------------------------------------------------------ mount */

export function mountIsland(canvas: HTMLCanvasElement, options: Options = {}) {
  const rand = seeded(20251204);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const u: Uniforms = { uReveal: { value: 0 }, uSnow: { value: 0 }, uTime: { value: 0 } };
  const solid = islandMaterial(u);
  const dispose: { dispose(): void }[] = [solid];

  /* camera: a fixed isometric angle that pans and zooms */
  const dir = new V(1, 1.05, 1).normalize();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260);
  const screenRight = new V(1, 0, -1).normalize();
  const screenUp = new V(0, 1, 0).sub(dir.clone().multiplyScalar(dir.y)).normalize();
  const target = new V(AREAS[0].x, 0, AREAS[0].z);
  const view = { zoom: 1, halfH: 18 };
  const glide = { from: target.clone(), to: target.clone(), zoomFrom: 1, zoomTo: 1, t: 1 };

  /* lights */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.2);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);

  /* ------------------------------------------------------------- ground */
  {
    const step = 1 / 3, span = 21;
    const pos: number[] = [], col: number[] = [];
    const c = new THREE.Color();
    const grassA = new THREE.Color(0x8cbf5f), grassB = new THREE.Color(0x63984a), moss = new THREE.Color(0x4f8243);
    const tri = (a: number[], b: number[], d: number[]) => {
      const cx = (a[0] + b[0] + d[0]) / 3, cz = (a[2] + b[2] + d[2]) / 3;
      if (margin(cx, cz) < -1.4) return;
      const r = riverDist(cx, cz), p = pathDist(cx, cz), h = rand();
      const n = 0.5 + 0.25 * Math.sin(cx * 0.45 + Math.sin(cz * 0.3) * 2) + 0.25 * Math.sin(cz * 0.6 - cx * 0.2);
      c.copy(grassA).lerp(grassB, n);
      if (n > 0.78) c.lerp(moss, 0.5);
      c.offsetHSL((h - 0.5) * 0.02, 0, (h - 0.5) * 0.05);
      if (h > 0.994) c.set(rand() > 0.5 ? 0xf6e7a1 : 0xf3c6d3);
      if (p < 0.5) c.set(0xdcc69c).offsetHSL(0, 0, (h - 0.5) * 0.06);
      if (r < 2.2 && r > 1.15) c.set(0xd9cf9e).offsetHSL(0, 0, (h - 0.5) * 0.05);
      if (r <= 1.15) c.set(0x6f8f7f);
      if (Math.abs(cz - 15.4) < 0.85 && margin(cx, cz) > -1) c.set(0x9d978c).offsetHSL(0, 0, (h - 0.5) * 0.08);
      const rocks = POOLS.some(([px, pz, pr]) => Math.abs(Math.hypot(cx - px, cz - pz) - pr - 0.25) < 0.35);
      if (rocks) c.set(0x9a958c).offsetHSL(0, 0, (h - 0.5) * 0.12);
      if (Math.hypot(cx - POND[0], cz - POND[1]) < 1.9 && Math.hypot(cx - POND[0], cz - POND[1]) > 1.2) c.set(0xa7a196);
      for (const v of [a, b, d]) pos.push(v[0], v[1], v[2]);
      for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b);
    };
    for (let x = -span; x < span; x += step) {
      for (let z = -span; z < span; z += step) {
        const p00 = [x, groundY(x, z), z], p10 = [x + step, groundY(x + step, z), z];
        const p01 = [x, groundY(x, z + step), z + step], p11 = [x + step, groundY(x + step, z + step), z + step];
        tri(p00, p01, p10);
        tri(p10, p01, p11);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const ground = new THREE.Mesh(g, solid);
    ground.receiveShadow = true;
    scene.add(ground);
    dispose.push(g);
  }

  /* -------------------------------------------------------------- water */
  const waterMats: THREE.ShaderMaterial[] = [];
  const makeWater = (hot: number) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: waterShader.vertex,
      fragmentShader: waterShader.fragment,
      uniforms: { ...u, deep: { value: new THREE.Color() }, shallow: { value: new THREE.Color() }, hi: { value: new THREE.Color() }, hot: { value: hot }, night: { value: 0 } },
    });
    waterMats.push(m);
    dispose.push(m);
    return m;
  };
  {
    // A ribbon along the river, with uv.x running downstream.
    const pts = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => new V(x, WATER, z)), false, "catmullrom", 0.2).getSpacedPoints(160);
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let run = 0;
    pts.forEach((p, i) => {
      const next = pts[Math.min(i + 1, pts.length - 1)], prev = pts[Math.max(i - 1, 0)];
      const t = next.clone().sub(prev).normalize();
      const n = new V(-t.z, 0, t.x).multiplyScalar(1.75);
      if (i) run += p.distanceTo(pts[i - 1]);
      pos.push(p.x - n.x, WATER, p.z - n.z, p.x + n.x, WATER, p.z + n.z);
      uv.push(run, 0, run, 1);
      if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    scene.add(new THREE.Mesh(g, makeWater(0)));
    dispose.push(g);

    const pond = new THREE.CircleGeometry(1.5, 20).rotateX(-Math.PI / 2).translate(POND[0], -0.24, POND[1]);
    scene.add(new THREE.Mesh(pond, makeWater(0)));
    const hotWater = makeWater(1);
    for (const [x, z, r] of POOLS) {
      const g2 = new THREE.CircleGeometry(r, 18).rotateX(-Math.PI / 2).translate(x, groundY(x, z) + 0.06, z);
      scene.add(new THREE.Mesh(g2, hotWater));
      dispose.push(g2);
    }
    dispose.push(pond);
  }

  /* ---------------------------------------------------------- buildings */
  const kit = new Kit();
  const glowKit = new Kit();
  const hitBoxes: { mesh: THREE.Object3D; name: string }[] = [];
  const hit = (name: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(x, y, z);
    scene.add(m);
    hitBoxes.push({ mesh: m, name });
    dispose.push(m.geometry, m.material as THREE.Material);
  };

  const WALL = 0xf3ecdc, TIMBER = 0x5b3a29, STONE = 0x9b968c, ROOF = 0x4c5668, ROOF2 = 0x8c6a45, RED = 0xc8402e;

  function house(x: number, z: number, ry: number, w: number, d: number, roof = ROOF, floors = 1, scale = 1) {
    const from = kit.parts.length, gFrom = glowKit.parts.length;
    const y0 = groundY(x, z);
    const h = 1.05 * floors;
    kit.box(w + 0.2, 0.28, d + 0.2, STONE, 0, 0.1, 0);
    kit.box(w, h, d, WALL, 0, 0.24 + h / 2, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box(0.12, h, 0.12, TIMBER, (sx * w) / 2, 0.24 + h / 2, (sz * d) / 2);
    kit.box(w + 0.04, 0.1, d + 0.04, TIMBER, 0, 0.24 + h, 0);
    if (floors > 1) kit.box(w + 0.04, 0.08, d + 0.04, TIMBER, 0, 0.24 + h / 2, 0);
    kit.add(curvedRoof(w + 0.7, d + 0.75, 0.95 + d * 0.12), roof, 0, 0.3 + h, 0);
    kit.box(w * 0.92, 0.12, 0.14, 0x2f3542, 0, 0.3 + h + 0.92 + d * 0.12, 0);
    kit.box(0.42, 0.7, 0.06, TIMBER, w * 0.18, 0.59, d / 2 + 0.03);
    for (let f = 0; f < floors; f++) {
      const wy = 0.72 + f * 1.05;
      glowKit.box(0.34, 0.3, 0.05, 0xffffff, -w * 0.22, wy, d / 2 + 0.03);
      glowKit.box(0.05, 0.3, 0.34, 0xffffff, w / 2 + 0.03, wy, 0);
      glowKit.box(0.05, 0.3, 0.34, 0xffffff, -w / 2 - 0.03, wy, -d * 0.15);
    }
    kit.place(from, x, y0, z, ry, scale);
    glowKit.place(gFrom, x, y0, z, ry, scale);
  }

  house(-2, -3.5, 0.05, 2.6, 1.9, ROOF, 2);
  kit.box(0.3, 0.9, 0.3, STONE, -1.2, groundY(-2, -3.5) + 2.95, -4);
  house(-7, -2.4, -0.4, 1.8, 1.5, ROOF2);
  house(4.6, -4.2, 0.35, 1.9, 1.5, ROOF);
  house(-0.6, 3.1, 0.2, 1.5, 1.3, ROOF2, 1, 0.9);
  house(-13.2, -12, 0.75, 2, 1.4, ROOF2, 1, 0.95);
  // Mill by the river.
  house(4.6, -0.2, 0.5, 2, 1.7, ROOF2);
  // Garden beds, fences and a laundry line around the main house.
  for (let i = 0; i < 4; i++) kit.box(0.5, 0.14, 1.4, 0x7a5236, 0.4 + i * 0.75, groundY(0.6, -5.8) + 0.07, -6.1).box(0.42, 0.12, 1.3, 0x5f9b45, 0.4 + i * 0.75, groundY(0.6, -5.8) + 0.18, -6.1);
  for (let i = 0; i <= 10; i++) kit.box(0.07, 0.42, 0.07, 0xa17b56, -4.2 + i * 0.55, groundY(-4.2 + i * 0.55, -5.4) + 0.21, -5.4);
  kit.box(5.6, 0.05, 0.05, 0xa17b56, -1.45, groundY(-1.5, -5.4) + 0.34, -5.4);

  /* torii gates up to the pagoda, and the pagoda itself */
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x = lerp(0.2, 6, t), z = lerp(-5.6, -10.2, t);
    const from = kit.parts.length;
    kit.cyl(0.07, 0.08, 1.5, RED, -0.55, 0.75, 0, 6).cyl(0.07, 0.08, 1.5, RED, 0.55, 0.75, 0, 6);
    kit.box(1.5, 0.1, 0.14, 0x22252b, 0, 1.55, 0).box(1.25, 0.08, 0.1, RED, 0, 1.33, 0);
    kit.place(from, x, groundY(x, z), z, Math.atan2(5.8, 4.6) - Math.PI / 2);
  }
  {
    const x = 8.6, z = -12.6, y0 = groundY(x, z);
    const from = kit.parts.length;
    kit.box(2.4, 0.3, 2.4, STONE, 0, 0.15, 0);
    for (let i = 0; i < 4; i++) {
      const s = 1 - i * 0.17, y = 0.3 + i * 0.95;
      kit.box(1.25 * s, 0.75, 1.25 * s, i ? 0x7d2a22 : RED, 0, y + 0.37, 0);
      kit.add(pagodaRoof(1.2 * s, 0.4), 0x353b47, 0, y + 0.82, 0);
    }
    kit.cyl(0.03, 0.05, 1, 0xd8b45a, 0, 4.4, 0, 5);
    for (let i = 0; i < 4; i++) kit.blob(0.07, 0xd8b45a, 0, 4.1 + i * 0.22, 0, 0);
    kit.place(from, x, y0, z, 0.2);
    hit("pagoda", x, y0 + 2, z, 2.2, 4.5, 2.2);
    glowKit.box(0.3, 0.3, 0.05, 0xffffff, x + 0.1, y0 + 0.6, z + 0.64);
  }
  // Stone lanterns.
  for (const [x, z] of [[-0.2, -4.5], [1.6, -6.6], [3.8, -8.9], [-9.6, -7.6], [-8.5, -10], [-3, 12.4], [-8.2, 9.8]] as P[]) {
    const y = groundY(x, z);
    kit.box(0.3, 0.12, 0.3, STONE, x, y + 0.06, z).cyl(0.06, 0.06, 0.4, STONE, x, y + 0.3, z, 6).box(0.34, 0.08, 0.34, STONE, x, y + 0.52, z);
    kit.add(pagodaRoof(0.26, 0.18), 0x8b867d, x, y + 0.8, z);
    glowKit.box(0.2, 0.2, 0.2, 0xffffff, x, y + 0.66, z);
  }

  /* windmill on its hill */
  const sails = new THREE.Group();
  {
    const x = -15, z = 1, y0 = groundY(x, z) - 0.1;
    kit.cyl(0.72, 1.05, 3.3, WALL, x, y0 + 1.65, z, 8);
    kit.cyl(1.12, 1.12, 0.12, TIMBER, x, y0 + 1.2, z, 8);
    kit.add(new THREE.ConeGeometry(0.95, 1.05, 8), 0x55402f, x, y0 + 3.8, z);
    kit.box(0.42, 0.75, 0.1, TIMBER, x + 0.73, y0 + 0.4, z + 0.73, 0, Math.PI / 4);
    glowKit.box(0.26, 0.3, 0.05, 0xffffff, x + 0.6, y0 + 2.2, z + 0.6, 0, Math.PI / 4);
    const s = new Kit();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const g = new THREE.BoxGeometry(0.1, 2.5, 0.08).translate(0, 1.3, 0).rotateZ(a);
      s.add(g, 0x6b4a34);
      const sail = new THREE.BoxGeometry(0.55, 1.9, 0.04).translate(0.32, 1.5, 0).rotateZ(a);
      s.add(sail, 0xf1e6cf);
      for (let k = 0; k < 5; k++) s.add(new THREE.BoxGeometry(0.62, 0.05, 0.06).translate(0.32, 0.65 + k * 0.42, 0.02).rotateZ(a), 0x8a6447);
    }
    s.cyl(0.14, 0.14, 0.3, 0x3a2b21, 0, 0, 0, 8, Math.PI / 2);
    const mesh = s.mesh(solid);
    sails.add(mesh);
    sails.position.set(x + 0.78, y0 + 3.2, z + 0.78);
    sails.rotation.y = Math.PI / 4;
    scene.add(sails);
    hit("windmill", x, y0 + 2.4, z, 3, 5, 3);
  }

  /* waterwheel on the river, turning with the current */
  const wheel = new THREE.Group();
  {
    const x = 3.4;
    const { z: rz, dir: flow } = riverAt(x);
    const axis = new V(-flow.z, 0, flow.x);
    const c = new V(x, 0.2, rz).addScaledVector(axis, 0.95);
    const w = new Kit();
    for (const side of [-0.28, 0.28]) {
      w.add(new THREE.TorusGeometry(1.05, 0.06, 4, 16), 0x6b4a34, 0, 0, side);
      for (let i = 0; i < 6; i++) w.add(new THREE.BoxGeometry(0.07, 2, 0.07).rotateZ((i * Math.PI) / 6), 0x7a5638, 0, 0, side);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      w.add(new THREE.BoxGeometry(0.34, 0.07, 0.64).rotateZ(a + Math.PI / 2), 0x8a6447, Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0, 0, 0, 0);
    }
    w.cyl(0.1, 0.1, 0.8, 0x3a2b21, 0, 0, 0, 6, Math.PI / 2);
    wheel.add(w.mesh(solid));
    wheel.position.copy(c);
    wheel.rotation.order = "YXZ";
    wheel.rotation.y = Math.atan2(axis.x, axis.z);
    scene.add(wheel);
    // Axle and flume into the mill.
    const mill = new V(4.6, 0, -0.2);
    kit.rod(c.clone(), new V(mill.x, 0.2, mill.z).lerp(c, 0.45), 0.07, 0x3a2b21);
    kit.box(0.5, 0.25, 3, 0x7a5638, c.x + flow.x * 1.6, 1.42, c.z + flow.z * 1.6, 0, Math.atan2(flow.x, flow.z));
    hit("wheel", c.x, 0.3, c.z, 2.4, 2.4, 2.4);
  }

  /* the red bridge */
  {
    const x = -6, { z: rz, dir: flow } = riverAt(x);
    const from = kit.parts.length;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14 - 0.5;
      const y = 0.55 * Math.cos(t * Math.PI) - 0.05;
      kit.box(1.05, 0.09, 0.36, 0x9b6a45, 0, y, t * 4.8, -Math.sin(t * Math.PI) * 0.33);
      if (i % 2 === 0) for (const sx of [-0.52, 0.52]) kit.box(0.06, 0.42, 0.06, RED, sx, y + 0.24, t * 4.8);
    }
    for (const sx of [-0.52, 0.52]) {
      const pts = Array.from({ length: 15 }, (_, i) => new V(sx, 0.55 * Math.cos((i / 14 - 0.5) * Math.PI) + 0.4, (i / 14 - 0.5) * 4.8));
      for (let i = 1; i < pts.length; i++) kit.rod(pts[i - 1], pts[i], 0.035, RED);
    }
    kit.place(from, x, 0, rz, Math.atan2(-flow.z, flow.x));
  }

  /* the fisherman on his dock */
  const fisher = new THREE.Group();
  const rodTip = new V();
  const bobber = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), new THREE.MeshLambertMaterial({ color: 0xe24a33, flatShading: true }));
  const fish = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.06), new THREE.MeshLambertMaterial({ color: 0xf08a3c, flatShading: true }));
  dispose.push(bobber.geometry, bobber.material as THREE.Material, fish.geometry, fish.material as THREE.Material);
  const rodPivot = new THREE.Group();
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V(), new V()]), new THREE.LineBasicMaterial({ color: 0x3b3b3b }));
  dispose.push(line.geometry, line.material as THREE.Material);
  {
    const x = -10, { z: rz } = riverAt(x);
    const dockEnd = rz - 0.1;
    for (let i = 0; i < 9; i++) kit.box(1.05, 0.07, 0.28, 0xa47a52, x, 0.02, dockEnd + i * 0.3);
    for (const sx of [-0.45, 0.45]) for (const k of [0, 1.3, 2.4]) kit.cyl(0.05, 0.05, 0.9, 0x6b4a34, x + sx, -0.3, dockEnd + k, 5);
    kit.box(0.5, 0.25, 0.4, 0x6b4a34, x + 0.32, 0.18, dockEnd + 1.6).box(0.42, 0.06, 0.32, 0x7da6b3, x + 0.32, 0.32, dockEnd + 1.6);
    const f = new Kit();
    f.box(0.36, 0.22, 0.42, 0x34446e, 0, 0.13, 0.05);
    f.box(0.36, 0.42, 0.26, 0x3d5287, 0, 0.42, 0.12, -0.15);
    f.box(0.12, 0.1, 0.4, 0x34446e, -0.1, 0.12, -0.28).box(0.12, 0.1, 0.4, 0x34446e, 0.1, 0.12, -0.28);
    f.blob(0.14, 0xe8c19c, 0, 0.75, 0.08, 1);
    f.add(new THREE.ConeGeometry(0.34, 0.2, 10), 0xdbbb6c, 0, 0.88, 0.08);
    f.box(0.08, 0.08, 0.32, 0x3d5287, 0.13, 0.48, -0.08, 0.4).box(0.08, 0.08, 0.32, 0x3d5287, -0.13, 0.48, -0.08, 0.4);
    fisher.add(f.mesh(solid));
    const rod = new Kit().cyl(0.018, 0.03, 2.4, 0x5a4030, 0, 1.2, 0, 4).mesh(solid);
    rodPivot.add(rod);
    rodPivot.position.set(0, 0.45, -0.2);
    rodPivot.rotation.x = -1.0;
    fisher.add(rodPivot);
    fisher.position.set(x, 0.06, dockEnd + 0.15);
    scene.add(fisher, line, bobber, fish);
    fish.visible = false;
    hit("fisher", x, 0.6, dockEnd + 0.2, 1.6, 1.8, 1.8);
  }

  /* onsen: rocks, a fence and bamboo */
  for (const [px, pz, pr] of POOLS) {
    const n = Math.round(pr * 11);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand() * 0.2;
      const x = px + Math.cos(a) * (pr + 0.12), z = pz + Math.sin(a) * (pr + 0.12);
      kit.add(new THREE.DodecahedronGeometry(0.17 + rand() * 0.12, 0), [0x8d8a84, 0xa7a39a, 0x77746f][i % 3], x, groundY(x, z) + 0.08, z, rand(), rand(), rand());
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = -13.4 + i * 0.5, z = -7.2 - i * 0.12;
    kit.box(0.48, 0.7, 0.06, 0x9a7a53, x, groundY(x, z) + 0.35, z, 0, -0.24);
  }
  hit("onsen", -10.2, 0.4, -10.2, 4.4, 1.4, 4.4);
  // Koi pond rim stones.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = POND[0] + Math.cos(a) * 1.6, z = POND[1] + Math.sin(a) * 1.6;
    kit.add(new THREE.DodecahedronGeometry(0.16 + rand() * 0.08, 0), 0x9c978e, x, groundY(x, z) + 0.06, z, rand(), rand(), 0);
  }
  hit("pond", POND[0], 0, POND[1], 3, 1, 3);

  /* railway, station and train */
  const TRACK_Z = 15.4;
  for (let x = -22; x <= 22; x += 0.55) kit.box(0.14, 0.06, 1.05, 0x5f4a3a, x, 0.17, TRACK_Z);
  kit.box(44, 0.06, 0.06, 0x50555c, 0, 0.23, TRACK_Z - 0.36).box(44, 0.06, 0.06, 0x50555c, 0, 0.23, TRACK_Z + 0.36);
  {
    const x = -2, z = 14.1;
    kit.box(6.2, 0.36, 1.3, 0xd2ccc0, x, 0.18, z).box(6.2, 0.04, 0.12, 0xe8d36a, x, 0.38, z + 0.6);
    for (const sx of [-1.8, 1.8]) for (const sz of [-0.45, 0.25]) kit.box(0.09, 1.25, 0.09, 0x6c4c36, x + sx, 0.98, z + sz);
    kit.box(4.4, 0.1, 1.35, 0x4a5466, x, 1.62, z - 0.1, 0.12).box(1.4, 0.12, 0.38, 0x6c4c36, x - 0.6, 0.6, z - 0.3);
    kit.box(0.06, 0.8, 0.06, 0x3a3a3a, x + 2.6, 0.8, z - 0.3).box(0.7, 0.32, 0.05, 0xf3ecdc, x + 2.6, 1.3, z - 0.3);
    glowKit.box(0.2, 0.16, 0.2, 0xffffff, x - 1.8, 1.46, z - 0.1).box(0.2, 0.16, 0.2, 0xffffff, x + 1.8, 1.46, z - 0.1);
  }
  const train = new THREE.Group();
  const trainGlow = new Kit();
  {
    const t = new Kit();
    for (let i = 0; i < 3; i++) {
      const cx = -i * 2.05;
      t.box(1.9, 0.62, 0.82, i ? 0xf0e5c9 : 0xe3d7b8, cx, 0.62, 0).box(1.92, 0.12, 0.84, 0x2f6a5a, cx, 0.42, 0);
      t.box(1.96, 0.08, 0.88, 0x2f3a46, cx, 0.98, 0).box(1.7, 0.08, 0.7, 0x2f6a5a, cx, 1.04, 0);
      for (const ax of [-0.6, 0.6]) t.box(0.3, 0.18, 0.86, 0x26282c, cx + ax, 0.28, 0);
      trainGlow.box(1.6, 0.18, 0.86, 0xffffff, cx, 0.73, 0);
    }
    t.box(0.08, 0.2, 0.5, 0x2f3a46, 0.98, 0.66, 0);
    train.add(t.mesh(solid));
    scene.add(train);
  }

  /* power poles from the mill to the houses and shrine */
  const wires = new THREE.Group();
  {
    const poles: P[] = [[3.2, -1.8], [0.4, -2.2], [-3.9, -2.1], [-6.2, -0.6], [2.4, -6.3], [6.6, -9.4]];
    const tops: THREE.Vector3[] = [];
    for (const [x, z] of poles) {
      const y = groundY(x, z);
      kit.cyl(0.05, 0.06, 2.3, 0x6b4a34, x, y + 1.15, z, 5).box(0.7, 0.06, 0.06, 0x6b4a34, x, y + 2.1, z, 0, 0.6);
      tops.push(new V(x, y + 2.12, z));
    }
    const pairs = [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5]];
    const wireMat = new THREE.LineBasicMaterial({ color: 0x3a3a40 });
    dispose.push(wireMat);
    for (const [a, b] of pairs) {
      for (const off of [-0.26, 0.26]) {
        const o = new V(Math.cos(0.6) * off, 0, -Math.sin(0.6) * off);
        const pts = Array.from({ length: 10 }, (_, i) => {
          const t = i / 9;
          return tops[a].clone().lerp(tops[b], t).add(o).add(new V(0, -0.28 * Math.sin(t * Math.PI), 0));
        });
        const g = new THREE.BufferGeometry().setFromPoints(pts);
        wires.add(new THREE.Line(g, wireMat));
        dispose.push(g);
      }
    }
    scene.add(wires);
  }

  /* ------------------------------------------------------------- plants */
  const cherries: THREE.Vector3[] = [];
  const blocked = (x: number, z: number, pad = 0) =>
    SITES.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r + pad) ||
    riverDist(x, z) < 2.4 + pad || pathDist(x, z) < 0.9 + pad || Math.abs(z - TRACK_Z) < 1.6 + pad ||
    POOLS.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + 0.9 + pad) ||
    Math.hypot(x - POND[0], z - POND[1]) < 2.2 + pad || Math.abs(x + 15 - (z - 1)) < 0 /* keep hill clear */;

  function tree(x: number, z: number, kind: "round" | "pine" | "cherry" | "bamboo", s: number) {
    const y = groundY(x, z);
    const greens = [0x5a9a48, 0x6aab52, 0x478a43, 0x7bb85a];
    if (kind === "pine") {
      kit.cyl(0.07 * s, 0.09 * s, 0.6 * s, 0x5a3e2c, x, y + 0.3 * s, z, 5);
      for (let i = 0; i < 3; i++) {
        kit.add(new THREE.ConeGeometry((0.85 - i * 0.22) * s, 0.9 * s, 7), i % 2 ? 0x3c7444 : 0x4a8a4c, x, y + (0.75 + i * 0.5) * s, z, 0, rand() * 2, 0);
      }
    } else if (kind === "bamboo") {
      for (let i = 0; i < 5; i++) {
        const bx = x + (rand() - 0.5) * 0.7, bz = z + (rand() - 0.5) * 0.7, h = (2 + rand() * 1.4) * s;
        kit.cyl(0.04, 0.05, h, 0x7aa64a, bx, y + h / 2, bz, 5);
        kit.blob(0.32 * s, rand() > 0.5 ? 0x6fa04a : 0x5a8f3e, bx + 0.12, y + h - 0.1, bz, 0);
      }
    } else {
      const cherry = kind === "cherry";
      kit.cyl(0.07 * s, 0.1 * s, 0.9 * s, 0x5f4330, x, y + 0.45 * s, z, 5);
      const n = 2 + Math.floor(rand() * 2);
      for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2, r = i ? 0.35 * s : 0;
        const color = cherry ? [0xf4b8c8, 0xeea2b6, 0xf8cdd8][i % 3] : greens[Math.floor(rand() * greens.length)];
        kit.blob((0.52 + rand() * 0.22) * s, color, x + Math.cos(a) * r, y + (1.15 + rand() * 0.35) * s, z + Math.sin(a) * r, 0);
      }
      if (cherry) cherries.push(new V(x, y + 1.3 * s, z));
    }
  }

  for (const [x, z] of [[-4.3, -1.4], [1.6, -3.1], [-8.6, -5.2], [3.4, -7.6], [-3.4, 10.8], [-12.6, 6.1], [6.8, -12.8], [-6.4, -9.6]] as P[]) tree(x, z, "cherry", 1);
  for (const [x, z] of [[-15.2, -6.2], [-14.4, -8], [-12.3, -6.4], [-15.6, -10], [-7.2, -13.2]] as P[]) tree(x, z, "bamboo", 1);
  let placed = 0;
  for (let tries = 0; tries < 9000 && placed < 210; tries++) {
    const x = (rand() * 2 - 1) * 20, z = (rand() * 2 - 1) * 20;
    const m = margin(x, z);
    if (m < 0.6 || blocked(x, z)) continue;
    const back = smooth(-(x + z), 4, 16), right = smooth(x - z, 12, 22), rim = smooth(-m, -4.5, -1);
    const front = z > 11 ? 0.25 : 1;
    const density = Math.max(back * 0.75, right * 0.55, rim * 0.5) * front + 0.02;
    if (rand() > density) continue;
    const pine = Math.sin(x * 0.35) + Math.cos(z * 0.3) > 0.3;
    tree(x, z, pine ? "pine" : "round", 0.75 + rand() * 0.5);
    placed++;
  }
  // Tea rows south of the river.
  for (let row = 0; row < 8; row++) {
    for (let x = 8; x < 15.5; x += 0.42) {
      const z = 6.6 + row * 0.9 + Math.sin(x * 0.4) * 0.25;
      if (margin(x, z) < 1.2 || riverDist(x, z) < 2.6) continue;
      kit.add(new THREE.IcosahedronGeometry(0.3, 0).scale(1, 0.7, 1.2), row % 2 ? 0x3f7a3d : 0x4a8a45, x, groundY(x, z) + 0.2, z, 0, rand(), 0);
    }
  }
  // Grass tufts and flowers, scattered.
  for (let i = 0; i < 520; i++) {
    const x = (rand() * 2 - 1) * 19, z = (rand() * 2 - 1) * 19;
    if (margin(x, z) < 0.2 || riverDist(x, z) < 1.8 || pathDist(x, z) < 0.5 || Math.abs(z - TRACK_Z) < 1.1) continue;
    const flower = rand() > 0.82;
    kit.box(0.09, 0.16, 0.09, flower ? [0xf5e27a, 0xf2a7bd, 0xffffff][i % 3] : 0x5e9a46, x, groundY(x, z) + 0.08, z, 0, rand(), 0);
  }

  const world = kit.mesh(solid);
  scene.add(world);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x3b3029 });
  glowMat.onBeforeCompile = solid.onBeforeCompile;
  const glow = glowKit.mesh(glowMat, false);
  scene.add(glow);
  const trainGlowMat = glowMat.clone();
  trainGlowMat.onBeforeCompile = solid.onBeforeCompile;
  train.add(trainGlow.mesh(trainGlowMat, false));
  dispose.push(world.geometry, glow.geometry, glowMat, trainGlowMat);

  /* koi */
  const koi = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.04, 0.09), new THREE.MeshBasicMaterial({ color: 0xffffff }), 5);
  ["#f07a35", "#ffffff", "#f07a35", "#e8b04a", "#d64a2f"].forEach((c, i) => koi.setColorAt(i, new THREE.Color(c)));
  scene.add(koi);
  dispose.push(koi.geometry, koi.material as THREE.Material);

  /* ----------------------------------------------------------- particles */
  const dot = (count: number, size: number, color: number, opacity = 1, additive = false) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const m = new THREE.PointsMaterial({ size, color, sizeAttenuation: false, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    scene.add(p);
    dispose.push(g, m);
    return p;
  };
  const snow = dot(900, 2, 0xffffff, 0);
  const snowSeed = Array.from({ length: 900 }, () => [rand() * 40 - 20, rand() * 14, rand() * 40 - 20, rand()]);
  const steam = dot(90, 3, 0xffffff, 0.75);
  const steamSeed = Array.from({ length: 90 }, () => [rand(), rand(), rand(), Math.floor(rand() * 3)]);
  const smoke = dot(24, 3, 0xd9d6d0, 0.8);
  const petals = dot(70, 2, 0xf4a7bd, 0.95);
  const petalSeed = Array.from({ length: 70 }, (_, i) => [i % Math.max(1, cherries.length), rand(), rand(), rand()]);
  const flies = dot(60, 2, 0xfff3a0, 0, true);
  const fliesSeed = Array.from({ length: 60 }, () => [rand() * 30 - 18, rand(), rand() * 6.28]);
  const splash = dot(40, 2, 0xffffff, 0);
  const splashSeed = Array.from({ length: 40 }, () => [rand() * 6.28, rand(), rand()]);
  const birds = dot(9, 2, 0x2b2b33, 0.85);

  /* ---------------------------------------------------------------- fuji */
  const fujiMat = new THREE.ShaderMaterial({
    vertexShader: fujiShader.vertex,
    fragmentShader: fujiShader.fragment,
    uniforms: {
      lit: { value: new THREE.Color() }, shade: { value: new THREE.Color() }, snow: { value: new THREE.Color() },
      snowShade: { value: new THREE.Color() }, mist: { value: new THREE.Color() }, uReveal: u.uReveal, haze: { value: 0.4 },
    },
    depthWrite: false,
  });
  const fuji = new THREE.Mesh(new THREE.PlaneGeometry(86, 19), fujiMat);
  fuji.renderOrder = -1;
  fuji.position.copy(dir.clone().multiplyScalar(-80)).addScaledVector(screenUp, 12.6).addScaledVector(screenRight, 1);
  fuji.lookAt(fuji.position.clone().add(dir));
  scene.add(fuji);
  dispose.push(fuji.geometry, fujiMat);

  /* ---------------------------------------------------------------- post */
  const depthTex = new THREE.DepthTexture(1, 1);
  const rt = new THREE.WebGLRenderTarget(1, 1, { depthTexture: depthTex, samples: 0 });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const post = new THREE.ShaderMaterial({
    vertexShader: postShader.vertex,
    fragmentShader: postShader.fragment,
    uniforms: { tColor: { value: rt.texture }, tDepth: { value: depthTex }, res: { value: new THREE.Vector2() }, glow: { value: 1 }, night: { value: 0 }, flash: { value: 0 }, bg: { value: new THREE.Color(0xffffff) } },
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post);
  quad.frustumCulled = false;
  postScene.add(quad);
  const postCam = new THREE.Camera();
  dispose.push(rt, depthTex, post, quad.geometry);

  /* ------------------------------------------------------------ mood state */
  const state = {
    mood: 0, snow: 0, snowTarget: 0, glow: 1, glowTarget: 1, night: 0,
    sun: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color(), sunI: 0, hemiI: 0, sunDir: new V(),
    fuji: [0, 1, 2, 3].map(() => new THREE.Color()), mist: new THREE.Color(), haze: 0,
    water: [0, 1, 2].map(() => new THREE.Color()),
  };
  const snapMood = (i: number, k: number) => {
    const m = MOODS[i];
    state.sun.lerp(new THREE.Color(m.sun), k);
    state.sky.lerp(new THREE.Color(m.sky), k);
    state.ground.lerp(new THREE.Color(m.ground), k);
    state.sunI = lerp(state.sunI, m.sunI, k);
    state.hemiI = lerp(state.hemiI, m.hemiI, k);
    state.sunDir.lerp(new V(...m.sunDir).normalize(), k);
    m.fuji.forEach((c, j) => state.fuji[j].lerp(new THREE.Color(c), k));
    state.mist.lerp(new THREE.Color(m.mist), k);
    state.haze = lerp(state.haze, m.haze, k);
    m.water.forEach((c, j) => state.water[j].lerp(new THREE.Color(c), k));
    state.night = lerp(state.night, m.night, k);
  };
  snapMood(0, 1);

  /* -------------------------------------------------------------- sizing */
  let width = 1, height = 1, px = 2;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width);
    height = Math.max(1, r.height);
    px = width < 700 ? 1.5 : width > 1700 ? 3 : 2;
    const w = Math.round(width / px), h = Math.round(height / px);
    renderer.setSize(w, h, false);
    rt.setSize(w, h);
    post.uniforms.res.value.set(w, h);
    view.halfH = Math.max(20.5, 20 / (width / height));
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const placeCamera = () => {
    const aspect = width / height;
    const h = view.halfH / view.zoom;
    Object.assign(camera, { left: -h * aspect, right: h * aspect, top: h, bottom: -h });
    camera.updateProjectionMatrix();
    // At the overview, sit the island low so the mountain has room above it.
    const look = target.clone().addScaledVector(screenUp, 3.2 / view.zoom ** 2);
    camera.position.copy(look).addScaledVector(dir, 120);
    camera.lookAt(look);
  };

  /* ------------------------------------------------------------ input */
  const raycaster = new THREE.Raycaster();
  const pointers = new Map<number, { x: number; y: number }>();
  let drag: { x: number; y: number; moved: boolean; pinch?: number; zoom?: number } | null = null;
  const unitsPerPx = () => (2 * view.halfH) / view.zoom / height;
  const pickAt = (cx: number, cy: number) => {
    const r = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const hits = raycaster.intersectObjects(hitBoxes.map((h) => h.mesh), false);
    return hits.length ? hitBoxes.find((h) => h.mesh === hits[0].object)!.name : null;
  };
  const clampTarget = () => {
    const r = Math.hypot(target.x, target.z);
    if (r > 15) target.multiplyScalar(15 / r);
  };
  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    glide.t = 1;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      drag = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, moved: true, pinch: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom };
    } else drag = { x: e.clientX, y: e.clientY, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === "mouse") canvas.style.cursor = pickAt(e.clientX, e.clientY) ? "pointer" : "grab";
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!drag) return;
    let cx = e.clientX, cy = e.clientY;
    if (pointers.size === 2 && drag.pinch) {
      const [a, b] = [...pointers.values()];
      cx = (a.x + b.x) / 2;
      cy = (a.y + b.y) / 2;
      view.zoom = THREE.MathUtils.clamp(drag.zoom! * (Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch), 0.7, 3.5);
    }
    const dx = cx - drag.x, dy = cy - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (!drag.moved) options.onAreaLeft?.();
    drag.moved = true;
    canvas.style.cursor = "grabbing";
    const k = unitsPerPx();
    target.addScaledVector(screenRight, -dx * k);
    target.addScaledVector(new V(-1, 0, -1).normalize(), (dy * k) / screenUp.dot(new V(-1, 0, -1).normalize()));
    clampTarget();
    drag.x = cx;
    drag.y = cy;
  };
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (drag && !drag.moved && pointers.size === 0) {
      const name = pickAt(e.clientX, e.clientY);
      if (name) act(name);
    }
    if (pointers.size === 0) drag = null;
    else if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      drag = { x: p.x, y: p.y, moved: true };
    }
    canvas.style.cursor = "grab";
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    glide.t = 1;
    view.zoom = THREE.MathUtils.clamp(view.zoom * Math.exp(-e.deltaY * 0.0016), 0.7, 3.5);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.style.cursor = "grab";

  /* ----------------------------------------------------------- actions */
  let catches = 0;
  const anim = { fish: -1, gust: -1, bell: -1, horn: -1, splash: -1, steam: -1, flash: 0 };
  let elapsed = 0;
  const say = (text: string) => options.onStatus?.(text);
  const catchLines = ["A silver one. He nods, pleased.", "Small, but it counts.", "He holds it up to show you.", "A koi! He lets it go.", "Another for the basket."];
  function act(name: string) {
    if (name === "fisher" && anim.fish < 0) {
      anim.fish = elapsed;
      options.onEvent?.("splash");
    } else if (name === "windmill") {
      anim.gust = elapsed;
      options.onEvent?.("gust");
      say("A gust catches the sails.");
    } else if (name === "pagoda") {
      anim.bell = elapsed;
      options.onEvent?.("bell");
      say("The bell carries across the water.");
    } else if (name === "train") {
      anim.horn = elapsed;
      options.onEvent?.("horn");
      say("The little train toots back at you.");
    } else if (name === "onsen") {
      anim.steam = elapsed;
      options.onEvent?.("steam");
      say("Steam rolls off the hot springs.");
    } else if (name === "wheel" || name === "pond") {
      anim.splash = elapsed;
      splashAt.copy(name === "pond" ? new V(POND[0], -0.2, POND[1]) : wheel.position.clone().setY(WATER));
      options.onEvent?.("splash");
      say(name === "pond" ? "The koi scatter, then come back to see." : "The wheel turns the river into light for the village.");
    }
  }
  const splashAt = new V();
  hit("train", 0, 0.6, TRACK_Z, 6.4, 1.4, 1.2);
  const trainHit = hitBoxes[hitBoxes.length - 1].mesh;

  /* -------------------------------------------------------------- loop */
  let raf = 0, last = performance.now(), visible = true, intro = 0;
  let capture: ((c: HTMLCanvasElement) => void) | null = null;
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler();
  let moodTarget = 0;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const real = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!visible) return;
    const dt = Math.min(real, 1 / 30);
    elapsed += dt;
    const t = elapsed;
    u.uTime.value = t;
    intro = Math.min(1, intro + real / 1.8);
    u.uReveal.value = 1 - Math.pow(1 - intro, 3);

    snapMood(moodTarget, 1 - Math.exp(-real * 2.2));
    state.snow += (state.snowTarget - state.snow) * (1 - Math.exp(-real * 0.8));
    state.glow += (state.glowTarget - state.glow) * (1 - Math.exp(-real * 4));
    u.uSnow.value = state.snow;

    // Camera glide.
    if (glide.t < 1) {
      glide.t = Math.min(1, glide.t + real / 1.3);
      const k = glide.t < 0.5 ? 4 * glide.t ** 3 : 1 - (-2 * glide.t + 2) ** 3 / 2;
      target.lerpVectors(glide.from, glide.to, k);
      view.zoom = lerp(glide.zoomFrom, glide.zoomTo, k);
    }
    placeCamera();

    // Light.
    const snowDim = 1 - state.snow * 0.1;
    sun.color.copy(state.sun);
    sun.intensity = state.sunI * snowDim;
    sun.position.copy(state.sunDir).multiplyScalar(50).add(new V(target.x, 0, target.z));
    sun.target.position.set(target.x, 0, target.z);
    hemi.color.copy(state.sky);
    hemi.groundColor.copy(state.ground);
    hemi.intensity = state.hemiI;
    const night = state.night;
    glowMat.color.setRGB(lerp(0.23, 1.25, night), lerp(0.19, 0.86, night), lerp(0.16, 0.42, night));
    trainGlowMat.color.copy(glowMat.color);
    (fujiMat.uniforms.lit.value as THREE.Color).copy(state.fuji[0]);
    (fujiMat.uniforms.shade.value as THREE.Color).copy(state.fuji[1]);
    (fujiMat.uniforms.snow.value as THREE.Color).copy(state.fuji[2]);
    (fujiMat.uniforms.snowShade.value as THREE.Color).copy(state.fuji[3]);
    (fujiMat.uniforms.mist.value as THREE.Color).copy(state.mist);
    fujiMat.uniforms.haze.value = state.haze;
    for (const w of waterMats) {
      const hot = w.uniforms.hot.value > 0.5;
      (w.uniforms.deep.value as THREE.Color).copy(state.water[0]).lerp(new THREE.Color(0x9fd3d0), hot ? 0.55 : 0);
      (w.uniforms.shallow.value as THREE.Color).copy(state.water[1]).lerp(new THREE.Color(0xd8f0ea), hot ? 0.5 : 0);
      (w.uniforms.hi.value as THREE.Color).copy(state.water[2]);
      w.uniforms.night.value = night;
    }

    // Windmill and wheel.
    const gust = anim.gust >= 0 ? Math.max(0, 1 - (t - anim.gust) / 4) : 0;
    if (gust === 0) anim.gust = -1;
    sails.children[0].rotation.z -= dt * (0.55 + Math.sin(t * 0.3) * 0.15 + gust * 6);
    wheel.children[0].rotation.z -= dt * 0.9;

    // Train: runs along the front, pausing at the station.
    const loop = 30, phase = t % loop;
    let tx: number;
    if (phase < 9) tx = lerp(-28, 0, 1 - (1 - phase / 9) ** 2);
    else if (phase < 13) tx = 0;
    else tx = lerp(0, 30, ((phase - 13) / 17) ** 1.6);
    const hornShake = anim.horn >= 0 && t - anim.horn < 0.6 ? Math.sin(t * 60) * 0.02 : 0;
    train.position.set(tx + 0.6, 0.12 + hornShake, TRACK_Z);
    trainHit.position.x = tx - 1.5;
    if (phase > 9 && phase < 9.05) say("The train pulls into the station.");

    // Fisherman.
    const tip = new V(0, 2.4, 0);
    rodPivot.updateMatrixWorld();
    let rodLift = 0;
    const bob = new V(fisher.position.x, WATER + 0.02 + Math.sin(t * 2.2) * 0.02, fisher.position.z - 1.7);
    if (anim.fish >= 0) {
      const k = (t - anim.fish) / 1.6;
      rodLift = Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.6;
      fish.visible = k > 0.15 && k < 1;
      if (fish.visible) {
        const f = (k - 0.15) / 0.85;
        fish.position.lerpVectors(bob, fisher.position.clone().add(new V(0.3, 0.3, 0.2)), f).add(new V(0, Math.sin(f * Math.PI) * 1.6, 0));
        fish.rotation.set(0, Math.PI / 2, Math.sin(t * 30) * 0.6);
        bob.copy(fish.position);
      }
      if (k >= 1) {
        anim.fish = -1;
        catches++;
        options.onCatch?.(catches);
        options.onEvent?.("catch");
        say(catchLines[(catches - 1) % catchLines.length]);
      }
    }
    rodPivot.rotation.x = -1.0 - rodLift - Math.sin(t * 1.3) * 0.03;
    rodPivot.updateMatrixWorld();
    rodTip.copy(tip).applyMatrix4(rodPivot.matrixWorld);
    bobber.position.copy(bob);
    bobber.visible = !fish.visible;
    const lp = line.geometry.attributes.position as THREE.BufferAttribute;
    lp.setXYZ(0, rodTip.x, rodTip.y, rodTip.z);
    lp.setXYZ(1, bob.x, bob.y, bob.z);
    lp.needsUpdate = true;

    // Koi.
    for (let i = 0; i < 5; i++) {
      const a = t * (0.35 + i * 0.07) + i * 1.3 + (anim.splash >= 0 && splashAt.y > -0.25 ? Math.max(0, 1 - (t - anim.splash)) * 6 : 0);
      const r = 0.55 + 0.35 * Math.sin(i * 2.1 + t * 0.2);
      e3.set(0, -a - Math.PI / 2, 0);
      koi.setMatrixAt(i, tmp.compose(new V(POND[0] + Math.cos(a) * r, -0.21, POND[1] + Math.sin(a) * r), q.setFromEuler(e3), new V(1, 1, 1)));
    }
    koi.instanceMatrix.needsUpdate = true;

    // Snow.
    const sp = snow.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < snowSeed.length; i++) {
      const s = snowSeed[i];
      const y = 14 - ((s[1] + t * (0.9 + s[3] * 0.8)) % 14);
      sp.setXYZ(i, s[0] + Math.sin(t * 0.7 + s[3] * 9) * 0.4, y, s[2]);
    }
    sp.needsUpdate = true;
    (snow.material as THREE.PointsMaterial).opacity = smooth(state.snow, 0.05, 0.4) * 0.95;
    (snow.material as THREE.PointsMaterial).color.set(night > 0.5 ? 0xe4ecff : 0xffffff);

    // Steam from the springs; it rolls harder when tapped.
    const burst = anim.steam >= 0 ? Math.max(0, 1 - (t - anim.steam) / 3) : 0;
    const st = steam.geometry.attributes.position as THREE.BufferAttribute;
    steamSeed.forEach((s, i) => {
      const [px, pz, pr] = POOLS[s[3] % 2];
      const life = (s[0] + t * (0.18 + burst * 0.3)) % 1;
      const a = s[1] * 6.28;
      st.setXYZ(i, px + Math.cos(a) * pr * s[2] * 0.8 + Math.sin(life * 5 + i) * 0.2, groundY(px, pz) + life * (2.2 + burst * 2), pz + Math.sin(a) * pr * s[2] * 0.8);
    });
    st.needsUpdate = true;
    (steam.material as THREE.PointsMaterial).opacity = 0.55 + burst * 0.4;

    // Chimney smoke.
    const sm = smoke.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 24; i++) {
      const life = (i / 24 + t * 0.09) % 1;
      sm.setXYZ(i, -1.2 + life * 1.4 + Math.sin(life * 7 + i) * 0.15, groundY(-2, -3.5) + 3.5 + life * 3, -4 - life * 0.6);
    }
    sm.needsUpdate = true;

    // Cherry petals.
    const pp = petals.geometry.attributes.position as THREE.BufferAttribute;
    petalSeed.forEach((s, i) => {
      const c = cherries[s[0]] ?? new V();
      const life = (s[1] + t * (0.07 + s[3] * 0.05)) % 1;
      pp.setXYZ(i, c.x + life * 2.2 + Math.sin(t * 2 + i) * 0.2 + (s[2] - 0.5), c.y - life * c.y + 0.05, c.z + life * 1.2 + (s[3] - 0.5));
    });
    pp.needsUpdate = true;
    (petals.material as THREE.PointsMaterial).opacity = 0.95 * (1 - state.snow);

    // Fireflies over the river at night.
    const fp = flies.geometry.attributes.position as THREE.BufferAttribute;
    fliesSeed.forEach((s, i) => {
      const x = s[0] + Math.sin(t * 0.3 + s[2]) * 0.8;
      const { z } = riverAt(x);
      fp.setXYZ(i, x, 0.4 + s[1] * 1.2 + Math.sin(t * 1.3 + s[2]) * 0.2, z + Math.cos(t * 0.4 + s[2] * 2) * 2.4);
    });
    fp.needsUpdate = true;
    (flies.material as THREE.PointsMaterial).opacity = night * (0.75 + 0.25 * Math.sin(t * 3)) * (1 - state.snow);

    // Splash.
    const sk = anim.splash >= 0 ? (t - anim.splash) / 0.9 : anim.fish >= 0 ? (t - anim.fish) / 0.9 : 2;
    const from = anim.fish >= 0 ? new V(fisher.position.x, WATER, fisher.position.z - 1.7) : splashAt;
    const spl = splash.geometry.attributes.position as THREE.BufferAttribute;
    splashSeed.forEach((s, i) => {
      const r = sk * (0.4 + s[1] * 0.6);
      spl.setXYZ(i, from.x + Math.cos(s[0]) * r, from.y + Math.sin(Math.min(sk, 1) * Math.PI) * (0.3 + s[2] * 0.5), from.z + Math.sin(s[0]) * r);
    });
    spl.needsUpdate = true;
    (splash.material as THREE.PointsMaterial).opacity = sk < 1 ? 1 - sk : 0;
    if (anim.splash >= 0 && t - anim.splash > 1.2) anim.splash = -1;

    // Birds drift across by day.
    const bp = birds.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 9; i++) {
      const k = (t * 0.03 + (i % 3) * 0.004) % 1;
      bp.setXYZ(i, lerp(-17, 15, k) + (i % 3) * 0.6 - Math.floor(i / 3) * 0.5, 6 + Math.floor(i / 3) * 0.4 + Math.sin(t * 6 + i) * 0.08, lerp(2, -15, k) + Math.floor(i / 3) * 0.9);
    }
    bp.needsUpdate = true;
    (birds.material as THREE.PointsMaterial).opacity = 0.85 * (1 - night) * (1 - state.snow);

    // Bell flash on the pagoda.
    anim.flash = anim.bell >= 0 ? Math.max(0, 0.06 * (1 - (t - anim.bell) / 0.5)) : 0;
    if (anim.bell >= 0 && t - anim.bell > 0.5) anim.bell = -1;

    post.uniforms.glow.value = state.glow;
    post.uniforms.night.value = night;
    post.uniforms.flash.value = anim.flash;

    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
    if (capture) {
      capture(canvas);
      capture = null;
    }
  };
  raf = requestAnimationFrame(frame);

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && document.visibilityState === "visible";
  });
  io.observe(canvas);
  const onVisibility = () => {
    visible = document.visibilityState === "visible";
    last = performance.now();
  };
  document.addEventListener("visibilitychange", onVisibility);

  /** Copies the pixel frame up to a crisp, shareable size. */
  const scaled = (source: HTMLCanvasElement, scale: number) => {
    const c = document.createElement("canvas");
    c.width = source.width * scale;
    c.height = source.height * scale;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    g.drawImage(source, 0, 0, c.width, c.height);
    return c;
  };

  return {
    goto(index: number) {
      const a = AREAS[index];
      glide.from.copy(target);
      glide.to.set(a.x, 0, a.z);
      glide.zoomFrom = view.zoom;
      glide.zoomTo = a.zoom * (width < 700 ? 0.9 : 1);
      glide.t = 0;
      say(a.status);
    },
    setMood(i: number) {
      moodTarget = i;
      state.mood = i;
    },
    setSnow(on: boolean) {
      state.snowTarget = on ? 0.82 : 0;
      say(on ? "Snow begins to settle on the roofs." : "The snow melts away.");
    },
    setGlow(on: boolean) {
      state.glowTarget = on ? 1 : 0;
    },
    screenshot() {
      return new Promise<Blob | null>((resolve) => {
        capture = (c) => scaled(c, Math.max(2, Math.round(2400 / c.width))).toBlob(resolve, "image/png");
      });
    },
    record(seconds: number) {
      return new Promise<Blob | null>((resolve) => {
        const out = document.createElement("canvas");
        const scale = Math.max(2, Math.round(1600 / canvas.width));
        out.width = canvas.width * scale;
        out.height = canvas.height * scale;
        const g = out.getContext("2d")!;
        g.imageSmoothingEnabled = false;
        const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
        const type = types.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m));
        if (!type) return resolve(null);
        const rec = new MediaRecorder(out.captureStream(30), { mimeType: type, videoBitsPerSecond: 12_000_000 });
        const chunks: Blob[] = [];
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onstop = () => resolve(new Blob(chunks, { type: type.split(";")[0] }));
        let on = true;
        const draw = () => {
          if (!on) return;
          capture = (c) => g.drawImage(c, 0, 0, out.width, out.height);
          requestAnimationFrame(draw);
        };
        draw();
        rec.start();
        setTimeout(() => {
          on = false;
          rec.stop();
        }, seconds * 1000);
      });
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      for (const d of dispose) d.dispose();
      sails.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      wheel.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      fisher.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      train.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      renderer.dispose();
    },
  };
}

export type Island = ReturnType<typeof mountIsland>;

