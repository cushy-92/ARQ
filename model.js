export const id = () => crypto.randomUUID(),
  point = (x, y) => [x, y],
  dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]),
  mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const area = (p) =>
  Math.abs(
    p.reduce((s, [x, y], i) => {
      let [u, v] = p[(i + 1) % p.length];
      return s + x * v - y * u;
    }, 0),
  ) / 2;
export function bounds(f) {
  let pts = [
    ...f.walls.flatMap((w) => [w.a, w.b]),
    ...f.rooms.flatMap((r) => r.p),
    ...f.items.map((o) => [o.x, o.y]),
  ];
  if (!pts.length)
    pts = [
      [-4, -3],
      [4, 3],
    ];
  let [x, y] = [0, 1].map((i) => pts.map((p) => p[i])),
    a = Math.min(...x),
    b = Math.min(...y),
    w = Math.max(...x) - a,
    d = Math.max(...y) - b;
  return { x: a + w / 2, y: b + d / 2, w: Math.max(w, 3), d: Math.max(d, 3) };
}
export function nearest(f, p) {
  return f.walls
    .map((w) => {
      let { a, b } = w,
        l = dist(a, b),
        t = Math.max(
          0,
          Math.min(
            1,
            ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) /
              l ** 2,
          ),
        );
      return { w, t, d: dist(p, mix(a, b, t)) };
    })
    .sort((a, b) => a.d - b.d)[0];
}
export const floor = () => ({ h: 2.8, walls: [], items: [], rooms: [] });
export const wall = (a, b, t = 0.16) => ({
  id: id(),
  a,
  b,
  t,
  color: '#f2eee6',
  holes: [],
});
export function room(f, p, name = 'Комната', build = true) {
  let r = { id: id(), p, name, color: '#dbb388' };
  f.rooms.push(r);
  if (build)
    p.forEach((a, i) => {
      let b = p[(i + 1) % p.length];
      if (
        !f.walls.some((w) =>
          [a, b].every((v) => dist(w.a, v) < 0.001 || dist(w.b, v) < 0.001),
        )
      ) {
        const w = wall(a, b);
        w.cut = [0, 1].some(
          (i) => a[i] === b[i] && a[i] === Math.max(...p.map((v) => v[i])),
        );
        f.walls.push(w);
      }
    });
  return r;
}
export function hole(
  w,
  k,
  t,
  width = k === 'Окно' ? 1.5 : 0.9,
  h = k === 'Окно' ? 1.6 : 2.1,
  s = k === 'Окно' ? 0.8 : 0,
) {
  let o = { id: id(), k, t, width, h, s };
  w.holes.push(o);
  return o;
}
export const library = {
  sofa: ['Диван', 2.55, 1, 0.87, '#e1d4bc'],
  chair: ['Кресло', 0.95, 0.88, 0.8, '#a45232'],
  bed: ['Кровать', 1.85, 2.18, 1.12, '#a59a89'],
  table: ['Обеденный стол', 1.6, 0.88, 0.76, '#ad7143'],
  seat: ['Стул', 0.48, 0.5, 0.82, '#72472c'],
  round: ['Журнальный стол', 0.95, 0.95, 0.38, '#68452f'],
  cab: ['Шкаф', 1.4, 0.6, 2.45, '#a57350'],
  night: ['Тумба', 0.5, 0.46, 0.48, '#68442c'],
  kitchen: ['Кухня', 3.3, 0.65, 2.46, '#855438'],
  fridge: ['Холодильник', 0.67, 0.66, 2, '#716f69'],
  tv: ['ТВ с консолью', 2, 0.42, 1.6, '#855638'],
  lamp: ['Торшер', 0.45, 0.45, 1.7, '#fff0c8'],
  plant: ['Комнатное растение', 0.8, 0.8, 1.65, '#52733a'],
  rug: ['Ковёр', 3, 2.3, 0.025, '#d7cbbc'],
  art: ['Панно', 1.4, 0.06, 1.25, '#c06439'],
  bath: ['Ванна', 1.75, 0.78, 0.62, '#ffffff'],
  sink: ['Умывальник', 0.8, 0.5, 0.9, '#ffffff'],
  toilet: ['Унитаз', 0.42, 0.68, 0.44, '#ffffff'],
  stairs: ['Лестница', 1, 3.8, 2.8, '#b48656'],
  desk: ['Письменный стол', 1.3, 0.65, 0.76, '#cfb596'],
  lounge: ['Кресло с подушкой', 0.87, 0.85, 0.85, '#d7c6a9'],
  modular: ['Модульный диван', 2.92, 1.08, 0.89, '#d4bea3'],
  daybed: ['Диван с подушками', 2.73, 0.93, 1.12, '#a08c72'],
  lantern: ['Настольная лампа', 0.335, 0.335, 0.47, '#aa7853'],
  console: ['Низкий сервант', 2.44, 0.52, 0.68, '#855638'],
  curtains: ['Льняные шторы', 2.7, 0.15, 2.65, '#ddcfb3'],
  pendant: ['Подвесной светильник', 0.56, 0.56, 0.83, '#66634b'],
  mirror: ['Арочное зеркало', 0.67, 0.035, 0.91, '#d9dedb'],
};
export function item(k, x, y, r = 0) {
  let [name, w, d, h, color] = library[k];
  return {
    id: id(),
    k,
    x,
    y,
    r,
    name,
    w,
    d,
    h,
    color,
    z: k === 'art' || k === 'mirror' ? 1 : k === 'pendant' ? 1.97 : 0,
  };
}
export const goods = ['Черный', 'Оливковый'].map((c, i) => ({
  name: 'Журнальный стол Я не невидимка-3 ' + c,
  sku: i ? '290780' : '290775',
  price: i ? 13990 : 12591,
  k: 'round',
  color: i ? '#878659' : '#202020',
  w: 0.38,
  d: 0.47,
  h: 0.48,
  store: 'Divan.ru',
  date: '26.12.2026 · Москва',
  url:
    'https://www.divan.ru/product/jurnalnyj-stol-i-am-not-invisible-3-' +
    (i ? 'mint' : 'black'),
  img:
    'https://cdn.servicecdn.ru/@wmp-core/img/v1/rs:fit:1200:630:1:1:ce:0:0/g:ce:0:0/bg:f5f3f1/q:85/' +
    (i
      ? 'czM6Ly9kaXZhbi9wcm9kdWN0LzU4ODYxNjQucG5n'
      : 'czM6Ly9kaXZhbi9wcm9kdWN0LzU4ODYxNTEucG5n') +
    '.jpg',
}));
export function sample() {
  let f = floor(),
    A = [0, 0],
    B = [5.7, 0],
    C = [9.4, 0],
    D = [9.4, 3.85],
    E = [9.4, 6],
    F = [5.7, 6],
    G = [0, 6],
    H = [5.7, 3.85];
  room(f, [A, B, H, F, G], 'Кухня-гостиная', false);
  room(f, [B, C, D, H], 'Спальня', false);
  room(f, [H, D, E, F], 'Ванная', false).color = '#aca79e';
  f.walls = [
    wall(A, B),
    wall(B, C),
    wall(C, D),
    wall(D, E),
    wall(E, F),
    wall(F, G),
    wall(G, A),
    wall(B, H, 0.13),
    wall(H, F, 0.13),
    wall(H, D, 0.13),
  ];
  [4, 5, 2, 3].forEach((i) => (f.walls[i].cut = true));
  hole(f.walls[0], 'Окно', 0.808, 1.72, 2.34, 0.16);
  hole(f.walls[2], 'Окно', 0.45, 2.55, 2.34, 0.16);
  hole(f.walls[6], 'Окно', 0.66, 2.7, 2.34, 0.16);
  hole(f.walls[6], 'Окно', 0.208, 1.86, 2.34, 0.16);
  hole(f.walls[7], 'Дверь', 0.81);
  hole(f.walls[8], 'Дверь', 0.46);
  hole(f.walls[5], 'Дверь', 0.13);
  f.walls[9].half = true;
  f.walls[9].color = '#b3aea2';
  f.items = [
    ['kitchen', 2.15, 0.42],
    ['fridge', 0.53, 0.43],
    ['table', 2.36, 2],
    ['pendant', 2.36, 2],
    ['curtains', 0.181, 2.04, -90],
    ['curtains', 9.212, 1.732, 90],
    ['seat', 1.93, 1.42],
    ['seat', 2.77, 1.42],
    ['seat', 1.93, 2.58, 180],
    ['seat', 2.77, 2.58, 180],
    ['rug', 2.9, 4.52],
    ['modular', 2, 4.43, -90],
    ['round', 3.18, 4.5],
    ['chair', 4.38, 5.25, 145],
    ['plant', 0.65, 5.4],
    ['plant', 5.04, 0.78],
    ['lamp', 0.91, 3.51],
    ['art', 5.58, 1.41, 90],
    ['bed', 7.54, 1.33],
    ['night', 6.26, 0.46],
    ['night', 8.82, 0.46],
    ['art', 7.54, 0.12],
    ['lantern', 6.26, 0.46],
    ['lantern', 8.82, 0.46],
    ['rug', 7.54, 1.95],
    ['plant', 8.99, 3.36],
    ['bath', 8.84, 4.93, 90],
    ['sink', 6.57, 4.2],
    ['mirror', 6.57, 3.965],
    ['toilet', 7.73, 4.28],
  ].map((v) => item(...v));
  for (let o of f.items) {
    if (o.k === 'mirror') o.z = 1.075;
    if (o.k === 'lantern') o.z = 0.48;
    if (o.k === 'art' && o.x > 6) o.z = 1.28;
  }
  return { name: 'Квартира на Неве', floors: [f], i: 0, id: id() };
}
goods.push({
  k: 'round',
  name: 'Журнальный стол М015',
  sku: '80710580',
  w: 0.4,
  d: 0.4,
  h: 0.56,
  price: 4999,
  date: '26.12.2026 · Москва',
  store: 'Hoff',
  color: '#f9f8f6',
  url: 'https://hoff.ru/catalog/gostinaya/mebel_dlya_gostinykh/zhurnalnye_stoliki/zhurnalnyy_stol_m015_id10729294/?articul=80710580',
  img: 'https://hoff.ru/upload/iblock/122/ov13xtw352fqyip0mln2p0ikzuvblq30.jpg',
});
import { offers as snapshots } from './verified';
goods.push(...snapshots);
