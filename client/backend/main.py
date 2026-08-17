from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from cad.step_reader import analyze_step
from calculation_engine import calculate_die_casting

import tempfile
import os
import uuid

import cadquery as cq


app = FastAPI(
    title="CMS Pro Die Casting API",
    version="1.0.0"
)


# =========================================
# CORS
# =========================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================
# HEALTH CHECK
# =========================================

@app.get("/")
def root():
    return {
        "status": "ok",
        "message": "CMS Pro Die Casting Backend is running"
    }


# =========================================
# STEP ANALYSIS
# =========================================

@app.post("/api/analyze-step")
async def analyze_step_file(
    file: UploadFile = File(...)
):

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="No file selected"
        )

    allowed_extensions = [".stp", ".step"]

    extension = os.path.splitext(
        file.filename
    )[1].lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only .stp or .step files are allowed"
        )

    temp_path = None

    try:

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension
        ) as temp_file:

            content = await file.read()

            temp_file.write(content)

            temp_path = temp_file.name


        # STEP geometry
        geometry = analyze_step(temp_path)

        # Die casting calculation
        calculation = calculate_die_casting(
            geometry
        )

        return {
            "success": True,

            "file": {
                "name": file.filename
            },

            "geometry": geometry,

            "calculation": calculation
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )

    finally:

        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


# =========================================
# STEP → STL
# =========================================

@app.post("/api/convert-step-to-stl")
async def convert_step_to_stl(
    file: UploadFile = File(...)
):

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="No file selected"
        )

    allowed_extensions = [".stp", ".step"]

    extension = os.path.splitext(
        file.filename
    )[1].lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only .stp or .step files are allowed"
        )

    step_path = None
    stl_path = None

    try:

        # ---------------------------------
        # Temporary STEP file
        # ---------------------------------

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension
        ) as temp_file:

            content = await file.read()

            temp_file.write(content)

            step_path = temp_file.name


        # ---------------------------------
        # Read STEP using CadQuery
        # ---------------------------------

        model = cq.importers.importStep(
            step_path
        )


        # ---------------------------------
        # Create temporary STL path
        # ---------------------------------

        stl_filename = (
            f"{uuid.uuid4().hex}.stl"
        )

        stl_path = os.path.join(
            tempfile.gettempdir(),
            stl_filename
        )


        # ---------------------------------
        # Export STL
        # ---------------------------------

        cq.exporters.export(
            model,
            stl_path,
            cq.exporters.ExportTypes.STL
        )


        # ---------------------------------
        # Read STL
        # ---------------------------------

        with open(
            stl_path,
            "rb"
        ) as stl_file:

            stl_data = stl_file.read()


        from fastapi.responses import Response

        return Response(
            content=stl_data,
            media_type="model/stl",
            headers={
                "Content-Disposition":
                    f'inline; filename="{file.filename}.stl"'
            }
        )


    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"STL conversion failed: {error}"
        )


    finally:

        if step_path and os.path.exists(step_path):
            os.remove(step_path)

        if stl_path and os.path.exists(stl_path):
            os.remove(stl_path)