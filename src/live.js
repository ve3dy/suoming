// The official Spine idle animation of Suoming's splash (from the official 3.7 site), drawn over the
// static splash backdrop. The canvas covers only the visible stage; the camera shows the part of the
// skeleton that falls inside it, using where the skeleton's bounds sit on the 16:9 backdrop (measured by
// tools/register_spine.py). Loaded lazily after first paint; never on reduced motion or Save-Data.
import {
  AtlasAttachmentLoader, AnimationState, AnimationStateData, GLTexture,
  Physics, SceneRenderer, Skeleton, SkeletonJson, TextureAtlas,
} from '@esotericsoftware/spine-webgl';

const BASE = '/assets/spine/';
// the atlas is the official one upscaled 4x per part, face repainted from the splash (tools/upscale_atlas.py).
// Its coordinates are in a 2048px space, so the 4096 and 8192px pages share one atlas file. The scene starts
// on the 4096px page; fine pointers with big or dense screens whose GPU takes it (the same rule as the 3840
// backdrop) then swap in the 8192px page once it has downloaded, so the motion never waits on the big file.
// (A 2048px first page started sooner but read visibly soft beside the sharp splash.)
const SD = { texture: 'suoming.webp', buffer: 2048, dpr: 1.5 };
const HD = { texture: 'suoming-hd.webp', buffer: 4096, dpr: 2 };

// low priority: the hero splash (preloaded with fetchpriority="high") always wins the bandwidth on slow links
const get = (file, as) => fetch(BASE + file, { priority: 'low' }).then((r) => {
  if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
  return r[as]();
});
const DECODE = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
// decoded off the main thread, so neither page stalls the hero while it unpacks
const bitmap = (file) => get(file, 'blob').then((b) => createImageBitmap(b, DECODE));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

// A texture whose pixels go up to the GPU in horizontal strips of about 8 MB, one per animation frame. One
// texImage2D of a whole 4096 or 8192px page (64 or 256 MB) holds the main thread long enough to drop frames,
// which read as a pop just as the scene appears or sharpens.
class StripTexture extends GLTexture {
  update() { // allocate only; fill() supplies the pixels
    const gl = this.context.gl;
    if (!this.texture) this.texture = gl.createTexture();
    this.bind();
    const { width, height } = this.getImage();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  async fill() {
    const gl = this.context.gl, image = this.getImage();
    const rows = Math.max(64, (8 << 20) / (image.width * 4));
    for (let y = 0; y < image.height; y += rows) {
      const strip = await createImageBitmap(image, 0, y, image.width, Math.min(rows, image.height - y), DECODE);
      await nextFrame();
      this.bind();
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip);
      strip.close();
    }
    image.close(); // the GPU holds the pixels now; free the decoded copy
    return this;
  }
}

// skeleton bounds as fractions of the backdrop box (.scene)
const FIT = { left: 0.16088, top: -0.11117, width: 0.88772, height: 1.5584 };

// onReady: the animation is drawing steadily. onSharp: it is drawing at its final sharpness, or never will
// (a load failed). The page fades the scene in on the first and out of focus-blur on the second.
export function startLive(canvas, scene, { coarse, onReady, onSharp } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false });
  if (!gl) return null;
  // a lost context (GPU reset, memory pressure) falls back to the still splash underneath, in focus
  canvas.addEventListener('webglcontextlost', () => { pause(); canvas.classList.remove('is-live'); onSharp?.(); });
  const big = innerWidth >= 1700 || devicePixelRatio >= 1.5;
  let tier = SD;
  const hd = !coarse && big && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192;
  const renderer = new SceneRenderer(canvas, gl, true);
  // atlas, skeleton and texture download in parallel (Spine's AssetManager would wait for the atlas before
  // asking for the texture)
  const loading = Promise.all([get('suoming.atlas', 'text'), get('suoming.json', 'json'), bitmap(SD.texture)]);

  let skeleton, state, bounds, view, raf = 0, last = 0, running = false, ready = false, wanted = true;
  let drawn = 0, swap = null, sharpIn = 0;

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
    // the sharper page goes in at the top of a frame, resize included, so no cleared canvas is ever shown
    if (swap) {
      const { page, texture } = swap;
      swap = null;
      const old = page.texture;
      page.setTexture(texture);
      old.dispose();
      tier = HD;
      size();
      sharpIn = 3;
    }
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
    // revealed only once it is drawing steadily; in focus a few frames after the sharper page is in
    if (++drawn === 3) {
      onReady?.();
      if (!hd) setTimeout(() => onSharp?.(), 850); // once the canvas has faded in under the veil, so the veil lifts off a playing scene
    }
    if (sharpIn && --sharpIn === 0) onSharp?.();
    if (running) raf = requestAnimationFrame(frame);
  }

  async function boot([atlasText, json, image]) {
    const atlas = new TextureAtlas(atlasText);
    const data = new SkeletonJson(new AtlasAttachmentLoader(atlas)).readSkeletonData(json);
    const texture = await new StripTexture(gl, image).fill();
    for (const page of atlas.pages) page.setTexture(texture);
    skeleton = new Skeleton(data);
    skeleton.setToSetupPose();
    skeleton.updateWorldTransform(Physics.update);
    bounds = { x: data.x, y: data.y, w: data.width, h: data.height };
    state = new AnimationState(new AnimationStateData(data));
    state.setAnimation(0, 'idle', true);
    size();
    ready = true;
    if (wanted) play();
    return atlas;
  }

  function play() {
    wanted = true;
    if (!ready || running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function pause() { wanted = false; running = false; cancelAnimationFrame(raf); }

  loading.then(boot).then(
    (atlas) => hd && bitmap(HD.texture).then((image) => new StripTexture(gl, image).fill())
      .then((texture) => { swap = { page: atlas.pages[0], texture }; })
      .catch((err) => { onSharp?.(); console.warn('sharper live scene failed to load, keeping the 4096px one', err); }),
    (err) => { onSharp?.(); console.warn('live scene failed to load', err); },
  );
  return { play, pause, resize: () => ready && size() };
}
