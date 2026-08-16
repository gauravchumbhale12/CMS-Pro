import "./AddPoint.css";
import { useEffect, useState } from "react";

function EditPoint({
  point,
  section,
  onClose,
  onUpdate,
}) {

  const [title, setTitle] = useState(point.title);

  const [order, setOrder] = useState(
    point.order || ""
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

      alert("Enter Point Name");

      return;

    }

    onUpdate(point.id, {

      title,

      order,

      options: point.options || [],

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

        <h2>Edit Template Point</h2>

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
            onClick={handleUpdate}
          >
            Update Point
          </button>

        </div>

      </div>

    </div>

  );

}

export default EditPoint;