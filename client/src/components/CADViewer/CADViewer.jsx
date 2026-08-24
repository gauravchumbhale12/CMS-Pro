import "./CADViewer.css";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import * as THREE from "three";

/* =========================================================
   HELPERS
========================================================= */

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function getModelCenter(data) {
  if (!data) {
    return new THREE.Vector3(0, 0, 0);
  }

  const bbox =
    data.bounding_box ||
    data.boundingBox ||
    data.bbox;

  if (
    bbox &&
    toNumber(bbox.xmin) !== null &&
    toNumber(bbox.xmax) !== null &&
    toNumber(bbox.ymin) !== null &&
    toNumber(bbox.ymax) !== null &&
    toNumber(bbox.zmin) !== null &&
    toNumber(bbox.zmax) !== null
  ) {
    return new THREE.Vector3(
      (Number(bbox.xmin) + Number(bbox.xmax)) / 2,
      (Number(bbox.ymin) + Number(bbox.ymax)) / 2,
      (Number(bbox.zmin) + Number(bbox.zmax)) / 2
    );
  }

  const center =
    data.model_center ||
    data.modelCenter ||
    data.center_of_mass ||
    data.centerOfMass;

  if (center) {
    return new THREE.Vector3(
      Number(center.x) || 0,
      Number(center.y) || 0,
      Number(center.z) || 0
    );
  }

  if (data.parting_plane?.origin) {
    return new THREE.Vector3(
      Number(data.parting_plane.origin.x) || 0,
      Number(data.parting_plane.origin.y) || 0,
      Number(data.parting_plane.origin.z) || 0
    );
  }

  return new THREE.Vector3(0, 0, 0);
}


/* =========================================================
   BACKEND POINT -> THREE
========================================================= */

function convertPoint(point, modelCenter) {
  if (!point) return null;

  const x = toNumber(point.x);
  const y = toNumber(point.y);
  const z = toNumber(point.z);

  if (x === null || y === null || z === null) {
    return null;
  }

  return new THREE.Vector3(
    x - modelCenter.x,
    y - modelCenter.y,
    z - modelCenter.z
  );
}


/* =========================================================
   EXTRACT ACTUAL PARTING GEOMETRY

   Backend formats supported:

   parting_edges[].points

   parting_contours[].edges[].points

   contours[].edges[].points

   contours[].points

========================================================= */

function extractActualPartingLines(data) {
  if (!data) return [];

  const modelCenter = getModelCenter(data);

  const result = [];


  /* -------------------------------------------------------
     1. parting_edges
  ------------------------------------------------------- */

  if (Array.isArray(data.parting_edges)) {
    data.parting_edges.forEach((edge, index) => {
      if (!Array.isArray(edge?.points)) return;

      const points = edge.points
        .map((p) => convertPoint(p, modelCenter))
        .filter(Boolean);

      if (points.length >= 2) {
        result.push({
          id: `parting-edge-${index}`,
          points,
          source: "parting_edges"
        });
      }
    });
  }

  if (result.length > 0) {
    return result;
  }


  /* -------------------------------------------------------
     2. parting_contours
  ------------------------------------------------------- */

  if (Array.isArray(data.parting_contours)) {
    data.parting_contours.forEach((contour, contourIndex) => {
      if (!Array.isArray(contour?.edges)) return;

      contour.edges.forEach((edge, edgeIndex) => {
        if (!Array.isArray(edge?.points)) return;

        const points = edge.points
          .map((p) => convertPoint(p, modelCenter))
          .filter(Boolean);

        if (points.length >= 2) {
          result.push({
            id: `parting-contour-${contourIndex}-${edgeIndex}`,
            points,
            source: "parting_contours"
          });
        }
      });
    });
  }

  if (result.length > 0) {
    return result;
  }


  /* -------------------------------------------------------
     3. contours
  ------------------------------------------------------- */

  if (Array.isArray(data.contours)) {
    data.contours.forEach((contour, contourIndex) => {

      /* contours[].points */

      if (Array.isArray(contour?.points)) {
        const points = contour.points
          .map((p) => convertPoint(p, modelCenter))
          .filter(Boolean);

        if (points.length >= 2) {
          result.push({
            id: `contour-${contourIndex}`,
            points,
            source: "contours"
          });
        }

        return;
      }


      /* contours[].edges[].points */

      if (Array.isArray(contour?.edges)) {
        contour.edges.forEach((edge, edgeIndex) => {
          if (!Array.isArray(edge?.points)) return;

          const points = edge.points
            .map((p) => convertPoint(p, modelCenter))
            .filter(Boolean);

          if (points.length >= 2) {
            result.push({
              id: `contour-${contourIndex}-edge-${edgeIndex}`,
              points,
              source: "contours"
            });
          }
        });
      }
    });
  }

  return result;
}


/* =========================================================
   STL MODEL

   IMPORTANT:
   STL is positioned using the SAME backend model center.
   We do NOT call geometry.center().
========================================================= */

function STLModel({
  url,
  modelCenter
}) {
  const [geometry, setGeometry] = useState(null);

  useEffect(() => {
    if (!url) {
      setGeometry(null);
      return;
    }

    let cancelled = false;

    const loader = new STLLoader();

    loader.load(
      url,

      (loadedGeometry) => {
        if (cancelled) {
          loadedGeometry.dispose();
          return;
        }

        loadedGeometry.computeVertexNormals();

        /*
         * IMPORTANT
         *
         * Do NOT call:
         *
         * loadedGeometry.center()
         *
         * because backend parting coordinates are already
         * converted using modelCenter.
         */

        setGeometry(loadedGeometry);
      },

      undefined,

      (error) => {
        console.error(
          "[CADViewer] STL loading failed:",
          error
        );

        if (!cancelled) {
          setGeometry(null);
        }
      }
    );

    return () => {
      cancelled = true;
    };

  }, [url]);


  /* Dispose old geometry */

  useEffect(() => {
    return () => {
      if (geometry) {
        geometry.dispose();
      }
    };
  }, [geometry]);


  if (!geometry) {
    return null;
  }


  return (
    <mesh
      geometry={geometry}
      position={[
        -modelCenter.x,
        -modelCenter.y,
        -modelCenter.z
      ]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        color="#d8dde5"
        metalness={0.35}
        roughness={0.38}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}


/* =========================================================
   ACTUAL PARTING LINE

   IMPORTANT:
   - Lines are created with useMemo
   - NOT inside JSX render
   - Proper cleanup
   - No duplicate geometry
   - No WebGL resource leak
========================================================= */

function ActualPartingLine({
  partingLine
}) {
  const groupRef = useRef(null);

  const data =
    partingLine?.parting_line ||
    partingLine;

  const lineData = useMemo(() => {
    return extractActualPartingLines(data);
  }, [data]);


  const lineObjects = useMemo(() => {

    const objects = [];

    lineData.forEach((item) => {

      if (!item.points || item.points.length < 2) {
        return;
      }

      const geometry =
        new THREE.BufferGeometry();

      geometry.setFromPoints(item.points);

      /*
       * Dashed line distances
       */

      geometry.computeBoundingSphere();


      const material =
        new THREE.LineDashedMaterial({
          color: 0xff1744,
          dashSize: 3,
          gapSize: 2,
          linewidth: 1,
          depthTest: false,
          depthWrite: false,
          transparent: false
        });


      const line =
        new THREE.Line(
          geometry,
          material
        );

      line.computeLineDistances();

      /*
       * Always draw over CAD model
       */

      line.renderOrder = 1000;

      objects.push({
        id: item.id,
        line
      });
    });

    return objects;

  }, [lineData]);


  /* Cleanup */

  useEffect(() => {

    return () => {

      lineObjects.forEach(({ line }) => {

        if (line.geometry) {
          line.geometry.dispose();
        }

        if (line.material) {
          line.material.dispose();
        }

      });

    };

  }, [lineObjects]);


  if (lineObjects.length === 0) {
    return null;
  }


  return (
    <group ref={groupRef}>

      {lineObjects.map(({ id, line }) => (
        <primitive
          key={id}
          object={line}
        />
      ))}

    </group>
  );
}


/* =========================================================
   CAMERA AUTO FIT

   Keeps model visible after STL loads.
========================================================= */

function CameraController({
  controlsRef,
  geometry,
  modelCenter
}) {

  useEffect(() => {

    if (!geometry) return;

    const box =
      new THREE.Box3().setFromObject(
        geometry
      );

    if (box.isEmpty()) return;

    const size =
      new THREE.Vector3();

    const center =
      new THREE.Vector3();

    box.getSize(size);
    box.getCenter(center);

    const maxSize =
      Math.max(
        size.x,
        size.y,
        size.z
      );

    if (!Number.isFinite(maxSize) || maxSize <= 0) {
      return;
    }

    const camera =
      controlsRef.current?.object;

    if (!camera) return;

    const distance =
      maxSize * 2.4;

    camera.position.set(
      center.x + distance,
      center.y + distance * 0.75,
      center.z + distance
    );

    camera.lookAt(
      center.x,
      center.y,
      center.z
    );

    if (controlsRef.current) {
      controlsRef.current.target.copy(
        center
      );

      controlsRef.current.update();
    }

  }, [
    geometry,
    controlsRef,
    modelCenter
  ]);

  return null;
}


/* =========================================================
   CAD VIEWER
========================================================= */

function CADViewer({
  stlUrl,
  partingLine
}) {

  const controlsRef =
    useRef(null);


  const data =
    partingLine?.parting_line ||
    partingLine;


  const modelCenter =
    useMemo(() => {

      return getModelCenter(data);

    }, [data]);


  const actualPartingEdgeCount =
    Array.isArray(
      data?.parting_edges
    )
      ? data.parting_edges.length
      : 0;


  const actualContourCount =
    Array.isArray(
      data?.parting_contours
    )
      ? data.parting_contours.length
      : Array.isArray(data?.contours)
        ? data.contours.length
        : 0;


  const actualPartingLines =
    useMemo(() => {

      return extractActualPartingLines(
        data
      );

    }, [data]);


  const hasActualPartingLine =
    actualPartingLines.length > 0;


  /*
   * Debug information
   */

  useEffect(() => {

    if (!data) return;

    console.log(
      "[CADViewer] Parting response:",
      data
    );

    console.log(
      "[CADViewer] Model center:",
      modelCenter
    );

    console.log(
      "[CADViewer] Actual parting lines:",
      actualPartingLines.length
    );

  }, [
    data,
    modelCenter,
    actualPartingLines
  ]);


  return (
    <div className="cad-viewer">

      {/* =================================================
          EMPTY STATE
      ================================================= */}

      {!stlUrl && (
        <div className="viewer-empty">

          <div className="empty-icon">
            🧊
          </div>

          <h3>
            CAD Model Viewer
          </h3>

          <p>
            Upload and analyze a STEP
            file to view the 3D model.
          </p>

        </div>
      )}


      {/* =================================================
          THREE VIEWER
      ================================================= */}

      {stlUrl && (
        <Canvas
          shadows
          dpr={[1, 1.5]}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance"
          }}
          camera={{
            position: [
              180,
              140,
              180
            ],
            fov: 45,
            near: 0.1,
            far: 5000
          }}
          onCreated={({
            gl,
            camera
          }) => {

            gl.setPixelRatio(
              Math.min(
                window.devicePixelRatio || 1,
                1.5
              )
            );

            gl.setClearColor(
              "#020617",
              1
            );

            camera.lookAt(
              0,
              0,
              0
            );

          }}
        >

          {/* =================================================
              BACKGROUND
          ================================================= */}

          <color
            attach="background"
            args={[
              "#020617"
            ]}
          />


          {/* =================================================
              LIGHTS
          ================================================= */}

          <ambientLight
            intensity={1.7}
          />

          <directionalLight
            position={[
              100,
              150,
              100
            ]}
            intensity={3}
            castShadow
          />

          <directionalLight
            position={[
              -100,
              80,
              -100
            ]}
            intensity={1.4}
          />


          {/* =================================================
              CAD MODEL

              IMPORTANT:
              STL and parting line use exactly
              the same coordinate system.
          ================================================= */}

          <group
            rotation={[
              -Math.PI / 2,
              0,
              0
            ]}
          >

            <STLModel
              url={stlUrl}
              modelCenter={modelCenter}
            />

            <ActualPartingLine
              partingLine={partingLine}
            />

          </group>


          {/* =================================================
              GRID
          ================================================= */}

          <Grid
            args={[
              500,
              500
            ]}
            cellSize={10}
            cellThickness={0.6}
            cellColor="#334155"
            sectionSize={50}
            sectionThickness={1.2}
            sectionColor="#475569"
            fadeDistance={500}
            infiniteGrid
          />


          {/* =================================================
              ENVIRONMENT
          ================================================= */}

          <Environment
            preset="studio"
          />


          {/* =================================================
              ORBIT CONTROLS
          ================================================= */}

          <OrbitControls
            ref={controlsRef}
            makeDefault
            enableDamping
            dampingFactor={0.08}
            minDistance={20}
            maxDistance={1500}
            enablePan
            enableZoom
            enableRotate
          />

        </Canvas>
      )}


      {/* =================================================
          INFORMATION BAR
      ================================================= */}

      {stlUrl && (
        <div className="viewer-controls">

          <span>
            🖱️ Drag = Rotate
          </span>

          <span>
            🔍 Scroll = Zoom
          </span>

          <span>
            ✋ Right Drag = Pan
          </span>


          {hasActualPartingLine && (
            <span
              style={{
                color: "#ff1744",
                fontWeight: 700
              }}
            >
              🔴 Actual Parting Line
              {" • "}
              {actualPartingLines.length}
              {" contour(s)"}

              {actualPartingEdgeCount > 0
                ? ` • ${actualPartingEdgeCount} edge(s)`
                : ""}
            </span>
          )}


          {!hasActualPartingLine && (
            <span
              style={{
                color: "#f59e0b",
                fontWeight: 600
              }}
            >
              ⚠️ Actual Parting Line Not Found
            </span>
          )}

        </div>
      )}

    </div>
  );
}


export default CADViewer;