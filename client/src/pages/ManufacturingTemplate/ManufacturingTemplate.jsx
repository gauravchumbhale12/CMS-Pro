import "./ManufacturingTemplate.css";

import { useMemo, useState } from "react";

import Sidebar from "../../components/Sidebar/Sidebar";
import Navbar from "../../components/Navbar/Navbar";

import AddPoint from "../../components/Template/AddPoint";
import EditPoint from "../../components/Template/EditPoint";

import { useTemplate } from "../../context/TemplateContext";

function ManufacturingTemplate() {

  const {
    sections,
    points,

    addPoint,
    updatePoint,

    deletePoint,

    getPointsBySection,

  } = useTemplate();

  const [selectedSection, setSelectedSection] =
    useState(null);

  const [showAddPoint, setShowAddPoint] =
    useState(false);

  const [editingPoint, setEditingPoint] =
    useState(null);

  const [search, setSearch] =
    useState("");

  const filteredSections = useMemo(() => {

    return sections.filter((section) =>

      section.name
        .toLowerCase()
        .includes(search.toLowerCase())

    );

  }, [sections, search]);

  const handleSavePoint = async (data) => {

    if (!selectedSection) return;

    await addPoint({

      ...data,

      sectionId: selectedSection.id,

    });

    setShowAddPoint(false);

  };

  const handleUpdatePoint = async (
    id,
    data
  ) => {

    await updatePoint({

      id,

      ...data,

    });

    setEditingPoint(null);

  };

  return (

    <div className="template-page">

      <Sidebar />

      <div className="template-main">

        <Navbar />

        <div className="page-header">

          <div>

            <h2>
              Manufacturing Template
            </h2>

            <p>

              Manage Manufacturing
              Sections & Template
              Points

            </p>

          </div>

          <button
            className="btn-primary"
          >

            + New Section

          </button>

        </div>

        <div className="template-stats">

          <div className="stat-card">

            <h4>Total Sections</h4>

            <h2>

              {sections.length}

            </h2>

          </div>

          <div className="stat-card">

            <h4>Total Points</h4>

            <h2>

              {points.length}

            </h2>

          </div>

          <div className="stat-card">

            <h4>Selected</h4>

            <h2>

              {
                selectedSection
                  ? selectedSection.name
                  : "None"
              }

            </h2>

          </div>

        </div>

        <div className="template-search">

          <input
            type="text"
            placeholder="Search Section..."
            value={search}
            onChange={(e)=>
              setSearch(
                e.target.value
              )
            }
          />

        </div>

        <div className="template-card">
          {filteredSections.length === 0 ? (

  <div className="template-empty">

    <h3>No Section Found</h3>

    <p>
      No Manufacturing Template Section Available.
    </p>

  </div>

) : (

  filteredSections.map((section) => (

    <div
      className="table-row"
      key={section.id}
    >

      <div
        className="work-name"
        onClick={() =>
          setSelectedSection(section)
        }
        style={{ cursor: "pointer" }}
      >

        <strong>

          {section.icon} {section.name}

        </strong>

        <br />

        <small>

          {
            getPointsBySection(
              section.id
            ).length
          }{" "}
          Points

        </small>

      </div>

      <div className="action-buttons">

        <button
          className="sub-btn"
          onClick={() => {

            setSelectedSection(section);

            setShowAddPoint(true);

          }}
        >
          + Point
        </button>

      </div>

    </div>

  ))

)}

</div>

{/* ==========================
    Selected Section
========================== */}

{
selectedSection && (

<div className="template-card">

<h3
style={{
color:"white",
marginBottom:"20px"
}}
>

{selectedSection.icon}

{" "}

{selectedSection.name}

</h3>

{

getPointsBySection(
selectedSection.id
).length===0 ?

(

<div className="template-empty">

No Points Added

</div>

)

:

(

getPointsBySection(
selectedSection.id
).map((point)=>(

<div
key={point.id}
className="table-row"
>

<div className="work-name">

{point.title}

</div>

<div
className="action-buttons"
>

<button

className="edit-btn"

onClick={()=>{

setEditingPoint(point);

}}

>

✏

</button>

<button

className="delete-btn"

onClick={()=>{

deletePoint(point.id);

}}

>

🗑

</button>

</div>

</div>

))

)

}

</div>

)
}
{/* ==========================
    Add Point Popup
========================== */}

{
  showAddPoint &&
  selectedSection && (

    <AddPoint

      section={selectedSection}

      onClose={() =>
        setShowAddPoint(false)
      }

      onSave={handleSavePoint}

    />

  )
}

{/* ==========================
    Edit Point Popup
========================== */}

{
  editingPoint &&
  selectedSection && (

    <EditPoint

      point={editingPoint}

      section={selectedSection}

      onClose={() =>
        setEditingPoint(null)
      }

      onUpdate={handleUpdatePoint}

    />

  )
}

      </div>

    </div>

  );

}

export default ManufacturingTemplate;