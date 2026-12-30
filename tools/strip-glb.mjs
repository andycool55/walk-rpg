// 把原始 GLB 裡用不到的動畫拿掉，給 bake2.js 讀取。
// 用法：node tools/strip-glb.mjs   （讀 assets-src/，寫到 assets-src/stripped/）
import fs from 'node:fs';

const KNIGHT = ['Idle', '2H_Melee_Idle', 'Running_A', '2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop',
  '2H_Melee_Attack_Stab', '2H_Melee_Attack_Spin', '2H_Melee_Attack_Spinning', '1H_Melee_Attack_Slice_Diagonal',
  '1H_Melee_Attack_Slice_Horizontal', 'Hit_A', 'Death_A', 'Dodge_Forward', 'Jump_Full_Short', 'Cheer', 'Lie_StandUp',
  'Running_B', '1H_Melee_Attack_Stab', 'Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Chop', 'Dualwield_Melee_Attack_Stab', 'Spellcast_Shoot', 'Spellcast_Raise'];
// 四種骷髏的骨架相同，動畫只留在 Minion 裡共用
const SKELETON = ['Idle_Combat', 'Walking_D_Skeletons', 'Running_C', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal',
  'Hit_A', 'Hit_B', 'Death_A', 'Death_C_Skeletons', 'Spawn_Ground_Skeletons', 'Taunt'];

fs.mkdirSync('assets-src/stripped', { recursive: true });
const jobs = { Knight: KNIGHT, Skeleton_Minion: SKELETON, Skeleton_Warrior: [], Skeleton_Rogue: [], Skeleton_Mage: [] };

for (const [name, keep] of Object.entries(jobs)) {
  const b = fs.readFileSync(`assets-src/${name}.glb`);
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const bin = b.subarray(20 + jl + 8);

  const missing = keep.filter(k => !(j.animations || []).some(a => a.name === k));
  if (missing.length) throw new Error(`${name} 缺少動畫 ${missing}`);
  j.animations = (j.animations || []).filter(a => keep.includes(a.name));
  for (const a of j.animations) {
    a.channels = a.channels.filter(c => !/IK|control/.test(j.nodes[c.target.node].name));
    const used = [...new Set(a.channels.map(c => c.sampler))];
    a.samplers = used.map(i => a.samplers[i]);
    for (const c of a.channels) c.sampler = used.indexOf(c.sampler);
  }
  if (!j.animations.length) delete j.animations;

  // 重新編號還在使用的 accessor 和 bufferView
  const accMap = new Map(), acc = [];
  const useA = i => { if (!accMap.has(i)) { accMap.set(i, acc.length); acc.push(j.accessors[i]); } return accMap.get(i); };
  for (const m of j.meshes) for (const p of m.primitives) {
    p.indices = useA(p.indices);
    for (const k in p.attributes) p.attributes[k] = useA(p.attributes[k]);
  }
  for (const s of j.skins || []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = useA(s.inverseBindMatrices);
  for (const a of j.animations || []) for (const s of a.samplers) { s.input = useA(s.input); s.output = useA(s.output); }
  j.accessors = acc;

  const bvMap = new Map(), bvs = [], chunks = []; let off = 0;
  const useB = i => {
    if (!bvMap.has(i)) {
      const v = j.bufferViews[i], start = v.byteOffset || 0;
      const part = bin.subarray(start, start + v.byteLength), pad = (4 - part.length % 4) % 4;
      bvMap.set(i, bvs.length); bvs.push({ ...v, byteOffset: off });
      chunks.push(part, Buffer.alloc(pad)); off += part.length + pad;
    }
    return bvMap.get(i);
  };
  for (const a of acc) if (a.bufferView !== undefined) a.bufferView = useB(a.bufferView);
  for (const im of j.images || []) if (im.bufferView !== undefined) im.bufferView = useB(im.bufferView);
  j.bufferViews = bvs; j.buffers = [{ byteLength: off }];

  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
  const body = Buffer.concat(chunks);
  const h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + body.length, 8);
  h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4E4F534A, 16);
  const h2 = Buffer.alloc(8); h2.writeUInt32LE(body.length, 0); h2.writeUInt32LE(0x004E4942, 4);
  fs.writeFileSync(`assets-src/stripped/${name}.glb`, Buffer.concat([h, js, h2, body]));
  console.log(name, (b.length / 1024 | 0) + 'KB ->', ((28 + js.length + body.length) / 1024 | 0) + 'KB',
    'mats', j.materials.map(m => m.name).join(), 'skins', j.skins.length, 'joints', j.skins[0].joints.length,
    'attrs', [...new Set(j.meshes.flatMap(m => m.primitives.map(p => Object.keys(p.attributes).join('+'))))].join(' | '),
    'img', (j.images || []).map(i => i.mimeType).join());
}
