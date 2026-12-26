import { collection, url, mechanisms } from './objects/collection';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bounds, dist, angle, library } from './model';
const V = T.Vector3,
  pi = Math.PI,
  black = '#282621',
  wood = '#825132',
  white = '#fff9ec';
let seed = 3;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function map(kind) {
  let c = document.createElement('canvas');
  c.width = c.height = 512;
  let ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 512, 512);
  if (kind === 'wood') {
    for (let j = 0; j < 16; j++) {
      let y = j * 32;
      ctx.fillStyle = 'rgba(69,29,8,' + rand() * 0.16 + ')';
      ctx.fillRect(0, y, 512, 32);
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = 'rgba(75,34,10,' + rand() * 0.18 + ')';
        ctx.fillRect(rand() * 580 - 80, y + rand() * 32, rand() * 105, 0.7);
      }
      ctx.fillStyle = '#3c261955';
      ctx.fillRect(0, y, 512, 1);
      ctx.fillRect(rand() * 512, y, 1, 32);
    }
  } else if (kind === 'shadow') {
    ctx.clearRect(0, 0, 512, 512);
    ctx.filter = 'blur(35px)';
    ctx.fillStyle = '#1c110b';
    ctx.fillRect(84, 84, 344, 344);
  } else {
    for (let i = 0; i < 95000; i++) {
      ctx.fillStyle = 'rgba(38,23,12,' + rand() * 0.24 + ')';
      ctx.fillRect(rand() * 512, rand() * 512, 1.3, 1.3);
    }
  }
  let m = new T.CanvasTexture(c);
  m.wrapS = m.wrapT = T.RepeatWrapping;
  m.colorSpace = T.SRGBColorSpace;
  m.anisotropy = 4;
  return m;
}
const maps = {
  wood: map('wood'),
  fabric: map('fabric'),
  shadow: map('shadow'),
};
maps.wood.repeat.set(1 / 3, 1 / 3);
maps.fabric.repeat.set(2, 2);
const mats = new Map(),
  unit = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 40),
  sphere = new T.SphereGeometry(0.5, 12, 10);
function material(c, m) {
  if (c?.isMaterial) return c;
  let key = c + m;
  if (!mats.has(key))
    mats.set(
      key,
      new T.MeshStandardMaterial({
        color: c,
        map: maps[m] || null,
        roughness: 0.88,
        emissive: m === 'led' ? '#ffbd67' : m === 'paper' ? '#dca566' : 0,
      }),
    );
  return mats.get(key);
}
function mesh(g, geo, c, x, y, z, w, h, d, m) {
  let o = new T.Mesh(geo, material(c, m));
  o.scale.set(w, h, d);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
}
function box(g, c, x, y, z, w, h, d, r = 0, m) {
  if (r)
    return mesh(
      g,
      new RoundedBoxGeometry(w, h, d, 2, Math.min(w / 2, h / 2, d / 2, r)),
      c,
      x,
      y,
      z,
      1,
      1,
      1,
      m,
    );
  return mesh(g, unit, c, x, y, z, w, h, d, m);
}
const ao = new T.MeshBasicMaterial({
    map: maps.shadow,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  }),
  glass = new T.MeshBasicMaterial({
    color: 0xb8d0d6,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: T.DoubleSide,
  });
function shade(g, x, y, z, w, d) {
  let o = mesh(
    g,
    new T.PlaneGeometry(w * 1.52, d * 1.52),
    ao,
    x,
    y,
    z,
    1,
    1,
    1,
  );
  o.rotation.x = -pi / 2;
  o.castShadow = false;
}

function canTint(k, mat) {
  if (!Object.hasOwn(originals, k)) return mat.name.startsWith('tint-');
  return k !== 'lounge' || mat.name.endsWith('_pillow');
}
// Keep the baked grain and seams but neutralize the original leather dye.
function recolor(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    T.ShaderChunk.map_fragment.replace(
      'diffuseColor *= sampledDiffuseColor;',
      `
    float luma = dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
    float relief = clamp(pow(luma * ARQ_GAIN, .62), .025, 1.65);
    diffuseColor *= vec4(vec3(relief),sampledDiffuseColor.a);
  `,
    ),
  );
}
function applyTint(mat, k, color) {
  if (color === library[k][4]) {
    if (k === 'sofa' || k === 'seat') mat.color.setRGB(3.1, 2.4, 1.9);
    return;
  }
  mat.color.set(color);
  if (mat.name.includes('walnut')) {
    mat.color.multiplyScalar(3.2);
    if (collection[k]) mat.color.multiply(new T.Color(0.58, 0.8, 0.98));
  }
  if (['sofa', 'seat', 'daybed', 'lounge'].includes(k)) {
    mat.defines = {
      ...mat.defines,
      ARQ_GAIN: { sofa: '24.0', seat: '7.0', daybed: '2.0', lounge: '2.0' }[k],
    };
    mat.onBeforeCompile = recolor;
    mat.needsUpdate = true;
  }
}
const originals = {
  sofa: 'sofa_02',
  seat: 'dining_chair_02',
  table: 'dining_table',
  chair: 'mid_century_lounge_chair',
  plant: 'potted_plant_01',
  round: 'modern_coffee_table_01',
  night: 'side_table_01',
  lounge: 'modern_arm_chair_01',
  daybed: 'sofa_03',
  console: 'modern_wooden_cabinet',
};
let lightProbe, materials;
function studioLight() {
  return (lightProbe ??= new HDRLoader()
    .loadAsync(url('./assets/interior.hdr'))
    .then((tex) => {
      tex.mapping = T.EquirectangularReflectionMapping;
      return tex;
    })
    .catch((e) => {
      console.warn('HDRI', e);
      lightProbe = null;
      return null;
    }));
}
async function fabrics() {
  if (!materials)
    materials = Promise.all(
      ['weave', 'boards', 'oak-n', 'stucco'].map(async (name) => {
        const tex = await new T.TextureLoader().loadAsync(
          url('./assets/' + name + '.webp'),
        );
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.anisotropy = 4;
        if (name === 'boards') tex.colorSpace = T.SRGBColorSpace;
        tex.repeat.setScalar(name === 'weave' ? 1.5 : 0.65);
        return tex;
      }),
    ).catch(() => {
      materials = null;
      return [];
    });
  return materials;
}
const cache = new Map(),
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function asset(key) {
  const compact =
    (matchMedia('(pointer:coarse)').matches || innerWidth < 740) &&
    ['arq_bed', 'arq_modular', 'arq_curtains'].includes(key);
  const source = await loader.loadAsync(
    collection[key.slice(4)]?.model ||
      url('./assets/' + (compact ? 'mobile/' : '') + key + '.glb'),
  );
  if (key.startsWith('arq_')) {
    const [weave, grain, normal, stone] = await fabrics(),
      seen = new Set();
    source.scene.traverse((v) => {
      if (!v.isMesh) return;
      const m = v.material;
      if (seen.has(m)) return;
      seen.add(m);
      if (m.name.includes('linen') && weave) {
        m.normalMap = weave;
        m.normalScale.setScalar(0.32);
        m.map = maps.fabric;
      } else if (m.name.includes('walnut') && grain) {
        m.map = grain;
        m.normalMap = normal;
        m.normalScale.setScalar(0.15);
        m.color.multiplyScalar(3.2);
        if (collection[key.slice(4)])
          m.color.multiply(new T.Color(0.58, 0.8, 0.98));
      } else if (m.name === 'travertine' && stone) {
        m.normalMap = stone;
        m.normalScale.setScalar(0.13);
      }
      if (m.name === 'glow') m.side = T.DoubleSide;
    });
  }
  return source;
}
export async function furnish(g, o) {
  const k = o.k,
    key =
      o.sku && k === 'round'
        ? o.sku === '80710580'
          ? 'arq_m015'
          : 'arq_bent'
        : originals[k] || 'arq_' + k;
  if (!Object.hasOwn(library, k)) throw Error('Неизвестный предмет');
  try {
    if (!cache.has(key)) cache.set(key, asset(key));
    const source = await cache.get(key);
    let obj = source.scene.clone(true);
    if (k === 'table') {
      const cloth = obj.getObjectByName('dining_table_cloth');
      if (cloth) cloth.removeFromParent();
    }

    obj.traverse((v) => {
      if (v.isMesh) {
        v.castShadow = v.receiveShadow = true;
        v.geometry.userData.shared = true;
        if (
          canTint(k, v.material) &&
          (k === 'sofa' || k === 'seat' || o.color !== library[k][4])
        ) {
          v.material = v.material.clone();
          applyTint(v.material, k, o.color);
          v.material.userData.tinted = true;
        }
      }
    });
    let wrapper = new T.Group();
    wrapper.add(obj);
    const bb = new T.Box3().setFromObject(wrapper, true),
      dim = bb.getSize(new V());
    if ((k === 'sofa' || k === 'table') && dim.z > dim.x)
      wrapper.rotation.y = pi / 2;
    const rotated = new T.Box3().setFromObject(wrapper, true),
      size = rotated.getSize(new V()),
      center = rotated.getCenter(new V());
    wrapper.position.set(-center.x, -rotated.min.y, -center.z);
    g.scale.set(o.w / size.x, o.h / size.y, o.d / size.z);
    g.add(wrapper);
    g.motion = mechanisms(obj, source.animations, o);
  } catch (e) {
    cache.delete(key);
    console.warn('GLB', k, e);
    throw e;
  }
}
export function engine(el, zoomed) {
  let R = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  el.append(R.domElement);
  const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 740;
  R.setPixelRatio(Math.min(mobile ? 1.35 : 1.75, devicePixelRatio));
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 0.85;
  R.shadowMap.enabled = true;
  R.shadowMap.autoUpdate = false;
  R.shadowMap.type = T.PCFShadowMap;
  // Load finish textures only when their material is used in a project.
  const surfaces = new Map(),
    images = new Map(),
    loader2 = new T.TextureLoader();
  function texture(key, repeat = 1, normal = false) {
    if (images.has(key)) return images.get(key);
    const tex = loader2.load('./assets/' + key + '.webp', draw);
    if (!normal) tex.colorSpace = T.SRGBColorSpace;
    if (key === 'hills') tex.mapping = T.EquirectangularReflectionMapping;
    else {
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      tex.anisotropy = 4;
    }
    images.set(key, tex);
    return tex;
  }
  function finish(r) {
    const type =
      r.finish === 'boards'
        ? 'boards'
        : r.finish === 'cement' || (!r.finish && r.color === '#aca79e')
          ? 'cement'
          : 'oak';
    const key = type + r.color;
    if (!surfaces.has(key)) {
      const mat = new T.MeshStandardMaterial({
        roughness: 0.72,
        color: r.color,
      });
      if (type === 'cement') {
        mat.normalMap = texture('stucco', 0.52, true);
        mat.normalScale.setScalar(0.23);
      } else {
        mat.map = texture(type, type === 'oak' ? 0.36 : 0.52);
        mat.color.multiply(new T.Color().setRGB(1.78, 2.52, 3.8));
        if (type === 'oak') {
          mat.normalMap = texture('oak-n', 0.36, true);
          mat.normalScale.setScalar(0.62);
        }
      }
      surfaces.set(key, mat);
    }
    return surfaces.get(key);
  }
  function plaster(c) {
    if (!surfaces.has(c)) {
      const mat = new T.MeshStandardMaterial({
        color: c,
        normalMap: texture('stucco', 1, true),
        roughness: 0.91,
      });
      mat.normalScale.setScalar(0.12);
      // Soft falloff where the wall meets floor and ceiling.
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n diffuseColor.rgb *= 1.0 - 0.24 * exp(-vNormalMapUv.y*8.0) - 0.18 * exp(-(1.0-vNormalMapUv.y)*9.0);',
        );
      };
      surfaces.set(c, mat);
    }
    return surfaces.get(c);
  }
  let level;
  const daylight = new T.HemisphereLight('#fff9f2', '#e1d6cb', 2.01);
  function blocked(x, z) {
    for (const w of level.walls) {
      const vx = w.b[0] - w.a[0],
        vz = w.b[1] - w.a[1],
        l = Math.hypot(vx, vz);
      if (!l) continue;
      const t = T.MathUtils.clamp(
        ((x - w.a[0]) * vx + (z - w.a[1]) * vz) / (l * l),
        0,
        1,
      );
      if (Math.hypot(w.a[0] + t * vx - x, w.a[1] + t * vz - z) > w.t / 2 + 0.11)
        continue;
      if (
        !w.holes.some(
          (h) =>
            h.k !== 'Окно' &&
            h.s < 0.15 &&
            h.h > walk.position.y &&
            Math.abs(t - h.t) * l < h.width / 2 - 0.09,
        )
      )
        return true;
    }
    return false;
  }
  function visit(index = 0) {
    const poly = level.rooms[index]?.p;
    walk.position.set(b.x, Math.min(1.57, level.h * 0.88), b.y);
    walk.rotation.set(-0.16, 0, 0, 'YXZ');
    if (poly?.length) {
      const xx = poly.map((p) => p[0]),
        zz = poly.map((p) => p[1]),
        x0 = Math.min(...xx),
        z0 = Math.min(...zz),
        w = Math.max(...xx) - x0,
        d = Math.max(...zz) - z0;
      let best = Infinity;
      for (let i = 1; i < 20; i++)
        for (let j = 1; j < 20; j++) {
          const x = x0 + (w * i) / 20,
            z = z0 + (d * j) / 20;
          let inside = false;
          poly.forEach(([a, b], n) => {
            const [u, v] = poly[(n + 1) % poly.length];
            if (b > z !== v > z && x < a + ((z - b) * (u - a)) / (v - b))
              inside = !inside;
          });
          if (!inside || blocked(x, z)) continue;
          let score = Math.hypot(i - 15, j - 17);
          for (const o of level.items) {
            if (o.h < 0.08 || o.z > 1.65) continue;
            const a = (o.r * pi) / 180,
              dx = x - o.x,
              dz = z - o.y;
            if (
              Math.abs(Math.cos(a) * dx + Math.sin(a) * dz) < o.w / 2 + 0.21 &&
              Math.abs(-Math.sin(a) * dx + Math.cos(a) * dz) < o.d / 2 + 0.21
            )
              score += 35;
          }
          if (score < best) {
            best = score;
            walk.position.x = x;
            walk.position.z = z;
          }
        }

      if (best === Infinity) {
        walk.position.x = x0 + w / 2;
        walk.position.z = z0 + d / 2;
      }
      walk.rotation.y = Math.atan2(
        walk.position.x - (x0 + w * 0.4),
        walk.position.z - (z0 + d * 0.35),
      );
    }
    draw();
  }
  let scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 500),
    walk = new T.PerspectiveCamera(70, 1, 0.025, 500),
    ctrl = new OrbitControls(cam, R.domElement),
    sun = new T.DirectionalLight('#fff0db', 1.84),
    group = new T.Group(),
    perspective = new T.PerspectiveCamera(36, 1, 0.025, 500),
    active = cam,
    base = 1,
    b,
    mode;
  ctrl.maxPolarAngle = 1.53;
  ctrl.minZoom = 0.12;
  ctrl.maxZoom = 9;
  ctrl.screenSpacePanning = true;
  sun.castShadow = true;
  const shadowSize = mobile ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.normalBias = 0.008;
  sun.shadow.radius = mobile ? 1.35 : 2.4;
  sun.shadow.bias = -0.0002;
  scene.add(daylight, sun, sun.target, group);
  let raf,
    settle,
    fxaa,
    composer,
    pass,
    aoPass,
    aoOff = false;
  studioLight().then((env) => {
    if (env) {
      scene.environment = env;
      if (level) draw();
    }
  });
  // CPU rasterizers: preserve geometry and UVs during a drag, restore PBR at rest.
  const gl = R.getContext(),
    debug = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    !!debug &&
    /swiftshader|llvmpipe|software renderer/i.test(
      gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
    );
  const quick = new WeakMap();
  function paint() {
    if (!moving || !software) {
      R.render(scene, active);
      return;
    }
    const saved = [];
    group.traverse((mesh) => {
      const mat = mesh.material;
      if (!mat?.isMeshStandardMaterial || mat.transparent) return;
      if (!quick.has(mat)) {
        const fast = new T.MeshLambertMaterial({
          color: mat.color,
          map: mat.map,
          side: mat.side,
          alphaTest: mat.alphaTest,
          emissive: mat.emissive,
        });
        quick.set(mat, fast);
        mat.addEventListener('dispose', () => {
          fast.dispose();
          quick.delete(mat);
        });
      }
      saved.push([mesh, mat]);
      mesh.material = quick.get(mat);
    });
    try {
      R.render(scene, active);
    } finally {
      for (const [mesh, mat] of saved) mesh.material = mat;
    }
  }
  const fullRatio = R.getPixelRatio();
  let moving = false;
  function motion() {
    if (!moving) {
      moving = true;
      R.setPixelRatio(
        Math.min(
          fullRatio,
          Math.max(
            software ? 0.4 : 0.56,
            Math.sqrt(
              (software ? 116000 : 245000) / (el.clientWidth * el.clientHeight),
            ),
          ),
        ),
      );
    }
    draw();
  }
  function quality() {
    if (moving) {
      moving = false;
      R.setPixelRatio(fullRatio);
    }
    if (!el.clientWidth || !el.clientHeight) return;
    if (
      aoOff ||
      !['render', 'walk'].includes(mode) ||
      !R.extensions.has('EXT_color_buffer_float')
    ) {
      R.render(scene, active);
      return;
    }
    try {
      const width = R.domElement.width,
        height = R.domElement.height;
      if (!composer) {
        composer = new EffectComposer(R);
        composer.setPixelRatio(1);
        pass = new RenderPass(scene, active);
        aoPass = new GTAOPass(
          scene,
          active,
          width,
          height,
          undefined,
          {
            radius: 0.36,
            samples: mobile ? 6 : 12,
            thickness: 0.18,
            distanceExponent: 1.5,
          },
          { radius: 4, samples: 6 },
        );
        aoPass.blendIntensity = 0.9;
        composer.addPass(pass);
        composer.addPass(aoPass);
        composer.addPass(new OutputPass());
        fxaa = new ShaderPass(FXAAShader);
        composer.addPass(fxaa);
      }
      pass.camera = aoPass.camera = active;
      if (
        composer.readBuffer.width !== width ||
        composer.readBuffer.height !== height
      )
        composer.setSize(width, height);
      fxaa.uniforms.resolution.value.set(1 / width, 1 / height);
      composer.render();
    } catch (err) {
      console.warn('AO', err);
      aoOff = true;
      composer?.dispose();
      aoPass?.dispose();
      R.setRenderTarget(null);
      R.render(scene, active);
    }
  }
  function draw() {
    clearTimeout(settle);
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        paint();
        if (moving || mode === 'render' || mode === 'walk')
          settle = setTimeout(quality, 320);
      });
  }
  ctrl.addEventListener('change', () => {
    zoomed(
      mode === 'render'
        ? (1.21 * base) /
            (2 *
              Math.tan(pi / 10) *
              perspective.position.distanceTo(ctrl.target))
        : cam.zoom,
    );
    draw();
  });
  function resize() {
    let w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h || !b) return;
    R.setSize(w, h);
    let ar = w / h;
    base =
      Math.max(
        ((b.w * 0.87 + b.d * 0.52 + 1) / ar) * (w < 840 ? 1.02 : 1.26),
        (b.w * 0.52 + b.d * 0.87) * 0.655 + 2.55,
      ) * (w < 840 ? 1.02 : 1.13);
    Object.assign(cam, {
      top: base / 2,
      bottom: -base / 2,
      left: (-base * ar) / 2,
      right: (base * ar) / 2,
    });
    cam.updateProjectionMatrix();
    perspective.aspect = ar;
    perspective.updateProjectionMatrix();
    walk.aspect = ar;
    walk.updateProjectionMatrix();
    draw();
  }
  new ResizeObserver(resize).observe(el);
  function fit() {
    ctrl.target.set(b.x, 1.03, b.y);
    cam.position.copy(ctrl.target).add(new V(10, 18, 18));
    cam.zoom = 1;
    resize();
    if (mode === 'render')
      perspective.position
        .copy(ctrl.target)
        .add(
          new V(10, 21, 16).setLength((1.21 * base) / (2 * Math.tan(pi / 10))),
        );
    ctrl.update();
    resize();
  }
  function build(f, m, sel, reset, light) {
    seed = 81;
    R.shadowMap.needsUpdate = true;
    mode = m;
    active = m === 'walk' ? walk : m === 'render' ? perspective : cam;
    ctrl.object = m === 'render' ? perspective : cam;
    ctrl.enabled = m !== 'walk';
    group.traverse((o) => {
      if (o.material?.userData.tinted) o.material.dispose();
      if (
        o.geometry &&
        !o.geometry.userData.shared &&
        ![unit, cylinder, sphere].includes(o.geometry)
      )
        o.geometry.dispose();
    });
    group.clear();
    b = bounds(f);
    let size = Math.max(b.w, b.d, 7),
      full = m === 'walk' || m === 'render';
    level = f;
    scene.background = m === 'walk' ? texture('hills') : null;
    scene.backgroundIntensity = light ? 0.56 : 1.75;
    scene.backgroundBlurriness = 0;
    scene.environmentIntensity = m === 'walk' ? (light ? 0.21 : 0.51) : 1.02;
    daylight.intensity = m === 'walk' ? (light ? 0.33 : 0.79) : 1.18;
    daylight.color.set(light && m === 'walk' ? '#ffdab5' : '#fff9f2');
    sun.intensity = m === 'walk' ? (light ? 3.55 : 4.12) : 1.84;
    sun.position.set(b.x + (light ? 8 : -9), light ? 6 : 14, b.y + 6);
    if (m === 'walk')
      sun.position.set(b.x - 11, light ? 3.5 : 8, b.y + (light ? 5 : -5));
    sun.target.position.set(b.x, 0, b.y);
    sun.color.set(light ? '#ffc18a' : '#fff0db');
    Object.assign(sun.shadow.camera, {
      left: -size,
      right: size,
      top: size,
      bottom: -size,
    });
    sun.shadow.camera.updateProjectionMatrix();
    if (reset) fit();
    if (m === 'walk' && reset) visit();
    if (m !== 'walk') {
      shade(group, b.x, -0.225, b.y, b.w * 1.04, b.d * 1.06);
      let ground = mesh(
        group,
        new T.PlaneGeometry(size * 5, size * 5),
        new T.ShadowMaterial({ opacity: 0.065 }),
        b.x,
        -0.219,
        b.y,
        1,
        1,
        1,
      );
      ground.rotation.x = -pi / 2;
      ground.castShadow = false;
    }
    for (let r of f.rooms) {
      let shape = new T.Shape(r.p.map(([x, y]) => new T.Vector2(x, -y))),
        geo = new T.ExtrudeGeometry(shape, {
          depth: 0.19,
          bevelEnabled: false,
        });
      let slab = mesh(
        group,
        geo,
        finish(r),
        0,
        -0.19,
        0,
        1,
        1,
        1,
        r.color === '#aca79e' ? 'fabric' : 'wood',
      );
      slab.rotation.x = -pi / 2;
      slab.userData.id = r.id;
      if (m === 'walk') {
        let ceil = slab.clone();
        ceil.position.y = f.h;
        ceil.material = material(white);
        ceil.castShadow = false;
        group.add(ceil);
      }
    }
    for (let w of f.walls) {
      let g = new T.Group(),
        len = dist(w.a, w.b),
        h =
          m === 'section'
            ? 1.12
            : !full && w.half
              ? 1.3
              : !full && w.cut
                ? 0.19
                : f.h;
      g.userData.id = w.id;
      g.position.set(w.a[0], 0, w.a[1]);
      g.rotation.y = -angle(w.a, w.b);
      group.add(g);
      function part(a, b, l, u) {
        u = Math.min(h, u);
        if (u > l && b > a) {
          box(
            g,
            m === 'walk' ? plaster(w.color) : w.color,
            (a + b) / 2,
            (l + u) / 2,
            0,
            b - a,
            u - l,
            w.t,
          );
          if (l === 0 && h > 0.4)
            box(g, '#e1d8ca', (a + b) / 2, 0.045, 0, b - a, 0.09, w.t + 0.024);
          if (u === h)
            box(g, '#c4bcb0', (a + b) / 2, u + 0.002, 0, b - a, 0.004, w.t);
        }
      }
      let prev = -w.t / 2;
      for (let o of [...w.holes].sort((a, b) => a.t - b.t)) {
        let x = o.t * len,
          a = Math.max(0, x - o.width / 2),
          z = Math.min(len, x + o.width / 2),
          top = Math.min(h, o.s + o.h);
        part(prev, a, 0, h);
        part(a, z, 0, o.s);
        part(a, z, top, h);
        prev = z;
        if (h < 0.3 || o.k === 'Проём' || top <= o.s) continue;
        let win = o.k === 'Окно',
          co = win ? black : wood;
        for (let j of [a, z])
          box(g, co, j, (o.s + top) / 2, 0, 0.055, top - o.s, w.t * 0.86);
        box(g, co, x, top, 0, z - a, 0.055, w.t * 0.86);
        if (win) {
          box(g, black, x, o.s, 0, z - a, 0.05, w.t);
          let p = box(g, glass, x, (o.s + top) / 2, 0, z - a, top - o.s, 0.01);
          p.castShadow = false;
          let n = Math.ceil((z - a) / 1.04);
          for (let j = 1; j < n; j++)
            box(
              g,
              black,
              a + (j * (z - a)) / n,
              (o.s + top) / 2,
              0,
              0.042,
              top - o.s,
              0.07,
            );
        } else if (m !== 'walk') {
          box(g, '#b0845e', x, top / 2, 0, z - a - 0.05, top, 0.048);
          box(g, black, z - 0.135, top * 0.47, 0, 0.15, 0.035, 0.15);
        }
      }
      part(prev, len + w.t / 2, 0, h);
      box(g, '#cdc3b4', len / 2, -0.092, 0, len + w.t, 0.192, w.t);
      if (h > 0.3) shade(g, len / 2, 0.008, 0, len, 0.52);
    }
    const jobs = [];
    for (let o of f.items) {
      let g = new T.Group();
      if (
        m === 'walk' &&
        (o.k === 'pendant' ||
          o.k === 'lamp' ||
          o.k === 'kitchen' ||
          o.k === 'lantern') &&
        group.children.filter((q) => q.isLight).length < 5
      ) {
        const lamp = o.k !== 'kitchen',
          glow = new T.PointLight(
            lamp ? '#ffc487' : '#ffce98',
            (light ? 1 : 0.14) * (o.k === 'lantern' ? 1.5 : lamp ? 3 : 0.86),
            lamp ? 3.5 : 2.4,
            2,
          );
        const dir = (o.r * pi) / 180;
        glow.position.set(
          o.x - (lamp ? 0 : 0.46) * Math.sin(dir),
          o.z + o.h * (o.k === 'pendant' ? -0.077 : lamp ? 0.9 : 0.616),
          o.y + (lamp ? 0 : 0.46) * Math.cos(dir),
        );
        group.add(glow);
      }
      jobs.push(
        furnish(g, o)
          .then(() => {
            if (g.parent === group) {
              R.shadowMap.needsUpdate = true;
              if (sel === o.id) group.add(new T.BoxHelper(g, 0x3563ff));
              draw();
            }
          })
          .catch(() => {
            if (g.parent !== group) return;
            const msg = document.querySelector('#toast');
            if (msg) {
              msg.textContent =
                'Не загружена модель «' + o.name + '». Проверьте сеть.';
              msg.hidden = false;
              setTimeout(() => (msg.hidden = true), 4500);
            }
          }),
      );
      g.userData.id = o.id;
      g.rotation.y = (-o.r * pi) / 180;
      g.position.set(o.x, o.z, o.y);
      group.add(g);
      if (!['art', 'curtains', 'mirror'].includes(o.k) && o.z < 0.1) {
        let sh = new T.Group();
        sh.rotation.y = g.rotation.y;
        sh.position.set(o.x, o.k === 'rug' ? 0.005 : 0.033, o.y);
        shade(sh, 0, 0, 0, o.w, o.d);
        sh.userData.shadowOf = o.id;
        group.add(sh);
      }
    }
    resize();
    return Promise.all(jobs);
  }
  function ray(e) {
    let rect = el.getBoundingClientRect(),
      r = new T.Raycaster();
    r.setFromCamera(
      {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: 1 - ((e.clientY - rect.top) / rect.height) * 2,
      },
      active,
    );
    return r;
  }
  return {
    play(id, key, on) {
      const g = group.children.find((v) => v.userData.id === id);
      g?.motion?.joints[key]?.(on, () => {
        if (!g.parent) return false;
        R.shadowMap.needsUpdate = true;
        draw();
      });
    },
    part(e) {
      let node = ray(e)
        .intersectObject(group)
        .find((hit) => !hit.object.userData.shadowOf)?.object;
      const names = [];
      while (node) {
        names.push(node.name);
        if (node.motion) {
          const key = names.map((n) => node.motion.names[n]).find(Boolean);
          if (key) return [node.userData.id, key];
        }
        node = node.parent;
      }
    },
    slide(o) {
      R.shadowMap.needsUpdate = true;
      for (let g of group.children)
        if (g.userData.id === o.id || g.userData.shadowOf === o.id) {
          g.position.x = o.x;
          g.position.z = o.y;
        }
      draw();
    },
    floorPoint(e) {
      let p = ray(e).ray.intersectPlane(
        new T.Plane(new V(0, 1, 0), 0),
        new V(),
      );
      return p && [p.x, p.z];
    },
    freeze(v) {
      ctrl.enabled = !v;
    },
    pan(v) {
      ctrl.mouseButtons.LEFT = v ? T.MOUSE.PAN : T.MOUSE.ROTATE;
      ctrl.touches.ONE = v ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    },
    build,
    stats: () => ({ ...R.info.render, geometries: R.info.memory.geometries }),
    fit,
    zoom(v) {
      if (mode === 'render') {
        perspective.position
          .sub(ctrl.target)
          .setLength((1.21 * base) / (2 * Math.tan(pi / 10) * v))
          .add(ctrl.target);
        ctrl.update();
        draw();
        return;
      }
      cam.zoom = v;
      cam.updateProjectionMatrix();
      zoomed(v);
      draw();
    },
    pick(e) {
      for (let hit of ray(e).intersectObject(group)) {
        let o = hit.object;
        while (o && !o.userData.id) o = o.parent;
        if (o) return o.userData.id;
      }
    },
    visit,
    move(dx, dz) {
      const a = walk.rotation.y,
        n = Math.ceil(Math.hypot(dx, dz) / 0.055);
      for (let i = 0; i < n; i++) {
        const x = walk.position.x + (Math.cos(a) * dx + Math.sin(a) * dz) / n;
        const z = walk.position.z + (Math.cos(a) * dz - Math.sin(a) * dx) / n;
        if (!blocked(x, walk.position.z)) walk.position.x = x;
        if (!blocked(walk.position.x, z)) walk.position.z = z;
      }
      motion();
    },
    look(x, y) {
      walk.rotation.y -= x * 0.005;
      walk.rotation.x = T.MathUtils.clamp(
        walk.rotation.x - y * 0.005,
        -1.45,
        1.45,
      );
      motion();
    },
    photo() {
      quality();
      return R.domElement.toDataURL();
    },
  };
}

// One reusable renderer for the catalogue. It never mutates the project camera.
let previewRenderer;
export async function inspectModel(host, o, signal) {
  const dialog = host.closest('dialog'),
    model = new T.Group();
  const [, env] = await Promise.all([furnish(model, o), studioLight()]);
  if (!host.isConnected || signal?.aborted || (dialog && !dialog.open)) return;
  const r =
    (!signal && previewRenderer) ||
    new T.WebGLRenderer({
      antialias: true,
      alpha: true,
    });
  if (!signal) previewRenderer = r;
  const s = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.005, 100);
  s.environment = env;
  s.environmentIntensity = 0.85;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.02;
  const key = new T.DirectionalLight('#fff0dd', 2.45),
    fill = new T.DirectionalLight('#ffefd6', 1.25);
  key.position.set(-4, 7, 5);
  fill.position.set(1, 2, -4);
  const span = Math.max(o.w, o.d, o.h);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.VSMShadowMap;
  key.shadow.radius = 6;
  key.shadow.blurSamples = 8;
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -span,
    right: span,
    top: span * 1.3,
    bottom: -span,
  });
  key.shadow.normalBias = 0.002 * span;
  key.shadow.bias = -0.00015;
  const base = new T.Mesh(
    new T.PlaneGeometry(30, 30),
    new T.ShadowMaterial({ opacity: 0.125 }),
  );
  base.rotation.x = -pi / 2;
  base.receiveShadow = true;
  s.add(
    model,
    key,
    fill,
    base,
    new T.HemisphereLight('#fffaff', '#e9d2c0', 0.94),
  );
  const contact = new T.Group();
  shade(contact, 0, 0.001, 0, o.w * 0.9, o.d * 0.95);
  s.add(contact);
  const canvas = r.domElement;
  host.replaceChildren(canvas);
  canvas.setAttribute('aria-label', 'Перетащите для вращения модели');
  const ctrl = new OrbitControls(camera, canvas);
  ctrl.enablePan = false;
  ctrl.maxPolarAngle = pi * 0.493;
  ctrl.target.set(0, o.h / 2, 0);
  const draw = () => r.render(s, camera);
  function size() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    r.setPixelRatio(Math.min(2, devicePixelRatio));
    r.setSize(w, h, false);
    camera.aspect = w / h;
    const d =
      2.55 *
      Math.max(
        Math.hypot(o.w, o.d) / camera.aspect,
        o.h + 0.4 * o.d + 0.18 * o.w,
      );
    ctrl.minDistance = 0.36 * d;
    ctrl.maxDistance = d * 2;
    camera.position
      .set(o.k === 'cab' ? 0.075 : 0.5, o.k === 'cab' ? 0.18 : 0.4, 1)
      .setLength(d)
      .add(ctrl.target);
    camera.updateProjectionMatrix();
    ctrl.update();
    draw();
  }
  const obs = new ResizeObserver(size);
  obs.observe(host);
  size();
  ctrl.addEventListener('change', draw);
  let disposed = false;
  function clear() {
    disposed = true;
    if (signal) r.dispose();
    obs.disconnect();
    ctrl.dispose();
    canvas.remove();
    contact.children[0].geometry.dispose();
    key.shadow.dispose();
    base.geometry.dispose();
    base.material.dispose();
    model.traverse((v) => {
      if (v.material?.userData.tinted) v.material.dispose();
      if (
        v.geometry &&
        !v.geometry.userData.shared &&
        ![unit, sphere, cylinder].includes(v.geometry)
      )
        v.geometry.dispose();
    });
    r.renderLists.dispose();
  }
  if (signal) signal.addEventListener('abort', clear, { once: true });
  else dialog.addEventListener('close', clear, { once: true });
  const targets = [];
  if (!o.sku)
    model.traverse((v) => {
      if (!v.isMesh) return;
      const mat = v.material;
      if (
        v.geometry.userData.shared
          ? !canTint(o.k, mat)
          : mat.color.getHexString() !== o.color.slice(1)
      )
        return;
      if (!mat.userData.tinted) v.material = mat.clone();
      v.material.userData.tinted = true;
      targets.push([v.material, mat.color.clone(), v.geometry.userData.shared]);
    });
  const paint = (color) => {
    for (const [mat, original, glb] of targets) {
      if (color === o.color) {
        mat.color.copy(original);
        if (mat.defines?.ARQ_GAIN) {
          delete mat.defines.ARQ_GAIN;
          mat.onBeforeCompile = T.Material.prototype.onBeforeCompile;
          mat.needsUpdate = true;
        }
      } else if (glb) applyTint(mat, o.k, color);
      else mat.color.set(color);
    }
    draw();
  };
  paint.play = (k, on) =>
    model.motion?.joints[k]?.(on, () => (disposed ? false : draw()));
  return paint;
}
