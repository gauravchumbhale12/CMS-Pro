import { useProject } from "../../context/ProjectContext";
import "./ProjectChart.css";

function ProjectChart() {
  const { projects } = useProject();

  const running = projects.filter(
    (p) =>
      p.status === "Running" ||
      p.status === "In Progress"
  ).length;

  const completed = projects.filter(
    (p) => p.status === "Completed"
  ).length;

  const pending = projects.filter(
    (p) => p.status === "Pending"
  ).length;

  const total = projects.length;

  const getPercentage = (value) => {
    if (total === 0) return 0;

    return Math.round((value / total) * 100);
  };

  return (
    <div className="project-analytics">

      {/* HEADER */}

      <div className="analytics-header">

        <div className="analytics-title">

          <div className="analytics-icon">
            📊
          </div>

          <div>
            <h2>Project Analytics</h2>

            <p>
              Live overview of project progress
            </p>
          </div>

        </div>

        <div className="analytics-total">
          {total} Projects
        </div>

      </div>


      {/* ANALYTICS CARDS */}

      <div className="analytics-grid">

        {/* RUNNING */}

        <div className="analytics-card analytics-running">

          <div className="analytics-card-top">

            <div className="analytics-status">

              <div className="analytics-status-icon">
                🚀
              </div>

              <div>
                <h3>Running</h3>

                <span>
                  Active Projects
                </span>
              </div>

            </div>

            <strong>
              {running}
            </strong>

          </div>


          <div className="analytics-bar">

            <div
              className="analytics-bar-fill analytics-running-fill"
              style={{
                width: `${getPercentage(running)}%`,
              }}
            />

          </div>


          <div className="analytics-footer">

            <span>
              Project Progress
            </span>

            <strong>
              {getPercentage(running)}%
            </strong>

          </div>

        </div>


        {/* COMPLETED */}

        <div className="analytics-card analytics-completed">

          <div className="analytics-card-top">

            <div className="analytics-status">

              <div className="analytics-status-icon">
                ✅
              </div>

              <div>
                <h3>Completed</h3>

                <span>
                  Finished Projects
                </span>
              </div>

            </div>

            <strong>
              {completed}
            </strong>

          </div>


          <div className="analytics-bar">

            <div
              className="analytics-bar-fill analytics-completed-fill"
              style={{
                width: `${getPercentage(completed)}%`,
              }}
            />

          </div>


          <div className="analytics-footer">

            <span>
              Project Progress
            </span>

            <strong>
              {getPercentage(completed)}%
            </strong>

          </div>

        </div>


        {/* PENDING */}

        <div className="analytics-card analytics-pending">

          <div className="analytics-card-top">

            <div className="analytics-status">

              <div className="analytics-status-icon">
                ⏳
              </div>

              <div>
                <h3>Pending</h3>

                <span>
                  Waiting Projects
                </span>
              </div>

            </div>

            <strong>
              {pending}
            </strong>

          </div>


          <div className="analytics-bar">

            <div
              className="analytics-bar-fill analytics-pending-fill"
              style={{
                width: `${getPercentage(pending)}%`,
              }}
            />

          </div>


          <div className="analytics-footer">

            <span>
              Project Progress
            </span>

            <strong>
              {getPercentage(pending)}%
            </strong>

          </div>

        </div>

      </div>


      {/* SUMMARY */}

      <div className="analytics-summary">

        <div>
          <span className="summary-dot analytics-dot-running"></span>
          Running
          <strong>{running}</strong>
        </div>

        <div>
          <span className="summary-dot analytics-dot-completed"></span>
          Completed
          <strong>{completed}</strong>
        </div>

        <div>
          <span className="summary-dot analytics-dot-pending"></span>
          Pending
          <strong>{pending}</strong>
        </div>

      </div>

    </div>
  );
}

export default ProjectChart;