import "./CADViewer.css";

import { useEffect, useState } from "react";

import { Canvas } from "@react-three/fiber";

import {
  OrbitControls,
  Center,
  Grid,
  Environment,
} from "@react-three/drei";

import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

import * as THREE from "three";


/* =========================================
   STL MODEL
========================================= */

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
        0,
      ]}
      castShadow
      receiveShadow
    >

      <meshStandardMaterial
        color="#9ca3af"
        metalness={0.65}
        roughness={0.28}
        side={THREE.DoubleSide}
      />

    </mesh>

  );

}


/* =========================================
   CAD VIEWER
========================================= */

function CADViewer({ stlUrl }) {

  return (

    <div className="cad-viewer">

      {/* =================================
          EMPTY STATE
      ================================= */}

      {!stlUrl && (

        <div className="viewer-empty">

          <div className="empty-icon">
            🧊
          </div>

          <h3>
            CAD Model Viewer
          </h3>

          <p>
            Upload and analyze a STEP file
            to view the 3D model.
          </p>

        </div>

      )}


      {/* =================================
          3D VIEWER
      ================================= */}

      {stlUrl && (

        <Canvas
          shadows
          camera={{
            position: [
              180,
              140,
              180,
            ],
            fov: 45,
          }}
          onCreated={({ camera }) => {

            camera.lookAt(
              0,
              0,
              0
            );

          }}
        >

          {/* =============================
              BACKGROUND
          ============================= */}

          <color
            attach="background"
            args={["#020617"]}
          />


          {/* =============================
              LIGHTING
          ============================= */}

          <ambientLight
            intensity={1.8}
          />


          <directionalLight
            position={[
              100,
              150,
              100,
            ]}
            intensity={3}
            castShadow
          />


          <directionalLight
            position={[
              -100,
              50,
              -100,
            ]}
            intensity={1.5}
          />


          {/* =============================
              CAD MODEL
          ============================= */}

          <Center>

            <STLModel
              url={stlUrl}
            />

          </Center>


          {/* =============================
              GRID
          ============================= */}

          <Grid
            args={[
              500,
              500,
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


          {/* =============================
              ENVIRONMENT
          ============================= */}

          <Environment
            preset="studio"
          />


          {/* =============================
              CAMERA CONTROLS
          ============================= */}

          <OrbitControls
            makeDefault
            enableDamping
            dampingFactor={0.08}
            minDistance={30}
            maxDistance={600}
          />

        </Canvas>

      )}


      {/* =================================
          CONTROLS INFO
      ================================= */}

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

        </div>

      )}

    </div>

  );

}


export default CADViewer;
