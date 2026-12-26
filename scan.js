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
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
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
          (!o.mechanisms ||
            (typeof o.mechanisms === 'object' &&
              !Array.isArray(o.mechanisms) &&
              Object.values(o.mechanisms).every(
                (v) => typeof v === 'boolean',
              ))) &&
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
// Canonical endpoints make room polygons and connected walls move together.
function addLine(f, a, b, t, tolerance = 0.001) {
  function snap(p) {
    for (const v of f.walls) {
      if (dist(v.a, p) < tolerance) return v.a;
      if (dist(v.b, p) < tolerance) return v.b;
    }
    return p;
  }
  a = snap(a);
  b = snap(b);
  if (
    dist(a, b) <= 0.001 ||
    f.walls.some((v) => (v.a === a && v.b === b) || (v.b === a && v.a === b))
  )
    return;
  check(f.walls.length < 1000, 'Разделите план на части (до 1000 отрезков)');
  f.walls.push(wall(a, b, t));
}
// Walk both sides of each edge in angular order. The exterior face winds backwards.
function faces(walls) {
  const edges = new Map(),
    seen = new Set(),
    polygons = [];
  for (const w of walls) {
    for (const [a, b] of [
      [w.a, w.b],
      [w.b, w.a],
    ]) {
      if (!edges.has(a)) edges.set(a, []);
      edges.get(a).push({ a, b, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) });
    }
  }
  for (const list of edges.values()) list.sort((a, b) => a.angle - b.angle);
  for (const list of edges.values())
    for (const first of list) {
      let edge = first,
        p = [],
        signed = 0;
      while (!seen.has(edge)) {
        seen.add(edge);
        let { a, b } = edge,
          next = edges.get(b);
        signed += a[0] * b[1] - b[0] * a[1];
        p.push(a);
        edge =
          next[
            (next.findIndex((v) => v.b === a) + next.length - 1) % next.length
          ];
      }
      if (signed > 0.02 && new Set(p).size === p.length) polygons.push(p);
    }
  return polygons;
}
function dxf(text, f, factor) {
  let lines = text.trim().split(/\r?\n/),
    units,
    active = false,
    rows = [],
    segments = [];
  check(lines.length < 1000000, 'Упростите DXF до осей стен');
  function flush() {
    const val = (k) => rows.find(([key]) => key === k)?.[1];
    let type = val(0);
    if (type === 'SECTION') active = val(2) === 'ENTITIES';
    if (type === 'ENDSEC') active = false;
    if (!active) return;
    const add = (a, b) => {
      check(
        [...a, ...b].every(Number.isFinite) && segments.length < 3000,
        'Проверьте координаты и число стен DXF',
      );
      segments.push([a, b]);
    };
    if (type === 'LINE') add([+val(10), +val(20)], [+val(11), +val(21)]);
    if (type === 'LWPOLYLINE') {
      let p = [];
      for (let [k, v] of rows) {
        if (k === 10) p.push([+v, NaN]);
        if (k === 20 && p.length) p.at(-1)[1] = +v;
        check(k !== 42 || +v === 0, 'Разбейте дуги DXF на отрезки');
      }
      for (let i = 1; i < p.length; i++) add(p[i - 1], p[i]);
      if (p.length > 2 && +val(70) & 1) add(p.at(-1), p[0]);
    }
  }
  for (let i = 0; i < lines.length - 1; i += 2) {
    let code = +lines[i],
      value = lines[i + 1].trim();
    if (code === 9 && value === '$INSUNITS' && +lines[i + 2] === 70)
      units = +lines[i + 3];
    if (code === 0) {
      flush();
      rows = [];
    }
    rows.push([code, value]);
  }
  flush();
  check(segments.length, 'Нет осей LINE или LWPOLYLINE в ASCII DXF');
  let ratio = units
    ? { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 14: 0.1 }[units]
    : factor;
  check(ratio > 0 && ratio <= 100, 'Проверьте единицы DXF');
  const pts = segments.flat(),
    x = Math.min(...pts.map((p) => p[0])),
    y = Math.max(...pts.map((p) => p[1]));
  const map = ([a, b]) => [(a - x) * ratio, (y - b) * ratio];
  for (let [a, b] of segments) addLine(f, map(a), map(b));
  check(f.walls.length, 'Проверьте масштаб DXF');
  for (let p of faces(f.walls))
    room(f, p, 'Контур ' + (f.rooms.length + 1), false);
  return (
    'DXF · только прямые оси · стен ' +
    f.walls.length +
    ' · контуров ' +
    f.rooms.length +
    '. Проверьте масштаб в обмерах.'
  );
}
function apple(data, f) {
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
  f.h = Math.max(f.walls.length ? f.h : 0, ...walls.map((o) => info(o).h));
  for (let a of walls) {
    let {
      p: [x, z],
      dx,
      dz,
    } = info(a);
    addLine(f, [x - dx, z - dz], [x + dx, z + dz], undefined, 0.065);
  }
  for (let [key, k] of [
    ['windows', 'Окно'],
    ['doors', 'Дверь'],
    ['openings', 'Проём'],
  ])
    for (let a of data[key] || []) {
      let { p, w, h, y } = info(a),
        n = nearest(f, p);
      if (
        n &&
        n.d < 0.4 &&
        !n.w.holes.some(
          (o) => o.k === k && Math.abs(o.t - n.t) * dist(n.w.a, n.w.b) < 0.08,
        )
      )
        hole(n.w, k, n.t, w, h, Math.max(0, y - base));
    }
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
    /\.(arq|json|dxf|svg|ply|glb|gltf|obj|usdz)$/i.test(v.name),
  );
  check(file, 'Неизвестный формат');
  let ext = file.name.split('.').pop().toLowerCase(),
    f = floor(),
    project = { id: id(), name: file.name.split('.')[0], i: 0, floors: [f] },
    message;
  if (ext === 'dxf') message = dxf(await file.text(), f, factor);
  else if (ext === 'svg') {
    const doc = new DOMParser().parseFromString(
      await file.text(),
      'image/svg+xml',
    );
    const data = doc.querySelector('metadata#arq-plan')?.textContent;
    check(
      data && !doc.querySelector('parsererror'),
      'Нужен SVG с метаданными плана ARQ',
    );
    return {
      project: validate(JSON.parse(data)),
      message: 'Копия этажа из SVG',
    };
  } else if (['arq', 'json'].includes(ext)) {
    let data = JSON.parse(await file.text());
    if (data.floors?.[0]?.items)
      return { project: validate(data), message: 'Проект открыт как копия' };
    const sections = data.rooms?.length ? data.rooms : [data];
    check(sections.length <= 150, 'Слишком много комнат');
    for (let r of sections) apple(r, f);
    check(f.walls.length, 'Нет стен RoomPlan');
    for (let p of faces(f.walls))
      room(f, p, 'Скан ' + (f.rooms.length + 1), false);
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
      else
        root = (
          await new GLTFLoader(m)
            .setMeshoptDecoder(MeshoptDecoder)
            .parseAsync(raw, '')
        ).scene;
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
    const traced = partitions(root, f, factor, axis, lo);
    message =
      (traced ? 'Оценка границ пола' : 'Прямоугольник') +
      ' · внутренних стен ' +
      (f.walls.length - f.rooms[0].p.length) +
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
        unavailable: ['false','0'].includes(a.getAttribute('available')),
        stock: ({true:'В наличии по данным фида',1:'В наличии по данным фида',false:'Нет в наличии',0:'Нет в наличии'})[a.getAttribute('available')],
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
function partitions(root, f, factor, axis, base) {
  // Cancel shared triangle edges on a locally flat surface near the scan minimum.
  const border = new Map(),
    corners = new Map();
  function mark(v) {
    const p = [Math.round(v.x * 1000) / 1000, Math.round(v.z * 1000) / 1000];
    const key = p.join(',');
    if (!corners.has(key)) corners.set(key, p);
    return key;
  }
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
      if (
        corners.size < 20000 &&
        Math.abs(ny) > 0.0001 &&
        size < Math.abs(ny) * 0.04 &&
        Math.max(a.y, b.y, c.y) <= base + 0.04
      ) {
        const ids = vertices.map(mark);
        for (let j = 0; j < 3; j++) {
          const p = ids[j],
            q = ids[(j + 1) % 3],
            k = p < q ? p + ';' + q : q + ';' + p;
          if (p !== q && !border.delete(k))
            border.set(k, { a: corners.get(p), b: corners.get(q) });
        }
      }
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
  let traced = false;
  if (corners.size < 20000 && border.size <= 1000) {
    const polygon = faces(border.values()).sort((a, b) => area(b) - area(a))[0];
    if (
      polygon &&
      polygon.length <= 120 &&
      area(polygon) > 0.55 * area(f.rooms[0].p) &&
      polygon.every((p, i) => dist(p, polygon[(i + 1) % polygon.length]) > 0.05)
    ) {
      f.walls = [];
      f.rooms = [];
      room(f, polygon, 'Оценка границ пола');
      traced = true;
    }
  }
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
  return traced;
}
