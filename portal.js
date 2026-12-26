import { controls, updateButton } from './objects/collection';
function preference(name) {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}
import { unlock, account, persist, logout } from './vault';
import { sample, item, floor, id, area, library, goods } from './model';
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Plus,
  ScanLine,
  Box,
  LayoutGrid,
  Layers,
  Heart,
  LogOut,
  ChevronRight,
  Eye,
  EyeOff,
  Folder,
  Armchair,
  House,
  Download,
  Trash2,
  Check,
  Search,
  X,
  UserRound,
} from 'lucide';
const root = document.querySelector('#portal'),
  esc = (v) =>
    String(v)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('"', '&quot;');
const ico = (n, s = 20) =>
  '<svg width="' +
  s +
  '" height="' +
  s +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
  n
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
  '</svg>';
const logo = '<span class="logo">A<i>/</i>RQ</span>',
  images = ['villa.webp', 'salon.webp', 'linen.jpg'],
  themes = ['Casa Nera', 'Luce', 'Forma'];
let slide = 0,
  screen = 'home',
  register = preference('arq.hasProfile') !== '1',
  studio,
  group = 0,
  query = '',
  maxWidth = '';
function refine() {
  const words = (v) => v.toLowerCase().replaceAll('ё', 'е').trim();
  const terms = words(query).split(/\s+/);
  let count = 0;
  for (const el of root.querySelectorAll('.product')) {
    el.hidden =
      (maxWidth !== '' && +el.dataset.width > Number(maxWidth)) ||
      !terms.every((t) => words(el.dataset.match).includes(t));
    if (!el.hidden) count++;
  }
  root.querySelector('.noResults').hidden = count > 0;
  root.querySelector('.matches').textContent = 'Найдено · ' + count;
}
function bindSearch() {
  const input = root.querySelector('#productQuery'),
    width = root.querySelector('#maxWidth');
  if (!input) return;
  input.value = query;
  width.value = maxWidth;
  input.oninput = width.oninput = () => {
    query = input.value;
    maxWidth = width.value;
    refine();
  };
  root.querySelector('.resetFind').onclick = () => {
    input.value = width.value = '';
    input.oninput();
    input.focus();
  };
  refine();
}
const tones = [
  ['Исходный', ''],
  ['Лён', '#eee3cf'],
  ['Шалфей', '#84907c'],
  ['Терракота', '#b16445'],
  ['Какао', '#735443'],
  ['Графит', '#41444a'],
];

const button = (a, html, cls = '', title = '') =>
  '<button type="button" class="' +
  cls +
  '" data-do="' +
  a +
  '" ' +
  (title ? 'aria-label="' + title + '"' : '') +
  '>' +
  html +
  '</button>';
function auth() {
  root.innerHTML = `<div class="auth">
 <div class="signin"><form id="credentials">
 <h1>${register ? 'Создать <em>аккаунт</em>' : 'С <em>возвращением</em>'}</h1>
 <p>${register ? 'Уже есть аккаунт?' : 'Впервые в ARQ?'} ${button('switch', register ? 'Войти' : 'Зарегистрироваться', 'inline')}</p>
 ${register ? '<label>Имя<input name="first" autocomplete="given-name" required maxlength="36" placeholder="Как к вам обращаться"></label>' : ''}
 <label>Электронная почта<input type="email" name="email" required maxlength="140" autocomplete="email" placeholder="name@example.com"></label>
 <label>Пароль<input name="password" type="password" required autocomplete="${register ? 'new' : 'current'}-password" minlength="8" maxlength="160" placeholder="Минимум 8 символов">${button('eye', ico(Eye), 'eye', 'Показать пароль')}</label>
 <div role="alert"></div><button class="solid">${register ? 'Зарегистрироваться' : 'Войти'} ${ico(ArrowRight)}</button>
 <p class="note">Профиль и проекты доступны только в этом браузере. Данные зашифрованы. Сбросить пароль по почте нельзя.</p>
 </form></div>
 <div class="photo"><div class="cover"></div><div class="mast">${logo}<small>СТУДИЯ ИНТЕРЬЕРА</small></div>
 <div class="caption"><div aria-live="polite"><h2></h2><small></small></div>
 ${button('prev', ico(ArrowLeft), 'circle', 'Предыдущее фото')}${button('next', ico(ArrowRight), 'circle', 'Следующее фото')}</div></div></div>`;
  const panel = root.querySelector('.photo');
  let start;
  panel.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
    start = e;
    panel.setPointerCapture(e.pointerId);
  };
  panel.onpointercancel = () => {
    start = null;
  };
  panel.onpointerup = (e) => {
    if (start?.pointerId !== e.pointerId) return;
    const dx = start.clientX - e.clientX,
      dy = start.clientY - e.clientY;
    start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3)
      panel.turn(Math.sign(dx));
  };
  gallery(panel);
  root.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    let form = e.target,
      fields = new FormData(form),
      error = form.querySelector('[role=alert]');
    if (register && !fields.get('first').trim()) {
      error.textContent = 'Укажите имя';
      return;
    }
    const submit = form.querySelector('.solid'),
      original = submit.innerHTML;
    const pass = form.querySelector('[name=password]');
    pass.type = 'password';
    const eye = form.querySelector('[data-do=eye]');
    eye.innerHTML = ico(Eye);
    eye.setAttribute('aria-label', 'Показать пароль');
    error.textContent = '';
    submit.textContent = register ? 'Создаём профиль…' : 'Входим…';
    form.querySelectorAll('button,input').forEach((b) => (b.disabled = true));
    try {
      await unlock(
        fields.get('first')?.trim(),
        fields.get('email'),
        fields.get('password'),
        register,
      );
      try {
        localStorage.setItem('arq.hasProfile', '1');
      } catch {
        /* Optional hint only. */
      }
      dashboard();
    } catch (err) {
      error.textContent = err.message;
      submit.innerHTML = original;
      form
        .querySelectorAll('button,input')
        .forEach((b) => (b.disabled = false));
    }
  };
}
function gallery(panel) {
  const cover = panel.querySelector('.cover'),
    caption = panel.querySelector('.caption > div');
  const frames = images.map((src, i) => {
    const image = new Image();
    image.alt = '';
    image.draggable = false;
    image.fetchPriority = i === slide ? 'high' : 'low';
    image.src = 'assets/' + src;
    return image;
  });
  function label() {
    caption.querySelector('h2').textContent = themes[slide];
    caption.querySelector('small').textContent =
      '0' +
      (slide + 1) +
      '   /   03      —      ' +
      ['ЗАГОРОДНЫЙ ДОМ', 'ГОСТИНАЯ', 'ГОРОДСКАЯ КВАРТИРА'][slide];
  }
  cover.append(frames[slide]);
  label();
  let busy = false,
    requested = slide;
  panel.turn = async (direction) => {
    requested = (requested + direction + frames.length) % frames.length;
    if (busy) return;
    busy = true;
    try {
      while (panel.isConnected && requested !== slide) {
        const next = requested,
          image = frames[next];
        try {
          await image.decode();
        } catch {
          if (requested !== next) continue;
          requested = slide;
          return;
        }
        if (!panel.isConnected) return;
        if (requested !== next) continue;
        const sign = (slide + 1) % frames.length === next ? 1 : -1;
        cover.append(image);
        if (
          !matchMedia('(prefers-reduced-motion: reduce)').matches &&
          image.animate
        ) {
          const timing = { duration: 460, easing: 'cubic-bezier(.45,0,.2,1)' };
          const move = (img, a, b) =>
            img.animate(
              [
                { transform: 'translateX(' + a + '%)' },
                { transform: 'translateX(' + b + '%)' },
              ],
              timing,
            );
          move(frames[slide], 0, -sign * 24);
          const reveal = move(image, sign * 100, 0);
          await caption.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 165,
          }).finished;
          if (!panel.isConnected) return;
          slide = next;
          label();
          caption.animate(
            [
              { opacity: 0, transform: 'translateY(5px)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 265, easing: 'ease-out' },
          );
          await reveal.finished;
        } else {
          slide = next;
          label();
        }
        cover.replaceChildren(image);
      }
    } finally {
      busy = false;
    }
  };
}
function planPreview(p) {
  let f = p.floors[p.i],
    pts = f.walls.flatMap((w) => [w.a, w.b]);
  if (!pts.length) return ico(Layers, 45);
  let xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]),
    x = Math.min(...xs),
    y = Math.min(...ys),
    w = Math.max(...xs) - x,
    d = Math.max(...ys) - y,
    u = Math.max(w, d, 1) * 0.14;
  return `<svg width="100%" height="100%" viewBox="${[x - u, y - u, w + 2 * u, d + 2 * u].join(' ')}">${f.rooms.map((r) => '<polygon points="' + r.p.join(' ') + '" fill="#fffdf8"/>').join('')}${f.items.map((o) => '<rect transform="translate(' + o.x + ' ' + o.y + ') rotate(' + o.r + ')" x="' + -o.w / 2 + '" y="' + -o.d / 2 + '" width="' + o.w + '" height="' + o.d + '" fill="' + o.color + '" opacity=".65" rx=".06"/>').join('')}${f.walls.map((o) => '<path d="M' + o.a + 'L' + o.b + '" stroke="#433f36" stroke-linecap="square" stroke-width="' + o.t + '"/>').join('')}</svg>`;
}
const pages = [
  ['home', 'Главная', House],
  ['projects', 'Проекты', Folder],
  ['catalog', 'Каталог', Armchair],
  ['favorites', 'Избранное', Heart],
];
function dashboard(page = 'home') {
  if (page !== screen) {
    query = maxWidth = '';
    group = 0;
  }
  screen = page;
  document.body.classList.remove('editing');
  const a = account,
    list = a.projects,
    home = page === 'home',
    title = pages.find((v) => v[0] === page)?.[1] || 'Мой профиль';
  let content = '';
  if (home || page === 'projects') {
    let actions =
      button('new', ico(Plus) + 'Новый проект', 'solid') +
      button('upload', ico(ScanLine) + 'Импорт скана', 'glass');
    if (home)
      content = `<div class="hero"><small>ЛИЧНАЯ СТУДИЯ</small><h1>Привет, <em>${esc(a.name)}</em></h1><div class="actions">${actions}</div></div>`;
    content +=
      `<div class="heading"><h2>${home ? (list.length ? 'Недавние проекты' : 'Проекты <em>студии</em>') : 'Мои проекты'}</h2>${home ? button('projects', 'Все проекты ' + ico(ArrowUpRight, 17), 'inline') : '<div class="actions">' + actions + '</div>'}</div><div class="cards">` +
      list
        .slice(0, home ? 3 : undefined)
        .map((p, i) =>
          button(
            'open:' + i,
            '<div class="preview">' +
              planPreview(p) +
              '</div><b>' +
              esc(p.name) +
              '</b><small>' +
              p.floors
                .reduce(
                  (v, f) => v + f.rooms.reduce((n, r) => n + area(r.p), 0),
                  0,
                )
                .toFixed(1) +
              ' м² · ' +
              p.floors.length +
              ' эт.</small>',
            'card',
          ),
        )
        .join('') +
      (!list.length || !home
        ? button(
            'demo',
            '<div class="preview demo"></div><b>Квартира на Неве ' +
              ico(ArrowUpRight, 17) +
              '</b><small>Пример · 56,4 м²</small>',
            'card',
          ) +
          button(
            'studio',
            '<div class="preview studio"></div><b>Светлая студия ' +
              ico(ArrowUpRight, 17) +
              '</b><small>Пример · 34,2 м²</small>',
            'card',
          ) +
          button('new', ico(Plus, 29) + 'Создать проект', 'empty')
        : '') +
      '</div>';
  } else if (page === 'profile') {
    content =
      '<h1>Мой профиль</h1><div class="profile"><h2>' +
      esc(a.name) +
      '</h2><p>' +
      esc(a.email) +
      '</p><p>Проектов в браузере — ' +
      list.length +
      '. Перед очисткой данных экспортируйте проекты из редактора.</p>' +
      button('logout', ico(LogOut) + 'Выйти', 'solid') +
      '</div>';
  } else {
    let all = Object.entries(library)
      .map(([k, [name, w, d, h, color]]) => ({ name, w, d, h, k, color }))
      .concat(goods);
    // Preserve old numeric favourites when inserting new models before shop products.
    const favoriteId = (o, i) =>
      o.sku ? 21 + goods.indexOf(o) : i < 21 ? i : o.k;
    let filtered = all
      .map((o, i) => ({ ...o, i, favorite: favoriteId(o, i) }))
      .filter((o) =>
        page === 'favorites'
          ? a.favorites.includes(o.favorite)
          : group === 0 || (group === 1 && !o.sku) || (group === 2 && o.sku),
      );
    content =
      '<h1>' +
      title +
      '</h1>' +
      (page === 'catalog'
        ? '<div class="findBar"><div class="filters">' +
          ['Все', 'Модели ARQ', 'Магазины']
            .map((t, i) =>
              button('filter:' + i, t, i === group ? 'chosen' : ''),
            )
            .join('') +
          '</div><div class="queryBox">' +
          ico(Search, 18) +
          '<input type="search" id="productQuery" aria-label="Поиск по каталогу" placeholder="Поиск" title="Название, магазин или артикул"></div><div class="sizeBox"><span>Ширина до</span><input id="maxWidth" aria-label="Максимальная ширина в сантиметрах" type="number" min="0" inputmode="numeric" placeholder="∞"><span>см</span></div></div><div class="matchLine"><span class="matches" aria-live="polite"></span><button class="resetFind">Сбросить поиск</button></div><p class="noResults" hidden>Ничего не найдено. Измените запрос или увеличьте допустимую ширину.</p>'
        : '') +
      '<div class="cards goods">' +
      filtered
        .map(
          (o) =>
            '<div class="product" data-width="' +
            (o.w * 100).toFixed(3) +
            '" data-match="' +
            esc([o.name, o.store, o.sku].join(' ')) +
            '">' +
            button(
              'pick:' + o.i,
              '<div class="preview"><img data-kind="' +
                o.k +
                '" loading="lazy" src="' +
                (o.sku ? esc(o.img) : 'assets/' + o.k + '.webp?v=9') +
                '" alt="' +
                esc(o.name) +
                '"></div><b>' +
                esc(o.name) +
                '</b><small>' +
                [o.w, o.d, o.h].map((v) => Math.round(v * 100)).join(' × ') +
                ' см' +
                (o.store
                  ? ' · ' +
                    esc(o.store) +
                    ' · ' +
                    o.price.toLocaleString('ru-RU') +
                    ' ₽'
                  : '') +
                '</small>',
              'card',
            ) +
            button(
              'like:' + o.favorite,
              ico(Heart, 18),
              'like ' + (a.favorites.includes(o.favorite) ? 'liked' : ''),
              'Избранное',
            ) +
            '</div>',
        )
        .join('') +
      '</div>' +
      (!filtered.length
        ? '<p>Нажмите на сердце рядом с предметом в каталоге, чтобы сохранить его здесь.</p>' +
          button('catalog', 'Открыть каталог', 'solid')
        : '');
  }
  if (page === 'projects' && preference('arq3') && !a.migrated)
    content +=
      '<div class="profile"><p>В этом браузере есть проекты из прежней версии ARQ. Исходные копии останутся в прежнем хранилище без пароля.</p>' +
      button('migrate', 'Скопировать в профиль', 'solid') +
      '</div>';
  root.innerHTML = `<div class="shell ${home ? 'front' : ''}"><div class="bar">${button('home', logo, 'brand')}<div class="links">${pages.map(([key, t, i]) => button(key, ico(i, 19) + t, screen === key ? 'current' : '')).join('')}</div>${button('profile', esc(a.name.slice(0, 1).toUpperCase()), 'avatar', 'Мой профиль')}</div><div class="inner">${content}</div></div><dialog></dialog>`;
  bindSearch();
  root.scrollTop = 0;
}
function dialog(title, html) {
  const d = root.querySelector('dialog');
  d.innerHTML =
    button('dismiss', ico(X), 'dismiss', 'Закрыть') +
    '<h2>' +
    title +
    '</h2>' +
    html;
  d.showModal();
}
let pending;
async function enter(p, action, product) {
  try {
    studio ??= await import('./studio.js?v=9');
  } catch {
    alert(
      'Не удалось загрузить редактор. Проверьте подключение и обновите страницу.',
    );
    return;
  }
  root.querySelector('dialog[open]')?.close();
  if (!document.body.classList.contains('editing'))
    history.pushState({ studio: true }, '', '#studio');
  document.body.classList.add('editing');
  root.innerHTML = '';
  studio.enter(
    p,
    action,
    product,
    () => {
      history.replaceState(null, '', location.pathname + location.search);
      dashboard();
    },
    account,
    persist,
  );
}
window.onpopstate = () => {
  if (account && document.body.classList.contains('editing')) dashboard();
};
root.addEventListener(
  'error',
  (e) => {
    if (
      e.target instanceof HTMLImageElement &&
      e.target.src.startsWith('https://') &&
      !e.target.src.includes('assets/')
    ) {
      const k = e.target.dataset.kind;
      if (k && Object.hasOwn(library, k)) {
        e.target.src = 'assets/' + k + '.webp?v=9';
        e.target.parentElement?.classList.add('approx');
      } else e.target.replaceWith(document.createTextNode('Фото недоступно'));
    }
  },
  true,
);
root.onclick = async (e) => {
  let b = e.target.closest('[data-do]');
  if (!b) return;
  let [a, i] = b.dataset.do.split(':');
  if (a !== 'like' || /^\d+$/.test(i)) i = Number(i);
  if (a === 'switch') {
    register = !register;
    return auth();
  }
  if (a === 'eye') {
    let p = root.querySelector('[name=password]');
    p.type = p.type === 'text' ? 'password' : 'text';
    b.innerHTML = ico(p.type === 'text' ? EyeOff : Eye);
    b.setAttribute(
      'aria-label',
      p.type === 'text' ? 'Скрыть пароль' : 'Показать пароль',
    );
    return;
  }
  if (a === 'prev' || a === 'next') {
    return b.closest('.photo').turn(a === 'next' ? 1 : -1);
  }
  if (!account) return;
  if (a === 'migrate') {
    try {
      const { read } = await import('./reader.js?v=9');
      const previous = JSON.parse(localStorage.arq3);
      const copies = await Promise.all(
        previous.map(
          async (p) =>
            (await read([new File([JSON.stringify(p)], 'backup.arq')])).project,
        ),
      );
      account.projects.push(...copies);
      account.migrated = true;
      await persist();
      dashboard('projects');
    } catch {
      alert('Не удалось перенести проекты. Исходные данные сохранены.');
    }
    return;
  }
  if (a === 'logout') {
    group = 0;
    query = maxWidth = '';
    return logout().catch((e) => alert(e.message));
  }
  if (a === 'dismiss') return root.querySelector('dialog').close();
  if (a === 'filter') {
    group = i;
    return dashboard('catalog');
  }
  if (a === 'like') {
    let y = root.scrollTop;
    account.favorites = account.favorites.includes(i)
      ? account.favorites.filter((v) => v !== i)
      : [...account.favorites, i];
    await persist();
    dashboard(screen);
    root.scrollTop = y;
    return;
  }
  if (a === 'pick') {
    let k = Object.keys(library)[i];
    pending = k ? { k } : { ...goods[i - Object.keys(library).length] };
    const product = k ? item(k, 0, 0) : pending;
    const palette = [
      'bed',
      'modular',
      'curtains',
      'rug',
      'cab',
      'sofa',
      'daybed',
      'lounge',
      'seat',
      'tv',
      'kitchen',
      'fridge',
      'lamp',
      'lantern',
      'desk',
    ].includes(k);
    const options = palette
      ? '<div class="tones"><p>Оттенок · <span>Исходный</span></p>' +
        tones
          .map(
            ([name, color], idx) =>
              '<button aria-label="' +
              name +
              '" aria-pressed="' +
              (idx === 0) +
              '" style="--tone:' +
              (color || product.color) +
              '"></button>',
          )
          .join('') +
        '</div>'
      : '';
    const details = product.sku
      ? '<p class="source">' +
        esc(product.store) +
        ' · арт. ' +
        esc(product.sku) +
        '<br>' +
        product.price.toLocaleString('ru-RU') +
        ' ₽ · ' +
        esc(product.date) +
        '<br>' +
        esc(product.stock || 'Наличие не проверено') +
        '</p><a class="sourceLink" href="' +
        esc(product.url) +
        '" target="_blank" rel="noopener noreferrer">Карточка магазина ↗</a>'
      : '';
    dialog(
      esc(product.name),
      '<div class="turntable">Загрузка 3D…</div><p class="measure">' +
        [product.w, product.d, product.h]
          .map((x) => Math.round(x * 100))
          .join(' × ') +
        ' см · ' +
        (k ? 'Модель ARQ' : 'Приближённая модель · не оригинал магазина') +
        '</p>' +
        options +
        controls(product) +
        details +
        '<h3>Добавить в проект</h3>' +
        account.projects
          .map((p, n) => button('place:' + n, ico(Folder) + esc(p.name)))
          .join('') +
        button('furnish', ico(Plus) + 'Новая комната 5 × 4 м', 'solid'),
    );
    const host = root.querySelector('.turntable');
    const swatches = root.querySelectorAll('.tones button');
    let tint;
    const current = pending;
    for (const btn of root.querySelectorAll('[data-part]'))
      btn.onclick = () => {
        const key = btn.dataset.part,
          flags = (current.mechanisms ??= {});
        updateButton(btn, (flags[key] = !flags[key]));
        tint?.play(key, flags[key]);
      };
    swatches.forEach(
      (sw, j) =>
        (sw.onclick = () => {
          const [name, color] = tones[j];
          pending.color = color || library[k][4];
          root.querySelector('.tones span').textContent = name;
          swatches.forEach((el) => el.setAttribute('aria-pressed', el === sw));
          tint?.(pending.color);
        }),
    );
    try {
      const mod = await import('./studio.js?v=9');
      if (host.isConnected && host.closest('dialog').open) {
        tint = await mod.inspectModel(host, product);
        if (host.isConnected && current.color) tint?.(current.color);
        for (const [k, v] of Object.entries(current.mechanisms || {}))
          tint?.play(k, v);
      }
    } catch {
      host.textContent = 'Не удалось открыть 3D';
    }
    return;
  }
  if (a === 'new') {
    dialog(
      'Новый проект',
      '<form><label>Название<input required maxlength="60" placeholder="Моя квартира" value="Моя квартира"></label><button class="solid">Начать планировку ' +
        ico(ArrowRight) +
        '</button></form>',
    );
    root.querySelector('form').onsubmit = (ev) => {
      ev.preventDefault();
      enter(
        {
          name: ev.target.querySelector('input').value.trim() || 'Моя квартира',
          id: id(),
          i: 0,
          floors: [floor()],
        },
        'build',
      );
    };
    return;
  }
  if (a === 'open' || a === 'place')
    return enter(account.projects[i], '3d', a === 'place' ? pending : null);
  if (a === 'upload') return enter(account.projects[0] || sample(), 'import');
  if (a === 'demo' || a === 'studio' || a === 'furnish') {
    let p = sample(),
      f = p.floors[0];
    if (a === 'studio') {
      p.name = 'Светлая студия';
      f.rooms.length = 1;
      f.walls = f.walls.filter((_, i) => [0, 5, 6, 7, 8].includes(i));
      f.walls[3].holes = [];
      f.walls[4].holes = [];
      f.walls[3].cut = f.walls[4].cut = true;
      f.items = f.items.filter((o) => o.x < 5.7);
    }
    if (a === 'furnish') {
      const { room } = await import('./studio.js?v=9');
      p.name = 'Новая комната';
      p.floors = [floor()];
      room(p.floors[0], [
        [0, 0],
        [5, 0],
        [5, 4],
        [0, 4],
      ]);
    }
    return enter(p, '3d', a === 'furnish' ? pending : null);
  }
  dashboard(a);
};
auth();
