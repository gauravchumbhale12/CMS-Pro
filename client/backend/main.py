from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from cad.step_reader import analyze_step
from cad.parting_line import analyze_parting_line

from calculation_engine import calculate_die_casting

import tempfile
import os
import uuid

import cadquery as cq


# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title="CMS Pro Die Casting API",
    version="1.1.0"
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

        "message":
            "CMS Pro Die Casting Backend is running",

        "version":
            "1.1.0",
    }


# ============================================================
# STEP ANALYSIS
# ============================================================

@app.post("/api/analyze-step")
async def analyze_step_file(
    file: UploadFile = File(...)
):

    if not file.filename:

        raise HTTPException(
            status_code=400,

            detail=
                "No file selected"
        )


    # --------------------------------------------------------
    # FILE TYPE
    # --------------------------------------------------------

    allowed_extensions = [
        ".stp",
        ".step",
    ]


    extension = os.path.splitext(
        file.filename
    )[1].lower()


    if extension not in allowed_extensions:

        raise HTTPException(
            status_code=400,

            detail=
                "Only .stp or .step files are allowed"
        )


    temp_path = None


    try:

        # ----------------------------------------------------
        # SAVE TEMP STEP
        # ----------------------------------------------------

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension
        ) as temp_file:

            content = await file.read()

            temp_file.write(
                content
            )

            temp_path = temp_file.name


        # ----------------------------------------------------
        # GEOMETRY ANALYSIS
        # ----------------------------------------------------

        geometry = analyze_step(
            temp_path
        )


        # ----------------------------------------------------
        # DIE CASTING CALCULATION
        # ----------------------------------------------------

        calculation = calculate_die_casting(
            geometry
        )


        # ----------------------------------------------------
        # RESPONSE
        # ----------------------------------------------------

        return {

            "success": True,

            "file": {

                "name":
                    file.filename,

            },

            "geometry":
                geometry,

            "calculation":
                calculation,

        }


    except Exception as error:

        raise HTTPException(
            status_code=500,

            detail=str(error)
        )


    finally:

        # ----------------------------------------------------
        # DELETE TEMP FILE
        # ----------------------------------------------------

        if (
            temp_path
            and
            os.path.exists(temp_path)
        ):

            os.remove(
                temp_path
            )


# ============================================================
# STEP → STL
# ============================================================

@app.post("/api/convert-step-to-stl")
async def convert_step_to_stl(
    file: UploadFile = File(...)
):

    if not file.filename:

        raise HTTPException(
            status_code=400,

            detail=
                "No file selected"
        )


    # --------------------------------------------------------
    # FILE TYPE
    # --------------------------------------------------------

    allowed_extensions = [
        ".stp",
        ".step",
    ]


    extension = os.path.splitext(
        file.filename
    )[1].lower()


    if extension not in allowed_extensions:

        raise HTTPException(
            status_code=400,

            detail=
                "Only .stp or .step files are allowed"
        )


    step_path = None
    stl_path = None


    try:

        # ----------------------------------------------------
        # TEMP STEP FILE
        # ----------------------------------------------------

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension
        ) as temp_file:

            content = await file.read()

            temp_file.write(
                content
            )

            step_path = temp_file.name


        # ----------------------------------------------------
        # IMPORT STEP
        # ----------------------------------------------------

        model = cq.importers.importStep(
            step_path
        )


        # ----------------------------------------------------
        # TEMP STL FILE
        # ----------------------------------------------------

        stl_filename = (
            f"{uuid.uuid4().hex}.stl"
        )


        stl_path = os.path.join(
            tempfile.gettempdir(),
            stl_filename
        )


        # ----------------------------------------------------
        # EXPORT STL
        # ----------------------------------------------------

        cq.exporters.export(
            model,

            stl_path,

            cq.exporters.ExportTypes.STL
        )


        # ----------------------------------------------------
        # READ STL
        # ----------------------------------------------------

        with open(
            stl_path,
            "rb"
        ) as stl_file:

            stl_data = (
                stl_file.read()
            )


        # ----------------------------------------------------
        # RETURN STL
        # ----------------------------------------------------

        return Response(

            content=stl_data,

            media_type="model/stl",

            headers={

                "Content-Disposition":
                    (
                        'inline; '
                        f'filename="{file.filename}.stl"'
                    )

            }

        )


    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=
                f"STL conversion failed: {error}"

        )


    finally:

        # ----------------------------------------------------
        # CLEAN STEP
        # ----------------------------------------------------

        if (
            step_path
            and
            os.path.exists(step_path)
        ):

            os.remove(
                step_path
            )


        # ----------------------------------------------------
        # CLEAN STL
        # ----------------------------------------------------

        if (
            stl_path
            and
            os.path.exists(stl_path)
        ):

            os.remove(
                stl_path
            )


# ============================================================
# PARTING LINE ANALYSIS
# ============================================================

@app.post("/api/parting-line")
async def parting_line_analysis(
    file: UploadFile = File(...)
):

    if not file.filename:

        raise HTTPException(
            status_code=400,

            detail=
                "No file selected"
        )


    # --------------------------------------------------------
    # FILE TYPE
    # --------------------------------------------------------

    allowed_extensions = [
        ".stp",
        ".step",
    ]


    extension = os.path.splitext(
        file.filename
    )[1].lower()


    if extension not in allowed_extensions:

        raise HTTPException(
            status_code=400,

            detail=
                "Only .stp or .step files are allowed"
        )


    temp_path = None


    try:

        # ----------------------------------------------------
        # SAVE TEMP STEP
        # ----------------------------------------------------

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension
        ) as temp_file:

            content = await file.read()

            temp_file.write(
                content
            )

            temp_path = temp_file.name


        # ----------------------------------------------------
        # DEFAULT PARTING DIRECTION
        #
        # Current first version:
        # Z axis
        # ----------------------------------------------------

        parting_direction = {

            "x": 0,

            "y": 0,

            "z": 1,

        }


        # ----------------------------------------------------
        # PARTING LINE ANALYSIS
        # ----------------------------------------------------

        result = analyze_parting_line(

            temp_path,

            parting_direction

        )


        # ----------------------------------------------------
        # RESPONSE
        # ----------------------------------------------------

        return {

            "success": True,

            "file": {

                "name":
                    file.filename,

            },

            "parting_line":
                result,

        }


    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=
                f"Parting line analysis failed: {error}"

        )


    finally:

        # ----------------------------------------------------
        # DELETE TEMP FILE
        # ----------------------------------------------------

        if (
            temp_path
            and
            os.path.exists(temp_path)
        ):

            os.remove(
                temp_path
            )