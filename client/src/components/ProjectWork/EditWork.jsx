import "./EditWork.css";
import { useEffect, useState } from "react";

function EditWork({
  work,
  onClose,
  onUpdate,
}) {

  const [title, setTitle] = useState(work.title);

  const [description, setDescription] = useState(
    work.description || ""
  );

  useEffect(() => {

    const handleEsc = (e) => {

      if (e.key === "Escape") {

        onClose();

      }

    };

    window.addEventListener("keydown", handleEsc);

    return () => {

      window.removeEventListener(
        "keydown",
        handleEsc
      );

    };

  }, [onClose]);

  const handleUpdate = () => {

    if (!title.trim()) {

      alert("Please Enter Work Name");

      return;

    }

    onUpdate(work.id, {

      title,

      description,

    });

  };

  return (

    <div
      className="work-popup"
      onClick={onClose}
    >

      <div
        className="work-modal"
        onClick={(e) => e.stopPropagation()}
      >

        <h2>Edit Work</h2>

        <label>Section</label>

        <div className="selected-section">

          📁 {work.section}

        </div>

        <label>Work Name</label>

        <input
          type="text"
          value={title}
          onChange={(e)=>setTitle(e.target.value)}
        />

        <label>Description</label>

        <textarea
          rows="5"
          value={description}
          onChange={(e)=>setDescription(e.target.value)}
        />

        <div className="popup-buttons">

          <button
            className="cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            className="save-btn"
            onClick={handleUpdate}
          >
            Update Work
          </button>

        </div>

      </div>

    </div>

  );

}

export default EditWork;