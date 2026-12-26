import { library } from '../model';
export const url = (path) =>
  new URL(path, import.meta.url || document.baseURI).href;
function entry(k, actions) {
  const [name, width, depth, height, color] = library[k];
  const file = (p) => url('./objects/' + k + '/' + p);
  return {
    k,
    name,
    width,
    depth,
    height,
    unit: 'm',
    source: file('source.blend'),
    model: file('model.glb'),
    preview: file('preview.webp'),
    actions,
    finishes: {
      Исходный: color,
      Лён: '#eee3cf',
      Шалфей: '#84907c',
      Терракота: '#b16445',
      Какао: '#735443',
      Графит: '#41444a',
    },
  };
}
export const collection = {
  cab: entry('cab', {
    doors: ['Створки', 'DoorLeft', 'DoorRight'],
    top: ['Верхний ящик', 'DrawerTop'],
    bottom: ['Нижний ящик', 'DrawerBase'],
  }),
  desk: entry('desk', {
    left: ['Левый ящик', 'DrawerLeft'],
    right: ['Правый ящик', 'DrawerRight'],
  }),
};
export function controls(o, editor = false) {
  const actions = collection[o.k]?.actions;
  if (!actions) return '';
  return (
    '<div class="joints">' +
    Object.entries(actions)
      .map(
        ([k, [label]]) =>
          '<button type="button" ' +
          (editor ? 'data-a="joint-' + k + '"' : 'data-part="' + k + '"') +
          ' aria-pressed="' +
          !!o.mechanisms?.[k] +
          '"><span>' +
          label +
          '</span><b>' +
          (o.mechanisms?.[k] ? 'Закрыть' : 'Открыть') +
          '</b></button>',
      )
      .join('') +
    '</div>'
  );
}
export function updateButton(button, value) {
  button.setAttribute('aria-pressed', String(value));
  button.querySelector('b').textContent = value ? 'Закрыть' : 'Открыть';
}
export function mechanisms(root, clips, o) {
  const spec = collection[o.k];
  if (!spec) return;
  const joints = {},
    names = {};
  for (const [k, [label, ...parts]] of Object.entries(spec.actions)) {
    const tracks = clips
      .flatMap((c) => c.tracks)
      .filter((t) => parts.includes(t.name.split('.')[0]))
      .map((t) => {
        const [name, prop] = t.name.split('.'),
          target = root.getObjectByName(name)[prop],
          sample = t.createInterpolant();
        names[name] = k;
        return (v) => target.fromArray(sample.evaluate(t.times.at(-1) * v));
      });
    if (!tracks.length) throw Error(label);
    let pos = o.mechanisms?.[k] ? 1 : 0,
      frame;
    const set = (v) => {
      pos = v;
      tracks.forEach((fn) => fn(v));
    };
    set(pos);
    joints[k] = (on, draw) => {
      cancelAnimationFrame(frame);
      const from = pos,
        start = performance.now(),
        end = on ? 1 : 0;
      function tick(now) {
        const t = matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 1
          : Math.min(1, Math.max(0, (now - start) / 650));
        set(from + (end - from) * t * t * (3 - 2 * t));
        if (draw() !== false && t < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    };
  }
  return { names, joints };
}
