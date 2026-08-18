import "./CADAnalysis.css";

import { useEffect, useState } from "react";

import Sidebar from "../../components/Sidebar/Sidebar";
import Navbar from "../../components/Navbar/Navbar";

import CADViewer from "../../components/CADViewer/CADViewer";


/* =========================================================
   BACKEND
========================================================= */

const API_URL = "https://cms-pro-backend.onrender.com";


/* =========================================================
   FORMAT LABEL
========================================================= */

function formatLabel(key) {
  return String(key)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}


/* =========================================================
   FORMAT VALUE
========================================================= */

function formatValue(value) {

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "-";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }

  return String(value);
}


/* =========================================================
   CALCULATION GROUP
========================================================= */

function CalculationGroup({
  title,
  icon,
  data,
}) {

  if (
    data === null ||
    data === undefined
  ) {
    return null;
  }


  /* -----------------------------------------
     SIMPLE VALUE
  ----------------------------------------- */

  if (
    typeof data !== "object" ||
    Array.isArray(data)
  ) {

    return (
      <div className="calculation-group">

        <div className="calculation-group-header">

          <span>
            {icon}
          </span>

          <h4>
            {title}
          </h4>

        </div>


        <div className="calculation-grid">

          <div className="calculation-box">

            <span>
              Value
            </span>

            <strong>
              {formatValue(data)}
            </strong>

          </div>

        </div>

      </div>
    );
  }


  /* -----------------------------------------
     OBJECT
  ----------------------------------------- */

  return (

    <div className="calculation-group">

      <div className="calculation-group-header">

        <span>
          {icon}
        </span>

        <h4>
          {title}
        </h4>

      </div>


      <div className="calculation-grid">

        {Object.entries(data).map(
          ([key, value]) => (

            <div
              className="calculation-box"
              key={key}
            >

              <span>
                {formatLabel(key)}
              </span>


              {typeof value === "object" &&
              value !== null ? (

                <strong className="nested-value">

                  {formatValue(value)}

                </strong>

              ) : (

                <strong>

                  {formatValue(value)}

                </strong>

              )}

            </div>

          )
        )}

      </div>

    </div>

  );
}


/* =========================================================
   CALCULATION ICON
========================================================= */

function getCalculationIcon(key) {

  const icons = {

    material: "🧱",

    casting_weight: "⚖️",

    projected_area: "📐",

    clamping_force: "🔩",

    machining: "⚙️",

    machining_allowance: "⚙️",

    draft: "📏",

    draft_angle: "📏",

    preliminary_die_size: "🧰",

    die_size: "🧰",

    shot_weight: "⚖️",

    injection_pressure: "💨",

    gate_area: "🚪",

    runner: "〰️",

    overflow: "🌊",

    cooling: "❄️",

    cycle_time: "⏱️",

    machine: "🏭",

  };

  return icons[key] || "📊";
}


/* =========================================================
   READ API ERROR
========================================================= */

async function getApiError(response) {

  let message = "";

  try {

    const data =
      await response.json();

    message =
      data?.detail ||
      data?.message ||
      "";

  } catch {
    // ignore JSON parse error
  }


  if (response.status === 404) {

    return (
      "Parting Line API not found on the backend. " +
      "Please redeploy cms-pro-backend on Render."
    );

  }


  if (response.status === 400) {

    return (
      message ||
      "Invalid CAD file or request."
    );

  }


  if (response.status === 500) {

    return (
      message ||
      "CAD backend processing failed."
    );

  }


  return (
    message ||
    `Backend request failed (${response.status}).`
  );
}


/* =========================================================
   NORMALIZE PARTING LINE
========================================================= */

/*
 * Backend currently returns:
 *
 * parting_line: {
 *   parting_direction,
 *   parting_plane,
 *   statistics,
 *   parting_edges: [...]
 * }
 *
 * CADViewer expects:
 *
 * parting_contours: [
 *   {
 *     edges: [...]
 *   }
 * ]
 *
 * Therefore we normalize the backend result here.
 */

function normalizePartingLineResponse(data) {

  if (!data) {
    return null;
  }


  const partingLine =
    data.parting_line || data;


  if (!partingLine) {
    return null;
  }


  const edges =
    Array.isArray(
      partingLine.parting_edges
    )
      ? partingLine.parting_edges
      : [];


  /*
   * If backend already returns contours,
   * keep them.
   */

  if (
    Array.isArray(
      partingLine.parting_contours
    )
  ) {

    return {
      ...partingLine,
      parting_contours:
        partingLine.parting_contours
    };

  }


  /*
   * Convert parting_edges
   * into one contour.
   */

  return {

    ...partingLine,

    parting_contours: [

      {
        edges
      }

    ]

  };

}


/* =========================================================
   CAD ANALYSIS
========================================================= */

function CADAnalysis() {

  const [selectedFile, setSelectedFile] =
    useState(null);


  const [stlUrl, setStlUrl] =
    useState("");


  const [analysis, setAnalysis] =
    useState(null);


  const [partingLineResult, setPartingLineResult] =
    useState(null);


  const [loading, setLoading] =
    useState(false);


  const [error, setError] =
    useState("");


  const [partingLineError, setPartingLineError] =
    useState("");


  /* =======================================================
     CLEANUP STL URL
  ======================================================= */

  useEffect(() => {

    return () => {

      if (stlUrl) {

        URL.revokeObjectURL(
          stlUrl
        );

      }

    };

  }, [stlUrl]);


  /* =======================================================
     FILE SELECT
  ======================================================= */

  const handleFileChange = (
    event
  ) => {

    const file =
      event.target.files?.[0];


    if (!file) {
      return;
    }


    const extension =
      file.name
        .split(".")
        .pop()
        .toLowerCase();


    if (
      extension !== "stp" &&
      extension !== "step"
    ) {

      setError(
        "Only .stp or .step files are allowed."
      );

      setSelectedFile(null);

      return;

    }


    setError("");

    setPartingLineError("");

    setSelectedFile(file);

    setAnalysis(null);

    setPartingLineResult(null);


    if (stlUrl) {

      URL.revokeObjectURL(
        stlUrl
      );

      setStlUrl("");

    }

  };


  /* =======================================================
     REMOVE FILE
  ======================================================= */

  const removeFile = () => {

    setSelectedFile(null);

    setAnalysis(null);

    setPartingLineResult(null);

    setError("");

    setPartingLineError("");


    if (stlUrl) {

      URL.revokeObjectURL(
        stlUrl
      );

      setStlUrl("");

    }

  };


  /* =======================================================
     ANALYZE CAD
  ======================================================= */

  const handleAnalyze = async () => {

    if (!selectedFile) {

      setError(
        "Please select a STEP file first."
      );

      return;

    }


    setLoading(true);

    setError("");

    setPartingLineError("");

    setAnalysis(null);

    setPartingLineResult(null);


    try {

      /* =================================================
         1. ANALYZE STEP
      ================================================= */

      const formData =
        new FormData();


      formData.append(
        "file",
        selectedFile
      );


      const analysisResponse =
        await fetch(
          `${API_URL}/api/analyze-step`,
          {
            method: "POST",
            body: formData,
          }
        );


      if (!analysisResponse.ok) {

        throw new Error(
          await getApiError(
            analysisResponse
          )
        );

      }


      const analysisData =
        await analysisResponse.json();


      setAnalysis(
        analysisData
      );


      /* =================================================
         2. CONVERT STEP → STL
      ================================================= */

      const stlFormData =
        new FormData();


      stlFormData.append(
        "file",
        selectedFile
      );


      const stlResponse =
        await fetch(
          `${API_URL}/api/convert-step-to-stl`,
          {
            method: "POST",
            body: stlFormData,
          }
        );


      if (!stlResponse.ok) {

        throw new Error(
          await getApiError(
            stlResponse
          )
        );

      }


      /* =================================================
         3. RECEIVE STL
      ================================================= */

      const stlBlob =
        await stlResponse.blob();


      /* =================================================
         4. CREATE BROWSER URL
      ================================================= */

      const newStlUrl =
        URL.createObjectURL(
          stlBlob
        );


      /* =================================================
         5. CLEAN OLD URL
      ================================================= */

      if (stlUrl) {

        URL.revokeObjectURL(
          stlUrl
        );

      }


      setStlUrl(
        newStlUrl
      );


      /* =================================================
         6. PARTING LINE
      ================================================= */

      const partingFormData =
        new FormData();


      partingFormData.append(
        "file",
        selectedFile
      );


      const partingResponse =
        await fetch(
          `${API_URL}/api/parting-line`,
          {
            method: "POST",
            body: partingFormData,
          }
        );


      /*
       * IMPORTANT:
       *
       * Parting line failure should NOT destroy
       * the already loaded CAD model.
       */

      if (!partingResponse.ok) {

        const apiError =
          await getApiError(
            partingResponse
          );

        console.error(
          "Parting line API error:",
          apiError
        );

        setPartingLineError(
          apiError
        );

        setPartingLineResult(null);

        return;

      }


      /* =================================================
         7. PARTING LINE RESPONSE
      ================================================= */

      const partingData =
        await partingResponse.json();


      console.log(
        "Parting Line Response:",
        partingData
      );


      /* =================================================
         8. NORMALIZE RESPONSE
      ================================================= */

      const normalizedPartingLine =
        normalizePartingLineResponse(
          partingData
        );


      setPartingLineResult(
        normalizedPartingLine
      );


    } catch (err) {

      console.error(
        "CAD analysis error:",
        err
      );


      setError(
        err.message ||
        "Something went wrong."
      );

    } finally {

      setLoading(false);

    }

  };


  /* =======================================================
     CALCULATION DATA
  ======================================================= */

  const calculation =
    analysis?.calculation;


  /* =======================================================
     RENDER
  ======================================================= */

  return (

    <div className="cad-analysis-layout">

      {/* =================================================
          SIDEBAR
      ================================================= */}

      <Sidebar />


      {/* =================================================
          MAIN
      ================================================= */}

      <main className="cad-analysis-main">

        <Navbar />


        <div className="cad-analysis-content">


          {/* =================================================
              PAGE HEADER
          ================================================= */}

          <div className="cad-page-header">

            <div>

              <h1>
                📐 CAD Analysis
              </h1>

              <p>
                Upload a STEP file for automatic
                die casting calculation
              </p>

            </div>


            <div className="cad-status">

              <span className="status-dot" />

              CAD Engine Ready

            </div>

          </div>


          {/* =================================================
              ERROR
          ================================================= */}

          {error && (

            <div className="cad-error">

              ⚠️ {error}

            </div>

          )}


          {/* =================================================
              PARTING LINE ERROR
          ================================================= */}

          {partingLineError && (

            <div
              className="cad-error"
              style={{
                marginTop: "10px"
              }}
            >

              ⚠️ Parting Line:{" "}
              {partingLineError}

            </div>

          )}


          {/* =================================================
              UPLOAD CARD
          ================================================= */}

          <section className="cad-upload-card">

            <div className="upload-heading">

              <div className="upload-icon">
                📐
              </div>


              <div>

                <h2>
                  Upload CAD Model
                </h2>

                <p>
                  Select a STEP file for automatic
                  CAD analysis and die casting
                  calculation.
                </p>

              </div>

            </div>


            {/* FILE INPUT */}

            <label className="cad-file-input">

              <input
                type="file"
                accept=".stp,.step"
                onChange={
                  handleFileChange
                }
              />


              <span className="file-icon">
                📄
              </span>


              <span>
                Choose STEP File
              </span>

            </label>


            {/* SELECTED FILE */}

            {selectedFile && (

              <div className="selected-file">

                <div>

                  <span className="selected-file-icon">
                    📄
                  </span>


                  <div>

                    <strong>
                      {selectedFile.name}
                    </strong>


                    <small>
                      {(
                        selectedFile.size /
                        1024
                      ).toFixed(1)} KB
                    </small>

                  </div>

                </div>


                <button
                  type="button"
                  onClick={
                    removeFile
                  }
                  title="Remove file"
                >
                  ✕
                </button>

              </div>

            )}


            {/* ANALYZE BUTTON */}

            <button
              className="analyze-cad-btn"
              onClick={
                handleAnalyze
              }
              disabled={
                !selectedFile ||
                loading
              }
            >

              {loading
                ? "Analyzing CAD Model..."
                : "Analyze CAD Model"}

            </button>

          </section>


          {/* =================================================
              CAD VIEWER
          ================================================= */}

          <section className="cad-viewer-section">

            <div className="section-heading">

              <div>

                <h2>
                  📦 CAD Model View
                </h2>

                <p>
                  Interactive 3D model preview
                </p>

              </div>


              <div className="viewer-status">

                <span />

                {stlUrl
                  ? "Model Loaded"
                  : "Ready"}

              </div>

            </div>


            <div className="cad-viewer-container">

              <CADViewer
                stlUrl={stlUrl}
                partingLine={
                  partingLineResult
                }
              />

            </div>

          </section>


          {/* =================================================
              ANALYSIS RESULT
          ================================================= */}

          {analysis && (

            <section className="cad-result-card">


              {/* =================================================
                  RESULT HEADER
              ================================================= */}

              <div className="analysis-result-header">

                <div>

                  <h2>
                    📊 Analysis Result
                  </h2>

                  <p>
                    {analysis.file?.name ||
                      selectedFile?.name}
                  </p>

                </div>


                <span className="analysis-success">

                  ✓ Analysis Complete

                </span>

              </div>


              {/* =================================================
                  MODEL GEOMETRY
              ================================================= */}

              {analysis.geometry && (

                <div className="analysis-section">

                  <div className="analysis-section-title">

                    <span className="analysis-section-icon">
                      📐
                    </span>


                    <div>

                      <h3>
                        Model Geometry
                      </h3>

                      <p>
                        CAD model geometric information
                      </p>

                    </div>

                  </div>


                  <div className="result-grid">


                    <div className="result-box">

                      <span>
                        Solids
                      </span>

                      <strong>
                        {analysis.geometry.solids ?? "-"}
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Faces
                      </span>

                      <strong>
                        {analysis.geometry.faces ?? "-"}
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Edges
                      </span>

                      <strong>
                        {analysis.geometry.edges ?? "-"}
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Vertices
                      </span>

                      <strong>
                        {analysis.geometry.vertices ?? "-"}
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Length
                      </span>

                      <strong>
                        {analysis.geometry.bounding_box?.length_x ?? "-"}
                        {" "}mm
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Width
                      </span>

                      <strong>
                        {analysis.geometry.bounding_box?.width_y ?? "-"}
                        {" "}mm
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Height
                      </span>

                      <strong>
                        {analysis.geometry.bounding_box?.height_z ?? "-"}
                        {" "}mm
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Volume
                      </span>

                      <strong>
                        {analysis.geometry.volume_mm3 ?? "-"}
                        {" "}mm³
                      </strong>

                    </div>

                  </div>

                </div>

              )}


              {/* =================================================
                  PARTING LINE ANALYSIS
              ================================================= */}

              {partingLineResult && (

                <div className="analysis-section">

                  <div className="analysis-section-title">

                    <span className="analysis-section-icon">
                      ✂️
                    </span>


                    <div>

                      <h3>
                        Parting Line Analysis
                      </h3>

                      <p>
                        Automatic mold parting line detection
                      </p>

                    </div>

                  </div>


                  <div className="result-grid">


                    <div className="result-box">

                      <span>
                        Parting Direction
                      </span>

                      <strong>

                        {[
                          partingLineResult
                            .parting_direction?.x,

                          partingLineResult
                            .parting_direction?.y,

                          partingLineResult
                            .parting_direction?.z,

                        ]
                          .map((value) =>
                            Number(
                              value ?? 0
                            ).toFixed(3)
                          )
                          .join(", ")}

                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Candidate Edges
                      </span>

                      <strong>
                        {
                          partingLineResult
                            .statistics
                            ?.candidate_edges ??
                          "-"
                        }
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Parting Edge Count
                      </span>

                      <strong>
                        {
                          partingLineResult
                            .parting_edges
                            ?.length ??
                          0
                        }
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Total Parting Length
                      </span>

                      <strong>

                        {Number(
                          partingLineResult
                            .statistics
                            ?.total_parting_length ??
                          0
                        ).toFixed(2)}

                        {" "}mm

                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Positive Faces
                      </span>

                      <strong>
                        {
                          partingLineResult
                            .statistics
                            ?.positive_faces ??
                          "-"
                        }
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Negative Faces
                      </span>

                      <strong>
                        {
                          partingLineResult
                            .statistics
                            ?.negative_faces ??
                          "-"
                        }
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Neutral Faces
                      </span>

                      <strong>
                        {
                          partingLineResult
                            .statistics
                            ?.neutral_faces ??
                          "-"
                        }
                      </strong>

                    </div>


                    <div className="result-box">

                      <span>
                        Total Faces
                      </span>

                      <strong>
                        {
                          partingLineResult
                            .statistics
                            ?.total_faces ??
                          "-"
                        }
                      </strong>

                    </div>

                  </div>

                </div>

              )}


              {/* =================================================
                  DIE CASTING CALCULATION
              ================================================= */}

              {calculation && (

                <div className="calculation-container">

                  <div className="analysis-section-title">

                    <span className="analysis-section-icon">
                      ⚙️
                    </span>


                    <div>

                      <h3>
                        Die Casting Calculation
                      </h3>

                      <p>
                        Automatic manufacturing
                        calculation results
                      </p>

                    </div>

                  </div>


                  <div className="calculation-groups">

                    {Object.entries(
                      calculation
                    ).map(
                      ([key, value]) => (

                        <CalculationGroup

                          key={key}

                          title={
                            formatLabel(key)
                          }

                          icon={
                            getCalculationIcon(
                              key
                            )
                          }

                          data={value}

                        />

                      )
                    )}

                  </div>

                </div>

              )}


              {/* =================================================
                  NO CALCULATION DATA
              ================================================= */}

              {!calculation && (

                <div className="calculation-empty">

                  <div>
                    📊
                  </div>

                  <h3>
                    Analysis Completed
                  </h3>

                  <p>
                    Geometry analysis is available,
                    but no die casting calculation
                    data was returned by the backend.
                  </p>

                </div>

              )}

            </section>

          )}

        </div>

      </main>

    </div>

  );

}


export default CADAnalysis;