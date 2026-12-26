import { goods, item, library, mix, dist } from './model.js';

const safeUrl = (url) =>
  /^https:\/\/(?:[\w-]+\.)*(?:hoff|lemanapro|divan)\.ru\//i.test(url);
const money = (v) =>
  v.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽';
const cents = (v) => Math.round(v * 100);
const priced = (o) => Number.isFinite(o.price) && o.price > 0;
const family = (k) =>
  ({ modular: 'sofa', daybed: 'sofa', lounge: 'chair' })[k] || k;
const size = (o) =>
  [o.w, o.d, o.h].map((v) => Math.round(v * 1000)).join(' × ') + ' мм';
const types = {
  bath: ['Ванная', 'bath', 'sink', 'toilet'],
  living: ['Гостиная', 'sofa', 'round', 'chair', 'lamp'],
  bedroom: ['Спальня', 'bed', 'cab', 'night', 'night', 'lantern', 'lantern'],
  studio: ['Студия', 'sofa', 'cab', 'table', 'seat', 'seat', 'lamp'],
  office: ['Кабинет', 'desk', 'seat', 'cab', 'lamp'],
  kitchen: [
    'Кухня',
    'kitchen',
    'fridge',
    'table',
    'seat',
    'seat',
    'seat',
    'seat',
  ],
  shared: [
    'Кухня-гостиная',
    'kitchen',
    'fridge',
    'sofa',
    'table',
    'seat',
    'seat',
    'round',
    'chair',
    'lamp',
  ],
};
function infer(name) {
  if (/ванн|туалет|сануз/i.test(name)) return 'bath';
  if (/корид|кладов|балкон|лоджи|прихож/i.test(name)) return null;
  if (/кух/i.test(name)) return /гост/i.test(name) ? 'shared' : 'kitchen';
  if (/спаль|детск/i.test(name)) return 'bedroom';
  if (/кабин|офис/i.test(name)) return 'office';
  if (/гост/i.test(name)) return 'living';
  return 'studio';
}
export function catalog(feed = []) {
  return [...new Map([...goods, ...feed].map((o) => [o.url, o])).values()]
    .filter(
      (o) =>
        Object.hasOwn(library, o.k) &&
        safeUrl(o.url) &&
        priced(o) &&
        !o.unavailable &&
        [o.w, o.d, o.h].every((v) => Number.isFinite(v) && v > 0),
    )
    .sort((a, b) => a.price - b.price);
}
export function estimate(floors, reserve = 0) {
  const bySku = new Map();
  let subtotal = 0,
    unknown = 0;
  floors.forEach(({ items }, level) =>
    items.forEach((o) => {
      const key = JSON.stringify([
        level,
        o.store,
        o.url,
        o.sku,
        o.name,
        o.price,
        o.date,
        size(o),
      ]);
      if (!bySku.has(key)) bySku.set(key, { level, o, count: 0 });
      bySku.get(key).count++;
      if (priced(o)) subtotal += cents(o.price);
      else unknown++;
    }),
  );
  return {
    rows: [...bySku.values()].sort(
      (a, b) => Number(priced(b.o)) - Number(priced(a.o)),
    ),
    unknown,
    subtotal: subtotal / 100,
    total: (subtotal + cents(reserve)) / 100,
  };
}
const stock = (o) =>
  o.unavailable ? 'Нет в наличии' : o.stock || 'Наличие не проверено';
export function shoppingCSV(floors, reserve) {
  const { rows, subtotal, total, unknown } = estimate(floors, reserve);
  const lines = [
    [
      'Этаж',
      'Наименование',
      'Габариты Ш × Г × В',
      'Магазин',
      'Артикул',
      'Количество',
      'Цена, ₽',
      'Сумма, ₽',
      'Данные на',
      'Наличие',
      'Карточка',
    ],
    ...rows.map(({ level, o, count }) => [
      level + 1,
      o.name,
      size(o),
      o.store,
      o.sku,
      count,
      priced(o) ? o.price : 'Нет цены',
      priced(o) ? (cents(o.price) * count) / 100 : '',
      o.date,
      stock(o),
      safeUrl(o.url) ? o.url : '',
    ]),
    ['', 'По известным ценам', '', '', '', '', '', subtotal],
    ['', 'Прочие расходы', '', '', '', '', '', reserve],
    ['', 'Итого без позиций с неизвестной ценой', '', '', '', '', '', total],
    ['', 'Без цены, шт.', '', '', '', unknown],
  ];
  return (
    '\uFEFF' +
    lines
      .map((row) =>
        row
          .map((v) => {
            const s =
              typeof v === 'number'
                ? String(v).replace('.', ',')
                : String(v ?? '');
            return (
              '"' +
              (/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" : '') +
              s.replaceAll('"', '""') +
              '"'
            );
          })
          .join(';'),
      )
      .join('\r\n')
  );
}

// Conservative oriented footprints projected onto the plan axes.
function box(o, pad = 0) {
  const rad = (o.r * Math.PI) / 180,
    c = Math.abs(Math.cos(rad)),
    s = Math.abs(Math.sin(rad));
  const dx = (o.w * c + o.d * s) / 2 + pad,
    dy = (o.d * c + o.w * s) / 2 + pad;
  return [o.x - dx, o.y - dy, o.x + dx, o.y + dy];
}
function overlaps(a, b) {
  return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
}
function inside(p, x, y) {
  let ok = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [c, d] = p[j];
    if (b > y != d > y && x < ((c - a) * (y - b)) / (d - b) + a) ok = !ok;
  }
  return ok;
}
function crosses(b, a, z, pad = 0) {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 2; i++) {
    const d = z[i] - a[i],
      s = b[i] - pad - a[i],
      e = b[i + 2] + pad - a[i];
    if (!d) {
      if (s > 0 || e < 0) return false;
      continue;
    }
    lo = Math.max(lo, Math.min(s / d, e / d));
    hi = Math.min(hi, Math.max(s / d, e / d));
    if (lo > hi) return false;
  }
  return true;
}
function shift(o, side, front) {
  const a = (o.r * Math.PI) / 180;
  return {
    x: o.x + side * Math.cos(a) - front * Math.sin(a),
    y: o.y + side * Math.sin(a) + front * Math.cos(a),
  };
}
function clearance(o) {
  if (
    [
      'table',
      'desk',
      'lamp',
      'plant',
      'round',
      'lantern',
      'rug',
      'art',
      'mirror',
      'pendant',
      'curtains',
    ].includes(o.k)
  )
    return null;
  // Seats facing a table need space behind them.
  const d = 0.75,
    sign = o.k === 'seat' ? -1 : 1;
  return box({
    ...o,
    ...shift(o, 0, (sign * (o.d + d)) / 2),
    w: Math.max(0.63, Math.min(o.w, 1.3)),
    d,
  });
}
function environment(f, room) {
  const edges = room.p.map((p, i) => [p, room.p[(i + 1) % room.p.length]]);
  const openings = f.walls.flatMap((w) =>
    w.holes.map((h) => {
      const span = h.width / Math.max(0.001, dist(w.a, w.b)) / 2;
      const a = mix(w.a, w.b, h.t - span),
        b = mix(w.a, w.b, h.t + span);
      const window = h.k === 'Окно';
      return {
        rect: box({
          x: (a[0] + b[0]) / 2,
          y: (a[1] + b[1]) / 2,
          r: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
          w: h.width + 0.16,
          d: (window ? 0.34 : Math.max(0.92, h.width)) * 2 + w.t,
        }),
        sill: window ? h.s : 0,
      };
    }),
  );
  const obstacles = f.items
    .filter((q) => q.k !== 'rug')
    .map((q) => ({
      q,
      b: box(q, 0.025),
      access: q.z < 0.1 ? clearance(q) : null,
    }));
  const free = (b) =>
    inside(room.p, b[0], b[1]) &&
    !edges.some(([a, z]) => crosses(b, a, z)) &&
    !f.walls.some((w) => crosses(b, w.a, w.b, w.t / 2 + 0.012));
  return (o) => {
    if (o.h + o.z > f.h) return false;
    const b = box(o);
    if (
      !free(b) ||
      openings.some((g) => g.sill < o.h + o.z && overlaps(b, g.rect))
    )
      return false;
    const access = clearance(o);
    if (access && !free(access)) return false;
    return !obstacles.some(
      ({ q, b: other, access: reserved }) =>
        (o.z < q.z + q.h && q.z < o.z + o.h && overlaps(b, other)) ||
        (reserved && overlaps(b, reserved)) ||
        (access && q.z < 1.9 && overlaps(access, other)),
    );
  };
}
function locate(f, room, offer, style, prior) {
  const ok = environment(f, room),
    o = { ...item(offer.k, 0, 0), ...offer };
  const at = (x, y, r) => ({ ...o, x, y, r });
  if (o.k === 'lantern') {
    for (const base of f.items) {
      if (
        base.k !== 'night' ||
        !inside(room.p, base.x, base.y) ||
        o.w > base.w ||
        o.d > base.d
      )
        continue;
      const placed = { ...at(base.x, base.y, base.r), z: base.z + base.h };
      if (ok(placed)) return placed;
    }
    return;
  }
  if (prior && ok(at(prior.x, prior.y, prior.r)))
    return at(prior.x, prior.y, prior.r);
  const local = f.items.filter((q) => inside(room.p, q.x, q.y));
  const anchor = local.find((q) =>
    ({
      seat: ['table', 'desk'],
      night: ['bed'],
      round: ['sofa'],
      chair: ['sofa'],
      lamp: ['sofa', 'bed', 'desk'],
    })[o.k]?.includes(family(q.k)),
  );
  if (anchor) {
    const a = anchor;
    const offset = (side, front, r = 0) => ({
      ...o,
      ...shift(a, side, front),
      r: (a.r + r) % 360,
    });
    const edge = (a.w + o.w) / 2 + 0.05;
    const front = (a.d + o.d) / 2;
    const poses =
      o.k === 'seat'
        ? [
            offset(0, front + 0.05, 180),
            offset(0, -front - 0.05),
            offset((a.w + o.d) / 2 + 0.05, 0, 90),
            offset(-(a.w + o.d) / 2 - 0.05, 0, -90),
          ]
        : o.k === 'round'
          ? [
              offset(0, front + 0.82),
              offset(-0.3, front + 0.82),
              offset(0.3, front + 0.82),
            ]
          : o.k === 'chair'
            ? [offset(edge, 1, 90), offset(-edge, 1, -90)]
            : [-1, 1].map((s) => offset(s * edge, (o.d - a.d) / 2));
    const result = poses.find(ok);
    if (result || ['seat', 'night'].includes(o.k)) return result;
  } else if (['seat', 'night'].includes(o.k)) return;
  const [minX, minY, maxX, maxY] = [Math.min, Math.min, Math.max, Math.max].map(
    (fn, i) => fn(...room.p.map((p) => p[i % 2])),
  );
  const offsets = [0.5, 0.25, 0.75, 0.05, 0.95, 0, 1, 0.375, 0.625];
  for (let j = 0; j < 4; j++) {
    const r = ((j + style) % 4) * 90;
    const [, , dx, dy] = box({ ...o, r }, 0.115);
    const x = minX + dx,
      y = minY + dy,
      w = maxX - dx - x,
      h = maxY - dy - y;
    if (w < 0 || h < 0) continue;
    const lines =
      o.k === 'table'
        ? [0.5, 0.35, 0.65, 0.25, 0.75]
        : [0, 0.12, 0.3, 0.5, 0.75];
    for (const row of lines)
      for (const col of offsets) {
        const [u, v] = [
          [col, row],
          [1 - row, col],
          [1 - col, 1 - row],
          [row, 1 - col],
        ][r / 90];
        const trial = at(x + w * u, y + h * v, r);
        if (ok(trial)) return trial;
      }
  }
}
export function variants(
  project,
  offers,
  { limit, reserve, roomIndex = -1, type = 'auto', replace = true },
) {
  const base = project.floors[project.i];
  const names = ['Основной', 'Комфорт', 'Акцент'];
  const result = [];
  names.forEach((name, style) => {
    const f = { ...base, items: base.items.slice() },
      floors = project.floors.slice();
    floors[project.i] = f;
    const pending = [],
      skipped = [],
      added = [];
    const seen = new Set();
    f.rooms.forEach((room, i) => {
      if (roomIndex !== -1 && roomIndex !== i) return;
      const keys =
        types[type === 'auto' ? infer(room.name) : type]?.slice(1) || [];
      for (const k of keys) {
        const prior = f.items.find(
          (q) =>
            !seen.has(q.id) && family(q.k) === k && inside(room.p, q.x, q.y),
        );
        if (prior) seen.add(prior.id);
        if (prior && !replace) continue;
        const pool = offers.filter((o) => o.k === k && o.h <= f.h);
        if (!pool.length) {
          if (!prior) skipped.push(library[k][0]);
          continue;
        }
        pending.push({ room, k, prior, pool });
      }
    });
    let balance = cents(limit) - cents(estimate(floors, reserve).total);
    for (const { pool, prior } of pending)
      balance -=
        cents(pool[0].price) - (priced(prior || {}) ? cents(prior.price) : 0);
    for (const { pool, prior, room, k } of pending) {
      const index = prior ? f.items.indexOf(prior) : -1;
      if (prior) f.items.splice(index, 1);
      const max = pool.findLastIndex(
        (o) => cents(o.price) - cents(pool[0].price) <= Math.max(0, balance),
      );
      const start = Math.round((max * style) / 2);
      const order = pool
        .slice(0, start + 1)
        .reverse()
        .concat(pool.slice(start + 1));
      const supported =
        prior?.k === 'night'
          ? f.items.filter(
              (q) =>
                q.k === 'lantern' &&
                Math.hypot(q.x - prior.x, q.y - prior.y) < 0.05,
            )
          : [];
      const free = supported.length
        ? { ...f, items: f.items.filter((q) => !supported.includes(q)) }
        : f;
      const available = cents(limit) - cents(estimate(floors, reserve).total);
      let found;
      for (const offer of order) {
        if (cents(offer.price) > available) continue;
        if (supported.some((q) => q.w > offer.w || q.d > offer.d)) continue;
        found = locate(free, room, offer, style, prior);
        if (found && supported.length) {
          const ok = environment(
            { ...free, items: free.items.concat(found) },
            room,
          );
          const lifted = supported.map((q) => ({
            ...q,
            x: found.x,
            y: found.y,
            r: found.r,
            z: found.h,
          }));
          if (!lifted.every(ok)) {
            found = null;
            continue;
          }
          supported.forEach((q, i) => {
            f.items[f.items.indexOf(q)] = lifted[i];
            const task = pending.find((t) => t.prior === q);
            if (task) task.prior = lifted[i];
          });
        }
        if (found) break;
      }
      if (found) {
        if (prior) found.id = prior.id;
        f.items.push(found);
        added.push(found);
      } else {
        skipped.push(library[k][0]);
        if (prior) f.items.splice(index, 0, prior);
      }
      balance +=
        cents(pool[0].price) -
        (found
          ? cents(found.price)
          : priced(prior || {})
            ? cents(prior.price)
            : 0);
    }
    const signature = JSON.stringify(added.map((o) => [o.url, o.x, o.y, o.r]));
    if (added.length && !result.some((v) => v.signature === signature))
      result.push({ name, signature, floors, skipped, added });
  });
  return result;
}
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (s) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        s
      ],
  );
function preview(f, added) {
  const xy = f.rooms.flatMap((r) => r.p);
  if (!xy.length) return '';
  const [x, y, X, Y] = [Math.min, Math.min, Math.max, Math.max].map((fn, i) =>
    fn(...xy.map((p) => p[i % 2])),
  );
  return (
    '<svg aria-hidden="true" viewBox="' +
    [x - 0.13, y - 0.13, X - x + 0.26, Y - y + 0.26].join(' ') +
    '">' +
    f.rooms
      .map(
        (r) =>
          '<polygon fill="#f3efe9" stroke="#76695d" stroke-width=".08" points="' +
          esc(r.p.join(' ')) +
          '"/>',
      )
      .join('') +
    f.items
      .filter((o) => o.z < 1.6 && o.k !== 'rug')
      .map(
        (o) =>
          '<rect fill="' +
          (added.includes(o) ? '#955439' : '#c6baaa') +
          '" rx=".06" transform="rotate(' +
          [o.r, o.x, o.y].map(Number).join(' ') +
          ')" x="' +
          (o.x - o.w / 2) +
          '" y="' +
          (o.y - o.d / 2) +
          '" width="' +
          Number(o.w) +
          '" height="' +
          Number(o.d) +
          '"/>',
      )
      .join('') +
    '</svg>'
  );
}
export function openBudget({ project, feed, commit, close }) {
  const d = document.createElement('dialog'),
    f = project.floors[project.i],
    offers = catalog(feed);
  d.className = 'arq-budget';
  d.setAttribute('aria-labelledby', 'ab-title');
  d.innerHTML = `
 <div class="ab-top"><div><small>ARQ &nbsp; / &nbsp; ${esc(project.name)}</small><h2 id="ab-title">Бюджет и мебель</h2></div>
 <button data-b="close" aria-label="Закрыть">×</button></div>
 <div class="ab-scroll"><form>
 <label>Бюджет ремонта, ₽<input name="limit" type="number" step=".01" min="0" max="1000000000" inputmode="decimal" required value="${esc(project.budget?.limit ?? 300000)}"></label>
 <label>Прочие расходы, ₽<input name="reserve" type="number" step=".01" min="0" max="1000000000" inputmode="decimal" required value="${esc(project.budget?.reserve ?? 0)}"></label>
 <label>Этаж ${project.i + 1}<select name="roomIndex"><option value="-1">Все комнаты</option>${f.rooms.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join('')}</select></label>
 <label>Обстановка<select name="type"><option value="auto">По названию</option>${Object.entries(
   types,
 )
   .map(([v, [s]]) => `<option value="${v}">${s}</option>`)
   .join('')}</select></label>
 <label class="ab-check"><input name="replace" type="checkbox" checked> Заменять мебель в выбранных комнатах</label>
 <button class="ab-solid" ${!f.rooms.length ? 'disabled' : ''}>Подобрать варианты</button>
 </form>
 <div class="ab-results"></div></div>
 <div class="ab-bottom"><button data-b="csv">Список CSV ↓</button><button class="ab-solid" data-b="apply">Применить</button></div>`;
  document.body.append(d);
  const form = d.querySelector('form'),
    out = d.querySelector('.ab-results');
  const args = () => ({
    limit: form.elements.limit.valueAsNumber,
    reserve: form.elements.reserve.valueAsNumber,
    roomIndex: +form.elements.roomIndex.value,
    type: form.elements.type.value,
    replace: form.elements.replace.checked,
  });
  const initial = () => ({
    name: 'Проект',
    floors: project.floors.map((f) => ({ ...f, items: f.items.slice() })),
    added: [],
    skipped: [],
  });
  let plans = [initial()],
    active = 0,
    notice = '';
  function render() {
    const { limit, reserve } = args();
    const plan = plans[active],
      { floors, added, skipped } = plan;
    const { rows, total, unknown } = estimate(floors, reserve);
    const diff = (cents(limit) - cents(total)) / 100;
    const note =
      notice || (!f.rooms.length ? 'Сначала начертите комнату на плане.' : '');
    out.innerHTML = `
 ${plans.length > 1 ? `<div class="ab-plans">${plans.map((p, i) => `<button data-b="plan" data-index="${i}" aria-pressed="${i === active}">${preview(p.floors[project.i], p.added)}<span>${p.name}<b>${money(estimate(p.floors, reserve).total)}</b></span></button>`).join('')}</div>` : ''}
 ${note ? `<p role="status">${esc(note)}</p>` : ''}
 <div class="ab-sum" aria-live="polite"><div><small>Все этажи · с расходами</small><strong>${money(total)}</strong></div><div class="${diff < 0 ? 'ab-red' : ''}">${diff < 0 ? 'Сверх бюджета' : 'Остаток'}<b>${money(Math.abs(diff))}</b></div></div>
 <p>${unknown ? `Без цены — ${unknown} шт. В сумму не входят. ` : ''}${active ? `Подобрано — ${added.length} шт. ` : ''}${skipped.length ? 'Вне бюджета, нет места или товара — ' + [...new Set(skipped)].join(', ').toLowerCase() + '. ' : ''}Цены на дату проверки. Проверьте проходы и размеры перед покупкой.</p>
 ${
   rows
     .map(({ o, count, level }, i) => {
       const opts =
         level === project.i
           ? offers
               .map((q, id) =>
                 q.k === family(o.k) && q.url !== o.url
                   ? `<option value="${id}">${esc(q.name)} · ${money(q.price)}</option>`
                   : '',
               )
               .join('')
           : '';
       return `<div class="ab-row"><div>
 ${safeUrl(o.url) ? `<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.name)} ↗︎</a>` : esc(o.name)}
 <small>Этаж ${level + 1} · ${size(o)}${o.store ? ' · ' + esc(o.store) + ' · арт. ' + esc(o.sku) : ''}</small>
 ${priced(o) ? `<small>${esc(o.date || 'Дата неизвестна')} · ${esc(stock(o))} · 3D приближённая</small>${o.note ? `<small>${esc(o.note)}</small>` : ''}` : ''}
 </div><div><b>${priced(o) ? money((cents(o.price) * count) / 100) : 'Без цены'}</b><small>${count} шт.${priced(o) && count > 1 ? ' × ' + money(o.price) : ''}</small></div>
 ${opts ? `<select aria-label="Заменить ${esc(o.name)}" data-row="${i}"><option value="">Заменить ${count > 1 ? '1 шт.' : ''}</option>${opts}</select>` : ''}</div>`;
     })
     .join('') || '<p>На плане пока нет мебели.</p>'
 }`;
  }
  function dismiss() {
    d.close();
  }
  d.onclose = () => {
    window.removeEventListener('popstate', dismiss);
    d.remove();
  };
  d.onkeydown = (e) => e.stopPropagation();
  window.addEventListener('popstate', dismiss);
  form.oninput = () => {
    plans = [plans[0]];
    active = 0;
    notice = '';
    if (form.checkValidity()) render();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const found = variants(
      { ...project, floors: plans[0].floors },
      offers,
      args(),
    );
    plans = [plans[0], ...found];
    active = found.length ? 1 : 0;
    notice = found.length
      ? ''
      : 'Вариантов нет. Проверьте бюджет, назначение комнаты и свободное место.';
    render();
    d.querySelector('.ab-scroll').scrollTop = 0;
  };
  out.onchange = (e) => {
    const select = e.target;
    if (!select.value) return;
    const p = plans[active],
      f = p.floors[project.i],
      o = estimate(p.floors).rows[+select.dataset.row].o,
      q = offers[+select.value];
    const room = f.rooms.find((r) => inside(r.p, o.x, o.y));
    const next = { ...item(q.k, o.x, o.y, o.r), ...q, id: o.id, z: o.z };
    if (
      !room ||
      (o.k === 'night' &&
        next.h !== o.h &&
        f.items.some(
          (a) => a.k === 'lantern' && Math.hypot(a.x - o.x, a.y - o.y) < 0.05,
        )) ||
      (o.k === 'lantern' &&
        o.z > 0 &&
        !f.items.some(
          (a) =>
            a.k === 'night' &&
            a.w >= next.w &&
            a.d >= next.d &&
            Math.hypot(a.x - o.x, a.y - o.y) < 0.05,
        )) ||
      !environment({ ...f, items: f.items.filter((a) => a !== o) }, room)(next)
    ) {
      select.value = '';
      const msg = document.createElement('small');
      msg.setAttribute('role', 'alert');
      msg.className = 'ab-red';
      msg.textContent =
        'Не хватает места или нет контура комнаты. Попробуйте меньший размер.';
      select.parentNode.querySelector('[role=alert]')?.remove();
      select.after(msg);
      return;
    }
    f.items[f.items.indexOf(o)] = next;
    p.added = p.added.filter((a) => a !== o).concat(next);
    notice = '';
    render();
  };
  d.onclick = (e) => {
    const btn = e.target.closest('[data-b]');
    if (!btn) return;
    const key = btn.dataset.b;
    if (key === 'close') return dismiss();
    if (!form.reportValidity()) return;
    const { limit, reserve } = args(),
      floors = plans[active].floors;
    if (key === 'plan') {
      active = +btn.dataset.index;
      notice = '';
      render();
      return;
    }
    if (key === 'csv') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([shoppingCSV(floors, reserve)], {
          type: 'text/csv;charset=utf-8',
        }),
      );
      a.download = 'ARQ-покупки.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      return;
    }
    if (key === 'apply') {
      dismiss();
      close();
      commit(() => {
        project.budget = { limit, reserve };
        f.items = floors[project.i].items;
      });
    }
  };
  render();
  d.showModal();
}
