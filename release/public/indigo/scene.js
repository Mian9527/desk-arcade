/**
 * 靛缸次第的三维染坊。
 * 模型由 Blender 导出，这里负责加载、走动、镜头和点选工位。
 */
import * as T from '../office/three.js';
import { GLTFLoader } from './GLTFLoader.js';
import { RGBELoader } from './RGBELoader.js';

const loader = new GLTFLoader();
const hdriLoader = new RGBELoader();

/**
 * 把染坊百分比坐标换成三维地面坐标。
 * @param {{x:number,y:number}} point 画面百分比，x、y 大约在 8 到 92。
 * @returns {{x:number,z:number}} 地面坐标。
 */
function toWorld(point) {
  return {
    x: (point.x - 50) * 0.14,
    z: -0.15 + (point.y - 78) * 0.16,
  };
}

/**
 * 把三维地面坐标换回染坊百分比。
 * @param {number} x 地面横坐标。
 * @param {number} z 地面纵坐标。
 * @returns {{x:number,y:number}} 百分比坐标。
 */
function toYard(x, z) {
  return {
    x: x / 0.14 + 50,
    y: (z + 0.15) / 0.16 + 78,
  };
}

/**
 * 加载一个 GLB。
 * @param {string} url 模型地址。
 * @returns {Promise<object>} glTF 结果。
 * @throws {Error} 加载失败时抛出。
 */
function loadModel(url) {
  return new Promise(function (resolve, reject) {
    loader.load(url, resolve, undefined, function () {
      reject(new Error('模型加载失败'));
    });
  });
}

/**
 * 创建可换色的布。
 * @param {object} source 布模型场景。
 * @param {string} hex 布色。
 * @returns {object} 布网格。
 */
function makeCloth(source, hex) {
  const cloth = source.clone(true);
  cloth.traverse(function (node) {
    if (!node.isMesh) return;
    node.material = node.material.clone();
    node.material.color = new T.Color(hex);
  });
  return cloth;
}

/**
 * 让模型投射并接收阴影。
 * @param {object} root 模型根节点。
 * @returns {void}
 */
function enableShadows(root) {
  root.traverse(function (node) {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
  });
}

/**
 * 加载染坊环境光用的 HDR。
 * @param {string} url HDR 地址。
 * @returns {Promise<object>} 等距柱状贴图。
 * @throws {Error} 加载失败时抛出。
 */
function loadHdri(url) {
  return new Promise(function (resolve, reject) {
    hdriLoader.load(url, resolve, undefined, function () {
      reject(new Error('环境光加载失败'));
    });
  });
}

/**
 * 把布挂到师傅右手；找不到手骨时仍挂在身体上。
 * @param {object} root 师傅根节点。
 * @param {object} hold 布模型。
 * @returns {void}
 */
function attachCloth(root, hold) {
  const hand = root.getObjectByName('RightHand');
  if (!hand) {
    hold.position.set(0.42, 0.95, 0.18);
    root.add(hold);
    return;
  }
  hold.position.set(0.02, 0.08, 0.04);
  hold.rotation.set(0.4, 0.2, 0.1);
  hand.add(hold);
}

/**
 * 启动三维染坊。
 * @param {HTMLElement} host 放置画布的容器。
 * @returns {Promise<object>} 场景控制器。
 */
async function createScene(host) {
  const canvas = document.createElement('canvas');
  canvas.id = 'yard';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', '三维染坊。用方向键或 WASD 走动，走近染缸后按空格交互');
  host.prepend(canvas);

  const renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color('#1b1714');
  scene.fog = new T.Fog('#1b1714', 12, 28);
  const camera = new T.PerspectiveCamera(48, 16 / 9, 0.1, 80);
  scene.add(new T.HemisphereLight('#f3e6d4', '#3a2c24', 0.55));
  const sun = new T.DirectionalLight('#ffe6c8', 1.15);
  sun.position.set(2.6, 6.8, 4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0002;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 24;
  sun.shadow.camera.left = -8;
  sun.shadow.camera.right = 8;
  sun.shadow.camera.top = 8;
  sun.shadow.camera.bottom = -8;
  scene.add(sun);
  [[-2.1, 2.45, -1.35], [0, 2.45, -1.35], [2.1, 2.45, -1.35]].forEach(function (spot) {
    const lamp = new T.PointLight('#ffd7a8', 6, 7, 2);
    lamp.position.set(spot[0], spot[1], spot[2]);
    scene.add(lamp);
  });

  const [yardGltf, youGltf, rivalGltf, clothGltf, hdri] = await Promise.all([
    loadModel('yard.glb'),
    loadModel('worker-you.glb'),
    loadModel('worker-rival.glb'),
    loadModel('cloth.glb'),
    loadHdri('workshop.hdr'),
  ]);
  hdri.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(hdri).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();
  hdri.dispose();
  scene.add(yardGltf.scene);
  enableShadows(yardGltf.scene);

  const workers = [youGltf, rivalGltf].map(function (gltf, seat) {
    const root = gltf.scene;
    root.scale.setScalar(1);
    enableShadows(root);
    scene.add(root);
    const mixer = new T.AnimationMixer(root);
    const clips = {};
    gltf.animations.forEach(function (clip) { clips[clip.name] = mixer.clipAction(clip); });
    const hold = makeCloth(clothGltf.scene, '#f4f0e6');
    hold.visible = false;
    attachCloth(root, hold);
    return { root: root, mixer: mixer, clips: clips, hold: hold, action: '', seat: seat };
  });

  const vatCloths = {};
  ['indigo', 'madder', 'weld'].forEach(function (vat) {
    const cloth = makeCloth(clothGltf.scene, '#f4f0e6');
    cloth.visible = false;
    scene.add(cloth);
    vatCloths[vat] = cloth;
  });
  const orderCloths = [0, 1, 2].map(function () {
    const cloth = makeCloth(clothGltf.scene, '#f4f0e6');
    cloth.scale.set(0.7, 0.7, 0.7);
    scene.add(cloth);
    return cloth;
  });

  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  let follow = 0;

  /**
   * 按容器尺寸重设画布。
   * @returns {void}
   */
  function resize() {
    const width = Math.max(320, host.clientWidth);
    const height = Math.max(180, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  /**
   * 把一名师傅放到地面坐标，并切换走路或站立动画。
   * @param {number} seat 座位号，只能是 0 或 1。
   * @param {{x:number,y:number,face:number,walking:boolean}} pose 落脚点和朝向。
   * @returns {void}
   */
  function placeWorker(seat, pose) {
    const worker = workers[seat];
    const world = toWorld(pose);
    worker.root.position.set(world.x, 0, world.z);
    if (pose.face < 0) worker.root.rotation.y = -Math.PI / 2;
    else if (pose.face > 0) worker.root.rotation.y = Math.PI / 2;
    else worker.root.rotation.y = Math.PI;
    const next = pose.walking ? 'Walk' : 'Idle';
    if (worker.action !== next && worker.clips[next]) {
      if (worker.clips[worker.action]) worker.clips[worker.action].fadeOut(0.12);
      worker.clips[next].reset().fadeIn(0.12).play();
      worker.action = next;
    }
  }

  /**
   * 按对局状态更新手里的布、缸里的布和订单颜色。
   * @param {object} state 对局状态。
   * @returns {void}
   */
  function syncState(state) {
    if (!state) return;
    state.players.forEach(function (player, seat) {
      const hold = workers[seat].hold;
      const show = !player.vat && player.color !== 'plain';
      hold.visible = show;
      if (show) {
        const hex = Indigo.colorOf(player.color).hex;
        hold.traverse(function (node) {
          if (node.isMesh) node.material.color = new T.Color(hex);
        });
      }
    });
    Indigo.VATS.forEach(function (vat) {
      const occupant = state.vats[vat].occupant;
      const cloth = vatCloths[vat];
      const anchor = yardGltf.scene.getObjectByName('vat_' + vat);
      if (occupant === null || !anchor) {
        cloth.visible = false;
        return;
      }
      const box = new T.Box3().setFromObject(anchor);
      const center = box.getCenter(new T.Vector3());
      cloth.visible = true;
      cloth.position.set(center.x, box.max.y + 0.05, center.z + 0.55);
      const hex = Indigo.colorOf(state.players[occupant].color).hex;
      cloth.traverse(function (node) {
        if (node.isMesh) node.material.color = new T.Color(hex);
      });
    });
    state.market.forEach(function (order, index) {
      const cloth = orderCloths[index];
      const slot = yardGltf.scene.getObjectByName('order_' + index);
      if (!cloth || !slot) return;
      const box = new T.Box3().setFromObject(slot);
      const center = box.getCenter(new T.Vector3());
      cloth.position.set(center.x, box.max.y + 0.04, center.z);
      cloth.rotation.x = -Math.PI / 2;
      const hex = Indigo.colorOf(order.color).hex;
      cloth.traverse(function (node) {
        if (node.isMesh) node.material.color = new T.Color(hex);
      });
    });
  }

  /**
   * 镜头跟随当前师傅，并推进动画。
   * @param {number} seat 当前座位。
   * @param {{x:number,y:number}} pose 师傅落脚点。
   * @param {number} dt 本帧秒数。
   * @returns {void}
   */
  function render(seat, pose, dt) {
    follow = seat;
    const world = toWorld(pose);
    const desired = new T.Vector3(world.x * 0.12, 3.9, 7.3);
    camera.position.lerp(desired, 1 - Math.pow(0.001, dt || 0.016));
    camera.lookAt(world.x * 0.08, 1.0, -0.9);
    workers.forEach(function (worker) { worker.mixer.update(dt || 0); });
    renderer.render(scene, camera);
  }

  /**
   * 根据指针位置找出点中的工位或地面。
   * @param {number} clientX 指针横坐标。
   * @param {number} clientY 指针纵坐标。
   * @returns {{station:string|null,point:{x:number,y:number}|null}} 工位编号或地面落点。
   */
  function pick(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    pointer.x = ((clientX - box.left) / box.width) * 2 - 1;
    pointer.y = -((clientY - box.top) / box.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(yardGltf.scene.children, true);
    for (const hit of hits) {
      let node = hit.object;
      while (node) {
        const name = node.name || '';
        if (name.startsWith('vat_')) return { station: name.slice(4), point: null };
        if (name === 'rinse' || name === 'rinse_water') return { station: 'rinse', point: null };
        if (name === 'dry' || name.startsWith('rack_')) return { station: 'dry', point: null };
        if (name === 'counter' || name.startsWith('order_')) return { station: 'counter', point: null };
        if (name === 'floor' || name.startsWith('floor_')) {
          const yard = toYard(hit.point.x, hit.point.z);
          return { station: null, point: Yard.clamp(yard) };
        }
        node = node.parent;
      }
    }
    return { station: null, point: null };
  }

  window.addEventListener('resize', resize);
  resize();
  camera.position.set(0, 3.9, 7.3);

  return {
    canvas: canvas,
    placeWorker: placeWorker,
    syncState: syncState,
    render: render,
    pick: pick,
    resize: resize,
    followSeat: function () { return follow; },
  };
}

window.IndigoScene = { create: createScene };
window.dispatchEvent(new Event('indigo-scene-ready'));
