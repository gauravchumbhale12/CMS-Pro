
"""
Parting Engine - v2
-------------------
Goal:
    Derive a casting/mold parting contour from:
      STEP solid + user supplied die-opening vector.

This version deliberately does NOT use "all transition edges"
as the final answer.

Pipeline:
    STEP -> B-Rep
         -> face sampling / pull-direction visibility
         -> undercut region
         -> undercut-onset level
         -> exact OCCT plane/solid section
         -> contour filtering/ordering
         -> JSON-safe 3D contours

Compatible with a FastAPI main.py that imports:
    analyze_parting_line(file_path, pull_vector)

CadQuery 2.x / OCP are used.  CadQuery exposes OCP and its HLR/plane
utilities; OCCT BRepAlgoAPI_Section returns exact intersection edges.
"""

from __future__ import annotations

import math
from collections import defaultdict
from typing import Iterable, Sequence

import cadquery as cq

try:
    from OCP.BRepAlgoAPI import BRepAlgoAPI_Section
    from OCP.BRepBuilderAPI import BRepBuilderAPI_MakeFace
    from OCP.gp import gp_Pln, gp_Pnt, gp_Dir
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopAbs import TopAbs_EDGE, TopAbs_FACE, TopAbs_VERTEX
    from OCP.BRep import BRep_Tool
    from OCP.GProp import GProp_GProps
    from OCP.BRepGProp import BRepGProp
    OCP_OK = True
except Exception:
    OCP_OK = False


EPS = 1.0e-8


def _v3(v) -> tuple[float, float, float]:
    return (float(v[0]), float(v[1]), float(v[2]))


def _normalize(v) -> tuple[float, float, float]:
    x, y, z = _v3(v)
    n = math.sqrt(x*x + y*y + z*z)
    if n <= EPS:
        raise ValueError("Pull vector cannot be zero.")
    return x/n, y/n, z/n


def _dot(a, b) -> float:
    return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]


def _sub(a, b):
    return (a[0]-b[0], a[1]-b[1], a[2]-b[2])


def _add(a, b):
    return (a[0]+b[0], a[1]+b[1], a[2]+b[2])


def _mul(a, s):
    return (a[0]*s, a[1]*s, a[2]*s)


def _distance(a, b):
    d = _sub(a, b)
    return math.sqrt(_dot(d, d))


def _point(p):
    return (float(p.x), float(p.y), float(p.z))


def _safe_normal(face):
    try:
        n = face.normalAt(face.Center())
        return _normalize((n.x, n.y, n.z))
    except Exception:
        return None


def _face_area(face):
    try:
        return float(face.Area())
    except Exception:
        return 0.0


def _projection(p, pull):
    return _dot(p, pull)


def _percentile(values: Sequence[float], q: float) -> float:
    if not values:
        raise ValueError("empty values")
    a = sorted(values)
    if len(a) == 1:
        return a[0]
    pos = (len(a)-1) * q
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return a[lo]
    t = pos - lo
    return a[lo] * (1-t) + a[hi] * t


def _shape_edges(shape):
    try:
        return list(shape.Edges())
    except Exception:
        try:
            return cq.Workplane(obj=shape).edges().vals()
        except Exception:
            return []


def _shape_faces(shape):
    try:
        return list(shape.Faces())
    except Exception:
        try:
            return cq.Workplane(obj=shape).faces().vals()
        except Exception:
            return []


def _edge_key(edge, ndigits=7):
    try:
        vs = edge.Vertices()
        if len(vs) >= 2:
            a = _point(vs[0].Center())
            b = _point(vs[-1].Center())
            aa = tuple(round(x, ndigits) for x in a)
            bb = tuple(round(x, ndigits) for x in b)
            return tuple(sorted((aa, bb)))
    except Exception:
        pass

    try:
        c = _point(edge.Center())
        return ("C",) + tuple(round(x, ndigits) for x in c) + (round(float(edge.Length()), ndigits),)
    except Exception:
        return ("E", id(edge))


def _edge_projection(edge, pull):
    try:
        vs = edge.Vertices()
        vals = [_projection(_point(v.Center()), pull) for v in vs]
        if vals:
            return min(vals), max(vals)
    except Exception:
        pass

    try:
        p = _point(edge.Center())
        x = _projection(p, pull)
        return x, x
    except Exception:
        return 0.0, 0.0


def _edge_points(edge):
    pts = []
    try:
        for v in edge.Vertices():
            pts.append(_point(v.Center()))
    except Exception:
        pass
    return pts


def _load_first_solid(file_path):
    model = cq.importers.importStep(file_path)
    solids = model.solids().vals()
    if not solids:
        raise ValueError("STEP file contains no solid.")
    return solids[0]


def _face_records(solid, pull):
    faces = _shape_faces(solid)
    records = []

    for i, face in enumerate(faces):
        n = _safe_normal(face)
        if n is None:
            continue

        c = _point(face.Center())
        alignment = _dot(n, pull)

        records.append({
            "index": i,
            "face": face,
            "center": c,
            "normal": n,
            "alignment": alignment,
            "projection": _projection(c, pull),
            "area": _face_area(face),
        })

    return records


def _candidate_undercut_faces(records):
    """
    Candidate stage only.

    A face facing materially opposite the die opening direction is a
    candidate.  Small/zero-area artifacts are ignored.

    The final parting line is NOT built from these faces.
    """
    if not records:
        return []

    areas = [r["area"] for r in records if r["area"] > EPS]
    median_area = _percentile(areas, 0.5) if areas else 1.0
    min_area = max(median_area * 1.0e-5, 1.0e-7)

    result = []
    for r in records:
        if r["area"] < min_area:
            continue
        if r["alignment"] < -0.05:
            result.append(r)

    return result


def _build_face_edge_adjacency(solid):
    """
    One topology pass.  No O(N^2) face-edge scanning.
    """
    edges = _shape_edges(solid)
    faces = _shape_faces(solid)

    edge_faces = defaultdict(list)

    for fi, face in enumerate(faces):
        try:
            for edge in face.Edges():
                edge_faces[_edge_key(edge)].append(fi)
        except Exception:
            continue

    return edges, faces, edge_faces


def _transition_edges(solid, records, pull):
    """
    Finds boundaries between materially opposite-facing and
    draw-compatible faces.

    These are ONLY used to estimate the undercut region.  They are
    never returned as the final parting line.
    """
    _, faces, edge_faces = _build_face_edge_adjacency(solid)

    by_index = {r["index"]: r for r in records}
    out = []

    for face in faces:
        for edge in face.Edges():
            key = _edge_key(edge)
            adjacent = edge_faces.get(key, [])

            if len(adjacent) < 2:
                continue

            vals = []
            for fi in adjacent[:4]:
                r = by_index.get(fi)
                if r:
                    vals.append(r["alignment"])

            if len(vals) < 2:
                continue

            has_under = any(v < -0.05 for v in vals)
            has_draw = any(v > 0.05 for v in vals)
            has_neutral = any(abs(v) <= 0.05 for v in vals)

            if has_under and (has_draw or has_neutral):
                out.append(edge)

    # de-duplicate
    unique = {}
    for e in out:
        unique[_edge_key(e)] = e

    return list(unique.values())


def _estimate_parting_level(undercuts, transitions, pull):
    """
    Estimate the level where the undercut region begins.

    We combine face projections and transition-edge projections.
    A robust percentile is used instead of min/max, so a tiny feature
    cannot move the entire parting plane.
    """
    if not undercuts:
        return None

    face_values = [r["projection"] for r in undercuts]

    edge_values = []
    for e in transitions:
        lo, hi = _edge_projection(e, pull)
        edge_values.extend((lo, hi))

    # The lower tail of the undercut region is the useful starting
    # band.  Prefer transition geometry when available.
    if edge_values:
        edge_start = _percentile(edge_values, 10.0 / 100.0)
        face_start = _percentile(face_values, 10.0 / 100.0)
        return 0.65 * edge_start + 0.35 * face_start

    return _percentile(face_values, 10.0 / 100.0)


def _make_plane_section(solid, pull, level):
    """
    Exact OCCT Solid/Plane section.

    OCCT's BRepAlgoAPI_Section is used directly because its result is
    a B-Rep compound of the intersection edges.
    """
    if not OCP_OK:
        raise RuntimeError("OCP is not available in this CadQuery installation.")

    # Choose any point on the requested plane.
    bbox = solid.BoundingBox()
    center = _point(bbox.center)

    current = _projection(center, pull)
    origin = _add(center, _mul(pull, level - current))

    plane = gp_Pln(
        gp_Pnt(*origin),
        gp_Dir(*pull)
    )

    # Exact solid / infinite plane section.
    section = BRepAlgoAPI_Section(
        solid.wrapped,
        plane,
        True
    )
    section.Build()

    if not section.IsDone():
        raise RuntimeError("OCCT B-Rep/plane section failed.")

    return cq.Shape.cast(section.Shape()), origin


def _section_edges(section_shape):
    return _shape_edges(section_shape)


def _order_edges_to_contours(edges, tol=1.0e-5):
    """
    Reconstruct connected contours from section edges using endpoints.
    This is topology reconstruction, not edge selection.
    """
    if not edges:
        return []

    def vkey(p):
        return tuple(round(x / tol) for x in p)

    edge_data = []
    nodes = defaultdict(list)

    for i, edge in enumerate(edges):
        pts = _edge_points(edge)
        if len(pts) < 2:
            continue

        a = pts[0]
        b = pts[-1]
        ka = vkey(a)
        kb = vkey(b)

        edge_data.append((i, edge, a, b, ka, kb))
        nodes[ka].append(i)
        nodes[kb].append(i)

    used = set()
    contours = []

    data_by_i = {d[0]: d for d in edge_data}

    for start_i, _, _, _, _, _ in edge_data:
        if start_i in used:
            continue

        chain = []
        current_i = start_i
        current_node = None

        while current_i not in used:
            used.add(current_i)
            _, edge, a, b, ka, kb = data_by_i[current_i]

            if not chain:
                chain.append(a)
                chain.append(b)
                current_node = kb
            else:
                # Orient edge to continue the current chain.
                last = chain[-1]
                if _distance(last, a) <= _distance(last, b):
                    chain.append(b)
                    current_node = kb
                else:
                    chain.append(a)
                    current_node = ka

            candidates = [
                j for j in nodes.get(current_node, [])
                if j not in used
            ]

            if not candidates:
                break

            # Prefer the closest endpoint continuation.
            nxt = min(
                candidates,
                key=lambda j: min(
                    _distance(chain[-1], data_by_i[j][2]),
                    _distance(chain[-1], data_by_i[j][3])
                )
            )
            current_i = nxt

        if len(chain) >= 2:
            closed = _distance(chain[0], chain[-1]) <= tol
            contours.append({
                "closed": bool(closed),
                "points": chain,
            })

    return contours


def _contour_length(points):
    if len(points) < 2:
        return 0.0

    total = 0.0
    for a, b in zip(points, points[1:]):
        total += _distance(a, b)
    return total


def _filter_contours(contours, solid, pull, level):
    """
    Remove tiny section artifacts.

    A real parting contour should have a meaningful projected extent
    and/or perimeter.  No raw candidate edge is accepted here.
    """
    bbox = solid.BoundingBox()
    scale = max(
        float(bbox.xlen),
        float(bbox.ylen),
        float(bbox.zlen),
        1.0
    )

    min_length = max(scale * 1.0e-4, 0.01)

    result = []

    for c in contours:
        pts = c["points"]
        length = _contour_length(pts)

        if length < min_length:
            continue

        projections = [_projection(p, pull) for p in pts]

        # Section should lie close to one level.
        if projections:
            spread = max(projections) - min(projections)
            if spread > max(scale * 1.0e-3, 0.05):
                continue

        result.append({
            "closed": c["closed"],
            "length": length,
            "points": [
                {
                    "x": p[0],
                    "y": p[1],
                    "z": p[2]
                }
                for p in pts
            ],
        })

    result.sort(key=lambda x: x["length"], reverse=True)
    return result


def analyze_parting_line(
    file_path,
    pull_vector=(0.0, 0.0, 1.0),
    direction=None,
    **kwargs,
):
    """
    Main API-compatible entry point.

    Accepts:
        analyze_parting_line(path, (0,0,1))
        analyze_parting_line(path, direction=(0,0,1))
        analyze_parting_line(path, {"x":0,"y":0,"z":1})
    """

    if direction is not None:
        pull_vector = direction

    if isinstance(pull_vector, dict):
        pull_vector = (
            pull_vector.get("x", 0.0),
            pull_vector.get("y", 0.0),
            pull_vector.get("z", 1.0),
        )

    pull = _normalize(pull_vector)

    print("=" * 72)
    print("[PARTING] ACTUAL PARTING ENGINE v2")
    print("=" * 72)
    print("[PARTING] File:", file_path)
    print("[PARTING] Pull direction:", pull)

    solid = _load_first_solid(file_path)

    print("[PARTING] B-Rep solid loaded.")

    # -----------------------------------------------------
    # 1. Face classification
    # -----------------------------------------------------

    print("[PARTING] Analysing face orientation...")

    records = _face_records(
        solid,
        pull
    )

    print(
        "[PARTING] Faces:",
        len(records)
    )

    # -----------------------------------------------------
    # 2. Undercut candidates
    # -----------------------------------------------------

    print("[PARTING] Detecting undercut regions...")

    undercuts = _candidate_undercut_faces(
        records
    )

    print(
        "[PARTING] Undercut candidate faces:",
        len(undercuts)
    )

    if not undercuts:
        return {
            "success": False,
            "message": "No undercut region detected for this pull vector.",
            "pull_vector": {
                "x": pull[0],
                "y": pull[1],
                "z": pull[2],
            },
            "contours": [],
            "parting_line": [],
        }

    # -----------------------------------------------------
    # 3. Transition information ONLY for onset estimation
    # -----------------------------------------------------

    print("[PARTING] Finding undercut onset...")

    transitions = _transition_edges(
        solid,
        records,
        pull
    )

    print(
        "[PARTING] Onset boundaries:",
        len(transitions)
    )

    # -----------------------------------------------------
    # 4. Parting level
    # -----------------------------------------------------

    level = _estimate_parting_level(
        undercuts,
        transitions,
        pull
    )

    if level is None:
        return {
            "success": False,
            "message": "Unable to determine undercut start.",
            "pull_vector": {
                "x": pull[0],
                "y": pull[1],
                "z": pull[2],
            },
            "contours": [],
            "parting_line": [],
        }

    print(
        "[PARTING] Undercut start level:",
        level
    )

    # -----------------------------------------------------
    # 5. EXACT B-REP / PLANE SECTION
    # -----------------------------------------------------

    print(
        "[PARTING] Computing exact B-Rep / parting-plane section..."
    )

    section_shape, plane_origin = _make_plane_section(
        solid,
        pull,
        level
    )

    section_edges = _section_edges(
        section_shape
    )

    print(
        "[PARTING] Exact section edges:",
        len(section_edges)
    )

    # -----------------------------------------------------
    # 6. Topology reconstruction
    # -----------------------------------------------------

    print(
        "[PARTING] Reconstructing continuous contours..."
    )

    raw_contours = _order_edges_to_contours(
        section_edges
    )

    contours = _filter_contours(
        raw_contours,
        solid,
        pull,
        level
    )

    total_length = sum(
        c["length"]
        for c in contours
    )

    print(
        "[PARTING] Final contours:",
        len(contours)
    )

    print(
        "[PARTING] Total parting length:",
        total_length
    )

    print("=" * 72)
    print("[PARTING] ANALYSIS COMPLETE")
    print("=" * 72)

    return {
        "success": True,

        "message": "Parting line calculated from undercut onset and exact B-Rep section.",

        "pull_vector": {
            "x": pull[0],
            "y": pull[1],
            "z": pull[2],
        },

        "undercut_faces": len(undercuts),
        "onset_boundary_count": len(transitions),

        "parting_level": float(level),

        "parting_plane": {
            "origin": {
                "x": plane_origin[0],
                "y": plane_origin[1],
                "z": plane_origin[2],
            },
            "normal": {
                "x": pull[0],
                "y": pull[1],
                "z": pull[2],
            },
        },

        "contours": contours,
        "parting_line": contours,

        "contour_count": len(contours),
        "total_length": float(total_length),
    }


# Backward-compatible aliases for existing main.py variants.
def analyze_parting(file_path, pull_vector=(0.0, 0.0, 1.0), **kwargs):
    return analyze_parting_line(
        file_path,
        pull_vector=pull_vector,
        **kwargs
    )


def analyze(file_path, pull_vector=(0.0, 0.0, 1.0), **kwargs):
    return analyze_parting_line(
        file_path,
        pull_vector=pull_vector,
        **kwargs
    )