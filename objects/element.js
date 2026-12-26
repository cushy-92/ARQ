import { collection, controls, updateButton } from './collection';
import { inspectModel } from '../scene';
export { collection };
export class ARQObject extends HTMLElement {
  static observedAttributes = ['model'];
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }
  connectedCallback() {
    this.mount();
  }
  attributeChangedCallback() {
    if (this.isConnected) this.mount();
  }
  disconnectedCallback() {
    this.task?.abort();
    this.paint = null;
  }
  async mount() {
    this.disconnectedCallback();
    const { signal } = (this.task = new AbortController()),
      root = this.shadowRoot,
      k = this.getAttribute('model') || 'cab';
    if (!Object.hasOwn(collection, k)) {
      root.textContent = 'Такой модели нет в коллекции';
      return;
    }
    const spec = collection[k],
      o = {
        k,
        w: spec.width,
        h: spec.height,
        d: spec.depth,
        color: spec.finishes.Исходный,
      };
    root.innerHTML = `<style>
 :host{display:block;container-type:inline-size;color:#28241e;font:15px/1.35 Arial,sans-serif}
 article{display:grid;grid-template-columns:1.75fr 1fr;background:#fbfaf7}
 section{padding:clamp(24px,4cqw,68px);align-self:center}
 figure{position:relative;background:radial-gradient(ellipse at 42% 34%,#f7f5ef,#e8e4da);margin:0;min-height:520px;display:grid;place-items:center}
 canvas,figure img{position:absolute;width:100%;height:100%;object-fit:contain;inset:0}
 figure:after{content:"Вращайте и приближайте";position:absolute;bottom:16px;pointer-events:none;color:#635f55;font-size:12px}
 h2{font:normal clamp(38px,4.8cqw,78px)/1 Arial;letter-spacing:-.06em;margin:0 0 14px}
 p{color:#736d62;margin:0 0 28px}
 small{display:block;font:11px Arial;letter-spacing:.13em;text-transform:uppercase;margin-bottom:16px}
 button{background:none;border:none;color:inherit;font:inherit;cursor:pointer}
 button:disabled{opacity:.5;cursor:progress}
 .joints button{display:flex;width:100%;justify-content:space-between;border-bottom:1px solid #dcd7cb;padding:15px 0}
 b{font-weight:400;color:#915b38}
 .tones{display:flex;gap:12px;margin:12px 0 34px}
 .tones button{height:34px;width:34px;border-radius:100%}
 .tones [aria-pressed=true]{outline:1px solid;outline-offset:3px}
 footer{display:flex;gap:22px;margin-top:30px}
 a{color:inherit;text-underline-offset:5px;font-size:13px}
 @container(max-width:740px){article{display:block}figure{height:46svh;min-height:310px}section{padding:24px}p{margin-bottom:20px}.tones{margin-bottom:26px}}
 </style><article><figure><img src="${spec.preview}" alt="${spec.name}"></figure><section><h2>${spec.name}</h2><p>${[o.w, o.d, o.h].map((n) => Math.round(n * 1000)).join(' × ')} мм</p>
 <small>Отделка · <span>Исходный</span></small><div class="tones">${Object.entries(
   spec.finishes,
 )
   .map(
     ([name, value], i) =>
       `<button style="background:${value}" aria-label="${name}" title="${name}" aria-pressed="${!i}"></button>`,
   )
   .join('')}</div>
 <small>Механизмы</small>${controls(o)}
 <footer><a download href="${spec.model}">Модель GLB ↓</a><a download href="${spec.source}">Blender ↓</a></footer>
 </section></article>`;
    const host = root.querySelector('figure');
    root.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try {
      this.paint = await inspectModel(host, o, signal);
    } catch (err) {
      if (!signal.aborted)
        root.querySelector('small').textContent =
          '3D недоступно. Проверьте WebGL и сеть.';
      return;
    }
    if (signal.aborted) return;
    root.querySelectorAll('button').forEach((b) => {
      b.disabled = false;
      b.onclick = () => {
        if (b.dataset.part)
          this.setOpen(
            b.dataset.part,
            b.getAttribute('aria-pressed') !== 'true',
          );
        else this.finish(b.title);
      };
    });
    this.dispatchEvent(new CustomEvent('ready', { detail: { model: k } }));
  }
  finish(name) {
    const spec = collection[this.getAttribute('model') || 'cab'];
    if (!this.paint || !Object.hasOwn(spec.finishes, name)) return false;
    this.paint(spec.finishes[name]);
    this.shadowRoot.querySelector('small span').textContent = name;
    this.shadowRoot
      .querySelectorAll('.tones button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.title === name)));
    return true;
  }
  setOpen(key, on) {
    const b = [...this.shadowRoot.querySelectorAll('[data-part]')].find(
      (x) => x.dataset.part === key,
    );
    if (!this.paint || !b) return false;
    updateButton(b, !!on);
    this.paint.play(key, !!on);
    this.dispatchEvent(
      new CustomEvent('mechanism', { detail: { key, on: !!on } }),
    );
    return true;
  }
}
if (!customElements.get('arq-object'))
  customElements.define('arq-object', ARQObject);
