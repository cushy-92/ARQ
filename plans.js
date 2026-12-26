import { dist, area, bounds, id, mix } from './model';

function fits(w, len, height = Infinity) {
  let end = 0;
  for (const o of [...w.holes].sort((a, b) => a.t - b.t)) {
    if (
      o.t * len - o.width / 2 < end - 1e-6 ||
      o.width <= 0 ||
      o.h <= 0 ||
      o.s < 0 ||
      o.h + o.s > height + 1e-6
    )
      return false;
    end = o.t * len + o.width / 2;
  }
  return end <= len + 1e-6;
}
const moved = (old, p) => (q) => (dist(old, q) < 0.001 ? p : q);
export function validMove(f, old, p) {
  if (!p.every((v) => Number.isFinite(v) && Math.abs(v) < 10000)) return false;
  const move = moved(old, p);
  for (const w of f.walls) {
    let a = move(w.a),
      b = move(w.b);
    if (a === w.a && b === w.b) continue;
    let len = dist(a, b);
    if (len < 0.05 || !fits(w, len)) return false;
  }
  return f.rooms.every(
    (r) => !r.p.some((q) => move(q) === p) || area(r.p.map(move)) > 0.01,
  );
}

function diagram(f, w, o) {
  const { x, y, w: width, d: depth } = bounds(f),
    unit = Math.max(width, depth) / 100;
  const line = (a, b, c, t) =>
    `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${t}"/>`;
  const issue = (v) => !fits(v, dist(v.a, v.b), f.h);
  const draw = (v) => {
    const t = Math.max(unit * 0.75, v.t);
    return (
      line(
        v.a,
        v.b,
        v === w ? '#955631' : issue(v) ? '#bd453c' : '#343731',
        t,
      ) +
      v.holes
        .map((h) => {
          const d = h.width / 2 / dist(v.a, v.b);
          return line(
            mix(v.a, v.b, h.t - d),
            mix(v.a, v.b, h.t + d),
            h === o ? '#ffaa34' : '#fcfbf7',
            t * 0.83,
          );
        })
        .join('')
    );
  };
  return `<svg aria-label="План этажа" viewBox="${x - width / 2 - 5 * unit} ${y - depth / 2 - 5 * unit} ${width + 10 * unit} ${depth + 10 * unit}">${f.rooms.map((r) => `<polygon points="${r.p.join(' ')}" fill="#ddd9cd"/>`).join('')}${f.walls
    .filter((v) => v !== w)
    .map(draw)
    .join(
      '',
    )}${w ? draw(w) + `<circle cx="${w.a[0]}" cy="${w.a[1]}" r="${unit * 1.7}" stroke="white" stroke-width="${unit * 0.5}" fill="#955631"/>` : ''}</svg>
 <small>Стен ${f.walls.length} · комнат ${f.rooms.length} · ${f.rooms.reduce((n, r) => n + area(r.p), 0).toFixed(2)} м²</small>
 ${f.walls.some(issue) ? '<small style="color:#993625">Проверьте проёмы на стенах со знаком !</small>' : ''}`;
}
const field = (key, label, value, min = 0.001, max = 500) =>
  `<label>${label}<input required type="number" step="any" min="${min}" max="${max}" name="${key}" value="${+value.toFixed(5)}"></label>`;
const dropdown = (name, label, values, current) =>
  `<label>${label}<select name="${name}">${values.map((text, i) => `<option value="${i}" ${i === current ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`;
const types = ['Дверь', 'Окно', 'Проём'];
export function openPlans({ project, commit, clear, selected, toast }) {
  const f = project.floors[project.i],
    dialog = document.createElement('dialog');
  let w =
      f.walls.find((v) => v === selected || v.holes.includes(selected)) ||
      f.walls[0],
    o = w?.holes.find((h) => h === selected);
  let tab = !w ? 2 : o ? 1 : 0;
  dialog.className = 'arqPlans';
  dialog.innerHTML = `<div class="ap-head"><h2>Обмеры</h2><button aria-label="Закрыть">×</button></div><div class="ap-tabs"></div><section><figure></figure><form></form></section>`;
  const form = dialog.querySelector('form'),
    nav = dialog.querySelector('.ap-tabs');
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onkeydown = (e) => e.stopPropagation();
  dialog.onclose = () => dialog.remove();
  function draw() {
    nav.innerHTML = ['Стена', 'Проём', 'Этаж', 'Масштаб']
      .map(
        (n, i) =>
          `<button aria-pressed="${tab === i}" ${i !== 2 && !w ? 'disabled' : ''}>${n}</button>`,
      )
      .join('');
    [...nav.children].forEach(
      (el, i) =>
        (el.onclick = () => {
          tab = i;
          draw();
        }),
    );
    dialog.querySelector('figure').innerHTML = diagram(
      f,
      tab === 2 ? null : w,
      tab === 1 ? o : null,
    );
    const len = w && dist(w.a, w.b);
    let s =
      tab === 2
        ? ''
        : dropdown(
            'wall',
            'Ось стены',
            f.walls.map(
              (v, i) =>
                `${i + 1} · ${dist(v.a, v.b).toFixed(3)} м${fits(v, dist(v.a, v.b), f.h) ? '' : ' · !'}`,
            ),
            f.walls.indexOf(w),
          );
    if (tab === 0)
      s +=
        '<div>' +
        field('lengthM', 'Длина, м', len, 0.05) +
        field('thickness', 'Толщина, м', w.t, 0.01, 2) +
        field(
          'angle',
          'Угол, °',
          (Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]) * 180) / Math.PI,
          -360,
          360,
        ) +
        '</div><p>Начало оси отмечено точкой. Второй конец сдвинется вместе с соседними стенами.</p>';
    if (tab === 1)
      s +=
        dropdown(
          'opening',
          'Проём',
          [
            'Новый',
            ...w.holes.map(
              (v, i) => `${v.k} ${i + 1} · ${v.width.toFixed(2)} м`,
            ),
          ],
          w.holes.indexOf(o) + 1,
        ) +
        dropdown('kind', 'Тип', types, o ? types.indexOf(o.k) : 0) +
        '<div>' +
        field(
          'offset',
          'От начала, м',
          o ? o.t * len - o.width / 2 : Math.max(0, (len - 0.9) / 2),
          0,
        ) +
        field('width', 'Ширина, м', o?.width ?? 0.9) +
        field('height', 'Высота, м', o?.h ?? 2.1) +
        field('sill', 'От пола, м', o?.s ?? 0, 0) +
        '</div><p>Отступ от точки до ближнего края проёма.</p>';
    if (tab === 2)
      s +=
        field('ceil', 'Высота потолка, м', f.h, 1, 50) +
        dropdown(
          'position',
          'Номер этого этажа',
          project.floors.map((v, i) => 'Этаж ' + (i + 1)),
          project.i,
        ) +
        '<p>Порядок этажей изменится вместе с их содержимым.</p>' +
        (project.floors.length < 50
          ? '<button type="button" class="ap-copy">Копировать этаж без мебели</button>'
          : '');
    if (tab === 3)
      s +=
        field('reference', 'Измеренная длина стены, м', len, 0.05) +
        '<p>Весь план этажа, включая ширину проёмов и толщину стен, изменится пропорционально. Высоты и габариты мебели сохранятся.</p>';
    form.classList.toggle('ap-opening', tab === 1);
    form.innerHTML =
      s +
      '<output role="alert"></output><button type="submit">Применить</button>';
    const el = form.elements;
    if (el.wall)
      el.wall.onchange = () => {
        w = f.walls[+el.wall.value];
        o = null;
        draw();
      };
    form.oninput = null;
    if (el.opening) {
      const preview = () => {
        let width = +el.width.value,
          offset = +el.offset.value;
        const h = {
          width,
          t: (offset + width / 2) / len,
          h: +el.height.value,
          s: +el.sill.value,
        };
        const wall = { ...w, holes: [...w.holes.filter((v) => v !== o), h] };
        dialog.querySelector('figure').innerHTML = diagram(
          { ...f, walls: f.walls.map((v) => (v === w ? wall : v)) },
          wall,
          h,
        );
      };
      form.oninput = preview;
      preview();
      el.opening.onchange = () => {
        o = w.holes[+el.opening.value - 1];
        draw();
      };
      el.kind.onchange = () => {
        if (!o) {
          el.sill.value = el.kind.value === '1' ? 0.8 : 0;
          el.height.value = el.kind.value === '1' ? 1.5 : 2.1;
          preview();
        }
      };
    }
    const copy = form.querySelector('.ap-copy');
    if (copy)
      copy.onclick = () =>
        apply(() => {
          const next = structuredClone({
            walls: f.walls,
            rooms: f.rooms,
            h: f.h,
            items: [],
          });
          for (let v of [
            ...next.rooms,
            ...next.walls,
            ...next.walls.flatMap((v) => v.holes),
          ])
            v.id = id();
          project.floors.splice(++project.i, 0, next);
        });
  }
  function apply(fn) {
    commit(() => {
      fn();
      clear();
    }, true);
    dialog.close();
    toast('Этаж ' + (project.i + 1) + ' · изменения применены');
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    let data = Object.fromEntries(
      [...new FormData(form)].map(([k, v]) => [k, +v]),
    );
    const error = (s) => (form.querySelector('output').textContent = s);
    if (tab === 2) {
      if (
        f.walls.some((v) => v.holes.some((h) => h.s + h.h > data.ceil + 1e-6))
      )
        return error('Высота проёма больше высоты этажа');
      return apply(() => {
        f.h = data.ceil;
        project.floors.splice(project.i, 1);
        project.i = data.position;
        project.floors.splice(project.i, 0, f);
      });
    }
    let len = dist(w.a, w.b);
    if (tab === 0) {
      const a = (data.angle * Math.PI) / 180,
        p = [
          w.a[0] + data.lengthM * Math.cos(a),
          w.a[1] + data.lengthM * Math.sin(a),
        ].map((x) => +x.toFixed(8));
      if (!validMove(f, w.b, p))
        return error('Проверьте длины стен и границы проёмов');
      apply(() => {
        let move = moved(w.b, p);
        for (let v of f.walls) {
          v.a = move(v.a);
          v.b = move(v.b);
        }
        for (let r of f.rooms) r.p = r.p.map(move);
        w.t = data.thickness;
      });
    }
    if (tab === 1) {
      let next = {
        id: o?.id || id(),
        k: types[data.kind],
        width: data.width,
        h: data.height,
        s: data.sill,
        t: (data.offset + data.width / 2) / len,
      };
      const holes = w.holes.filter((v) => v !== o).concat(next);
      if (!fits({ holes }, len, f.h))
        return error('Проём выходит за стену или пересекает соседний');
      apply(() => {
        if (o) Object.assign(o, next);
        else w.holes.push(next);
      });
    }
    if (tab === 3) {
      const ratio = data.reference / len,
        scale = (p) => p.map((x) => x * ratio);
      const next = structuredClone(f);
      for (let v of next.walls) {
        v.a = scale(v.a);
        v.b = scale(v.b);
        v.t *= ratio;
        for (let h of v.holes) h.width *= ratio;
      }
      for (let r of next.rooms) r.p = r.p.map(scale);
      for (let item of next.items) {
        item.x *= ratio;
        item.y *= ratio;
      }
      if (next.cloud) next.cloud = next.cloud.map(scale);
      if (
        next.walls.some((v) => dist(v.a, v.b) <= 0.001 || v.t >= 10000) ||
        [
          ...next.walls.flatMap((v) => [v.a, v.b]),
          ...next.rooms.flatMap((v) => v.p),
          ...next.items.map((v) => [v.x, v.y]),
          ...(next.cloud || []),
        ].some((p) => p.some((x) => Math.abs(x) >= 10000))
      )
        return error('Масштаб вне диапазона проекта');
      apply(() => Object.assign(f, next));
    }
  };
  draw();
  document.body.append(dialog);
  dialog.showModal();
}
