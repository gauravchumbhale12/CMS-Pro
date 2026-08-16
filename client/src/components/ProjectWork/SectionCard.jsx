import "./SectionCard.css";
import { useState } from "react";

function SectionCard({
  title,
  icon,
  works,
  onToggle,
  onEdit,
  onDelete,
  onAddWork,
  onUpdateRemark,
}) {

  // ===========================
  // Section Open / Close
  // ===========================

  // Sheet उघडल्यावर Section बंद राहील
  const [open, setOpen] = useState(false);

  // ===========================
  // Progress Calculation
  // ===========================

  const totalWorks = works.length;

  const completedWorks = works.filter(
    (work) =>
      work.status === "Completed" ||
      work.checked === true
  ).length;

  const progress =
    totalWorks === 0
      ? 0
      : Math.round(
          (completedWorks / totalWorks) * 100
        );

  // ===========================
  // Automatic Section Status
  // ===========================

  let sectionStatus = "Pending";

  if (totalWorks === 0) {

    sectionStatus = "Pending";

  } else if (
    completedWorks === totalWorks
  ) {

    sectionStatus = "Completed";

  } else if (
    works.some(
      (work) =>
        work.status === "Running"
    )
  ) {

    sectionStatus = "Running";

  } else {

    sectionStatus = "Pending";

  }

  // ===========================
  // Toggle Section
  // ===========================

  const handleToggleSection = () => {

    setOpen((previous) => !previous);

  };

  // ===========================
  // Update Remark
  // ===========================

  const handleRemarkChange = (
    workId,
    value
  ) => {

    if (!onUpdateRemark) return;

    onUpdateRemark(
      workId,
      value
    );

  };

  return (

    <div className="section-card">

      {/* =========================
          SECTION HEADER
      ========================= */}

      <div
        className="section-header"
        onClick={handleToggleSection}
      >

        {/* =========================
            LEFT
        ========================= */}

        <div className="section-left">

          <div className="section-icon">
            {icon}
          </div>

          <div className="section-title-content">

            <h3>
              {title}
            </h3>

            <span className="work-count">

              {totalWorks}{" "}

              {totalWorks === 1
                ? "Work"
                : "Works"}

            </span>

          </div>

        </div>

        {/* =========================
            STATUS + PROGRESS
        ========================= */}

        <div className="section-center">

          <span
            className={`section-status ${
              sectionStatus.toLowerCase()
            }`}
          >

            {sectionStatus}

          </span>

          <span className="section-progress-text">

            {completedWorks}

            {" / "}

            {totalWorks}

            {" Completed"}

          </span>

          <div className="progress-container">

            <div className="progress-bar">

              <div
                className="progress-fill"
                style={{
                  width: `${progress}%`,
                }}
              />

            </div>

            <span className="progress-percent">

              {progress}%

            </span>

          </div>

        </div>

        {/* =========================
            RIGHT
        ========================= */}

        <div className="section-right">

          {/* Add Work */}

          <button
            type="button"
            className="add-btn"
            onClick={(e) => {

              e.stopPropagation();

              onAddWork(title);

            }}
          >

            + Add Work

          </button>

          {/* Collapse / Expand */}

          <button
            type="button"
            className="collapse-btn"
            onClick={(e) => {

              e.stopPropagation();

              handleToggleSection();

            }}
            title={
              open
                ? "Collapse Section"
                : "Open Section"
            }
          >

            {open ? "−" : "+"}

          </button>

        </div>

      </div>

      {/* =========================
          SECTION BODY
      ========================= */}

      {open && (

        <div className="section-body">

          {/* =========================
              EMPTY
          ========================= */}

          {works.length === 0 ? (

            <div className="empty-work">

              <span>
                No Work Added
              </span>

              <button
                type="button"
                className="empty-add-btn"
                onClick={(e) => {

                  e.stopPropagation();

                  onAddWork(title);

                }}
              >

                + Add First Work

              </button>

            </div>

          ) : (

            <>

              {/* =========================
                  TABLE HEADER
              ========================= */}

              <div className="work-table-header">

                <div className="work-col-name">
                  Work Name
                </div>

                <div className="work-col-status">
                  Status
                </div>

                <div className="work-col-remark">
                  Remark
                </div>

                <div className="work-col-action">
                  Action
                </div>

              </div>

              {/* =========================
                  WORK TABLE
              ========================= */}

              <div className="work-table-body">

                {works.map((work) => (

                  <div
                    key={work.id}
                    className="work-row"
                  >

                    {/* =========================
                        WORK NAME
                    ========================= */}

                    <div className="work-col-name">

                      <div className="work-name-wrapper">

                        <input
                          type="checkbox"
                          checked={
                            work.checked || false
                          }
                          onChange={() =>
                            onToggle(work)
                          }
                          onClick={(e) =>
                            e.stopPropagation()
                          }
                        />

                        <div className="work-details">

                          <h4>
                            {work.title}
                          </h4>

                          {work.description && (

                            <p>
                              {work.description}
                            </p>

                          )}

                        </div>

                      </div>

                    </div>

                    {/* =========================
                        STATUS
                    ========================= */}

                    <div className="work-col-status">

                      <span
                        className={`work-status ${
                          (
                            work.status ||
                            "Pending"
                          ).toLowerCase()
                        }`}
                      >

                        {work.status ||
                          "Pending"}

                      </span>

                    </div>

                    {/* =========================
                        REMARK
                    ========================= */}

                    <div className="work-col-remark">

                      <input
                        type="text"
                        className="remark-input"
                        placeholder="Enter remark..."
                        value={
                          work.remark || ""
                        }
                        onChange={(e) =>
                          handleRemarkChange(
                            work.id,
                            e.target.value
                          )
                        }
                        onClick={(e) =>
                          e.stopPropagation()
                        }
                        onKeyDown={(e) =>
                          e.stopPropagation()
                        }
                      />

                    </div>

                    {/* =========================
                        ACTION
                    ========================= */}

                    <div className="work-col-action">

                      {/* Edit */}

                      <button
                        type="button"
                        className="edit-btn"
                        onClick={(e) => {

                          e.stopPropagation();

                          onEdit(work);

                        }}
                        title="Edit Work"
                      >

                        ✏

                      </button>

                      {/* Delete */}

                      <button
                        type="button"
                        className="delete-btn"
                        onClick={(e) => {

                          e.stopPropagation();

                          onDelete(work.id);

                        }}
                        title="Delete Work"
                      >

                        🗑

                      </button>

                    </div>

                  </div>

                ))}

              </div>

              {/* =========================
                  SECTION FOOTER
              ========================= */}

              <div className="section-footer">

                <button
                  type="button"
                  className="section-add-btn"
                  onClick={(e) => {

                    e.stopPropagation();

                    onAddWork(title);

                  }}
                >

                  + Add Work

                </button>

              </div>

            </>

          )}

        </div>

      )}

    </div>

  );

}

export default SectionCard;