import cadquery as cq
import math


# ============================================================
# PARTING LINE ENGINE
# ============================================================

NORMAL_TOLERANCE = 0.08

EDGE_DIRECTION_TOLERANCE = 0.82

VERTEX_TOLERANCE = 0.001

MIN_CONTOUR_LENGTH = 0.50

# More samples = smoother displayed parting line
CURVE_SAMPLES = 80


# ============================================================
# VECTOR HELPERS
# ============================================================

def normalize_vector(x, y, z):

    length = math.sqrt(
        x * x +
        y * y +
        z * z
    )

    if length == 0:
        return 0.0, 0.0, 0.0

    return (
        x / length,
        y / length,
        z / length
    )


def dot_product(a, b):

    return (
        a["x"] * b["x"] +
        a["y"] * b["y"] +
        a["z"] * b["z"]
    )


def point_key(point):

    return (
        round(point["x"] / VERTEX_TOLERANCE),
        round(point["y"] / VERTEX_TOLERANCE),
        round(point["z"] / VERTEX_TOLERANCE)
    )


def distance_between_points(a, b):

    dx = a["x"] - b["x"]
    dy = a["y"] - b["y"]
    dz = a["z"] - b["z"]

    return math.sqrt(
        dx * dx +
        dy * dy +
        dz * dz
    )


# ============================================================
# EDGE DIRECTION
# ============================================================

def edge_direction(points):

    if len(points) < 2:
        return None

    first = points[0]
    last = points[-1]

    dx = last["x"] - first["x"]
    dy = last["y"] - first["y"]
    dz = last["z"] - first["z"]

    x, y, z = normalize_vector(
        dx,
        dy,
        dz
    )

    return {
        "x": x,
        "y": y,
        "z": z
    }


# ============================================================
# CURVE SAMPLING
# ============================================================

def sample_edge_points(
    edge,
    samples=CURVE_SAMPLES
):

    points = []

    # --------------------------------------------------------
    # METHOD 1
    # CadQuery positionAt()
    # --------------------------------------------------------

    try:

        for i in range(samples + 1):

            parameter = i / samples

            point = edge.positionAt(
                parameter
            )

            points.append({
                "x": float(point.x),
                "y": float(point.y),
                "z": float(point.z)
            })

        if len(points) >= 2:
            return points

    except Exception:

        points = []


    # --------------------------------------------------------
    # METHOD 2
    # Topological vertices fallback
    # --------------------------------------------------------

    try:

        vertices = edge.Vertices()

        for vertex in vertices:

            point = vertex.Center()

            points.append({
                "x": float(point.x),
                "y": float(point.y),
                "z": float(point.z)
            })

    except Exception:

        points = []


    return points


# ============================================================
# FACE INFORMATION
# ============================================================

def get_face_data(
    model,
    dx,
    dy,
    dz
):

    faces = model.faces().vals()

    face_data = []

    for face_index, face in enumerate(faces):

        try:

            normal = face.normalAt()

            nx, ny, nz = normalize_vector(
                float(normal.x),
                float(normal.y),
                float(normal.z)
            )

            dot = (
                nx * dx +
                ny * dy +
                nz * dz
            )

            # ------------------------------------------------
            # FACE CLASSIFICATION
            # ------------------------------------------------

            if dot > NORMAL_TOLERANCE:

                classification = "positive"

            elif dot < -NORMAL_TOLERANCE:

                classification = "negative"

            else:

                classification = "neutral"


            face_data.append({

                "index": face_index,

                "face": face,

                "normal": {
                    "x": nx,
                    "y": ny,
                    "z": nz
                },

                "dot": dot,

                "classification":
                    classification

            })

        except Exception:

            continue


    return face_data


# ============================================================
# EDGE → FACE MAP
# ============================================================

def build_edge_map(
    face_data
):

    edge_map = {}

    for face_info in face_data:

        face = face_info["face"]

        try:

            edges = face.Edges()

        except Exception:

            continue


        for edge in edges:

            try:

                key = edge.hashCode()

            except Exception:

                key = str(
                    edge.wrapped
                )


            if key not in edge_map:

                edge_map[key] = {

                    "edge":
                        edge,

                    "faces":
                        []

                }


            edge_map[key]["faces"].append(
                face_info
            )


    return edge_map


# ============================================================
# EDGE → JSON DATA
# ============================================================

def edge_to_data(
    edge,
    edge_index,
    connected_faces
):

    # --------------------------------------------------------
    # SAMPLE CURVE
    # --------------------------------------------------------

    points = sample_edge_points(
        edge
    )


    # --------------------------------------------------------
    # LENGTH
    # --------------------------------------------------------

    try:

        length = float(
            edge.Length()
        )

    except Exception:

        length = 0.0


    # --------------------------------------------------------
    # CENTER
    # --------------------------------------------------------

    try:

        center = edge.Center()

        center_data = {

            "x": float(center.x),
            "y": float(center.y),
            "z": float(center.z)

        }

    except Exception:

        center_data = {

            "x": 0.0,
            "y": 0.0,
            "z": 0.0

        }


    # --------------------------------------------------------
    # DIRECTION
    # --------------------------------------------------------

    direction = edge_direction(
        points
    )


    # --------------------------------------------------------
    # FACE INFORMATION
    # --------------------------------------------------------

    face_info = []

    for face in connected_faces:

        face_info.append({

            "index":
                face["index"],

            "classification":
                face["classification"],

            "dot":
                face["dot"],

            "normal":
                face["normal"]

        })


    return {

        "edge_index":
            edge_index,

        "length":
            length,

        "center":
            center_data,

        "points":
            points,

        "direction":
            direction,

        "faces":
            face_info

    }


# ============================================================
# CANDIDATE EDGE DETECTION
# ============================================================

def detect_candidate_edges(
    edge_map,
    dx,
    dy,
    dz
):

    candidate_edges = []

    parting_direction = {

        "x": dx,
        "y": dy,
        "z": dz

    }


    for connection in edge_map.values():

        edge = connection["edge"]

        faces = connection["faces"]


        # Solid edge should have at least 2 faces
        if len(faces) < 2:
            continue


        classifications = [

            face["classification"]

            for face in faces

        ]


        has_positive = (
            "positive"
            in classifications
        )

        has_negative = (
            "negative"
            in classifications
        )

        has_neutral = (
            "neutral"
            in classifications
        )


        # ----------------------------------------------------
        # CANDIDATE RULE
        # ----------------------------------------------------

        is_candidate = (

            (
                has_positive
                and
                has_negative
            )

            or

            (
                has_neutral
                and
                (
                    has_positive
                    or
                    has_negative
                )
            )

        )


        if not is_candidate:
            continue


        # ----------------------------------------------------
        # EDGE DATA
        # ----------------------------------------------------

        edge_data = edge_to_data(

            edge,

            len(candidate_edges),

            faces

        )


        direction = (
            edge_data["direction"]
        )


        if direction is None:
            continue


        # ----------------------------------------------------
        # PULL DIRECTION ALIGNMENT
        # ----------------------------------------------------

        alignment = abs(

            dot_product(

                direction,

                parting_direction

            )

        )


        # Reject edges almost parallel
        # to pull direction

        if alignment > EDGE_DIRECTION_TOLERANCE:
            continue


        edge_data[
            "pull_alignment"
        ] = alignment


        candidate_edges.append(
            edge_data
        )


    # --------------------------------------------------------
    # LONGEST FIRST
    # --------------------------------------------------------

    candidate_edges.sort(

        key=lambda item:
            item["length"],

        reverse=True

    )


    # --------------------------------------------------------
    # RE-INDEX
    # --------------------------------------------------------

    for index, edge in enumerate(
        candidate_edges
    ):

        edge["edge_index"] = index


    return candidate_edges


# ============================================================
# CONNECTED CONTOURS
# ============================================================

def build_contours(
    edges
):

    if not edges:
        return []


    vertex_map = {}


    for index, edge in enumerate(
        edges
    ):

        points = edge["points"]

        if len(points) < 2:
            continue


        start_key = point_key(
            points[0]
        )

        end_key = point_key(
            points[-1]
        )


        if start_key not in vertex_map:
            vertex_map[start_key] = []

        if end_key not in vertex_map:
            vertex_map[end_key] = []


        vertex_map[start_key].append(
            index
        )

        vertex_map[end_key].append(
            index
        )


    # --------------------------------------------------------
    # CONNECTED COMPONENT SEARCH
    # --------------------------------------------------------

    visited = set()

    components = []


    for start_index in range(
        len(edges)
    ):

        if start_index in visited:
            continue


        stack = [
            start_index
        ]

        component = []

        visited.add(
            start_index
        )


        while stack:

            current = stack.pop()

            component.append(
                current
            )


            points = edges[current][
                "points"
            ]


            if len(points) < 2:
                continue


            keys = [

                point_key(
                    points[0]
                ),

                point_key(
                    points[-1]
                )

            ]


            for key in keys:

                neighbours = (
                    vertex_map.get(
                        key,
                        []
                    )
                )


                for neighbour in neighbours:

                    if neighbour in visited:
                        continue


                    visited.add(
                        neighbour
                    )

                    stack.append(
                        neighbour
                    )


        components.append(
            component
        )


    # --------------------------------------------------------
    # BUILD CONTOURS
    # --------------------------------------------------------

    contours = []


    for component_index, component in enumerate(
        components
    ):

        contour_edges = [

            edges[index]

            for index in component

        ]


        total_length = sum(

            edge["length"]

            for edge in contour_edges

        )


        if total_length < MIN_CONTOUR_LENGTH:
            continue


        all_points = []


        for edge in contour_edges:

            all_points.extend(
                edge["points"]
            )


        # ----------------------------------------------------
        # BOUNDING BOX
        # ----------------------------------------------------

        if all_points:

            xs = [
                point["x"]
                for point in all_points
            ]

            ys = [
                point["y"]
                for point in all_points
            ]

            zs = [
                point["z"]
                for point in all_points
            ]


            bounding_box = {

                "xmin": min(xs),
                "xmax": max(xs),

                "ymin": min(ys),
                "ymax": max(ys),

                "zmin": min(zs),
                "zmax": max(zs)

            }

        else:

            bounding_box = None


        contours.append({

            "contour_index":
                component_index,

            "edge_count":
                len(contour_edges),

            "total_length":
                total_length,

            "bounding_box":
                bounding_box,

            "edges":
                contour_edges

        })


    # --------------------------------------------------------
    # LONGEST FIRST
    # --------------------------------------------------------

    contours.sort(

        key=lambda contour:
            contour["total_length"],

        reverse=True

    )


    # --------------------------------------------------------
    # RE-INDEX
    # --------------------------------------------------------

    for index, contour in enumerate(
        contours
    ):

        contour["contour_index"] = index


    return contours


# ============================================================
# MAIN ANALYSIS
# ============================================================

def analyze_parting_line(
    step_path,
    parting_direction=None
):

    # --------------------------------------------------------
    # DEFAULT PARTING DIRECTION
    # --------------------------------------------------------

    if parting_direction is None:

        parting_direction = {

            "x": 0,
            "y": 0,
            "z": 1

        }


    # --------------------------------------------------------
    # NORMALIZE
    # --------------------------------------------------------

    dx = float(
        parting_direction.get(
            "x",
            0
        )
    )

    dy = float(
        parting_direction.get(
            "y",
            0
        )
    )

    dz = float(
        parting_direction.get(
            "z",
            1
        )
    )


    dx, dy, dz = normalize_vector(
        dx,
        dy,
        dz
    )


    if (
        dx == 0
        and
        dy == 0
        and
        dz == 0
    ):

        raise ValueError(
            "Parting direction cannot be zero."
        )


    # --------------------------------------------------------
    # IMPORT STEP
    # --------------------------------------------------------

    model = cq.importers.importStep(
        step_path
    )


    if model is None:

        raise ValueError(
            "Unable to import STEP model."
        )


    # --------------------------------------------------------
    # FACE ANALYSIS
    # --------------------------------------------------------

    face_data = get_face_data(

        model,

        dx,
        dy,
        dz

    )


    # --------------------------------------------------------
    # EDGE MAP
    # --------------------------------------------------------

    edge_map = build_edge_map(
        face_data
    )


    # --------------------------------------------------------
    # CANDIDATE EDGES
    # --------------------------------------------------------

    candidate_edges = detect_candidate_edges(

        edge_map,

        dx,
        dy,
        dz

    )


    # --------------------------------------------------------
    # CONNECTED CONTOURS
    # --------------------------------------------------------

    contours = build_contours(
        candidate_edges
    )


    # --------------------------------------------------------
    # FILTERED EDGES
    # --------------------------------------------------------

    filtered_edges = []

    for contour in contours:

        filtered_edges.extend(
            contour["edges"]
        )


    # --------------------------------------------------------
    # TOTAL PARTING LENGTH
    # --------------------------------------------------------

    total_parting_length = sum(

        contour["total_length"]

        for contour in contours

    )


    # --------------------------------------------------------
    # MODEL BOUNDING BOX
    # --------------------------------------------------------

    try:

        bbox = model.val().BoundingBox()

        bounding_box = {

            "xmin": float(bbox.xmin),
            "xmax": float(bbox.xmax),

            "ymin": float(bbox.ymin),
            "ymax": float(bbox.ymax),

            "zmin": float(bbox.zmin),
            "zmax": float(bbox.zmax)

        }

    except Exception:

        bounding_box = None


    # --------------------------------------------------------
    # MODEL CENTER
    # --------------------------------------------------------

    try:

        center = model.val().Center()

        model_center = {

            "x": float(center.x),
            "y": float(center.y),
            "z": float(center.z)

        }

    except Exception:

        model_center = {

            "x": 0.0,
            "y": 0.0,
            "z": 0.0

        }


    # --------------------------------------------------------
    # FACE STATISTICS
    # --------------------------------------------------------

    positive_faces = sum(

        1

        for face in face_data

        if face["classification"]
        == "positive"

    )


    negative_faces = sum(

        1

        for face in face_data

        if face["classification"]
        == "negative"

    )


    neutral_faces = sum(

        1

        for face in face_data

        if face["classification"]
        == "neutral"

    )


    # --------------------------------------------------------
    # CONTOUR STATISTICS
    # --------------------------------------------------------

    closed_contours = 0
    open_contours = 0


    for contour in contours:

        edges = contour["edges"]

        if not edges:
            continue


        endpoint_counts = {}


        for edge in edges:

            points = edge["points"]

            if len(points) < 2:
                continue


            start = point_key(
                points[0]
            )

            end = point_key(
                points[-1]
            )


            endpoint_counts[start] = (
                endpoint_counts.get(
                    start,
                    0
                )
                + 1
            )


            endpoint_counts[end] = (
                endpoint_counts.get(
                    end,
                    0
                )
                + 1
            )


        if endpoint_counts and all(

            count >= 2

            for count in
            endpoint_counts.values()

        ):

            closed_contours += 1

        else:

            open_contours += 1


    # ========================================================
    # FINAL RESULT
    # ========================================================

    return {

        "success": True,

        # ----------------------------------------------------
        # PARTING DIRECTION
        # ----------------------------------------------------

        "parting_direction": {

            "x": dx,
            "y": dy,
            "z": dz

        },

        # ----------------------------------------------------
        # PARTING PLANE
        # ----------------------------------------------------

        "parting_plane": {

            "origin":
                model_center,

            "normal": {

                "x": dx,
                "y": dy,
                "z": dz

            }

        },

        # ----------------------------------------------------
        # MODEL CENTER
        # Used by frontend to align
        # parting line with centered STL
        # ----------------------------------------------------

        "model_center":
            model_center,

        # ----------------------------------------------------
        # STATISTICS
        # ----------------------------------------------------

        "statistics": {

            "total_faces":
                len(face_data),

            "positive_faces":
                positive_faces,

            "negative_faces":
                negative_faces,

            "neutral_faces":
                neutral_faces,

            "total_edges":
                len(edge_map),

            "candidate_edges":
                len(candidate_edges),

            "filtered_edges":
                len(filtered_edges),

            "contour_count":
                len(contours),

            "closed_contours":
                closed_contours,

            "open_contours":
                open_contours,

            "total_parting_length":
                total_parting_length

        },

        # ----------------------------------------------------
        # MODEL BOUNDING BOX
        # ----------------------------------------------------

        "bounding_box":
            bounding_box,

        # ----------------------------------------------------
        # ACTUAL PARTING CONTOURS
        # ----------------------------------------------------

        "parting_contours":
            contours,

        # ----------------------------------------------------
        # COMPATIBILITY
        # ----------------------------------------------------

        "parting_edges":
            filtered_edges

    }