import { openBudget } from './budget';
import { controls } from './objects/collection';
import { openPlans, validMove } from './plans';
import {
  MousePointer2,
  Hand,
  BrickWall,
  DoorOpen,
  Sofa,
  PaintBucket,
  Ruler,
  ScanLine,
  CloudCheck,
  Undo2,
  Redo2,
  ChevronDown,
  Box,
  Footprints,
  Calculator,
  Download,
  Layers,
  Plus,
  Minus,
  Maximize,
  Sun,
  Moon,
  Minimize,
  Scissors,
  Camera,
  X,
  Trash2,
  Copy,
  RotateCw,
  Upload,
  Folder,
  FilePlus,
  Check,
  SquareDashed,
  Grid2x2,
  Magnet,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Image,
  PanelTop,
  Settings2,
  Pencil,
  FileJson,
  Armchair,
} from 'lucide';
import {
  sample,
  bounds,
  wall,
  room,
  floor,
  hole,
  nearest,
  library,
  item,
  goods,
  dist,
  mix,
  angle,
  id,
  area,
} from './model';
import { engine } from './scene';
const icons = {
  MousePointer2,
  Hand,
  BrickWall,
  DoorOpen,
  Sofa,
  PaintBucket,
  Ruler,
  ScanLine,
  CloudCheck,
  Undo2,
  Redo2,
  ChevronDown,
  Box,
  Footprints,
  Calculator,
  Download,
  Layers,
  Plus,
  Minus,
  Maximize,
  Sun,
  Moon,
  Minimize,
  Scissors,
  Camera,
  X,
  Trash2,
  Copy,
  RotateCw,
  Upload,
  Folder,
  FilePlus,
  Check,
  SquareDashed,
  Grid2x2,
  Magnet,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Image,
  PanelTop,
  Settings2,
  Pencil,
  FileJson,
  Armchair,
};
const $ = (q) => document.querySelector(q),
  plan = $('#plan'),
  view = $('#view'),
  aside = $('aside'),
  file = $('#file'),
  esc = (v) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('"', '&quot;')
      .replaceAll('>', '&gt;'),
  fmt = (v) => Number(v.toFixed(3)),
  money = (v) => v.toLocaleString('ru') + ' ₽',
  clone = structuredClone;
const icon = (n, s = 20) =>
  n
    ? '<svg width="' +
      s +
      '" height="' +
      s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
      icons[n]
        .map(
          ([t, a]) =>
            '<' +
            t +
            ' ' +
            Object.entries(a)
              .map(([k, v]) => k + '="' + v + '"')
              .join(' ') +
            '/>',
        )
        .join('') +
      '</svg>'
    : '';
const btn = (a, n, t, l = '', c = '') =>
    '<button data-a="' +
    a +
    '" title="' +
    esc(t) +
    '" aria-label="' +
    esc(t) +
    '" class="' +
    c +
    '">' +
    icon(n) +
    l +
    '</button>',
  row = (s) => '<div class="row">' + s + '</div>',
  on = (v) => (v ? 'on' : '');
let timer;
function toast(t) {
  clearTimeout(timer);
  $('#toast').hidden = false;
  $('#toast').textContent = t;
  timer = setTimeout(() => ($('#toast').hidden = true), 4200);
}
let db = [],
  P,
  feed = [];
let profile,
  persistChanges,
  goHome,
  revision = 0;
P = P || sample();
let f = P.floors[P.i],
  mode = '3d',
  tool = 'select',
  past = [],
  future = [],
  panel = '',
  sel = '',
  draft = [],
  cursor,
  drag,
  light = false,
  snap = true,
  zoom = 1,
  scale,
  cx,
  cy,
  three,
  saved = true;
function save() {
  db = [P, ...db.filter((p) => p.id !== P.id)];
  profile.projects = db;
  profile.feed = feed;
  const seq = ++revision;
  saved = false;
  persistChanges()
    .then(() => {
      if (seq === revision) {
        saved = true;
        let node = $('.saved');
        if (node) {
          node.innerHTML = icon('CloudCheck', 18);
          node.title = 'Сохранено в профиле';
        }
      }
    })
    .catch(() => toast('Ошибка сохранения. Экспортируйте проект.'));
}
function remember(old = clone(P)) {
  past.push(old);
  if (past.length > 80) past.shift();
  future = [];
}
function commit(fn, fit = false) {
  remember();
  fn();
  f = P.floors[P.i];
  save();
  render(fit);
}
function history(back) {
  let a = back ? past : future,
    b = back ? future : past;
  if (!a.length) return;
  b.push(P);
  P = a.pop();
  f = P.floors[P.i];
  clear();
  save();
  render(true);
}
function clear() {
  three?.pan(false);
  panel = sel = '';
  tool = 'select';
  draft = [];
  cursor = drag = null;
}
function open(p, m = 'plan') {
  P = p;
  f = P.floors[P.i];
  past = [];
  future = [];
  clear();
  save();
  change(m);
}
function change(m) {
  clear();
  mode = m;
  render(true);
}
function setZoom(v) {
  zoom = v;
  let z = $('#zoom');
  if (z) z.textContent = Math.round(v * 100) + '%';
}
function obj() {
  return [
    ...f.items,
    ...f.walls,
    ...f.rooms,
    ...f.walls.flatMap((w) => w.holes),
  ].find((o) => o.id === sel);
}
const host = (o) => f.walls.find((w) => w.holes.includes(o));
function render(fit = false) {
  let flat = mode === 'plan',
    walk = mode === 'walk';
  plan.style.display = flat ? 'block' : 'none';
  view.style.display = flat ? 'none' : 'block';
  if (flat) {
    if (fit || !scale) {
      let b = bounds(f);
      cx = b.x;
      cy = b.y;
      setZoom(1);
    }
    draw();
  } else {
    try {
      three ??= engine(view, setZoom);
      three.build(f, mode, sel, fit, light);
    } catch (e) {
      console.error(e);
      toast('3D недоступно. Проверьте WebGL 2');
      return change('plan');
    }
  }
  ui();
}
function ui() {
  if (mode !== 'walk') document.body.classList.remove('cinema');

  let flat = mode === 'plan',
    walk = mode === 'walk';
  $('header').innerHTML =
    '<button class="homeLogo" data-a="home" title="На главную"><strong>ARQ</strong></button><i></i>' +
    btn(
      'projects',
      '',
      'Проекты',
      '<b>' + esc(P.name) + '</b>' + icon('ChevronDown', 15),
    ) +
    (saved
      ? '<span class="saved" title="Сохранено в этом браузере">' +
        icon('CloudCheck', 18) +
        '</span>'
      : '<span class="saved" title="Автосохранение"></span>') +
    '<i class="less"></i>' +
    btn('undo', 'Undo2', 'Отменить', '', 'desktop less') +
    btn('redo', 'Redo2', 'Повторить', '', 'desktop less') +
    '<div class="tabs row">' +
    btn('plan', 'PanelTop', 'План', 'План', on(flat)) +
    btn('3d', 'Box', '3D', '3D', on(!flat && !walk)) +
    btn('walk', 'Footprints', 'Прогулка', 'Прогулка', on(walk)) +
    '</div>' +
    btn(
      'budget',
      'Calculator',
      'Смета',
      '<span class="desktop">Смета</span>',
      'end',
    ) +
    '<i></i>' +
    btn(
      'export',
      'Download',
      'Экспорт',
      '<span class="desktop">Экспорт</span>',
      'black',
    );
  $('[data-a=undo]').disabled = !past.length;
  $('[data-a=redo]').disabled = !future.length;
  $('nav').hidden = walk;
  $('nav').innerHTML = [
    ['select', 'MousePointer2', 'Выбор'],
    ['pan', 'Hand', 'Перемещение вида'],
    null,
    ['build', 'BrickWall', 'Стены и комнаты'],
    ['doors', 'DoorOpen', 'Двери и окна'],
    ['catalog', 'Sofa', 'Мебель'],
    ['paint', 'PaintBucket', 'Отделка'],
    null,
    ['measure', 'Ruler', 'Измерить'],
    ['import', 'ScanLine', 'Импорт скана'],
  ]
    .map((v) =>
      v
        ? btn(
            ...v,
            '',
            on(
              (panel || tool) === v[0] ||
                (!panel &&
                  v[0] === 'build' &&
                  ['wall', 'room', 'rect'].includes(tool)),
            ),
          )
        : '<i></i>',
    )
    .join('');
  $('#side').innerHTML =
    '<div class="stack">' +
    (flat
      ? btn('snap', 'Magnet', 'Привязка', '', on(snap)) +
        (f.cloud?.length
          ? btn('trace', 'ScanLine', 'Проекция скана', '', on(f.trace))
          : '')
      : btn(
          'light',
          light ? 'Moon' : 'Sun',
          light ? 'Включить дневной свет' : 'Включить вечерний свет',
          '',
          on(light),
        ) +
        (walk
          ? btn('png', 'Camera', 'Сохранить кадр PNG') +
            btn('cinema', 'Maximize', 'Скрыть интерфейс')
          : btn('section', 'Scissors', 'Разрез', '', on(mode === 'section')) +
            btn(
              'render',
              'Camera',
              'Перспектива с полными стенами',
              '',
              on(mode === 'render'),
            ))) +
    '</div><div class="stack mobile">' +
    btn('undo', 'Undo2', 'Отменить') +
    btn('redo', 'Redo2', 'Повторить') +
    '</div>';
  $('footer').innerHTML = walk
    ? '<div class="walk">' +
      ['Up', 'Left', 'Down', 'Right']
        .map((a, i) =>
          btn('go' + i, 'Arrow' + a, ['Вперёд', 'Влево', 'Назад', 'Вправо'][i]),
        )
        .join('') +
      '</div>' +
      (f.rooms.length
        ? '<label class="jump"><span>Перейти в комнату</span><select id="jump" aria-label="Перейти в комнату"><option disabled selected value="">Комнаты</option>' +
          f.rooms
            .map(
              (r, i) =>
                '<option value="' +
                i +
                '">' +
                esc(r.name || 'Комната ' + (i + 1)) +
                '</option>',
            )
            .join('') +
          '</select>' +
          icon('ChevronDown', 16) +
          '</label>'
        : '') +
      btn('restore', 'Minimize', 'Вернуть интерфейс')
    : '<div class="pill">' +
      btn(
        'floors',
        'Layers',
        'Этажи',
        'Этаж ' + (P.i + 1) + icon('ChevronDown', 14),
      ) +
      '</div><small>' +
      fmt(f.rooms.reduce((s, r) => s + area(r.p), 0)) +
      ' м²</small><div class="pill end">' +
      btn('minus', 'Minus', 'Уменьшить') +
      '<span id="zoom" style="min-width:45px;text-align:center">' +
      Math.round(zoom * 100) +
      '%</span>' +
      btn('plus', 'Plus', 'Увеличить') +
      '<i></i>' +
      btn('fit', 'Maximize', 'Вписать') +
      '</div>';
  let msg = {
    wall: 'Укажите начало и конец стены',
    room: 'Отметьте углы и замкните контур',
    rect: 'Укажите два противоположных угла',
    measure: 'Укажите две точки для замера',
    Дверь: 'Нажмите на стену',
    Окно: 'Нажмите на стену',
    Проём: 'Нажмите на стену',
  }[tool];
  $('#hint').hidden = !msg;
  $('#hint').innerHTML = msg ? row(msg + btn('select', 'X', 'Готово')) : '';
  show();
}
function field(key, title, v, type = 'number') {
  return (
    '<label>' +
    title +
    '<input data-key="' +
    key +
    '" type="' +
    type +
    '" ' +
    (type === 'number' ? 'step="any"' : '') +
    ' value="' +
    esc(typeof v === 'number' ? fmt(v) : v) +
    '"></label>'
  );
}
const fields = (s) => '<div class="fields">' + s + '</div>',
  link = (o) =>
    /^https:\/\//.test(o.url)
      ? '<a rel="noopener noreferrer" target="_blank" href="' +
        esc(o.url) +
        '">' +
        esc(o.store) +
        ' · ' +
        esc(o.sku) +
        '</a>'
      : '';
document.addEventListener(
  'error',
  (e) => {
    if (e.target instanceof HTMLImageElement && e.target.closest('aside'))
      e.target.replaceWith(
        document.createTextNode('Фото доступно по ссылке магазина · '),
      );
  },
  true,
);
function product(o) {
  return (
    (o.img?.startsWith('https://')
      ? '<img referrerpolicy="no-referrer" loading="lazy" src="' +
        esc(o.img) +
        '">'
      : '') +
    link(o) +
    '<p>' +
    esc(o.date) +
    ' · ' +
    esc(o.stock || 'Наличие уточняйте в магазине') +
    '. Приближённая модель.</p>'
  );
}
function sums() {
  let m = new Map();
  for (let o of P.floors.flatMap((f) => f.items)) {
    let k = [o.sku, o.name, o.price, o.w, o.d, o.h].join('|');
    if (!m.has(k)) m.set(k, { ...o, n: 0 });
    m.get(k).n++;
  }
  return [...m.values()];
}
function show() {
  let title = '',
    s = '',
    o = obj(),
    B = btn;
  aside.hidden = !panel;
  if (!panel) return;
  aside.className = ['properties', 'budget', 'export'].includes(panel)
    ? 'right'
    : '';
  if (panel === 'projects') {
    title = 'Мои проекты';
    s =
      field('project', 'Название проекта', P.name, 'text') +
      B('new', 'FilePlus', 'Новый проект', 'Новый проект', 'primary') +
      B('demo', 'Box', 'Пример', 'Копия квартиры на Неве') +
      B('import', 'Upload', 'Импорт', 'Открыть файл') +
      '<hr>' +
      db
        .map((p, i) =>
          B(
            'open' + i,
            p.id === P.id ? 'Check' : 'Folder',
            p.name,
            esc(p.name),
          ),
        )
        .join('') +
      '<p>Проекты сохраняются в этом браузере. Для переноса или резервной копии скачайте файл ARQ.</p>';
  }
  if (panel === 'build') {
    title = 'Построение';
    s =
      B('rect', 'SquareDashed', 'Прямоугольник', 'Прямоугольная комната') +
      B('room', 'Pencil', 'Контур', 'Произвольная комната') +
      B('wall', 'BrickWall', 'Стена', 'Стена или перегородка') +
      '<h3>Комната по размерам, м</h3>' +
      fields(field('W', 'Ширина', 4) + field('D', 'Длина', 3)) +
      B('exact', 'Plus', 'Построить', 'Построить', 'primary') +
      field('height', 'Высота потолков, м', f.h);
  }
  if (panel === 'doors') {
    title = 'Проёмы';
    s = ['Дверь', 'Окно', 'Проём']
      .map((k, i) => B(k, ['DoorOpen', 'Grid2x2', 'SquareDashed'][i], k, k))
      .join('');
  }
  if (panel === 'catalog' || panel === 'market') {
    title = 'Каталог';
    s = row(
      B('catalog', '', 'Библиотека', 'Библиотека', on(panel === 'catalog')) +
        B('market', '', 'Магазины', 'Магазины', on(panel === 'market')),
    );
    if (panel === 'catalog')
      s +=
        '<p>Модели GLB. Размеры и цвет можно менять.</p>' +
        Object.entries(library)
          .map(([k, [name, w, d, h, c]]) =>
            B(
              'add-' + k,
              '',
              name,
              '<img class="mini" alt="" src="assets/' +
                k +
                '.webp?v=9">' +
                name +
                '<small class="end">' +
                w +
                ' × ' +
                d +
                '</small>',
            ),
          )
          .join('');
    else
      s +=
        '<p>Справочные цены без промокодов. Загрузите официальный фид магазина для обновления.</p>' +
        B('feed', 'Upload', 'Фид', 'Загрузить YML / XML') +
        [...feed, ...goods.filter((o) => !feed.some((a) => a.url === o.url))]
          .map(
            (o, i) =>
              '<hr><b>' +
              esc(o.name) +
              '</b><p>' +
              [o.w, o.d, o.h].join(' × ') +
              ' м</p>' +
              product(o) +
              B('buy' + i, 'Plus', 'Добавить', money(o.price), 'primary'),
          )
          .join('');
  }
  if (panel === 'paint') {
    title = 'Материалы';
    s =
      '<p>Отделка всех комнат текущего этажа. Для отдельной поверхности выберите её на плане.</p>' +
      finishes() +
      field('walls', 'Цвет стен', f.walls[0]?.color || '#eeeedd', 'color');
  }
  if (panel === 'floors') {
    title = 'Этажи';
    s =
      P.floors
        .map((v, i) =>
          B(
            'level' + i,
            'Layers',
            'Этаж ' + (i + 1),
            'Этаж ' + (i + 1),
            on(P.i === i),
          ),
        )
        .join('') +
      B('extra', 'Plus', 'Этаж', 'Пустой этаж') +
      B('repeat', 'Copy', 'Копия', 'Копировать этаж') +
      field('height', 'Высота потолков, м', f.h);
  }
  if (panel === 'export') {
    title = 'Экспорт';
    s =
      B('json', 'FileJson', 'ARQ', 'Проект ARQ') +
      B('svg', 'PanelTop', 'SVG', 'SVG с данными этажа') +
      B('csv', 'Calculator', 'CSV', 'Смета CSV') +
      (mode === 'plan' ? '' : B('png', 'Image', 'PNG', 'Снимок PNG'));
  }
  if (panel === 'import') {
    title = 'Импорт';
    s =
      B('load', 'Upload', 'Выбрать файлы', 'Выбрать файлы', 'primary') +
      '<p>ARQ, SVG из ARQ, DXF (LINE и прямые LWPOLYLINE), RoomPlan JSON, GLB, GLTF с файлами .bin, OBJ, PLY, USDZ. До 40 МБ. Создаётся новый проект.</p><h3>Для геометрии без разметки</h3><label>Вертикальная ось<select id="axis"><option>Y</option><option>Z</option></select></label>' +
      field('factor', 'Метров в единице модели', 1) +
      '<p>По точкам строится габаритный прямоугольник. В сетках ищем вертикальные плоскости внутри него. Проверьте масштаб и высоту. Окна и двери переносятся из разметки RoomPlan. Для iPhone используйте внешний сканер с экспортом RoomPlan.</p>';
  }
  if (panel === 'budget') {
    title = 'Смета';
    let a = sums(),
      missing = a.filter((o) => !o.price).reduce((s, o) => s + o.n, 0);
    s =
      '<h2>' +
      money(a.reduce((s, o) => s + o.n * (o.price || 0), 0)) +
      '</h2><p>Все этажи · без цены ' +
      missing +
      ' шт. Отделка и монтаж не учтены.</p>' +
      B(
        'variants',
        'Layers',
        'Варианты интерьера',
        'Подобрать под бюджет',
        'primary',
      ) +
      B('csv', 'Download', 'CSV', 'Список покупок') +
      a
        .map(
          (o) =>
            '<hr>' +
            row(
              '<b>' +
                esc(o.name) +
                '</b><span class="end">' +
                o.n +
                ' шт.</span>',
            ) +
            '<p>' +
            (o.price ? money(o.n * o.price) : 'Цена не указана') +
            ' ' +
            link(o) +
            '</p>',
        )
        .join('');
  }
  if (panel === 'properties' && o) {
    title = o.name || o.k || 'Стена';
    let F = (k, t) => field(k, t, o[k]);
    if (o.k) s += controls(o, true);
    if (o.name) s += field('name', 'Название', o.name, 'text');
    if (o.p)
      s +=
        '<p>Площадь по контуру ' +
        fmt(area(o.p)) +
        ' м²</p>' +
        finishes() +
        o.p
          .map(([x, y], i) =>
            fields(
              field('px' + i, 'X' + (i + 1), x) +
                field('py' + i, 'Y' + (i + 1), y),
            ),
          )
          .join('');
    else if (o.a)
      s +=
        fields(
          field('len', 'Длина, м', dist(o.a, o.b)) +
            F('t', 'Толщина, м') +
            field('ax', 'X начала', o.a[0]) +
            field('ay', 'Y начала', o.a[1]) +
            field('bx', 'X конца', o.b[0]) +
            field('by', 'Y конца', o.b[1]),
        ) +
        B(
          'cut',
          'Scissors',
          'Срез',
          o.cut ? 'Показать полностью' : 'Понизить в общем виде',
        ) +
        o.holes.map((h) => B('edit' + h.id, 'DoorOpen', h.k, h.k)).join('');
    else if (host(o))
      s += fields(
        F('width', 'Ширина, м') +
          F('h', 'Высота, м') +
          F('s', 'От пола, м') +
          field(
            'offset',
            'Центр от начала, м',
            o.t * dist(host(o).a, host(o).b),
          ),
      );
    else
      s +=
        row(
          B('rotate', 'RotateCw', 'Повернуть') +
            B('copy', 'Copy', 'Дублировать') +
            B('del', 'Trash2', 'Удалить'),
        ) +
        fields(
          F('w', 'Ширина, м') +
            F('d', 'Глубина, м') +
            F('h', 'Высота, м') +
            F('r', 'Угол, °') +
            F('x', 'X, м') +
            F('y', 'Y, м') +
            F('z', 'От пола, м') +
            field('price', 'Цена, ₽', o.price || 0),
        ) +
        (o.url ? product(o) : '');
    if (o.color) s += field('color', 'Цвет', o.color, 'color');
    if (!o.w)
      s += B('del', 'Trash2', 'Удалить', o.p ? 'Удалить пол' : 'Удалить');
  }
  if (
    ['build', 'doors', 'floors'].includes(panel) ||
    (panel === 'properties' && (o?.a || (o && host(o))))
  )
    s += B('planTools', 'Layers', 'Обмеры', 'Обмеры и проверка');
  aside.innerHTML =
    row('<h2>' + esc(title) + '</h2>' + B('close', 'X', 'Закрыть', '', 'end')) +
    s;
}
const palette = ['#dbb388', '#a97d5c', '#ecdfc8', '#aca79e', '#e3c39e'];
const patterns = ['oak', 'boards', 'boards', 'cement', 'boards'];
function finishes() {
  return (
    '<div class="finishes">' +
    ['Дуб · ёлочка', 'Орех', 'Ясень', 'Бетон', 'Дуб · доска']
      .map((n, i) =>
        btn(
          'mat' + i,
          '',
          n,
          '<span style="background-color:' +
            palette[i] +
            ';background-image:url(assets/' +
            (i === 3 ? 'stucco' : patterns[i]) +
            '.webp)"></span>' +
            n,
        ),
      )
      .join('') +
    '</div>'
  );
}
function draw() {
  let w = plan.clientWidth,
    h = plan.clientHeight;
  if (!w || !h) return;
  let b = bounds(f);
  scale =
    zoom *
    Math.min(
      w / (b.w + (w < 840 ? 1.3 : 3.3)),
      h / (b.d + (w < 840 ? 5 : 2.7)),
    );
  let u = 1 / scale,
    X = cx - (w * u) / 2,
    Y = cy - (h * u) / 2;
  plan.setAttribute('viewBox', [X, Y, w * u, h * u].join(' '));
  let txt = (x, y, t, c = '#494b50') =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-size="' +
    13 * u +
    '" text-anchor="middle" fill="' +
    c +
    '" paint-order="stroke" stroke="#fafafa" stroke-width="' +
    3 * u +
    '">' +
    esc(t) +
    '</text>';
  let line = (a, b, c, width) =>
    '<path d="M' +
    a +
    'L' +
    b +
    '" fill="none" stroke="' +
    c +
    '" stroke-width="' +
    width +
    '"/>';
  let group = (o, x, y, r, s) =>
    '<g data-id="' +
    o.id +
    '" transform="translate(' +
    x +
    ' ' +
    y +
    ') rotate(' +
    r +
    ')">' +
    s +
    '</g>';
  let color = (o) => (o.id === sel ? '#355bef' : '#38393a'),
    rect = (x, y, w, h, fill, c = 'none') =>
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx=".024" fill="' +
      fill +
      '" stroke="' +
      c +
      '" stroke-width="' +
      1.3 * u +
      '"/>';
  let dot = (p) =>
    '<circle cx="' +
    p[0] +
    '" cy="' +
    p[1] +
    '" r="' +
    6 * u +
    '" fill="white" stroke="#355bef" stroke-width="' +
    2 * u +
    '"/>';
  let labels = '';
  let s =
    '<defs><pattern id="grid" patternUnits="userSpaceOnUse" width=".5" height=".5"><path d="M0 .5V0H.5" stroke="#ced0d1" stroke-width="' +
    1.5 * u +
    '" fill="none"/></pattern></defs>' +
    rect(X, Y, w * u, h * u, 'url(#grid)');
  for (let r of f.rooms) {
    let [x, y] = [0, 1].map(
      (i) => r.p.reduce((s, p) => s + p[i], 0) / r.p.length,
    );
    s += group(
      r,
      0,
      0,
      0,
      '<polygon points="' +
        r.p.join(' ') +
        '" fill="' +
        (r.id === sel ? '#dce4ff' : '#fffdf9') +
        '"/>',
    );
    labels +=
      '<g pointer-events="none">' +
      txt(x, y, r.name) +
      txt(x, y + 17 * u, fmt(area(r.p)) + ' м²') +
      '</g>';
  }
  for (let o of [...f.items].sort(
    (a, b) => (b.k === 'rug') - (a.k === 'rug'),
  )) {
    let { w, d, k } = o,
      c = color(o),
      t = rect(-w / 2, -d / 2, w, d, o.color + '88', c);
    if (['round', 'plant', 'lamp'].includes(k))
      t =
        '<ellipse rx="' +
        w / 2 +
        '" ry="' +
        d / 2 +
        '" fill="' +
        o.color +
        '" stroke="' +
        c +
        '" stroke-width="' +
        u +
        '"/>';
    if (k === 'bed' || k === 'sofa')
      for (let a of [-1, 1])
        t += rect(
          a * w * 0.24 - w * 0.19,
          -d * 0.42,
          w * 0.38,
          d * 0.22,
          '#fff',
          c,
        );
    s += group(o, o.x, o.y, o.r, t);
  }
  for (let o of f.walls) {
    let { a, b, t } = o,
      l = dist(a, b),
      r = (angle(a, b) * 180) / Math.PI,
      c = color(o);
    let str =
      rect(-t / 2, -t / 2, l + t, t, c) +
      rect(0, -Math.max(t / 2, 9 * u), l, Math.max(t, 18 * u), 'transparent');
    for (let j of o.holes) {
      let x = l * j.t - j.width / 2,
        d = j.width;
      str += group(
        j,
        x,
        0,
        0,
        rect(
          0,
          -t / 2 - 0.01,
          d,
          t + 0.02,
          j.id === sel ? '#91baff' : 'white',
        ) +
          (j.k === 'Окно'
            ? rect(0, -t * 0.25, d, t * 0.5, '#c7e4f9', color(j))
            : j.k === 'Дверь'
              ? '<path d="M0 0V' +
                d +
                'A' +
                d +
                ' ' +
                d +
                ' 0 0 0 ' +
                d +
                ' 0" fill="none" stroke="' +
                color(j) +
                '" stroke-width="' +
                1.3 * u +
                '"/>'
              : ''),
      );
    }
    if (l > 44 * u)
      str +=
        '<g pointer-events="none" transform="translate(' +
        l / 2 +
        ' ' +
        (-t / 2 - 13 * u) +
        ') rotate(' +
        (Math.abs(r) > 90 ? 180 : 0) +
        ')">' +
        line([-l / 2, 0], [l / 2, 0], '#898b8b', u) +
        txt(0, 4 * u, fmt(l)) +
        '</g>';
    s += group(o, ...a, r, str);
  }
  if (obj()?.a)
    s += ['a', 'b']
      .map((k) => '<g data-handle="' + k + '">' + dot(obj()[k]) + '</g>')
      .join('');
  if (draft.length) {
    let p = [...draft];
    if (cursor) p.push(cursor);
    if (tool === 'rect' && cursor) {
      let [[x, y], [a, b]] = p;
      p = [
        [x, y],
        [a, y],
        [a, b],
        [x, b],
        [x, y],
      ];
    }
    s +=
      '<g pointer-events="none"><polyline fill="none" points="' +
      p.join(' ') +
      '" stroke="#355bef" stroke-width="' +
      3 * u +
      '"/>' +
      draft.map(dot).join('') +
      (cursor
        ? txt(
            cursor[0],
            cursor[1] - 15 * u,
            fmt(dist(draft.at(-1), cursor)) + ' м',
          )
        : '') +
      '</g>';
  }
  if (f.trace && f.cloud?.length)
    s +=
      '<path pointer-events="none" fill="none" stroke="#2863cf" opacity=".65" stroke-width="' +
      Math.max(0.018, u * 1.6) +
      '" d="' +
      f.cloud.map(([x, y]) => 'M' + x + ',' + y + 'h.022').join('') +
      '"/>';
  plan.innerHTML = s + labels;
}
function coords(e) {
  let r = plan.getBoundingClientRect();
  return [
    cx + (e.clientX - r.left - r.width / 2) / scale,
    cy + (e.clientY - r.top - r.height / 2) / scale,
  ];
}
function snapped(p, skip) {
  if (!snap) return p;
  let a = f.walls
    .filter((w) => w !== skip)
    .flatMap((w) => [w.a, w.b])
    .concat(draft);
  return (
    a.find((v) => dist(v, p) < 9 / scale) ||
    p.map((x) => Math.round(x * 10) / 10)
  );
}
function vertex(old, p) {
  if (!validMove(f, old, p))
    return toast('Проверьте длину стен и расположение проёмов');
  for (let w of f.walls)
    for (let k of ['a', 'b']) if (dist(old, w[k]) < 0.001) w[k] = p;
  for (let r of f.rooms) r.p = r.p.map((a) => (dist(a, old) < 0.001 ? p : a));
}
function select(key) {
  sel = key || '';
  panel = sel ? 'properties' : '';
  render();
}
const touches = new Map();
let pinch;
plan.onpointerdown = (e) => {
  plan.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && ['select', 'pan'].includes(tool)) {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) {
      if (drag?.moved && (drag.o || drag.k)) {
        remember(drag.old);
        save();
      }
      drag = null;
      pinch = { zoom, d: dist(...touches.values()) };
      return;
    }
  }
  let p = coords(e),
    key = e.target.closest('[data-id]')?.dataset.id,
    k = e.target.closest('[data-handle]')?.dataset.handle;
  if (k) key = sel;
  let o = f.items.find((v) => v.id === key);
  if (tool === 'pan' || tool === 'select') {
    drag = {
      p,
      key,
      k,
      o,
      x: e.clientX,
      y: e.clientY,
      cx,
      cy,
      old: clone(P),
      orig: o && [o.x, o.y],
    };
    return;
  }
  let a = snapped(p);
  if (['Дверь', 'Окно', 'Проём'].includes(tool)) {
    let n = nearest(f, p);
    if (!n || n.d > 18 / scale) return toast('Выберите стену');
    let d = tool === 'Окно' ? 1.5 : 0.9,
      l = dist(n.w.a, n.w.b),
      t = Math.max(d / 2 / l, Math.min(1 - d / 2 / l, n.t));
    if (
      d > l ||
      n.w.holes.some((o) => Math.abs(o.t - t) * l < (o.width + d) / 2)
    )
      return toast('Недостаточно места для проёма');
    commit(() => {
      let o = hole(n.w, tool, t);
      clear();
      sel = o.id;
      panel = 'properties';
    });
    return;
  }
  if (!draft.length) {
    draft = [a];
    cursor = null;
    draw();
    return;
  }
  let v = draft[0];
  if (tool === 'measure') {
    toast('Расстояние ' + fmt(dist(v, a)) + ' м');
    draft = [];
    draw();
    return;
  }
  if (tool === 'room' && dist(v, p) > 13 / scale && dist(v, a) > 0.001) {
    if (dist(draft.at(-1), a) > 0.01) draft.push(a);
    draw();
    return;
  }
  if (tool === 'room' && draft.length < 3)
    return toast('Отметьте минимум три угла');
  if (tool === 'wall' && dist(v, a) < 0.05) return;
  let pts = tool === 'rect' ? [v, [a[0], v[1]], a, [v[0], a[1]]] : draft;
  if (tool !== 'wall' && area(pts) < 0.04)
    return toast('Слишком малая площадь');
  commit(() => {
    if (tool === 'wall') {
      let o = wall(v, a, 0.1);
      f.walls.push(o);
      sel = o.id;
      draft = [a];
      cursor = null;
    } else {
      room(f, pts);
      clear();
    }
  });
};
plan.onpointermove = (e) => {
  if (touches.has(e.pointerId))
    touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && touches.size === 2) {
    setZoom(
      Math.min(
        7,
        Math.max(
          0.18,
          (pinch.zoom * dist(...touches.values())) / Math.max(1, pinch.d),
        ),
      ),
    );
    draw();
    return;
  }
  if (!drag) {
    if (draft.length) {
      cursor = snapped(coords(e));
      draw();
    }
    return;
  }
  let { x, y, o, k, orig } = drag,
    dx = e.clientX - x,
    dy = e.clientY - y;
  if (Math.hypot(dx, dy) < 4 && !drag.moved) return;
  drag.moved = true;
  if (tool === 'select' && k) {
    let w = obj(),
      a = snapped(coords(e), w);
    if (dist(a, w[k === 'a' ? 'b' : 'a']) > 0.05) vertex(w[k], a);
  } else if (o && tool === 'select') {
    [o.x, o.y] = snapped([orig[0] + dx / scale, orig[1] + dy / scale]);
    sel = o.id;
  } else {
    cx = drag.cx - dx / scale;
    cy = drag.cy - dy / scale;
  }
  draw();
};
plan.onpointerup = plan.onpointercancel = (e) => {
  touches.delete(e.pointerId);
  if (touches.size < 2) pinch = null;
  if (!drag) return;
  let d = drag;
  drag = null;
  if (!d.moved && tool === 'select') select(d.k ? sel : d.key);
  else if (d.moved && tool === 'select' && (d.o || d.k)) {
    remember(d.old);
    save();
    ui();
  }
};
plan.onwheel = (e) => {
  e.preventDefault();
  setZoom(Math.min(7, Math.max(0.18, zoom * Math.exp(-e.deltaY * 0.001))));
  draw();
};
let move3;
view.addEventListener(
  'pointerdown',
  (e) => {
    if (mode === 'walk' || tool !== 'select' || e.button !== 0) return;
    let key = three.pick(e),
      o = f.items.find((v) => v.id === key),
      p = three.floorPoint(e);
    if (!p || !o || o.k === 'rug') return;
    move3 = { key, o, p, xy: [o.x, o.y], old: clone(P), pointer: e.pointerId };
    three.freeze(true);
    view.setPointerCapture(e.pointerId);
  },
  true,
);
function stopMove() {
  if (!move3) return;
  let d = move3;
  move3 = null;
  three.freeze(false);
  if (d.changed) {
    remember(d.old);
    save();
    panel = 'properties';
    render();
    start = null;
  }
}
view.onpointercancel = stopMove;
function toggle(o, key) {
  if (!o) return;
  remember();
  const flags = (o.mechanisms ??= {});
  flags[key] = !flags[key];
  save();
  ui();
  if (mode !== 'plan') three?.play(o.id, key, flags[key]);
}
let start, origin;
view.onpointerdown = (e) => {
  origin = start = [e.clientX, e.clientY];
};
view.onpointermove = (e) => {
  if (
    move3 &&
    e.pointerId === move3.pointer &&
    start &&
    dist(start, [e.clientX, e.clientY]) > 5
  ) {
    let p = three.floorPoint(e),
      d = move3;
    if (!p) return;
    let [x, y] = snapped(d.xy.map((v, i) => v + p[i] - d.p[i]));
    if (x !== d.o.x || y !== d.o.y) {
      d.o.x = x;
      d.o.y = y;
      d.changed = true;
      sel = d.key;
      if (!d.frame)
        d.frame = requestAnimationFrame(() => {
          d.frame = 0;
          if (move3 === d) {
            three.slide(d.o);
            three.freeze(true);
          }
        });
    }
    return;
  }
  if (start && mode === 'walk' && e.buttons) {
    three.look(e.clientX - start[0], e.clientY - start[1]);
    start = [e.clientX, e.clientY];
  }
};
view.onpointerup = (e) => {
  if (mode === 'walk' && start && dist(origin, [e.clientX, e.clientY]) < 5) {
    const hit = three.part(e);
    if (hit)
      toggle(
        f.items.find((o) => o.id === hit[0]),
        hit[1],
      );
  }
  stopMove();
  if (
    start &&
    dist(start, [e.clientX, e.clientY]) < 4 &&
    mode !== 'walk' &&
    tool !== 'pan'
  )
    select(three.pick(e));
  start = null;
};
window.onresize = () => {
  if (mode === 'plan' && document.body.classList.contains('editing')) draw();
};
function download(name, data, type = 'text/plain') {
  let a = document.createElement('a');
  a.download = 'ARQ.' + name;
  a.href =
    type === 'url' ? data : URL.createObjectURL(new Blob([data], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function add(o, fromPortal = false) {
  let b = bounds(f);
  commit(() => {
    clear();
    let v = { ...item(o.k, b.x, b.y), ...o, id: id() };
    f.items.push(v);
    sel = v.id;
    if (!fromPortal || !matchMedia('(max-width: 700px)').matches)
      panel = 'properties';
  });
  toast('Добавлено. На плане предмет можно перетащить.');
}
function act(a) {
  if (a === 'planTools')
    return openPlans({ project: P, commit, clear, selected: obj(), toast });
  if (a === 'cinema' || a === 'restore') {
    document.body.classList.toggle('cinema', a === 'cinema');
    return;
  }

  if (a === 'home') {
    clear();
    $('#toast').hidden = true;
    document.body.classList.remove('cinema');
    goHome();
    return;
  }

  let o = obj();
  if (a === 'variants')
    return openBudget({
      project: P,
      feed,
      commit,
      close: () => {
        clear();
        ui();
      },
    });
  if (a.startsWith('joint-')) return toggle(o, a.slice(6));
  if (['3d', 'plan', 'walk', 'render', 'section'].includes(a))
    return change(mode === a && ['render', 'section'].includes(a) ? '3d' : a);
  if (a === 'undo' || a === 'redo') return history(a === 'undo');
  if (a === 'new')
    return open({ id: id(), name: 'Новый проект', floors: [floor()], i: 0 });
  if (a === 'demo') return open(sample(), '3d');
  if (a.startsWith('open')) return open(db[+a.slice(4)]);
  if (a === 'fit') return render(true);
  if (a === 'light') {
    light = !light;
    return render();
  }
  if (a === 'trace') {
    f.trace = !f.trace;
    save();
    return render();
  }
  if (a === 'snap') {
    snap = !snap;
    return ui();
  }
  if (
    [
      'select',
      'pan',
      'wall',
      'room',
      'rect',
      'measure',
      'Дверь',
      'Окно',
      'Проём',
    ].includes(a)
  ) {
    clear();
    tool = a;
    let reset = !['select', 'pan'].includes(a) && mode !== 'plan';
    if (reset) mode = 'plan';
    three?.pan(a === 'pan');
    return render(reset);
  }
  if (a === 'plus' || a === 'minus') {
    let z = Math.max(0.18, Math.min(7, zoom * (a === 'plus' ? 1.2 : 1 / 1.2)));
    if (mode === 'plan') {
      setZoom(z);
      draw();
    } else three.zoom(z);
    return;
  }
  if (a === 'exact') {
    let w = +$('[data-key=W]').value,
      d = +$('[data-key=D]').value,
      x = f.walls.length
        ? Math.max(...f.walls.flatMap((w) => [w.a[0], w.b[0]]))
        : 0;
    if (!(w >= 0.3 && w <= 100 && d >= 0.3 && d <= 100))
      return toast('Допустимо от 0,3 до 100 м');
    commit(() => {
      mode = 'plan';
      clear();
      room(f, [
        [x, 0],
        [x + w, 0],
        [x + w, d],
        [x, d],
      ]);
    }, true);
    return;
  }
  if (a.startsWith('add-')) return add({ k: a.slice(4) });
  if (a.startsWith('buy'))
    return add(
      [...feed, ...goods.filter((o) => !feed.some((a) => a.url === o.url))][
        +a.slice(3)
      ],
    );
  if (a.startsWith('edit')) return select(a.slice(4));
  if (/^mat[0-4]$/.test(a)) {
    const index = Number(a.slice(3));
    return commit(() => {
      for (const r of o?.p ? [o] : f.rooms) {
        r.color = palette[index];
        r.finish = patterns[index];
      }
    });
  }
  if (a.startsWith('level')) {
    P.i = +a.slice(5);
    f = P.floors[P.i];
    clear();
    save();
    return render(true);
  }
  if (a === 'extra' || a === 'repeat')
    return commit(() => {
      P.i = P.floors.push(a === 'extra' ? floor() : clone(f)) - 1;
      clear();
      mode = 'plan';
    }, true);
  if (a === 'cut' && o)
    return commit(() => {
      o.half = false;
      o.cut = !o.cut;
    });
  if (a === 'rotate' && o?.w) return commit(() => (o.r = (o.r + 45) % 360));
  if (a === 'copy' && o?.w)
    return add({ ...clone(o), x: o.x + 0.3, y: o.y + 0.3 });
  if (a === 'del' && o)
    return commit(() => {
      for (let k of ['walls', 'rooms', 'items'])
        f[k] = f[k].filter((v) => v !== o);
      for (let w of f.walls) w.holes = w.holes.filter((v) => v !== o);
      clear();
    });
  if (a === 'json')
    return download('arq', JSON.stringify(P), 'application/json');
  if (a === 'csv')
    return download(
      'csv',
      '\ufeffНазвание;Артикул;Количество;Цена;Сумма;Ссылка\n' +
        sums()
          .map((o) =>
            [o.name, o.sku, o.n, o.price, o.price ? o.n * o.price : '', o.url]
              .map(
                (v) =>
                  '"' +
                  String(v ?? '')
                    .replace(/^[=+@-]/, "'$&")
                    .replaceAll('"', '""') +
                  '"',
              )
              .join(';'),
          )
          .join('\n'),
    );
  if (a === 'svg') {
    change('plan');
    const svg = plan.cloneNode(true),
      meta = document.createElementNS('http://www.w3.org/2000/svg', 'metadata');
    meta.setAttribute('id', 'arq-plan');
    meta.textContent = JSON.stringify({
      ...P,
      floors: [{ ...f, cloud: undefined, trace: false }],
      i: 0,
    });
    svg.prepend(meta);
    return download('svg', svg.outerHTML, 'image/svg+xml');
  }
  if (a === 'png') return download('png', three.photo(), 'url');
  if (a === 'load' || a === 'feed') {
    file.value = '';
    file.dataset.kind = a;
    file.click();
    return;
  }
  if (a.startsWith('go'))
    return three.move(
      ...[
        [0, -0.32],
        [-0.32, 0],
        [0, 0.32],
        [0.32, 0],
      ][+a.slice(2)],
    );
  let current = panel;
  clear();
  three?.pan(false);
  panel = a === 'close' || current === a ? '' : a;
  render();
}
$('footer').onchange = (e) => {
  if (e.target.id === 'jump') {
    three.visit(Number(e.target.value));
    e.target.selectedIndex = 0;
    e.target.blur();
  }
};
// Keep the controls available for a single step and for continuous walking.
let held;
const endHold = () => {
  if (held) cancelAnimationFrame(held.frame);
  held = null;
};
window.addEventListener('blur', endHold);
$('footer').onpointerdown = (e) => {
  const button = e.target.closest('.walk button');
  if (!button) return;
  endHold();
  button.setPointerCapture(e.pointerId);
  const state = (held = { last: performance.now() + 165 });
  button.onlostpointercapture = endHold;
  button.onpointerup = button.onpointercancel = endHold;
  button.dataset.moved = '';
  const [dx, dz] = [
    [0, -1],
    [-1, 0],
    [0, 1],
    [1, 0],
  ][Number(button.dataset.a.slice(2))];
  function step(now) {
    if (held !== state || !button.isConnected || mode !== 'walk') return;
    if (now > state.last) {
      const meters = Math.min(0.09, (now - state.last) / 1000) * 1.62;
      three.move(dx * meters, dz * meters);
      state.last = now;
      button.dataset.moved = '1';
    }
    state.frame = requestAnimationFrame(step);
  }
  state.frame = requestAnimationFrame(step);
};
document.onclick = (e) => {
  const step = e.target.closest('.walk button');
  if (step?.dataset.moved && e.detail) {
    step.dataset.moved = '';
    return;
  }

  if (!document.body.classList.contains('editing')) return;
  let b = e.target.closest('[data-a]');
  if (b) act(b.dataset.a);
};
window.onkeydown = (e) => {
  if (!document.body.classList.contains('editing')) return;
  if (e.target.matches('input,select')) return;
  if (e.code === 'Escape' && document.body.classList.contains('cinema'))
    return act('restore');
  let a = { Escape: 'select', Delete: 'del', Backspace: 'del', KeyR: 'rotate' }[
    e.code
  ];
  if (e.ctrlKey || e.metaKey)
    a =
      e.code === 'KeyZ'
        ? e.shiftKey
          ? 'redo'
          : 'undo'
        : e.code === 'KeyY'
          ? 'redo'
          : e.code === 'KeyD'
            ? 'copy'
            : null;
  if (mode === 'walk')
    a = {
      KeyW: 'go0',
      KeyA: 'go1',
      KeyS: 'go2',
      KeyD: 'go3',
      ArrowUp: 'go0',
      ArrowDown: 'go2',
      ArrowLeft: 'go1',
      ArrowRight: 'go3',
      Escape: '3d',
    }[e.code];
  if (a) {
    e.preventDefault();
    act(a);
  }
};
aside.onchange = (e) => {
  let k = e.target.dataset.key,
    v = e.target.value,
    o = obj();
  if (!k || ['W', 'D', 'factor'].includes(k)) return;
  if (e.target.type === 'number') {
    if (
      !v ||
      !Number.isFinite(+v) ||
      Math.abs(v) > (k === 'price' ? 1e9 : 1000) ||
      (['w', 'h', 'd', 'len', 'width', 't'].includes(k) && +v < 0.01) ||
      (k === 'height' && (+v < 1 || +v > 12)) ||
      (['s', 'price', 'z'].includes(k) && +v < 0)
    ) {
      toast('Проверьте значение');
      return show();
    }
    v = +v;
  } else if (!v.trim()) return show();
  if (
    k === 'height' &&
    f.walls.some((w) => w.holes.some((q) => q.s + q.h > v))
  ) {
    toast('Сначала уменьшите высоту проёмов');
    return show();
  }
  if (o && host(o)) {
    let w = host(o),
      l = dist(w.a, w.b),
      a = k === 'offset' ? v : o.t * l,
      d = k === 'width' ? v : o.width;
    if (
      a < d / 2 ||
      a > l - d / 2 ||
      w.holes.some(
        (h) => h !== o && Math.abs(h.t * l - a) < (h.width + d) / 2,
      ) ||
      (k === 'h' ? v : o.h) + (k === 's' ? v : o.s) > f.h
    ) {
      toast('Проём выходит за границы');
      return show();
    }
  }
  commit(() => {
    if (k === 'project') P.name = v;
    else if (k === 'height') f.h = v;
    else if (k === 'walls') f.walls.forEach((w) => (w.color = v));
    else if (k === 'offset') o.t = v / dist(host(o).a, host(o).b);
    else if (k === 'len') vertex(o.b, mix(o.a, o.b, v / dist(o.a, o.b)));
    else if (/^[ab][xy]$|^p[xy]/.test(k)) {
      let old = k[0] === 'p' ? o.p[+k.slice(2)] : o[k[0]],
        p = [...old];
      p[k[1] === 'x' ? 0 : 1] = v;
      if (
        f.walls.some(
          (w) =>
            (dist(w.a, old) < 0.001 && dist(w.b, p) < 0.01) ||
            (dist(w.b, old) < 0.001 && dist(w.a, p) < 0.01),
        )
      )
        return toast('Стена слишком короткая');
      vertex(old, p);
    } else o[k] = v;
  });
};
file.onchange = async () => {
  if (!file.files.length) return;
  try {
    let files = [...file.files];
    if (files.reduce((s, f) => s + f.size, 0) > 40e6)
      throw Error('Размер превышает 40 МБ');
    toast('Разбор файла…');
    let { read, offers } = await import('./reader.js?v=9');
    if (file.dataset.kind === 'feed') {
      let rows = offers(await files[0].text());

      feed = rows;
      commit(() => {
        for (let f of P.floors)
          for (let o of f.items) {
            let found = feed.find((v) => v.url === o.url);
            if (found) {
              o.price = found.price;
              o.date = found.date;
              o.stock = found.stock;
              o.unavailable = found.unavailable;
            }
          }
      });
      toast('Товаров в фиде с размерами: ' + rows.length);
      return;
    }
    let { project, message } = await read(
      files,
      $('#axis').value,
      +$('[data-key=factor]').value,
    );
    open(project);
    toast(message + ' · Проверка размеров в разделе «Этажи → Обмеры»');
  } catch (e) {
    console.error(e);
    toast('Ошибка импорта. ' + e.message.slice(0, 120));
  }
};

export { room };
export function enter(project, action, product, home, account, persist) {
  profile = account;
  persistChanges = persist;
  db = account.projects;
  feed = account.feed;
  goHome = home;
  if (action === 'import') {
    P = project;
    f = P.floors[P.i];
    past = [];
    future = [];
    change('plan');
    act('import');
    return;
  }
  open(project, action === 'build' ? 'plan' : '3d');
  if (action === 'build') act('build');
  if (product) add(product, true);
}

export { inspectModel } from './scene';
