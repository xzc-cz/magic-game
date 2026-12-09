"""Keep the KayKit Mage mesh and the twelve moves used by src/kaykit-wizard.js.

Usage: python3 tools/prune-mage.py source.glb public/people/kaykit/Mage-play.glb
The source is available from Patch's toolbox as kaykit:adventurers/characters/Mage.glb.
"""
import copy
import json
import struct
import sys
from pathlib import Path

MOVES = {
    'Idle_A', 'Walking_A', 'Walking_Backwards', 'Running_A',
    'Running_Strafe_Left', 'Running_Strafe_Right', 'Jump_Idle',
    'Ranged_Magic_Spellcasting', 'Ranged_Magic_Shoot',
    'Melee_Blocking', 'Hit_A', 'Death_A',
}


def pad(data, fill):
    return data + fill * (-len(data) % 4)


source, dest = map(Path, sys.argv[1:3])
raw = source.read_bytes()
magic, version, length = struct.unpack_from('<III', raw)
assert magic == 0x46546C67 and version == 2 and length == len(raw)
json_len, json_type = struct.unpack_from('<II', raw, 12)
assert json_type == 0x4E4F534A
g = json.loads(raw[20:20 + json_len])
bin_at = 20 + json_len
bin_len, bin_type = struct.unpack_from('<II', raw, bin_at)
assert bin_type == 0x004E4942
binary = raw[bin_at + 8:bin_at + 8 + bin_len]
g['animations'] = [a for a in g['animations'] if a['name'] in MOVES]
assert {a['name'] for a in g['animations']} == MOVES

used = set()
for mesh in g['meshes']:
    for primitive in mesh['primitives']:
        used.update(primitive['attributes'].values())
        if 'indices' in primitive:
            used.add(primitive['indices'])
        for target in primitive.get('targets', []):
            used.update(target.values())
for skin in g.get('skins', []):
    if 'inverseBindMatrices' in skin:
        used.add(skin['inverseBindMatrices'])
for animation in g['animations']:
    for sampler in animation['samplers']:
        used.update((sampler['input'], sampler['output']))

old_accessors = g['accessors']
mapping = {old: new for new, old in enumerate(sorted(used))}
g['accessors'] = [copy.deepcopy(old_accessors[i]) for i in sorted(used)]
for mesh in g['meshes']:
    for primitive in mesh['primitives']:
        primitive['attributes'] = {k: mapping[v] for k, v in primitive['attributes'].items()}
        if 'indices' in primitive:
            primitive['indices'] = mapping[primitive['indices']]
        for target in primitive.get('targets', []):
            for key in target:
                target[key] = mapping[target[key]]
for skin in g.get('skins', []):
    if 'inverseBindMatrices' in skin:
        skin['inverseBindMatrices'] = mapping[skin['inverseBindMatrices']]
for animation in g['animations']:
    for sampler in animation['samplers']:
        sampler['input'] = mapping[sampler['input']]
        sampler['output'] = mapping[sampler['output']]

old_views = g['bufferViews']
view_data = []
for i, view in enumerate(old_views):
    if i != 11:
        view_data.append(binary[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']])
        continue
    # KayKit packs all animation keyframes in view 11. Copy only the accessors
    # referenced by the kept clips and update their byte offsets.
    out = bytearray()
    components = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    size = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
    for accessor in g['accessors']:
        if accessor.get('bufferView') != i:
            continue
        old_offset = accessor.get('byteOffset', 0)
        n = accessor['count'] * components[accessor['type']] * size[accessor['componentType']]
        out.extend(b'\0' * (-len(out) % 4))
        accessor['byteOffset'] = len(out)
        out.extend(binary[view['byteOffset'] + old_offset:view['byteOffset'] + old_offset + n])
    view_data.append(bytes(out))

packed = bytearray()
for view, data in zip(g['bufferViews'], view_data):
    packed.extend(b'\0' * (-len(packed) % 4))
    view['byteOffset'] = len(packed)
    view['byteLength'] = len(data)
    packed.extend(data)
g['buffers'][0]['byteLength'] = len(packed)
j = pad(json.dumps(g, separators=(',', ':')).encode(), b' ')
b = pad(bytes(packed), b'\0')
dest.write_bytes(struct.pack('<III', magic, version, 12 + 8 + len(j) + 8 + len(b))
                 + struct.pack('<II', len(j), json_type) + j
                 + struct.pack('<II', len(b), bin_type) + b)
print(f'{len(g["animations"])} clips, {len(raw) / 1048576:.2f} → {dest.stat().st_size / 1048576:.2f} MiB')
