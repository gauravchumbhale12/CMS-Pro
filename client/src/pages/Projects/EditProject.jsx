import "./EditProject.css";

import { useState } from "react";

import { useProject } from "../../context/ProjectContext";

function EditProject({ project, onClose }) {
  const { updateProject } = useProject();

  const [form, setForm] = useState({
    id: "",
    projectId: "",
    name: "",
    client: "",
    status: "Pending",
    start: "",
    end: "",
  });

  const [saving, setSaving] = useState(false);

  // =====================================================
  // LOAD PROJECT
  // =====================================================

  const [previousSource, setPreviousSource] = useState(null);
  if (previousSource !== project) {
    setPreviousSource(project);
    if (project) {

    setForm({
      id: project.id || "",
      projectId: project.projectId ?? "",
      name: project.name ?? "",
      client: project.client ?? "",
      status: project.status || "Pending",
      start: project.start || "",
      end: project.end || "",
    });
    }
  }

  if (!project) {
    return null;
  }

  // =====================================================
  // HANDLE CHANGE
  // =====================================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // =====================================================
  // SAVE
  // =====================================================

  const saveProject = async () => {
    if (saving) return;

    if (!form.projectId) {
      alert("Please enter Project ID.");
      return;
    }

    if (!form.name.trim()) {
      alert("Please enter Project Name.");
      return;
    }

    if (!form.client.trim()) {
      alert("Please enter Customer Name.");
      return;
    }

    if (!form.status) {
      alert("Please select Project Status.");
      return;
    }

    try {
      setSaving(true);

      console.log("Updating Project:", form);

      const success = await updateProject(form);

      if (success) {
        onClose();
      }
    } catch (error) {
      console.error("Edit Project Error:", error);
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // UI
  // =====================================================

  return (
    <div className="edit-modal">

      <div className="edit-modal-box">

        {/* HEADER */}

        <div className="edit-modal-header">

          <div>
            <h2>Edit Project</h2>
            <p>Update project information</p>
          </div>

          <button
            type="button"
            className="edit-close-btn"
            onClick={onClose}
            disabled={saving}
          >
            ×
          </button>

        </div>


        {/* FORM */}

        <div className="edit-form">

          {/* PROJECT ID */}

          <div className="edit-field">

            <label>Project ID</label>

            <input
              type="text"
              name="projectId"
              value={form.projectId}
              placeholder="Enter Project ID"
              onChange={handleChange}
            />

          </div>


          {/* PROJECT NAME */}

          <div className="edit-field">

            <label>Project Name</label>

            <input
              type="text"
              name="name"
              value={form.name}
              placeholder="Enter Project Name"
              onChange={handleChange}
            />

          </div>


          {/* CUSTOMER */}

          <div className="edit-field">

            <label>Customer Name</label>

            <input
              type="text"
              name="client"
              value={form.client}
              placeholder="Enter Customer Name"
              onChange={handleChange}
            />

          </div>


          {/* STATUS */}

          <div className="edit-field">

            <label>Project Status</label>

            <select
              name="status"
              value={form.status}
              onChange={handleChange}
            >

              <option value="Pending">
                Pending
              </option>

              <option value="Running">
                Running
              </option>

              <option value="Completed">
                Completed
              </option>

            </select>

          </div>


          {/* START DATE */}

          <div className="edit-field">

            <label>Start Date</label>

            <input
              type="date"
              name="start"
              value={form.start}
              onChange={handleChange}
            />

          </div>


          {/* END DATE */}

          <div className="edit-field">

            <label>End Date</label>

            <input
              type="date"
              name="end"
              value={form.end}
              onChange={handleChange}
            />

          </div>

        </div>


        {/* ACTIONS */}

        <div className="edit-actions">

          <button
            type="button"
            className="edit-save-btn"
            onClick={saveProject}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>

          <button
            type="button"
            className="edit-cancel-btn"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>

        </div>

      </div>

    </div>
  );
}

export default EditProject;