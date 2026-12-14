from pathlib import Path
import re, json

root = Path("../obsdia-unity/Assets")


def parse(f):
    data = f.read_text()
    names = {}
    nodes = {}

    def vector(s, k):
        v = re.search("  " + k + ": {x: (.*)}", s)
        return (
            [round(float(t.split(": ")[-1]), 5) for t in v[1].split(", ")] if v else []
        )

    for chunk in data.split("--- !u!")[1:]:
        k, id = chunk.split("\n")[0].split(" &")
        if k == "1" and "  m_Name: " in chunk:
            names[id] = chunk.split("  m_Name: ")[1].split("\n")[0]
        if k == "4" and "m_GameObject: {fileID:" in chunk:
            go = re.search("m_GameObject: {fileID: (.*?)}", chunk)[1]
            nodes[id] = [
                go,
                vector(chunk, "m_LocalPosition"),
                vector(chunk, "m_LocalRotation"),
                vector(chunk, "m_LocalScale"),
                re.search("m_Father: {fileID: (.*?)}", chunk)[1],
            ]
        if k == "1001":
            d = {}
            for t, k, v in re.findall(
                "target: {fileID: (.*?),.*?\n      propertyPath: (.*?)\n      value: (.*)",
                chunk,
            ):
                if k == "m_Name" or k.startswith("m_Local"):
                    d.setdefault(k, v)

            def get(k, axes="xyz"):
                return [
                    round(
                        float(
                            d.get(
                                "m_Local" + k + "." + x,
                                1 if x == "w" or k == "Scale" else 0,
                            )
                        ),
                        5,
                    )
                    for x in axes
                ]

            nodes[id] = [
                d.get("m_Name", "?"),
                get("Position"),
                get("Rotation", "xyzw"),
                get("Scale"),
                re.search("m_TransformParent: {fileID: (.*?)}", chunk)[1],
            ]
    for id, v in nodes.items():
        v[0] = names.get(v[0], v[0])
    return nodes


# Convert Unity's left-handed scene coordinates into Three.js island space.
import struct

levels = []
for i in range(1, 7):
    scene = root / f"Scenes/Isles/Isle {i}.unity"
    prefab = root / f"Prefabs/Islands/Isle {i}.prefab"
    data = scene.read_text()
    nodes = parse(scene)
    props = parse(prefab)
    root_id = next(k for k, v in props.items() if v[0] == f"Isle {i}")
    offset = [
        float(v)
        for v in re.findall(
            "target: {fileID: "
            + root_id
            + ",.*?\n      propertyPath: m_LocalPosition[.].\n      value: (.*)",
            data,
        )
    ]
    level = dict(offset=offset, props=[], items=[], foes=[], plates=[], portals={})

    def xyz(p):
        return [round(p[0], 4), round(p[1], 4), round(-p[2], 4)]

    def prop(name, p, q, size=1, **kwargs):
        level["props"].append(
            dict(name=name, p=xyz(p), q=[-q[0], -q[1], q[2], q[3]], size=size, **kwargs)
        )

    for name, p, q, scale, parent in nodes.values():
        if parent == "0":
            p = [a - b for a, b in zip(p, offset)]
        if name.startswith("portal_"):
            level["portals"][name[-1]] = xyz(p)
        if re.match("Health|Crystal|Scroll|Map", name):
            level["items"].append([name.split()[0], *xyz(p)])
        if "Spider" in name or name in ("Fire Boss", "Air Boss"):
            if parent in nodes:
                p = [a + b for a, b in zip(p, nodes[parent][1])]
            level["foes"].append([name, *xyz(p)])
        if name.startswith("puzzle_piece") and p[1] > 0:
            prop(name.split()[0], p, q, scale[0])
    # A scene instance can override transforms of nested prefab children.
    ids = {
        instance: id
        for id, instance in re.findall(
            r"--- !u!4 &(\d+) stripped\nTransform:\n  m_CorrespondingSourceObject: .*?\n  m_PrefabInstance: {fileID: (\d+)}",
            prefab.read_text(),
        )
    }
    for id, (name, p, q, scale, parent) in props.items():
        if not re.match(
            ".*_hub$|.*floor_switch|moving_platform|elevation_platform|island4_crystals|puzzle_piece",
            name,
        ):
            continue
        if id in ids:
            for key, axis, val in re.findall(
                "target: {fileID: "
                + ids[id]
                + ",.*?\n      propertyPath: m_Local(Position|Rotation)\\.(.)\n      value: (.*)",
                data,
            ):
                (p if key == "Position" else q)["xyzw".index(axis)] = float(val)
        if "switch" in name:
            level["plates"].append(xyz(p))
        if "save" in name:
            level["save"] = xyz(p)
        if "moving" in name:
            ends = [
                xyz(v[1])
                for v in sorted(props.values())
                if v[0].startswith("place") and v[4] == parent
            ]
            if not ends:
                ends = [[5.93, 67.98, 33.009], [-8.23, 67.98, 33.009]]
            prop("moving_platform", p, q, path=ends)
        else:
            prop(name, p, q)
    raw = bytes.fromhex(max(re.findall("_typelessdata: (.*)", data), key=len))
    with open(f"public/grass{i}.bin", "wb") as out:
        for x, y, z in struct.iter_unpack("<fff36x", raw):
            out.write(
                struct.pack("<hhh", round(100 * x), round(100 * y), round(-100 * z))
            )
    levels.append(level)
    print(i, offset, level["portals"], level["plates"], level["foes"])
Path("src/levels.json").write_text(json.dumps(levels, indent=1))
