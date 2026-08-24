from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from cad.step_reader import analyze_step
from cad.parting_line import analyze_parting_line
from calculation_engine import calculate_die_casting

import tempfile
import os
import uuid
import traceback

import cadquery as cq


# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title="CMS Pro Die Casting API",
    version="1.3.0",
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get("/")
def root():
    return {
        "status": "ok",
        "message": "CMS Pro Die Casting Backend is running",
        "version": "1.3.0",
        "apis": {
            "analyze_step": "/api/analyze-step",
            "convert_stl": "/api/convert-step-to-stl",
            "parting_line": "/api/parting-line",
        },
    }


# ============================================================
# STEP ANALYSIS
# ============================================================

@app.post("/api/analyze-step")
async def analyze_step_file(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file selected")

    extension = os.path.splitext(file.filename)[1].lower()
    if extension not in (".stp", ".step"):
        raise HTTPException(
            status_code=400,
            detail="Only .stp or .step files are allowed",
        )

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension,
        ) as temp_file:
            temp_file.write(await file.read())
            temp_path = temp_file.name

        geometry = analyze_step(temp_path)
        calculation = calculate_die_casting(geometry)

        return {
            "success": True,
            "file": {"name": file.filename},
            "geometry": geometry,
            "calculation": calculation,
        }

    except Exception as error:
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"STEP analysis failed: {error}",
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


# ============================================================
# STEP -> STL
# ============================================================

@app.post("/api/convert-step-to-stl")
async def convert_step_to_stl(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file selected")

    extension = os.path.splitext(file.filename)[1].lower()
    if extension not in (".stp", ".step"):
        raise HTTPException(
            status_code=400,
            detail="Only .stp or .step files are allowed",
        )

    step_path = None
    stl_path = None

    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension,
        ) as temp_file:
            temp_file.write(await file.read())
            step_path = temp_file.name

        model = cq.importers.importStep(step_path)
        if model is None:
            raise ValueError("Unable to import STEP model")

        stl_path = os.path.join(
            tempfile.gettempdir(),
            f"{uuid.uuid4().hex}.stl",
        )

        cq.exporters.export(
            model,
            stl_path,
            cq.exporters.ExportTypes.STL,
        )

        with open(stl_path, "rb") as stl_file:
            stl_data = stl_file.read()

        return Response(
            content=stl_data,
            media_type="model/stl",
            headers={
                "Content-Disposition": (
                    "inline; "
                    f'filename="{file.filename}.stl"'
                )
            },
        )

    except Exception as error:
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"STL conversion failed: {error}",
        )

    finally:
        if step_path and os.path.exists(step_path):
            try:
                os.remove(step_path)
            except OSError:
                pass

        if stl_path and os.path.exists(stl_path):
            try:
                os.remove(stl_path)
            except OSError:
                pass


# ============================================================
# PARTING DIRECTION HELPERS
# ============================================================

def parse_direction_string(direction: str):
    value = (direction or "Z+").strip().upper()

    directions = {
        "X+": (1.0, 0.0, 0.0),
        "X-": (-1.0, 0.0, 0.0),
        "Y+": (0.0, 1.0, 0.0),
        "Y-": (0.0, -1.0, 0.0),
        "Z+": (0.0, 0.0, 1.0),
        "Z-": (0.0, 0.0, -1.0),
    }

    if value not in directions:
        raise HTTPException(
            status_code=400,
            detail="Invalid pull direction. Use X+, X-, Y+, Y-, Z+ or Z-.",
        )

    return directions[value]


def normalize_vector(x, y, z):
    length = (x * x + y * y + z * z) ** 0.5
    if length <= 1e-12:
        raise HTTPException(
            status_code=400,
            detail="Pull vector cannot be zero.",
        )

    return x / length, y / length, z / length


# ============================================================
# PARTING LINE
# ============================================================

@app.post("/api/parting-line")
async def parting_line_analysis(
    file: UploadFile = File(...),
    direction: str = Form("Z+"),
    x: float | None = Form(None),
    y: float | None = Form(None),
    z: float | None = Form(None),
):
    """
    Accepts either:
      - direction=Z+ / Z- / X+ / X- / Y+ / Y-
    OR
      - explicit x, y, z vector

    Explicit x/y/z wins when all three are supplied.
    """

    if not file.filename:
        raise HTTPException(status_code=400, detail="No file selected")

    extension = os.path.splitext(file.filename)[1].lower()
    if extension not in (".stp", ".step"):
        raise HTTPException(
            status_code=400,
            detail="Only .stp or .step files are allowed",
        )

    # --------------------------------------------------------
    # Resolve pull vector
    # --------------------------------------------------------
    if x is not None and y is not None and z is not None:
        direction_vector = normalize_vector(
            float(x),
            float(y),
            float(z),
        )
        selected_direction = "VECTOR"
    else:
        direction_vector = parse_direction_string(direction)
        selected_direction = (direction or "Z+").upper()

    temp_path = None

    try:
        print("\n" + "=" * 70)
        print("[PARTING API] NEW REQUEST")
        print("[PARTING API] File:", file.filename)
        print("[PARTING API] Direction:", selected_direction)
        print("[PARTING API] Vector:", direction_vector)
        print("=" * 70)

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension,
        ) as temp_file:
            temp_file.write(await file.read())
            temp_path = temp_file.name

        result = analyze_parting_line(
            temp_path,
            direction_vector,
        )

        # Keep both the modern result and compatibility fields.
        result = result if isinstance(result, dict) else {"result": result}
        result["parting_direction"] = {
            "selected": selected_direction,
            "x": direction_vector[0],
            "y": direction_vector[1],
            "z": direction_vector[2],
        }

        print(
            "[PARTING API] contours:",
            result.get("contour_count", len(result.get("contours", []))),
        )
        print("[PARTING API] SUCCESS")

        return result

    except HTTPException:
        raise

    except Exception as error:
        print("\n" + "#" * 70)
        print("PARTING LINE ERROR")
        print("#" * 70)
        traceback.print_exc()
        print("#" * 70 + "\n")

        raise HTTPException(
            status_code=500,
            detail=f"Parting line analysis failed: {error}",
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass