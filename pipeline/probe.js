import * as T from 'three';
import { furnish, engine } from '../scene';
import { library, item, sample, goods } from '../model';
const host = document.querySelector('div');
window.verify = async () => {
  let results = {};
  for (let obj of [
    ...Object.keys(library).map((k) => item(k, 0, 0)),
    ...goods,
  ]) {
    const g = new T.Group();
    await furnish(g, obj);
    let count = 0;
    g.traverse((m) => {
      if (m.isMesh)
        count +=
          (m.geometry.index?.count || m.geometry.attributes.position.count) / 3;
    });
    const box = new T.Box3().setFromObject(g, true),
      v = box.getSize(new T.Vector3());
    if (
      !count ||
      Math.abs(box.min.y) > 0.001 ||
      !(v.distanceTo(new T.Vector3(obj.w, obj.h, obj.d)) < 0.001)
    )
      throw Error(obj.name);
    results[obj.sku || obj.k] = count;
  }
  return results;
};
window.measure = async () => {
  const api = engine(host, () => {}),
    f = sample().floors[0];
  await api.build(f, 'walk', '', true, false);
  const tick = () => new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => setTimeout(r, 2200));
  for (let n = 0; n < 3; n++) {
    api.look(1, 0);
    await tick();
  }
  const gl = host.querySelector('canvas').getContext('webgl2');
  const sync = () =>
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  sync();
  const start = performance.now(),
    dt = [];
  for (let n = 0; n < 24; n++) {
    let t = performance.now();
    api.look(4, 0);
    await tick();
    dt.push(performance.now() - t);
  }
  sync();
  const fps = 24000 / (performance.now() - start);
  return { fps, dt, ...api.stats() };
};
