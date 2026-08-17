import cadquery as cq


def analyze_step(file_path):
    """
    STEP/STP model read करून basic geometry information return करतो.
    """

    model = cq.importers.importStep(file_path)

    solids = model.solids().vals()
    faces = model.faces().vals()
    edges = model.edges().vals()
    vertices = model.vertices().vals()

    if not solids:
        raise ValueError("STEP file मध्ये solid सापडला नाही.")

    # First solid
    shape = solids[0]

    # Bounding box
    bbox = shape.BoundingBox()

    # Volume
    volume = shape.Volume()

    # Center of mass
    center = shape.Center()

    return {
        "solids": len(solids),
        "faces": len(faces),
        "edges": len(edges),
        "vertices": len(vertices),

        "bounding_box": {
            "length_x": round(bbox.xlen, 3),
            "width_y": round(bbox.ylen, 3),
            "height_z": round(bbox.zlen, 3),
        },

        "volume_mm3": round(volume, 3),

        "center_of_mass": {
            "x": round(center.x, 3),
            "y": round(center.y, 3),
            "z": round(center.z, 3),
        }
    }