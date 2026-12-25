import {
  wall,
  room,
  floor,
  hole,
  nearest,
  dist,
  area,
  id,
  library,
} from './model';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { USDLoader } from 'three/addons/loaders/USDLoader.js';
import { Vector3, Points, LoadingManager } from 'three';
function check(v, t = 'Неверная структура файла') {
  if (!v) throw Error(t);
}
const num = (x) => Number.isFinite(x) && Math.abs(x) < 10000,
  pt = (p) => Array.isArray(p) && p.length === 2 && p.every(num),
  color = (c) => /^#[a-f0-9]{6}$/i.test(c);
function validate(p) {
  check(
    p.floors?.[p.i] &&
      Number.isInteger(p.i) &&
      p.floors.length <= 50 &&
      typeof p.name === 'string',
  );
  for (let f of p.floors) {
    let ids = new Set();
    if (f.cloud)
      check(
        Array.isArray(f.cloud) && f.cloud.length <= 16000 && f.cloud.every(pt),
      );
    function key(o) {
      check(
        typeof o.id === 'string' && /^[\w-]+$/.test(o.id) && !ids.has(o.id),
      );
      ids.add(o.id);
    }
    check(
      num(f.h) &&
        f.h > 0 &&
        f.walls.length + f.items.length + f.rooms.length < 1500,
    );
    for (let w of f.walls) {
      key(w);
      check(
        pt(w.a) &&
          pt(w.b) &&
          dist(w.a, w.b) > 0.001 &&
          num(w.t) &&
          w.t > 0 &&
          color(w.color) &&
          w.holes.length < 150,
      );
      for (let o of w.holes) {
        key(o);
        check(
          [o.width, o.h, o.s, o.t].every(num) &&
            ['Дверь', 'Окно', 'Проём'].includes(o.k),
        );
      }
    }
    for (let r of f.rooms) {
      key(r);
      check(
        r.p.length >= 3 &&
          r.p.length < 3000 &&
          r.p.every(pt) &&
          color(r.color) &&
          typeof r.name === 'string',
      );
    }
    for (let o of f.items) {
      key(o);
      check(
        Object.hasOwn(library, o.k) &&
          [o.x, o.y, o.z, o.r, o.w, o.d, o.h].every(num) &&
          Math.min(o.w, o.d, o.h) > 0 &&
          color(o.color) &&
          typeof o.name === 'string' &&
          (!o.price || Number.isFinite(o.price)),
      );
    }
  }
  p.id = id();
  return p;
}
function apple(data, f) {
  let first = f.walls.length;
  let walls = data.walls;
  check(walls?.length && walls.length < 1000, 'Нет стен RoomPlan');
  function info(o) {
    let m = o.transform.flat(),
      [w, h] = o.dimensions;
    check(m.length === 16 && m.every(num) && num(w) && num(h));
    return {
      p: [m[12], m[14]],
      w,
      h,
      y: m[13] - h / 2,
      dx: (m[0] * w) / 2,
      dz: (m[2] * w) / 2,
    };
  }
  let base = Math.min(...walls.map((o) => info(o).y));
  f.h = Math.max(...walls.map((o) => info(o).h));
  for (let a of walls) {
    let {
      p: [x, z],
      dx,
      dz,
    } = info(a);
    f.walls.push(wall([x - dx, z - dz], [x + dx, z + dz]));
  }
  for (let [key, k] of [
    ['windows', 'Окно'],
    ['doors', 'Дверь'],
    ['openings', 'Проём'],
  ])
    for (let a of data[key] || []) {
      let { p, w, h, y } = info(a),
        n = nearest(f, p);
      if (n.d < 0.4) hole(n.w, k, n.t, w, h, Math.max(0, y - base));
    }
  let left = f.walls.slice(first + 1),
    pts = [f.walls[first].a, f.walls[first].b];
  while (left.length) {
    let end = pts.at(-1),
      v = left.find((w) => Math.min(dist(w.a, end), dist(w.b, end)) < 0.2);
    if (!v) break;
    left.splice(left.indexOf(v), 1);
    pts.push(dist(v.a, end) < 0.2 ? v.b : v.a);
  }
  if (!left.length && dist(pts.at(-1), pts[0]) < 0.2)
    room(f, pts.slice(0, -1), 'Скан', false);
}
function outline(points, f) {
  let a = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  function half(a) {
    let h = [];
    for (let p of a) {
      while (h.length > 1) {
        let b = h.at(-2),
          c = h.at(-1);
        if ((c[0] - b[0]) * (p[1] - b[1]) > (c[1] - b[1]) * (p[0] - b[0]))
          break;
        h.pop();
      }
      h.push(p);
    }
    h.pop();
    return h;
  }
  let hull = half(a).concat(half(a.reverse()));
  check(hull.length >= 3, 'Недостаточно точек');
  let best = Infinity,
    pts;
  for (let i = 0; i < hull.length; i += Math.ceil(hull.length / 180)) {
    let [x, y] = hull[i],
      [u, v] = hull[(i + 1) % hull.length],
      r = Math.atan2(v - y, u - x),
      c = Math.cos(r),
      s = Math.sin(r),
      l = Infinity,
      t = l,
      b = -l,
      d = -l;
    for (let [x, z] of hull) {
      let X = x * c + z * s,
        Y = -x * s + z * c;
      l = Math.min(l, X);
      b = Math.max(b, X);
      t = Math.min(t, Y);
      d = Math.max(d, Y);
    }
    let ar = (b - l) * (d - t);
    if (ar < best) {
      best = ar;
      pts = [
        [l, t],
        [b, t],
        [b, d],
        [l, d],
      ].map(([x, y]) => [x * c - y * s, x * s + y * c]);
    }
  }
  check(best > 0.15 && best < 50000, 'Проверьте единицы измерения');
  room(f, pts, 'Оценка контура');
}
export async function read(files, axis, factor) {
  let file = files.find((v) =>
    /\.(arq|json|ply|glb|gltf|obj|usdz)$/i.test(v.name),
  );
  check(file, 'Неизвестный формат');
  let ext = file.name.split('.').pop().toLowerCase(),
    f = floor(),
    project = { id: id(), name: file.name.split('.')[0], i: 0, floors: [f] },
    message;
  if (['arq', 'json'].includes(ext)) {
    let data = JSON.parse(await file.text());
    if (data.floors?.[0]?.items)
      return { project: validate(data), message: 'Проект открыт как копия' };
    for (let r of data.rooms || [data]) apple(r, f);
    message =
      'RoomPlan · стен ' + f.walls.length + '. Сверьте проёмы и границы пола.';
  } else {
    check(factor > 0 && factor <= 100, 'Проверьте масштаб');
    let raw = await file.arrayBuffer(),
      m = new LoadingManager(),
      root,
      urls = [];
    m.setURLModifier((u) => {
      if (/^(data:|blob:)/.test(u)) return u;
      let file = files.find(
        (f) => f.name === decodeURIComponent(u.split('/').pop()),
      );
      check(file, 'Добавьте связанные файлы GLTF');
      let url = URL.createObjectURL(file);
      urls.push(url);
      return url;
    });
    try {
      if (ext === 'ply') root = new Points(new PLYLoader().parse(raw));
      else if (ext === 'obj')
        root = new OBJLoader(m).parse(new TextDecoder().decode(raw));
      else if (ext === 'usdz') root = new USDLoader(m).parse(raw);
      else root = (await new GLTFLoader(m).parseAsync(raw, '')).scene;
    } finally {
      urls.forEach((u) => URL.revokeObjectURL(u));
    }
    root.updateMatrixWorld(true);
    let pts = [],
      lo = Infinity,
      hi = -Infinity,
      v = new Vector3();
    root.traverse((o) => {
      let a = o.geometry?.attributes.position;
      if (!a) return;
      for (let i = 0; i < a.count; i += Math.ceil(a.count / 80000)) {
        v.fromBufferAttribute(a, i)
          .applyMatrix4(o.matrixWorld)
          .multiplyScalar(factor);
        let [x, y, z] = axis === 'Z' ? [v.x, v.z, -v.y] : v.toArray();
        check(
          [x, y, z].every(num) && pts.length < 1000000,
          'Проверьте масштаб и число точек',
        );
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        pts.push([x, z]);
      }
    });
    outline(pts, f);
    // Keep a bounded, local projection for checking the inferred walls.
    let cells = new Set(),
      step = Math.max(1, Math.floor(pts.length / 16000));
    for (let i = 0; i < pts.length; i += step)
      cells.add(pts[i].map((v) => Math.round(v * 40) / 40).join(','));
    f.cloud = [...cells].slice(0, 16000).map((s) => s.split(',').map(Number));
    f.trace = f.cloud.length > 10;
    f.h = hi - lo > 1.5 && hi - lo < 12 ? hi - lo : 2.8;
    partitions(root, f, factor, axis);
    message =
      'Прямоугольник · внутренних стен ' +
      (f.walls.length - 4) +
      ' · высота ' +
      f.h.toFixed(2) +
      ' м' +
      (f.h !== hi - lo ? ' по умолчанию' : ' по крайним точкам') +
      '. Проверьте вручную.';
  }
  return { project: validate(project), message };
}
export function offers(text) {
  let xml = new DOMParser().parseFromString(text, 'application/xml'),
    rows = [];
  for (let a of xml.querySelectorAll('offer')) {
    let val = (k) => a.querySelector(k)?.textContent.trim(),
      url = val('url'),
      name = val('name') || val('model'),
      sku = val('vendorCode') || a.id,
      price = Number(val('price'));
    if (
      !name ||
      !sku ||
      !/^https:\/\/(www\.)?([\w-]+\.)?(hoff|lemanapro|divan)\.ru\//i.test(
        url,
      ) ||
      val('currencyId') !== 'RUB' ||
      !(price > 0 && isFinite(price))
    )
      continue;
    let dims = ['ширина', 'глубина', 'высота'].map((n) => {
      let p = [...a.querySelectorAll('param')].find(
        (p) => p.getAttribute('name')?.toLowerCase() === n,
      );
      return (
        Number(p?.textContent.replace(',', '.')) *
        { мм: 0.001, см: 0.01, м: 1 }[p?.getAttribute('unit')]
      );
    });
    if (!dims.every((v) => v > 0 && v < 20)) continue;
    let [w, d, h] = dims,
      k = [
        [/диван/i, 'sofa'],
        [/кресло/i, 'chair'],
        [/стул/i, 'seat'],
        [/кровать/i, 'bed'],
        [/стол/i, 'table'],
        [/шкаф/i, 'cab'],
        [/тумба/i, 'night'],
        [/торшер/i, 'lamp'],
        [/ванна/i, 'bath'],
        [/холодильник/i, 'fridge'],
      ].find(([re]) => re.test(name))?.[1];
    if (k)
      rows.push({
        name,
        k,
        url,
        sku,
        price,
        w,
        d,
        h,
        store: new URL(url).hostname,
        img: val('picture'),
        date:
          'Дата фида ' +
          (xml.documentElement.getAttribute('date') || 'не указана'),
      });
    if (rows.length >= 500) break;
  }
  check(rows.length, 'Нет подходящих товаров с габаритами и ценой RUB');
  return rows;
}
// Look for long, near-vertical interior faces in indexed or triangle-soup meshes.
// Group projected triangles by normal and offset, then join contiguous spans.
function partitions(root, f, factor, axis) {
  const groups = new Map(),
    vertices = [new Vector3(), new Vector3(), new Vector3()];
  let remaining = 400000;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const g = o.geometry,
      attr = g.attributes.position;
    for (
      let i = 0;
      i + 2 < (g.index || attr).count && remaining > 0;
      i += 3, remaining--
    ) {
      for (let j = 0; j < 3; j++) {
        let v = vertices[j]
          .fromBufferAttribute(attr, g.index ? g.index.getX(i + j) : i + j)
          .applyMatrix4(o.matrixWorld)
          .multiplyScalar(factor);
        if (axis === 'Z') v.set(v.x, v.z, -v.y);
      }
      let [a, b, c] = vertices;
      let nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y),
        ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z),
        nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      let size = Math.hypot(nx, nz);
      if (size < 0.0005 || Math.abs(ny) > 0.045 * size) continue;
      let t = Math.round((Math.atan2(nz, nx) * 90) / Math.PI);
      t = ((((t % 90) + 90) % 90) * Math.PI) / 90;
      let x = Math.cos(t),
        z = Math.sin(t),
        d =
          Math.round(((a.x + b.x + c.x) * x + (a.z + b.z + c.z) * z) / 0.15) *
          0.05;
      let key = t + '_' + d;
      if (!groups.has(key)) groups.set(key, { x, z, d, spans: [] });
      let span = vertices.map((v) => v.z * x - v.x * z);
      groups
        .get(key)
        .spans.push([
          Math.min(...span),
          Math.max(...span),
          Math.min(a.y, b.y, c.y),
          Math.max(a.y, b.y, c.y),
          size / 2,
        ]);
    }
  });
  let candidates = [];
  for (let { x, z, d, spans } of groups.values()) {
    let joined = [];
    for (let s of spans.sort((a, b) => a[0] - b[0])) {
      let q = joined.at(-1);
      if (!q || s[0] > q[1] + 0.12) joined.push(s);
      else {
        q[1] = Math.max(q[1], s[1]);
        q[2] = Math.min(q[2], s[2]);
        q[3] = Math.max(q[3], s[3]);
        q[4] += s[4];
      }
    }
    for (let [a, b, lo, hi, size] of joined) {
      if (b - a < 0.7 || hi - lo < 0.76 * f.h || size < 0.42 * f.h * (b - a))
        continue;
      let point = (u) => [x * d - z * u, z * d + x * u];
      candidates.push([point(a), point(b), size]);
    }
  }
  for (let [a, b] of candidates.sort((a, b) => b[2] - a[2]).slice(0, 120)) {
    if (
      [0.2, 0.5, 0.8].every(
        (t) =>
          nearest(f, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]).d <
          0.21,
      )
    )
      continue;
    f.walls.push(wall(a, b, 0.12));
  }
}
