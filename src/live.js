// The official Spine idle animation of Suoming's splash (from the official 3.7 site), drawn over the
// static splash backdrop. The canvas covers only the visible stage; the camera shows the part of the
// skeleton that falls inside it, using where the skeleton's bounds sit on the 16:9 backdrop (measured by
// tools/register_spine.py). Loaded lazily after first paint; never on reduced motion or Save-Data.
import {
  AssetManager, AtlasAttachmentLoader, AnimationState, AnimationStateData,
  Physics, SceneRenderer, Skeleton, SkeletonJson,
} from '@esotericsoftware/spine-webgl';

const BASE = '/assets/spine/';
// the atlas is the official one upscaled 4x per part, face repainted from the splash
// (tools/upscale_atlas.py): 8192px on fine pointers with big or dense screens whose GPU takes it
// (the same rule as the 3840 backdrop), otherwise the 4096px page
const HD = { atlas: 'suoming-hd.atlas', buffer: 4096, dpr: 2 };
const SD = { atlas: 'suoming.atlas', buffer: 2048, dpr: 1.5 };
// skeleton bounds as fractions of the backdrop box (.scene)
const FIT = { left: 0.16088, top: -0.11117, width: 0.88772, height: 1.5584 };

export function startLive(canvas, scene, { coarse, onReady } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false });
  if (!gl) return null;
  // a lost context (GPU reset, memory pressure) falls back to the still splash underneath
  canvas.addEventListener('webglcontextlost', () => { pause(); canvas.classList.remove('is-live'); });
  const big = innerWidth >= 1700 || devicePixelRatio >= 1.5;
  const tier = !coarse && big && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192 ? HD : SD;
  const renderer = new SceneRenderer(canvas, gl, true);
  const assets = new AssetManager(gl, BASE);
  assets.loadTextureAtlas(tier.atlas);
  assets.loadJson('suoming.json');

  let skeleton, state, bounds, view, raf = 0, last = 0, running = false, ready = false, wanted = true;

  function size() {
    const cw = canvas.offsetWidth, ch = canvas.offsetHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, tier.dpr);
    const k = Math.min(1, tier.buffer / (Math.max(cw, ch) * dpr));
    canvas.width = Math.max(1, Math.round(cw * dpr * k));
    canvas.height = Math.max(1, Math.round(ch * dpr * k));
    gl.viewport(0, 0, canvas.width, canvas.height);
    // skeleton bounds in CSS px; the canvas and the backdrop box share the plate's origin
    const bx = scene.offsetLeft + FIT.left * scene.offsetWidth;
    const by = scene.offsetTop + FIT.top * scene.offsetHeight;
    const kx = bounds.w / (FIT.width * scene.offsetWidth);
    const ky = bounds.h / (FIT.height * scene.offsetHeight);
    view = { w: cw * kx, h: ch * ky };
    view.x = bounds.x - bx * kx + view.w / 2;
    view.y = bounds.y + bounds.h + by * ky - view.h / 2; // spine's y points up
  }

  function frame(t) {
    const dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    state.update(dt);
    state.apply(skeleton);
    skeleton.update(dt);
    skeleton.updateWorldTransform(Physics.update);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const cam = renderer.camera;
    cam.position.x = view.x;
    cam.position.y = view.y;
    cam.viewportWidth = view.w;
    cam.viewportHeight = view.h;
    renderer.begin();
    renderer.drawSkeleton(skeleton, false);
    renderer.end();
    if (running) raf = requestAnimationFrame(frame);
  }

  function boot() {
    if (!assets.isLoadingComplete()) { requestAnimationFrame(boot); return; }
    if (assets.hasErrors()) { console.warn('live scene failed to load', assets.getErrors()); return; }
    const data = new SkeletonJson(new AtlasAttachmentLoader(assets.require(tier.atlas))).readSkeletonData(assets.require('suoming.json'));
    skeleton = new Skeleton(data);
    skeleton.setToSetupPose();
    skeleton.updateWorldTransform(Physics.update);
    bounds = { x: data.x, y: data.y, w: data.width, h: data.height };
    state = new AnimationState(new AnimationStateData(data));
    state.setAnimation(0, 'idle', true);
    size();
    ready = true;
    onReady?.();
    if (wanted) play();
  }

  function play() {
    wanted = true;
    if (!ready || running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function pause() { wanted = false; running = false; cancelAnimationFrame(raf); }

  requestAnimationFrame(boot);
  return { play, pause, resize: () => ready && size() };
}
