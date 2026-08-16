import "./AddPoint.css";
import { useEffect, useState } from "react";

function AddPoint({
  section,
  onClose,
  onSave,
}) {

  const [title, setTitle] = useState("");

  const [order, setOrder] = useState("");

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

      alert("Enter Point Name");

      return;

    }

    onSave({

      title,

      order,

    });

  };

  return (

    <div
      className="popup-overlay"
      onClick={onClose}
    >

      <div
        className="popup-card"
        onClick={(e)=>e.stopPropagation()}
      >

        <h2>Add Template Point</h2>

        <label>

          Section

        </label>

        <div className="selected-box">

          {section.name}

        </div>

        <label>

          Point Name

        </label>

        <input
          type="text"
          placeholder="Enter Point Name"
          value={title}
          onChange={(e)=>
            setTitle(e.target.value)
          }
        />

        <label>

          Order

        </label>

        <input
          type="number"
          placeholder="1"
          value={order}
          onChange={(e)=>
            setOrder(e.target.value)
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
            Save Point
          </button>

        </div>

      </div>

    </div>

  );

}

export default AddPoint;