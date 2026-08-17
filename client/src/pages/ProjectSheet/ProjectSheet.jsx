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

  const [showAddWork, setShowAddWork] = useState(false);

  const [selectedSection, setSelectedSection] = useState("");

  const [selectedWork, setSelectedWork] = useState(null);

  // ==========================================
  // FIND PROJECT
  // ==========================================

  const project = projects.find(
    (item) => String(item.id) === String(id)
  );

  // ==========================================
  // PROJECT NOT FOUND / LOADING
  // ==========================================

  if (!project) {
    return (
      <div className="project-loading">
        <h2>Loading Project...</h2>
      </div>
    );
  }

  // ==========================================
  // PROJECT WORKS
  // ==========================================

  const works = getProjectWorks(project.id);

  // ==========================================
  // PROJECT SECTIONS
  // ==========================================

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

  // ==========================================
  // GET SECTION WORKS
  // ==========================================

  const getSectionWorks = (section) => {
    return works.filter(
      (item) => item.section === section
    );
  };

  // ==========================================
  // ADD WORK
  // ==========================================

  const handleSaveWork = async (work) => {
    try {
      await addWork({
        projectId: project.id,

        section: work.section,

        title: work.title,

        description: work.description,
      });

      setShowAddWork(false);
      setSelectedSection("");
    } catch (error) {
      console.error(
        "Failed to add work:",
        error
      );
    }
  };

  // ==========================================
  // UPDATE WORK
  // ==========================================

  const handleUpdateWork = async (
    workId,
    data
  ) => {
    try {
      await updateWork(
        workId,
        data
      );

      setSelectedWork(null);
    } catch (error) {
      console.error(
        "Failed to update work:",
        error
      );
    }
  };

  // ==========================================
  // UPDATE REMARK
  // ==========================================

  const handleUpdateRemark = async (
    workId,
    remark
  ) => {
    try {
      await updateRemark(
        workId,
        remark
      );
    } catch (error) {
      console.error(
        "Failed to update remark:",
        error
      );
    }
  };

  // ==========================================
  // DELETE WORK
  // ==========================================

  const handleDeleteWork = async (
    workId
  ) => {
    try {
      await deleteWork(workId);
    } catch (error) {
      console.error(
        "Failed to delete work:",
        error
      );
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="project-sheet-layout">

      {/* ======================================
          SIDEBAR
      ====================================== */}

      <Sidebar />

      {/* ======================================
          MAIN CONTENT
      ====================================== */}

      <div className="project-sheet-main">

        {/* NAVBAR */}

        <Navbar />

        {/* ====================================
            HEADER
        ==================================== */}

        <div className="sheet-header">

          <button
            type="button"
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

        {/* ====================================
            PROJECT INFORMATION
        ==================================== */}

        <div className="project-info-card">

          {/* PROJECT */}

          <div className="info-box">

            <span>
              Project
            </span>

            <h3>
              {project.name}
            </h3>

          </div>

          {/* CUSTOMER */}

          <div className="info-box">

            <span>
              Customer
            </span>

            <h3>
              {project.client}
            </h3>

          </div>

          {/* STATUS */}

          <div className="info-box">

            <span>
              Status
            </span>

            <h3
              className={`status ${
                String(
                  project.status || ""
                ).toLowerCase()
              }`}
            >
              {project.status}
            </h3>

          </div>

          {/* START DATE */}

          <div className="info-box">

            <span>
              Start Date
            </span>

            <h3>
              {project.start}
            </h3>

          </div>

          {/* DELIVERY DATE */}

          <div className="info-box">

            <span>
              Delivery Date
            </span>

            <h3>
              {project.end}
            </h3>

          </div>

        </div>

        {/* ====================================
            PROJECT WORK TITLE
        ==================================== */}

        <div className="project-work-title">

          <div>

            <h2>
              PROJECT WORKS
            </h2>

            <p>
              Project-wise manufacturing
              activities
            </p>

          </div>

          <span>
            {works.length} Total Works
          </span>

        </div>

        {/* ====================================
            SECTION CARDS
        ==================================== */}

        <div className="project-sections">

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
                  handleDeleteWork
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

        </div>

        {/* ====================================
            ADD WORK POPUP
        ==================================== */}

        {showAddWork && (

          <AddWork
            defaultSection={
              selectedSection
            }

            onClose={() => {

              setShowAddWork(
                false
              );

              setSelectedSection(
                ""
              );

            }}

            onSave={
              handleSaveWork
            }
          />

        )}

        {/* ====================================
            EDIT WORK POPUP
        ==================================== */}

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