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
const cache = {},
  loader = new GLTFLoader();
export async function furnish(g, o) {
  const k = o.k;
  if (!originals[k] || o.sku) {
    furniture(g, o);
    return;
  }
  try {
    const source = await (cache[k] ??= loader.loadAsync(
      './assets/' + originals[k] + '.glb',
    ));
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
  } catch (e) {
    console.warn('GLB', k, e);
    furniture(g, o);
  }
}
// Rounded upholstered panels with varying loft and compressed seams.
function upholstery(group, color, x, y, z, w, h, d, r, loft = 0.023) {
  const geo = new T.BoxGeometry(w, h, d, 24, 16, 20),
    pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const pt = new V().fromBufferAttribute(pos, i);
    // Dense edge samples and a regular weave across each face.
    const normalized = pt.clone().divide(new V(w / 2, h / 2, d / 2));
    pt.set(
      (w / 2) * Math.sin((normalized.x * pi) / 2),
      (h / 2) * Math.sin((normalized.y * pi) / 2),
      (d / 2) * Math.sin((normalized.z * pi) / 2),
    );
    const limit = new V(w / 2 - r, h / 2 - r, d / 2 - r);
    const inner = pt.clone().clamp(limit.clone().negate(), limit);
    const { x: a, y: b, z: c } = pt.sub(inner).setLength(r).add(inner);
    const u = (2 * a) / w,
      v = (2 * b) / h,
      t = (2 * c) / d;
    const crease =
      0.006 * Math.sin(32 * u + 2 * Math.cos(t * 4)) +
      0.005 * Math.cos(23 * t + 6 * u);
    pos.setXYZ(
      i,
      a + u * (1 - v * v) * (1 - t * t) * (loft + crease),
      b + v * ((1 - u * u) * (1 - t * t) * loft + crease * 0.46),
      c + t * (1 - v * v) * (1 - u * u) * (loft + crease),
    );
  }
  geo.computeVertexNormals();
  const normals = geo.attributes.normal,
    edges = new Map(),
    keys = [];
  for (let i = 0; i < pos.count; i++) {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)]
      .map((n) => Math.round(n * 1e5))
      .join(',');
    keys.push(key);
    if (!edges.has(key)) edges.set(key, new V());
    edges.get(key).add(new V().fromBufferAttribute(normals, i));
  }
  keys.forEach((key, i) =>
    edges
      .get(key)
      .normalize()
      .toArray(normals.array, i * 3),
  );
  return mesh(group, geo, color, x, y, z, 1, 1, 1, 'fabric');
}

function furniture(g, o) {
  const { k, color: c } = o,
    B = (...args) => box(g, ...args),
    C = (c, x, y, z, w, h, d = w) => mesh(g, cylinder, c, x, y, z, w, h, d),
    S = (c, x, y, z, w, h, d) => mesh(g, sphere, c, x, y, z, w, h, d),
    F = (c, x, y, z, w, h, d, r = 0.12) => B(c, x, y, z, w, h, d, r, 'fabric'),
    pair = [-1, 1];
  const legs = (w, d, h, r = 0.05) =>
    pair.forEach((a) =>
      pair.forEach((b) => C(black, a * w, h / 2, b * d, r, h)),
    );
  const cushion = (...a) => upholstery(g, ...a);
  if (k === 'modular') {
    B('#49352b', 0, 0.055, 0, 2.77, 0.11, 0.93, 0.04);
    for (const a of pair) {
      const x = 0.644 * a;
      cushion(c, x, 0.21, 0, 1.296, 0.28, 1.06, 0.078, 0.009);
      cushion(c, x, 0.414, 0.126, 1.277, 0.215, 0.91, 0.086, 0.029);
      cushion(c, x, 0.54, -0.437, 1.284, 0.74, 0.28, 0.1, 0.018);
      cushion(
        c,
        x,
        0.712,
        -0.234,
        1.222,
        0.554,
        0.277,
        0.107,
        0.041,
      ).rotation.x = -0.19;
      cushion(c, 1.406 * a, 0.393, 0, 0.257, 0.665, 1.1, 0.105);
      const pillow = cushion(
        a < 0 ? '#94745a' : '#d4c0a3',
        a * 1.03,
        0.736,
        0.061,
        0.55,
        0.55,
        0.198,
        0.093,
        0.069,
      );
      pillow.rotation.set(-0.37, -a * 0.45, a * 0.21);
    }
    cushion(
      '#766452',
      -0.61,
      0.627,
      0.157,
      0.61,
      0.296,
      0.21,
      0.091,
      0.042,
    ).rotation.set(-0.3, 0.15, -0.11);
  } else if (k === 'sofa' || k === 'chair') {
    let n = k === 'chair' ? 1 : 3,
      u = n * 0.78;
    B(black, 0, 0.1, 0, u, 0.13, 0.8);
    F(c, 0, 0.22, 0, u + 0.29, 0.25, 0.96);
    for (let j = 0; j < n; j++) {
      let x = (j - (n - 1) / 2) * 0.78;
      F(c, x, 0.43, 0.105, 0.778, 0.226, 0.82, 0.09);
      F(c, x, 0.63, -0.33, 0.79, 0.64, 0.31).rotation.x = -0.16;
    }
    for (let a of pair) {
      F(c, a * (u / 2 + 0.096), 0.42, 0, 0.235, 0.63, 1, 0.102);
      if (n > 1)
        F(
          a === 1 ? '#8d5c38' : '#a29977',
          a * 0.8,
          0.7,
          -0.02,
          0.47,
          0.47,
          0.18,
          0.09,
        ).rotation.set(-0.38, 0.22 * a, 0.21 * a);
    }
  } else if (k === 'bed') {
    B('#42342b', 0, 0.066, 0, 1.72, 0.13, 1.98, 0.04);
    F(c, 0, 0.224, 0, 1.9, 0.305, 2.1, 0.05);
    for (let i = 0; i < 8; i++)
      F(c, (i - 3.5) * 0.255, 0.632, -1.03, 0.253, 1.167, 0.178, 0.043);
    F(white, 0, 0.455, 0, 1.86, 0.24, 2.02, 0.079);
    for (let a of pair) {
      cushion(
        '#d5c6b5',
        a * 0.46,
        0.793,
        -0.735,
        0.889,
        0.57,
        0.239,
        0.11,
        0.058,
      ).rotation.set(-0.41, 0.03 * a, 0.045 * a);
      cushion(
        white,
        a * 0.428,
        0.74,
        -0.506,
        0.824,
        0.433,
        0.209,
        0.081,
        0.047,
      ).rotation.set(-0.52, -0.082 * a, 0.021 * a);
    }
    cushion(
      '#95765d',
      -0.073,
      0.785,
      -0.326,
      0.778,
      0.283,
      0.159,
      0.066,
      0.032,
    ).rotation.set(-0.38, 0.04, 0.045);
    // Map fabric length over the mattress edge, retaining arc length at the bend.
    const wrap = (u, start, radius) => {
      const t = Math.max(0, u - start),
        a = Math.min(pi / 2, t / radius);
      return [
        Math.min(u, start) + radius * Math.sin(a),
        radius * (1 - Math.cos(a)) + Math.max(0, t - (radius * pi) / 2),
      ];
    };
    function linen(throwLayer) {
      const geo = new T.PlaneGeometry(1, 1, 92, throwLayer ? 36 : 68),
        pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i),
          v = pos.getY(i),
          x = u * (throwLayer ? 2.83 : 2.66),
          z = throwLayer
            ? 0.57 + v * 0.62 + 0.078 * Math.sin(x * 2.7) + x * 0.045
            : 0.54 + v * 1.52;
        const [width, side] = wrap(
            Math.abs(x),
            0.822,
            throwLayer ? 0.209 : 0.165,
          ),
          [depth, foot] = wrap(z, 0.89, 0.169);
        const crease =
          0.011 * Math.sin(16 * x + 4 * z) +
          0.008 * Math.cos(23 * z - 7 * x) +
          0.005 * Math.sin(32 * x + 3 * Math.sin(z * 6));
        const hem = Math.abs(v) > 0.47 ? 0.006 : 0;
        const fold = throwLayer
          ? 0.035 +
            0.018 * Math.sin(z * 37 + x * 3) +
            0.011 * Math.cos(z * 54 - x * 5) +
            hem
          : 0.065 *
            Math.exp(
              -Math.pow((z + 0.058 + 0.025 * Math.sin(x * 6)) / 0.095, 2),
            );
        const drop = Math.hypot(side, foot);
        const pleat =
          0.019 * Math.sin(z * 28 + x * 2) + 0.012 * Math.sin(z * 53 + x);
        pos.setXYZ(
          i,
          Math.sign(x) * (width + Math.min(side * 6, 1) * pleat),
          0.711 + crease + fold - drop,
          depth + 0.019 * Math.sin(x * 5) + foot * 0.08 * Math.sin(24 * x),
        );
      }
      geo.computeVertexNormals();
      const cloth = material(throwLayer ? '#72755e' : '#f9f1e4', 'fabric');
      cloth.side = T.DoubleSide;
      mesh(g, geo, cloth, 0, 0, 0, 1, 1, 1);
    }
    linen(false);
    linen(true);
  } else if (k === 'rug') {
    B(c, 0, 0.012, 0, 3, 0.024, 2.3, 0.01, 'fabric');
    for (let a of pair)
      for (let i = 0; i < 4; i++)
        B('#aea28c', a * (1.34 + i * 0.028), 0.025, 0, 0.01, 0.002, 2.29);
  } else if (k === 'table' || k === 'desk') {
    legs(0.69, 0.31, 0.7, 0.08);
    B(c, 0, 0.73, 0, 1.6, 0.08, 0.88, 0.04);
    if (k === 'table') {
      C('#ddd0b6', 0, 0.86, 0, 0.15, 0.2);
      for (let i = 0; i < 9; i++)
        S(
          '#626743',
          rand() * 0.23 - 0.1,
          1 + rand() * 0.12,
          rand() * 0.21 - 0.1,
          0.1,
          0.18,
          0.07,
        ).rotation.z = rand() * 2 - 1;
    }
  } else if (k === 'seat') {
    legs(0.18, 0.18, 0.43, 0.035);
    B(c, 0, 0.45, 0, 0.49, 0.09, 0.48, 0.045);
    B(c, 0, 0.68, -0.215, 0.495, 0.3, 0.06, 0.03).rotation.x = -0.14;
  } else if (o.sku === '80710580') {
    C(c, 0, 0.549, 0, 0.4, 0.022);
    C(c, 0, 0.006, 0, 0.32, 0.012);
    for (let z of [-0.045, 0.045]) C(c, 0.128, 0.274, z, 0.019, 0.53);
  } else if (k === 'round' && o.sku) {
    let shape = new T.Shape();
    shape.moveTo(-0.18, -0.21);
    shape.quadraticCurveTo(-0.18, -0.235, -0.15, -0.235);
    shape.lineTo(0.15, -0.235);
    shape.quadraticCurveTo(0.18, -0.235, 0.18, -0.21);
    shape.lineTo(0.18, 0.21);
    shape.quadraticCurveTo(0.18, 0.235, 0.15, 0.235);
    shape.lineTo(-0.15, 0.235);
    shape.quadraticCurveTo(-0.18, 0.235, -0.18, 0.21);
    shape.lineTo(-0.18, 0.093);
    shape.lineTo(-0.153, 0.038);
    shape.lineTo(-0.153, -0.04);
    shape.lineTo(-0.18, -0.1);
    shape.closePath();
    let top = mesh(
      g,
      new T.ExtrudeGeometry(shape, {
        depth: 0.006,
        bevelSize: 0.006,
        bevelThickness: 0.006,
        bevelSegments: 4,
      }),
      c,
      0,
      0.468,
      0,
      1,
      1,
      1,
    );
    top.rotation.x = -pi / 2;
    B(c, 0, 0.231, 0, 0.022, 0.462, 0.393, 0.008);
    B(c, 0, 0.231, 0.115, 0.31, 0.462, 0.022, 0.008);
  } else if (k === 'round') {
    C(c, 0, 0.35, 0, 1, 0.075);
    C(c, 0, 0.164, 0, 0.53, 0.33);
    if (!o.sku) {
      B('#d4c3ae', -0.14, 0.415, 0, 0.25, 0.045, 0.325).rotation.y = 0.22;
      C(black, 0.17, 0.45, 0.05, 0.15, 0.125);
    }
  } else if (k === 'lantern') {
    const profile = [
      [0, 0],
      [0.062, 0],
      [0.063, 0.01],
      [0.074, 0.024],
      [0.079, 0.046],
      [0.078, 0.084],
      [0.072, 0.115],
      [0.054, 0.151],
      [0.04, 0.177],
      [0.036, 0.203],
      [0, 0.203],
    ];
    mesh(
      g,
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        48,
      ),
      c,
      0,
      0,
      0,
      1,
      1,
      1,
    );
    C('#a18351', 0, 0.22, 0, 0.033, 0.066);
    mesh(
      g,
      new T.CylinderGeometry(0.115, 0.168, 0.218, 64),
      '#fff3d4',
      0,
      0.359,
      0,
      1,
      1,
      1,
      'paper',
    );
    C('#dec397', 0, 0.251, 0, 0.337, 0.005);
    C('#dec397', 0, 0.467, 0, 0.232, 0.005);
  } else if (k === 'lamp') {
    C(black, 0, 0.025, 0, 0.38, 0.05);
    C(black, 0, 0.72, 0, 0.032, 1.4);
    mesh(
      g,
      new T.CylinderGeometry(0.16, 0.24, 0.31, 64),
      c,
      0,
      1.52,
      0,
      1,
      1,
      1,
      'fabric',
    );
    C('#ad8648', 0, 1.348, 0, 0.069, 0.156);
    C('#ad8648', 0, 0.052, 0, 0.18, 0.023);
  } else if (k === 'plant') {
    C('#cdbda6', 0, 0.22, 0, 0.46, 0.44);
    C('#403326', 0, 0.444, 0, 0.43, 0.01);
    for (let i = 0; i < 65; i++) {
      let a = 2.4 * i,
        r = 0.12 + rand() * 0.3,
        h = 0.55 + rand() * 0.95,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      let branch = C(
        '#534626',
        x / 2,
        0.22 + h / 2,
        z / 2,
        0.013,
        Math.hypot(r, h - 0.44),
      );
      branch.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        new V(x, h - 0.44, z).normalize(),
      );
      let l = S(
        [c, '#334824', '#79873d', '#465f2a'][i % 4],
        x,
        h,
        z,
        0.17,
        0.04,
        0.39,
      );
      l.rotation.set(rand() * 1.7 - 0.85, pi / 2 - a, rand() * 0.7);
    }
  } else if (k === 'art') {
    B(black, 0, 0.5, 0, 1.3, 1, 0.05);
    B(white, 0, 0.5, 0.03, 1.26, 0.96, 0.015);
    S(c, 0.21, 0.6, 0.046, 0.53, 0.53, 0.01);
    B('#393932', -0.23, 0.36, 0.055, 0.46, 0.47, 0.01);
    B('#bcac93', 0.22, 0.21, 0.06, 0.44, 0.17, 0.01);
  } else if (k === 'stairs') {
    for (let i = 0; i < 16; i++) {
      B(c, 0, 0.175 * i, i * 0.25, 1, 0.05, 0.255, 0.008, 'wood');
      if (i % 2 === 0) C(black, 0.47, 0.175 * i + 0.45, i * 0.25, 0.025, 0.92);
    }
    B(black, 0.47, 2.22, 1.87, 0.05, 0.05, 4.6, 0.01).rotation.x = -0.61;
    for (let a of pair)
      B(black, a * 0.32, 1.19, 1.87, 0.09, 0.19, 4.61, 0.01).rotation.x = -0.61;
  } else if (['bath', 'sink', 'toilet'].includes(k)) {
    let bath = k === 'bath',
      toilet = k === 'toilet',
      u = bath ? 1.73 : toilet ? 0.4 : 0.55,
      d = bath ? 0.77 : toilet ? 0.58 : 0.37,
      h = bath ? 0.54 : toilet ? 0.39 : 0.17,
      y = k === 'sink' ? 0.68 : 0;
    let profile = [
      [0, 0],
      [0.34, 0],
      [0.386, 0.025],
      [0.43, 0.14],
      [0.476, 0.5],
      [0.5, 0.92],
      [0.5, 0.99],
      [0.488, 1],
      [0.454, 1],
      [0.445, 0.97],
      [0.425, 0.62],
      [0.38, 0.33],
      [0.31, 0.23],
      [0.25, 0.21],
      [0, 0.21],
    ];
    let bowl = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      64,
    );
    mesh(g, bowl, c, 0, y, 0, u, h, d);
    C('#655d54', 0, y + 0.217 * h, 0, 0.047, 0.01);
    if (toilet) {
      B(c, 0, 0.24, -0.24, 0.39, 0.45, 0.2, 0.05);
      C('#dededb', 0, 0.405, 0.02, 0.394, 0.021, 0.526);
      C(c, 0, 0.424, 0.02, 0.398, 0.024, 0.529);
    } else {
      let x = bath ? 0.31 : 0;
      C(black, x, y + h * 0.68, -d * 0.54, 0.024, h * 0.64 + 0.21);
      B(black, x, y + h + 0.09, -d * 0.54 + 0.062, 0.024, 0.025, 0.15, 0.01);
      C(black, x, y + h + 0.07, -d * 0.54 + 0.127, 0.024, 0.044);
    }
    if (k === 'sink') {
      B(wood, 0, 0.346, 0, 0.8, 0.68, 0.5, 0.015, 'wood');
      for (let j = 0; j < 2; j++)
        B(
          '#ac7957',
          0,
          0.193 + j * 0.312,
          0.25,
          0.79,
          0.3,
          0.03,
          0.008,
          'wood',
        );
      B('#e4dfd5', 0, 0.68, 0, 0.826, 0.04, 0.528, 0.01);
    }
  } else if (k === 'kitchen') {
    B(wood, 0, 0.46, 0, 3.3, 0.9, 0.6);
    B('#b8aca0', 0, 1.5, -0.285, 3.3, 1.23, 0.03);
    B('#f2eade', 0, 0.94, 0, 3.34, 0.075, 0.68, 0.01);
    for (let i = 0; i < 6; i++) {
      let x = (i - 2.5) * 0.55;
      if (i === 4) {
        B(black, x, 0.48, 0.305, 0.541, 0.82, 0.055, 0.01);
        B('#424143', x, 0.422, 0.34, 0.45, 0.43, 0.018, 0.006);
        for (let a of pair)
          C('#bdb5ab', x + 0.19 * a, 0.798, 0.35, 0.052, 0.04).rotation.x =
            pi / 2;
      } else {
        for (let j = 0; j < 3; j++)
          B(c, x, 0.203 + j * 0.277, 0.305, 0.541, 0.266, 0.05, 0.005, 'wood');
      }
      B('#ded3bf', x, 2.06, -0.08, 0.545, 0.85, 0.46, 0.006);
      B(material('#fff1bd', 'led'), x, 1.626, 0.081, 0.54, 0.016, 0.028);
      B('#4b3828', x, 0.815, 0.34, 0.41, 0.018, 0.018);
    }
    B(black, 0.86, 0.985, 0, 0.69, 0.02, 0.5);
    for (let a of pair)
      for (let b of pair)
        C('#494847', 0.86 + a * 0.153, 1, b * 0.12, 0.2, 0.01);
    B('#57544e', -0.87, 0.982, 0, 0.59, 0.02, 0.36);
    C(black, -0.87, 1.14, -0.212, 0.03, 0.35);
    B(black, -0.87, 1.31, -0.115, 0.035, 0.038, 0.2);
    const grain = material('#916344', 'wood');
    for (let i = 0; i < 3; i++) {
      const radius = 0.106 - 0.009 * i;
      C(
        i === 1 ? '#625047' : '#ede0cc',
        1.22 + i * 0.147,
        0.976 + (0.245 - 0.049 * i) / 2,
        -0.134,
        radius,
        0.245 - 0.049 * i,
      );
      C(
        grain,
        1.22 + i * 0.147,
        1.226 - 0.049 * i,
        -0.134,
        radius + 0.007,
        0.024,
      );
    }
    for (let i = 0; i < 2; i++) {
      const x = -0.23 + i * 0.226;
      const board = B(
        i ? wood : '#b58756',
        x,
        1.175,
        -0.213 + i * 0.045,
        0.34,
        0.414 - i * 0.06,
        0.035,
        0.017,
        'wood',
      );
      board.rotation.x = -0.16;
    }
    B('#847869', 0.854, 0.701, 0.388, 0.47, 0.027, 0.038, 0.007);
  } else if (k === 'tv') {
    B(c, 0, 0.26, 0, 2, 0.45, 0.42, 0.012, 'wood');
    for (let i = 0; i < 4; i++)
      B(c, (i - 1.5) * 0.5, 0.26, 0.221, 0.492, 0.421, 0.024, 0.006, 'wood');
    B(black, 0, 0.55, -0.12, 0.34, 0.18, 0.065);
    B('#18191a', 0, 1.15, -0.14, 1.58, 0.9, 0.05);
  } else {
    B(c, 0, 0.49, 0, 1, 0.98, 0.6, 0.015);
    if (k === 'fridge') {
      B(black, 0, 0.49, 0.302, 0.96, 0.96, 0.01);
      B(c, 0, 0.168, 0.323, 0.995, 0.318, 0.041, 0.016);
      B(c, 0, 0.656, 0.323, 0.995, 0.634, 0.041, 0.016);
      B(black, -0.34, 0.6, 0.35, 0.062, 0.27, 0.021, 0.009);
      B('#ddd', -0.34, 0.68, 0.363, 0.04, 0.011, 0.004);
    } else
      for (let a of pair) {
        B(c, a * 0.25, 0.5, 0.31, 0.492, 0.94, 0.045, 0.009, 'wood');
        B(black, a * 0.035, 0.47, 0.35, 0.01, 0.28, 0.025);
      }
  }
  let bb = new T.Box3().setFromObject(g),
    size = bb.getSize(new V()),
    center = bb.getCenter(new V());
  for (let ch of g.children) {
    ch.position.x -= center.x;
    ch.position.z -= center.z;
    ch.position.y -= bb.min.y;
  }
  g.scale.set(o.w / size.x, o.h / size.y, o.d / size.z);
}
export function engine(el, zoomed) {
  let R = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  el.append(R.domElement);
  R.setPixelRatio(Math.min(2, devicePixelRatio));
  R.shadowMap.enabled = true;
  R.shadowMap.autoUpdate = false;
  R.shadowMap.type = T.PCFSoftShadowMap;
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
  const shadowSize = matchMedia('(pointer:coarse)').matches ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.0002;
  scene.add(daylight, sun, sun.target, group);
  let raf;
  function draw() {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        R.render(scene, active);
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
    daylight.intensity = m === 'walk' ? (light ? 0.91 : 1.71) : 2.01;
    daylight.color.set(light && m === 'walk' ? '#ffdab5' : '#fff9f2');
    sun.intensity = m === 'walk' ? (light ? 2.45 : 2.1) : 1.84;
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
    for (let o of f.items) {
      let g = new T.Group();
      if (
        m === 'walk' &&
        (o.k === 'lamp' || o.k === 'kitchen' || o.k === 'lantern') &&
        group.children.filter((q) => q.isLight).length < 5
      ) {
        const lamp = o.k !== 'kitchen',
          glow = new T.PointLight(
            lamp ? '#ffc487' : '#ffce98',
            (light ? 1 : 0.32) * (o.k === 'lantern' ? 1.5 : lamp ? 3 : 0.86),
            lamp ? 3.5 : 2.4,
            1.55,
          );
        const dir = (o.r * pi) / 180;
        glow.position.set(
          o.x - (lamp ? 0 : 0.46) * Math.sin(dir),
          o.z + o.h * (lamp ? 0.9 : 0.616),
          o.y + (lamp ? 0 : 0.46) * Math.cos(dir),
        );
        group.add(glow);
      }
      furnish(g, o).then(() => {
        if (g.parent === group) {
          R.shadowMap.needsUpdate = true;
          if (sel === o.id) group.add(new T.BoxHelper(g, 0x3563ff));
          draw();
        }
      });
      g.userData.id = o.id;
      g.rotation.y = (-o.r * pi) / 180;
      g.position.set(o.x, o.z, o.y);
      group.add(g);
      if (o.k !== 'art' && o.z < 0.1) {
        let sh = new T.Group();
        sh.rotation.y = g.rotation.y;
        sh.position.set(o.x, o.k === 'rug' ? 0.005 : 0.033, o.y);
        shade(sh, 0, 0, 0, o.w, o.d);
        sh.userData.shadowOf = o.id;
        group.add(sh);
      }
    }
    resize();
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
      draw();
    },
    look(x, y) {
      walk.rotation.y -= x * 0.005;
      walk.rotation.x = T.MathUtils.clamp(
        walk.rotation.x - y * 0.005,
        -1.45,
        1.45,
      );
      draw();
    },
    photo() {
      R.render(scene, active);
      return R.domElement.toDataURL();
    },
  };
}

// One reusable renderer for the catalogue. It never mutates the project camera.
let previewRenderer;
export async function inspectModel(host, o) {
  const dialog = host.closest('dialog'),
    model = new T.Group();
  await furnish(model, o);
  if (!host.isConnected || !dialog.open) return;
  const r = (previewRenderer ??= new T.WebGLRenderer({
    antialias: true,
    alpha: true,
  }));
  const s = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.005, 100);
  const key = new T.DirectionalLight('#fff0dd', 2.45),
    fill = new T.DirectionalLight('#ffefd6', 1.25);
  key.position.set(-4, 7, 5);
  fill.position.set(1, 2, -4);
  const span = Math.max(o.w, o.d, o.h);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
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
    new T.ShadowMaterial({ opacity: 0.21 }),
  );
  base.rotation.x = -pi / 2;
  base.receiveShadow = true;
  s.add(
    model,
    key,
    fill,
    base,
    new T.HemisphereLight('#fffaff', '#e9d2c0', 1.63),
  );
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
    camera.position.set(0.5, 0.4, 1).setLength(d).add(ctrl.target);
    camera.updateProjectionMatrix();
    ctrl.update();
    draw();
  }
  const obs = new ResizeObserver(size);
  obs.observe(host);
  size();
  ctrl.addEventListener('change', draw);
  function clear() {
    obs.disconnect();
    ctrl.dispose();
    canvas.remove();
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
  dialog.addEventListener('close', clear, { once: true });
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
  return (color) => {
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
}
