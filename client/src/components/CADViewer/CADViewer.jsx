import "./CADViewer.css";

import { useEffect, useMemo, useState } from "react";

import { Canvas } from "@react-three/fiber";

import {
  OrbitControls,
  Center,
  Grid,
  Environment,
} from "@react-three/drei";

import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

import * as THREE from "three";


/* =========================================================
   STL MODEL
========================================================= */

function STLModel({ url }) {

  const [geometry, setGeometry] =
    useState(null);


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

        if (cancelled) return;


        loadedGeometry.computeVertexNormals();


        /*
         * IMPORTANT
         *
         * STL model is centered here.
         *
         * Parting line uses the same backend
         * model center so both stay aligned.
         */

        loadedGeometry.center();


        setGeometry(
          loadedGeometry
        );

      },


      undefined,


      (error) => {

        console.error(
          "STL loading failed:",
          error
        );

        setGeometry(null);

      }

    );


    return () => {

      cancelled = true;

    };

  }, [url]);


  if (!geometry) {

    return null;

  }


  return (

    <mesh

      geometry={geometry}

      rotation={[
        -Math.PI / 2,
        0,
        0
      ]}

      castShadow
      receiveShadow

    >

      <meshStandardMaterial

        color="#d8dde5"

        metalness={0.55}

        roughness={0.3}

        side={THREE.DoubleSide}

      />

    </mesh>

  );

}


/* =========================================================
   MODEL CENTER
========================================================= */

function getModelCenter(partingData) {

  if (!partingData) {

    return {
      x: 0,
      y: 0,
      z: 0
    };

  }


  /*
   * Backend bounding box
   */

  const bbox =
    partingData.bounding_box;


  if (

    bbox &&

    Number.isFinite(bbox.xmin) &&
    Number.isFinite(bbox.xmax) &&

    Number.isFinite(bbox.ymin) &&
    Number.isFinite(bbox.ymax) &&

    Number.isFinite(bbox.zmin) &&
    Number.isFinite(bbox.zmax)

  ) {

    return {

      x:
        (bbox.xmin + bbox.xmax) / 2,

      y:
        (bbox.ymin + bbox.ymax) / 2,

      z:
        (bbox.zmin + bbox.zmax) / 2

    };

  }


  /*
   * Fallback
   */

  if (partingData.model_center) {

    return {

      x:
        Number(
          partingData.model_center.x
        ) || 0,

      y:
        Number(
          partingData.model_center.y
        ) || 0,

      z:
        Number(
          partingData.model_center.z
        ) || 0

    };

  }


  /*
   * Another fallback:
   * parting plane origin
   */

  if (
    partingData.parting_plane?.origin
  ) {

    return {

      x:
        Number(
          partingData.parting_plane.origin.x
        ) || 0,

      y:
        Number(
          partingData.parting_plane.origin.y
        ) || 0,

      z:
        Number(
          partingData.parting_plane.origin.z
        ) || 0

    };

  }


  return {

    x: 0,
    y: 0,
    z: 0

  };

}


/* =========================================================
   BACKEND POINT → THREE POINT
========================================================= */

function convertPoint(
  point,
  modelCenter
) {

  return new THREE.Vector3(

    Number(point.x) -
      modelCenter.x,

    Number(point.y) -
      modelCenter.y,

    Number(point.z) -
      modelCenter.z

  );

}


/* =========================================================
   CREATE CIRCULAR POINTS
========================================================= */

function createCircularPoints(

  center,

  radius,

  normal,

  segments = 160

) {

  const points = [];


  const n =
    new THREE.Vector3(

      Number(normal.x) || 0,

      Number(normal.y) || 0,

      Number(normal.z) || 1

    ).normalize();


  /*
   * Create two vectors perpendicular
   * to the parting plane normal.
   */

  let reference;


  if (
    Math.abs(n.z) < 0.9
  ) {

    reference =
      new THREE.Vector3(
        0,
        0,
        1
      );

  } else {

    reference =
      new THREE.Vector3(
        1,
        0,
        0
      );

  }


  const u =
    new THREE.Vector3()
      .crossVectors(
        n,
        reference
      )
      .normalize();


  const v =
    new THREE.Vector3()
      .crossVectors(
        n,
        u
      )
      .normalize();


  for (
    let i = 0;
    i <= segments;
    i++
  ) {

    const angle =
      (i / segments) *
      Math.PI *
      2;


    const point =
      new THREE.Vector3(

        center.x,

        center.y,

        center.z

      );


    point.addScaledVector(

      u,

      Math.cos(angle) *
        radius

    );


    point.addScaledVector(

      v,

      Math.sin(angle) *
        radius

    );


    points.push(point);

  }


  return points;

}


/* =========================================================
   CREATE LINE MATERIAL
========================================================= */

function createLineMaterial() {

  return new THREE.LineBasicMaterial({

    color: "#ff1744",

    /*
     * LineBasicMaterial linewidth is ignored
     * by most WebGL implementations, but keep
     * it for compatibility.
     */

    linewidth: 3,

    depthTest: false,

    depthWrite: false,

    transparent: false

  });

}


/* =========================================================
   CREATE LINE
========================================================= */

function createLine(
  points,
  id
) {

  if (
    !points ||
    points.length < 2
  ) {

    return null;

  }


  const geometry =
    new THREE.BufferGeometry()
      .setFromPoints(
        points
      );


  const material =
    createLineMaterial();


  const line =
    new THREE.Line(
      geometry,
      material
    );


  /*
   * Same rotation as STL.
   */

  line.rotation.x =
    -Math.PI / 2;


  /*
   * Always visible above model.
   */

  line.renderOrder =
    999;


  return {

    id,

    line

  };

}


/* =========================================================
   PARTING LINE
========================================================= */

function PartingLine({
  partingLine
}) {


  const lineObjects =
    useMemo(() => {

      if (!partingLine) {

        return [];

      }


      /*
       * Support both:
       *
       * partingLine = {
       *   parting_line: {...}
       * }
       *
       * and:
       *
       * partingLine = {
       *   parting_edges: [...]
       * }
       */

      const data =
        partingLine.parting_line ||
        partingLine;


      if (!data) {

        return [];

      }


      const modelCenter =
        getModelCenter(data);


      const normal =
        data.parting_plane?.normal || {

          x: 0,
          y: 0,
          z: 1

        };


      const objects = [];


      /* =====================================================
         PARTING EDGES
      ===================================================== */

      if (
        Array.isArray(
          data.parting_edges
        )
      ) {

        data.parting_edges.forEach(

          (edge, edgeIndex) => {

            if (!edge) {

              return;

            }


            /* =================================================
               CASE 1:
               TWO OR MORE POINTS
            ================================================= */

            if (

              Array.isArray(
                edge.points
              ) &&

              edge.points.length >= 2

            ) {

              const points =
                edge.points.map(
                  (point) =>
                    convertPoint(
                      point,
                      modelCenter
                    )
                );


              const line =
                createLine(

                  points,

                  `parting-edge-${edgeIndex}`

                );


              if (line) {

                objects.push(
                  line
                );

              }


              return;

            }


            /* =================================================
               CASE 2:
               ONE POINT + LENGTH + CENTER

               Circular STEP edge.
            ================================================= */

            if (

              Array.isArray(
                edge.points
              ) &&

              edge.points.length === 1 &&

              edge.center &&

              Number.isFinite(
                Number(edge.length)
              )

            ) {

              const radius =
                Math.abs(
                  Number(
                    edge.length
                  )
                ) /
                (2 * Math.PI);


              const center =
                convertPoint(
                  edge.center,
                  modelCenter
                );


              const circlePoints =
                createCircularPoints(

                  center,

                  radius,

                  normal,

                  180

                );


              const line =
                createLine(

                  circlePoints,

                  `parting-circle-${edgeIndex}`

                );


              if (line) {

                objects.push(
                  line
                );

              }


              return;

            }


            /* =================================================
               CASE 3:
               CENTER + LENGTH
               WITHOUT POINTS
            ================================================= */

            if (

              edge.center &&

              Number.isFinite(
                Number(edge.length)
              )

            ) {

              const radius =
                Math.abs(
                  Number(
                    edge.length
                  )
                ) /
                (2 * Math.PI);


              const center =
                convertPoint(
                  edge.center,
                  modelCenter
                );


              const circlePoints =
                createCircularPoints(

                  center,

                  radius,

                  normal,

                  180

                );


              const line =
                createLine(

                  circlePoints,

                  `parting-circle-fallback-${edgeIndex}`

                );


              if (line) {

                objects.push(
                  line
                );

              }

            }

          }

        );

      }


      /* =====================================================
         OLD PARTING CONTOURS FORMAT
      ===================================================== */

      if (
        Array.isArray(
          data.parting_contours
        )
      ) {

        data.parting_contours.forEach(

          (
            contour,
            contourIndex
          ) => {

            if (
              !Array.isArray(
                contour?.edges
              )
            ) {

              return;

            }


            contour.edges.forEach(

              (
                edge,
                edgeIndex
              ) => {

                if (

                  !Array.isArray(
                    edge?.points
                  ) ||

                  edge.points.length < 2

                ) {

                  return;

                }


                const points =
                  edge.points.map(
                    (point) =>
                      convertPoint(
                        point,
                        modelCenter
                      )
                  );


                const line =
                  createLine(

                    points,

                    `contour-${contourIndex}-${edgeIndex}`

                  );


                if (line) {

                  objects.push(
                    line
                  );

                }

              }

            );

          }

        );

      }


      console.log(
        "CAD Parting Line objects:",
        objects.length
      );


      return objects;


    }, [partingLine]);


  /* =======================================================
     NO LINE
  ======================================================= */

  if (
    !lineObjects.length
  ) {

    return null;

  }


  /* =======================================================
     RENDER
  ======================================================= */

  return (

    <group>

      {lineObjects.map(
        (item) => (

          <primitive

            key={
              item.id
            }

            object={
              item.line
            }

          />

        )
      )}

    </group>

  );

}


/* =========================================================
   CAD VIEWER
========================================================= */

function CADViewer({

  stlUrl,

  partingLine

}) {


  const data =
    partingLine?.parting_line ||
    partingLine;


  const hasPartingEdges =
    Boolean(
      data?.parting_edges?.length
    );


  const hasPartingContours =
    Boolean(
      data?.parting_contours?.length
    );


  const hasPartingLine =
    hasPartingEdges ||
    hasPartingContours;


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
          3D VIEWER
      ================================================= */}

      {stlUrl && (

        <Canvas

          shadows

          camera={{

            position: [
              180,
              140,
              180
            ],

            fov: 45

          }}


          onCreated={({
            camera
          }) => {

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
              LIGHTING
          ================================================= */}

          <ambientLight
            intensity={1.8}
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
              50,
              -100
            ]}

            intensity={1.5}

          />


          {/* =================================================
              CAD MODEL
          ================================================= */}

          <Center>

            <STLModel
              url={stlUrl}
            />

          </Center>


          {/* =================================================
              PARTING LINE
          ================================================= */}

          <PartingLine
            partingLine={
              partingLine
            }
          />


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
              CAMERA CONTROLS
          ================================================= */}

          <OrbitControls

            makeDefault

            enableDamping

            dampingFactor={0.08}

            minDistance={30}

            maxDistance={600}

          />

        </Canvas>

      )}


      {/* =================================================
          CONTROLS INFO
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


          {hasPartingLine && (

            <span
              style={{
                color: "#ff1744",
                fontWeight: 700
              }}
            >
              🔴 Parting Line
            </span>

          )}


          {!hasPartingLine && (

            <span
              style={{
                color: "#f59e0b",
                fontWeight: 600
              }}
            >
              ⚠️ Parting Line Not Visible
            </span>

          )}

        </div>

      )}

    </div>

  );

}


export default CADViewer;