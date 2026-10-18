// Maps the face attachments of the official Spine scene onto the full-resolution splash, so
// tools/upscale_atlas.py can paint those atlas parts from the sharp painting instead of an upscaler.
// For every attachment drawn in the first frame of 'idle' whose bounds fall on her face, writes its
// triangles as atlas UVs (0..1) and splash pixel coordinates (10240 x 5760 source).
//   node tools/face_map.mjs > .work/face-map.json
import { readFileSync } from 'node:fs';
import {
  AnimationState, AnimationStateData, AtlasAttachmentLoader, MeshAttachment, Physics,
  RegionAttachment, Skeleton, SkeletonJson, TextureAtlas,
} from '@esotericsoftware/spine-core';

const SRC = new URL('../research/art/official-site/', import.meta.url);
const atlas = new TextureAtlas(readFileSync(new URL('spine-c_suoming_01.atlas', SRC), 'utf8'));
for (const page of atlas.pages) page.setTexture({ setFilters() {}, setWraps() {} });
const data = new SkeletonJson(new AtlasAttachmentLoader(atlas)).readSkeletonData(JSON.parse(readFileSync(new URL('spine-c_suoming_01.json', SRC), 'utf8')));
const skeleton = new Skeleton(data);
skeleton.setToSetupPose();
const state = new AnimationState(new AnimationStateData(data));
state.setAnimation(0, 'idle', true);
state.apply(skeleton); // first frame of idle: what suoming-splash-full-render.png shows
skeleton.updateWorldTransform(Physics.pose);

// world -> render px (the render spans the skeleton bounds at 1.2505 px/unit, y down) -> splash px
// (tools/register_spine.py: render x 1.4239 + (411.8, -160.1) on the 2560 frame; the source is 4x that)
const K = 1.2505, S = 1.4239, OX = 411.8, OY = -160.1, SRC_SCALE = 4;
const toRender = (x, y) => [(x - data.x) * K, (data.y + data.height - y) * K];
const toSplash = ([rx, ry]) => [(rx * S + OX) * SRC_SCALE, (ry * S + OY) * SRC_SCALE];
const FACE = { x0: 770, x1: 862, y0: 405, y1: 492 }; // render px around her face

const out = [];
for (const slot of skeleton.drawOrder) {
  const att = slot.getAttachment();
  if (!(att instanceof RegionAttachment || att instanceof MeshAttachment) || !att.region) continue;
  let world, tris;
  if (att instanceof RegionAttachment) {
    world = new Float32Array(8);
    att.computeWorldVertices(slot, world, 0, 2);
    tris = [0, 1, 2, 2, 3, 0];
  } else {
    world = new Float32Array(att.worldVerticesLength);
    att.computeWorldVertices(slot, 0, att.worldVerticesLength, world, 0, 2);
    tris = Array.from(att.triangles);
  }
  const r = [];
  for (let i = 0; i < world.length; i += 2) r.push(toRender(world[i], world[i + 1]));
  const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]);
  const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const inside = bb[0] >= FACE.x0 && bb[2] <= FACE.x1 && bb[1] >= FACE.y0 && bb[3] <= FACE.y1;
  if (!inside) continue;
  out.push({ slot: slot.data.name, region: att.region.name, uvs: Array.from(att.uvs), splash: r.map(toSplash), tris, bb });
}
process.stdout.write(JSON.stringify(out));
console.error(`${out.length} face attachments: ${out.map((o) => o.region).join(' ')}`);
