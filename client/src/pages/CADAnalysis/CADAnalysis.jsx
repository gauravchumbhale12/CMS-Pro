import "./CADAnalysis.css";

import { useEffect, useState } from "react";

import Sidebar from "../../components/Sidebar/Sidebar";
import Navbar from "../../components/Navbar/Navbar";

import CADViewer from "../../components/CADViewer/CADViewer";


/* =========================================================
   BACKEND
========================================================= */

const API_URL = "http://127.0.0.1:8000";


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
      message ||
      "Parting Line API not found on the local CAD backend."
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

  // The current local backend returns the actual parting result
  // directly: direction, undercut, parting_plane, contours,
  // parting_edges, etc. Keep that structure intact for CADViewer.
  if (data.parting_line && typeof data.parting_line === "object") {
    return {
      ...data.parting_line,
      parting_direction:
        data.parting_direction || data.parting_line.direction,
    };
  }

  return data;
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

  // Pull / die-opening direction.
  const [pullVector, setPullVector] = useState({
    x: 0,
    y: 0,
    z: 1,
  });

  const setPresetVector = (x, y, z) => {
    setPullVector({ x, y, z });
  };

  const updatePullVector = (axis, value) => {
    setPullVector((current) => ({
      ...current,
      [axis]: value,
    }));
  };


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
      setError("Please select a STEP file first.");
      return;
    }

    setLoading(true);
    setError("");
    setPartingLineError("");
    setAnalysis(null);
    setPartingLineResult(null);

    const directionMagnitude = Math.sqrt(
      Number(pullVector.x) ** 2 +
      Number(pullVector.y) ** 2 +
      Number(pullVector.z) ** 2
    );

    if (!Number.isFinite(directionMagnitude) || directionMagnitude < 1e-9) {
      setError("Pull direction vector cannot be 0,0,0.");
      setLoading(false);
      return;
    }

    try {
      // =====================================================
      // 1. ANALYZE STEP
      // =====================================================

      const analysisFormData = new FormData();
      analysisFormData.append("file", selectedFile);

      console.log(
        "CAD API:",
        `${API_URL}/api/analyze-step`
      );

      console.time("CAD analyze-step");

      const analysisResponse = await fetch(
        `${API_URL}/api/analyze-step`,
        {
          method: "POST",
          body: analysisFormData,
        }
      );

      if (!analysisResponse.ok) {
        throw new Error(
          await getApiError(analysisResponse)
        );
      }

      const analysisData = await analysisResponse.json();
      console.timeEnd("CAD analyze-step");

      console.log(
        "Analyze STEP Response:",
        analysisData
      );

      setAnalysis(analysisData);

      // =====================================================
      // 2. PREPARE STL + PARTING LINE REQUESTS
      // =====================================================

      const stlFormData = new FormData();
      stlFormData.append("file", selectedFile);

      const partingFormData = new FormData();
      partingFormData.append("file", selectedFile);
      partingFormData.append("x", String(Number(pullVector.x) || 0));
      partingFormData.append("y", String(Number(pullVector.y) || 0));
      partingFormData.append("z", String(Number(pullVector.z) || 0));

      console.log(
        "Parting Vector:",
        pullVector
      );

      console.log(
        "CAD API:",
        `${API_URL}/api/convert-step-to-stl`
      );

      console.log(
        "CAD API:",
        `${API_URL}/api/parting-line`
      );

      console.time("CAD STL + Parting");

      // Start both requests together.
      const stlPromise = fetch(
        `${API_URL}/api/convert-step-to-stl`,
        {
          method: "POST",
          body: stlFormData,
        }
      );

      const partingPromise = fetch(
        `${API_URL}/api/parting-line`,
        {
          method: "POST",
          body: partingFormData,
        }
      );

      // =====================================================
      // 3. WAIT FOR BOTH REQUESTS
      // =====================================================

      const [stlResponse, partingResponse] =
        await Promise.all([
          stlPromise,
          partingPromise,
        ]);

      // =====================================================
      // 4. STL RESPONSE
      // =====================================================

      if (!stlResponse.ok) {
        throw new Error(
          await getApiError(stlResponse)
        );
      }

      const stlBlob = await stlResponse.blob();

      console.log(
        "STL received:",
        stlBlob.size,
        "bytes"
      );

      const newStlUrl =
        URL.createObjectURL(stlBlob);

      if (stlUrl) {
        URL.revokeObjectURL(stlUrl);
      }

      setStlUrl(newStlUrl);

      // =====================================================
      // 5. PARTING LINE RESPONSE
      // =====================================================

      if (!partingResponse.ok) {
        const apiError =
          await getApiError(partingResponse);

        console.error(
          "Parting line API error:",
          apiError
        );

        setPartingLineError(apiError);
        setPartingLineResult(null);
      } else {
        const partingData =
          await partingResponse.json();

        console.log(
          "PARTING LINE RESPONSE:",
          partingData
        );

        const normalizedPartingLine =
          normalizePartingLineResponse(
            partingData
          );

        setPartingLineResult(
          normalizedPartingLine
        );

        console.log(
          "FINAL PARTING LINE:",
          normalizedPartingLine
        );
      }

      console.timeEnd("CAD STL + Parting");

    } catch (err) {
      console.error(
        "CAD analysis error:",
        err
      );

      setError(
        err?.message ||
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


            {/* =================================================
                PULL / DIE-OPENING VECTOR
            ================================================= */}

            <div
              className="pull-vector-panel"
              style={{
                marginTop: "18px",
                padding: "16px",
                border: "1px solid rgba(148, 163, 184, 0.18)",
                borderRadius: "12px",
                background: "rgba(2, 6, 23, 0.55)",
              }}
            >

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h3 style={{ margin: 0 }}>
                    Die Opening / Parting Direction
                  </h3>
                  <p
                    style={{
                      margin: "5px 0 0",
                      opacity: 0.7,
                    }}
                  >
                    Enter the pull vector used for undercut and parting-plane analysis.
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  {[
                    ["Z+", 0, 0, 1],
                    ["Z-", 0, 0, -1],
                    ["X+", 1, 0, 0],
                    ["X-", -1, 0, 0],
                    ["Y+", 0, 1, 0],
                    ["Y-", 0, -1, 0],
                  ].map(([label, x, y, z]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setPresetVector(x, y, z)}
                      style={{
                        padding: "7px 11px",
                        borderRadius: "8px",
                        border: "1px solid rgba(96, 165, 250, 0.35)",
                        background: "rgba(37, 99, 235, 0.16)",
                        color: "inherit",
                        cursor: "pointer",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: "12px",
                  marginTop: "14px",
                }}
              >
                {["x", "y", "z"].map((axis) => (
                  <label
                    key={axis}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                      fontWeight: 600,
                    }}
                  >
                    <span>{axis.toUpperCase()}</span>
                    <input
                      type="number"
                      step="0.001"
                      value={pullVector[axis]}
                      onChange={(event) =>
                        updatePullVector(
                          axis,
                          event.target.value
                        )
                      }
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        padding: "10px 12px",
                        borderRadius: "8px",
                        border: "1px solid rgba(148, 163, 184, 0.25)",
                        background: "#020617",
                        color: "inherit",
                      }}
                    />
                  </label>
                ))}
              </div>

              <div
                style={{
                  marginTop: "10px",
                  fontFamily: "monospace",
                  opacity: 0.8,
                }}
              >
                Vector: ({pullVector.x}, {pullVector.y}, {pullVector.z})
              </div>
            </div>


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
              IMPORTANT: CADViewer already contains its own card/header.
              Do NOT wrap it in another CAD viewer card.
          ================================================= */}

          <CADViewer
            stlUrl={stlUrl}
            partingLine={partingLineResult}
          />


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
                        Pull Direction
                      </span>

                      <strong>
                        {[
                          partingLineResult?.parting_direction?.x ?? partingLineResult?.direction?.x,
                          partingLineResult?.parting_direction?.y ?? partingLineResult?.direction?.y,
                          partingLineResult?.parting_direction?.z ?? partingLineResult?.direction?.z,
                        ]
                          .map((value) => Number(value ?? 0).toFixed(3))
                          .join(", ")}
                      </strong>

                    </div>

                    <div className="result-box">
                      <span>Undercut Detected</span>
                      <strong>
                        {partingLineResult?.undercut?.detected ? "Yes" : "No"}
                      </strong>
                    </div>

                    <div className="result-box">
                      <span>Undercut Start Level</span>
                      <strong>
                        {partingLineResult?.undercut?.start_projection ?? "-"}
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