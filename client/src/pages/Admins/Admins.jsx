import "./Admins.css";
import Sidebar from "../../components/Sidebar/Sidebar";
import Navbar from "../../components/Navbar/Navbar";
import { useAdmin } from "../../context/AdminContext";
import { useAuth } from "../../context/AuthContext";
import { useState } from "react";
import {FiUsers, FiEdit2, FiTrash2} from "react-icons/fi";
import AddAdmin from "./AddAdmin";
import EditAdmin from "./EditAdmin";

function Admins() {
  const {
    admins,
    addAdmin,
    updateAdmin,
    deleteAdmin,
    toggleStatus,
  } = useAdmin();

  const { currentUser } = useAuth();

  const [search, setSearch] = useState("");
  const [selectedAdmin, setSelectedAdmin] = useState(null);

  const filteredAdmins = admins.filter((admin) =>
    admin.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: "flex" }}>
      <Sidebar />

      <div className="cms-page-content" style={{marginLeft: "260px",
          width: "100%",
          background: "#020617",
          minHeight: "100vh",
          padding: "30px",
        }}
      >
        <Navbar />

        <section className="am-panel">
        <div className="admins-header">
          <h1><span className="am-title-icon"><FiUsers aria-hidden="true"/></span>Admin Management</h1>

          <div className="am-toolbar">
            <input autoComplete="off" aria-label="Search admin"
              type="text"
              placeholder="Search Admin..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {currentUser.role === "Super Admin" && (
              <AddAdmin onAdd={addAdmin} />
            )}
          </div>
        </div>

        <div className="am-scroll"><table className="admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Login ID</th>
              <th>Role</th>
              <th>Status</th>

              {currentUser.role === "Super Admin" && (
                <th>Action</th>
              )}
            </tr>
          </thead>

          <tbody>
            {filteredAdmins.length === 0 ? (
              <tr>
                <td
                  colSpan={
                    currentUser.role === "Super Admin"
                      ? 6
                      : 5
                  }
                  style={{
                    textAlign: "center",
                    padding: "25px",
                    color: "#94a3b8",
                  }}
                >
                  No Admin Found
                </td>
              </tr>
            ) : (
              filteredAdmins.map((admin) => (
                <tr key={admin.id}>
                  <td className="am-id">{admin.id}</td>

                  <td className="am-name">{admin.name}</td>

                  <td>{admin.email}</td>

                  <td><span className="am-role" data-super={admin.role==="Super Admin"}>{admin.role}</span></td>

                  <td>
                    {currentUser.role ===
                    "Super Admin" ? (
                      <button
                        type="button"
                        className="am-status"
                        data-status={admin.status?.toLowerCase()}
                        title="Change admin status"
                        onClick={() =>
                          toggleStatus(admin.id)
                        }
                      >
                        {admin.status}
                      </button>
                    ) : (
                      <span className="am-status" data-status={admin.status?.toLowerCase()}>{admin.status}</span>
                    )}
                  </td>

                  {currentUser.role ===
                    "Super Admin" && (
                    <td><div className="am-actions">
                      <button
                        type="button"
                        className="am-action am-edit"
                        title="Edit admin"
                        aria-label={"Edit admin "+admin.name}
                        onClick={() =>
                          setSelectedAdmin(admin)
                        }
                      >
                        <FiEdit2 aria-hidden="true"/>
                      </button>

                      <button
                        type="button"
                        className="am-action am-delete"
                        title="Delete admin"
                        aria-label={"Delete admin "+admin.name}
                        onClick={() =>
                          deleteAdmin(admin.id)
                        }
                      >
                        <FiTrash2 aria-hidden="true"/>
                      </button>
                    </div></td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table></div>
        </section>

        {selectedAdmin && (
          <EditAdmin
            admin={selectedAdmin}
            onUpdate={updateAdmin}
            onClose={() =>
              setSelectedAdmin(null)
            }
          />
        )}
      </div>
    </div>
  );
}

export default Admins;