import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import * as T from 'three';
import { furnish, engine } from '../scene';
import { library, item, sample } from '../model';
let r = new T.WebGLRenderer({
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
r.setSize(520, 410);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
window.photos = async (interactive) => {
  let out = {};
  const hdr = await new HDRLoader().loadAsync('./assets/interior.hdr');
  hdr.mapping = T.EquirectangularReflectionMapping;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.97;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;

  for (let k of interactive?["cab","desk"]:Object.keys(library)) {
    let g = new T.Group(),
      s = new T.Scene(),
      o = item(k, 0, 0);
    await furnish(g, o);
    s.add(g, new T.HemisphereLight('#fff9ec', '#dad6d4', 1.04));
    let sun = new T.DirectionalLight('#fff8e9', 2.3);
    sun.position.set(-5, 8, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.002;
    sun.shadow.bias = -0.0002;
    s.environment = hdr;
    s.environmentIntensity = 0.76;
    let floor = new T.Mesh(
      new T.PlaneGeometry(18, 18),
      new T.ShadowMaterial({ opacity: 0.16 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    s.add(sun);
    let z =
      Math.max(
        o.w * 0.85 + o.d * 0.5,
        (o.h * 0.9 + o.d * 0.32 + o.w * 0.2) * 1.27,
      ) * 0.62;
    Object.assign(camera, {
      left: -z,
      right: z,
      bottom: -z / 1.27,
      top: z / 1.27,
    });
    camera.position.set(4, 4 + o.h / 2, k === 'stairs' ? -8 : 8);
    camera.lookAt(0, o.h / 2, 0);
    camera.updateProjectionMatrix();
    r.render(s, camera);
    out[k] = r.domElement.toDataURL('image/webp', 0.88).split(',')[1];
  }
  let el = document.querySelector('div'),
    three = engine(el, () => {});
  for (let k of interactive?[]:['demo', 'studio']) {
    let f = sample().floors[0];
    if (k === 'studio') {
      f.rooms.length = 1;
      f.walls = f.walls.filter((_, i) => [0, 5, 6, 7, 8].includes(i));
      f.walls[3].holes = [];
      f.walls[4].holes = [];
      f.walls[3].cut = f.walls[4].cut = true;
      f.items = f.items.filter((o) => o.x < 5.7);
    }
    await three.build(f, '3d', '', true, false);
    await new Promise((resolve) => setTimeout(resolve, 1600));
    out[k] = el
      .querySelector('canvas')
      .toDataURL('image/webp', 0.9)
      .split(',')[1];
  }
  return out;
};
