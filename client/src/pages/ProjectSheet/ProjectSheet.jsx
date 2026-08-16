import "./ProjectSheet.css";

import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Sidebar from "../../components/Sidebar/Sidebar";
import Navbar from "../../components/Navbar/Navbar";

import AddWork from "../../components/ProjectWork/AddWork";
import EditWork from "../../components/ProjectWork/EditWork";
import SectionCard from "../../components/ProjectWork/SectionCard";

import { useProject } from "../../context/ProjectContext";
import { useProjectWork } from "../../context/ProjectWorkContext";

function ProjectSheet() {

  const navigate = useNavigate();

  const { id } = useParams();

  const { projects } = useProject();

  const {
    addWork,
    getProjectWorks,
    toggleWork,
    deleteWork,
    updateWork,
    updateRemark,
  } = useProjectWork();

  const [showAddWork, setShowAddWork] =
    useState(false);

  const [selectedSection, setSelectedSection] =
    useState("");

  const [selectedWork, setSelectedWork] =
    useState(null);

  // =========================
  // Find Project
  // =========================

  const project = projects.find(
    (item) => item.id === id
  );

  if (!project) {

    return (
      <div className="project-loading">

        <h2>
          Loading Project...
        </h2>

      </div>
    );

  }

  // =========================
  // Project Works
  // =========================

  const works =
    getProjectWorks(project.id);

  // =========================
  // Sections
  // =========================

  const sections = [

    {
      title: "Final Die Design Data",
      icon: "📋",
    },

    {
      title: "Mould Base Data",
      icon: "🧱",
    },

    {
      title: "BOM",
      icon: "📦",
    },

    {
      title: "Cylinders",
      icon: "⚙️",
    },

    {
      title: "2D DWG",
      icon: "📐",
    },

    {
      title: "Core Pins",
      icon: "📍",
    },

    {
      title: "P20 Parts",
      icon: "🛠️",
    },

    {
      title: "H13 Parts",
      icon: "🔩",
    },

    {
      title: "Coupler Order",
      icon: "🔗",
    },

    {
      title: "Cooling Item",
      icon: "❄️",
    },

    {
      title: "Ejector Pins",
      icon: "📌",
    },

    {
      title: "Allen Bolts",
      icon: "🔩",
    },

    {
      title: "Electrodes",
      icon: "⚡",
    },

    {
      title: "Wirecut Data",
      icon: "✂️",
    },

    {
      title: "Name Plates",
      icon: "🏷️",
    },

    {
      title: "Notes",
      icon: "📝",
    },

  ];

  // =========================
  // Section Wise Works
  // =========================

  const getSectionWorks = (
    section
  ) => {

    return works.filter(
      (item) =>
        item.section === section
    );

  };

  // =========================
  // Add Work
  // =========================

  const handleSaveWork = async (
    work
  ) => {

    await addWork({

      projectId: project.id,

      section: work.section,

      title: work.title,

      description:
        work.description,

    });

    setShowAddWork(false);

  };

  // =========================
  // Update Work
  // =========================

  const handleUpdateWork = async (
    id,
    data
  ) => {

    await updateWork(
      id,
      data
    );

    setSelectedWork(null);

  };

  // =========================
  // Update Remark
  // =========================

  const handleUpdateRemark = async (
    id,
    remark
  ) => {

    await updateRemark(
      id,
      remark
    );

  };

  return (

    <div className="project-sheet-layout">

      <Sidebar />

      <div className="project-sheet-main">

        <Navbar />

        {/* =========================
            HEADER
        ========================= */}

        <div className="sheet-header">

          <button
            className="back-btn"
            onClick={() =>
              navigate("/projects")
            }
          >
            ← Back
          </button>

          <div className="sheet-title">

            <h1>
              Project Work Register
            </h1>

            <p>
              Manufacturing Project Management
            </p>

          </div>

        </div>

        {/* =========================
            PROJECT INFORMATION
        ========================= */}

        <div className="project-info-card">

          <div className="info-box">

            <span>
              Project
            </span>

            <h3>
              {project.name}
            </h3>

          </div>

          <div className="info-box">

            <span>
              Customer
            </span>

            <h3>
              {project.client}
            </h3>

          </div>

          <div className="info-box">

            <span>
              Status
            </span>

            <h3
              className={`status ${
                project.status.toLowerCase()
              }`}
            >
              {project.status}
            </h3>

          </div>

          <div className="info-box">

            <span>
              Start Date
            </span>

            <h3>
              {project.start}
            </h3>

          </div>

          <div className="info-box">

            <span>
              Delivery Date
            </span>

            <h3>
              {project.end}
            </h3>

          </div>

        </div>

        {/* =========================
            PROJECT WORKS
        ========================= */}

        <div className="project-work-title">

          <h2>
            PROJECT WORKS
          </h2>

          <span>
            {works.length} Total Works
          </span>

        </div>

        {/* =========================
            SECTIONS
        ========================= */}

        {sections.map(
          (section) => (

            <SectionCard

              key={section.title}

              title={section.title}

              icon={section.icon}

              works={
                getSectionWorks(
                  section.title
                )
              }

              onToggle={
                toggleWork
              }

              onEdit={
                setSelectedWork
              }

              onDelete={
                deleteWork
              }

              onAddWork={() => {

                setSelectedSection(
                  section.title
                );

                setShowAddWork(
                  true
                );

              }}

              onUpdateRemark={
                handleUpdateRemark
              }

            />

          )
        )}

        {/* =========================
            ADD WORK POPUP
        ========================= */}

        {showAddWork && (

          <AddWork

            defaultSection={
              selectedSection
            }

            onClose={() =>
              setShowAddWork(false)
            }

            onSave={
              handleSaveWork
            }

          />

        )}

        {/* =========================
            EDIT WORK POPUP
        ========================= */}

        {selectedWork && (

          <EditWork

            work={
              selectedWork
            }

            onClose={() =>
              setSelectedWork(null)
            }

            onUpdate={
              handleUpdateWork
            }

          />

        )}

      </div>

    </div>

  );

}

export default ProjectSheet;