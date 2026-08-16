import "./AddWork.css";
import { useEffect, useState } from "react";

function AddWork({
  onClose,
  onSave,
  defaultSection,
}) {

  const [title, setTitle] = useState("");

  const [description, setDescription] = useState("");

  const section = defaultSection;

  // Close Popup using ESC Key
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

  const handleSave = () => {

    if (!title.trim()) {

      alert("Please Enter Work Name");

      return;

    }

    onSave({

      section,

      title,

      description,

    });

    setTitle("");

    setDescription("");

    onClose();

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

        <h2>Add New Work</h2>

        <label>Section</label>

        <div className="selected-section">

          📁 {section}

        </div>

        <label>Work Name</label>

        <input
          type="text"
          placeholder="Enter Work Name"
          value={title}
          onChange={(e) =>
            setTitle(e.target.value)
          }
        />

        <label>Description</label>

        <textarea
          rows="5"
          placeholder="Enter Description..."
          value={description}
          onChange={(e) =>
            setDescription(e.target.value)
          }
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
            onClick={handleSave}
          >
            Save Work
          </button>

        </div>

      </div>

    </div>

  );

}

export default AddWork;