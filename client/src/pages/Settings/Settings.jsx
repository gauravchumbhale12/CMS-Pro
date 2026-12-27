import { useState, useEffect } from "react";
import Sidebar from "../../components/Sidebar/Sidebar";
import Navbar from "../../components/Navbar/Navbar";
import "./Settings.css";
import { collection, doc, onSnapshot, runTransaction, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebase";
import { permanentProjectDelete } from "../../context/permanentProjectDelete";
import { useNotification } from "../../context/NotificationContext";
import { useTask } from "../../context/TaskContext";
import { isSuper } from "../../assignment/assignment";

import { useTheme } from "../../context/ThemeContext";
import { useAdmin } from "../../context/AdminContext";
import { useAuth } from "../../context/AuthContext";

function Settings() {

  const { darkMode, setDarkMode } = useTheme();

  const {
    currentUser,
    refreshCurrentUser,
    changePassword,
  } = useAuth();

  const {
    admins,
    updateProfile,
  } = useAdmin();

  const {tasks,removeProjectTasks} = useTask();
  const {removeProjectNotifications} = useNotification();
  const [notice,setNotice] = useState("");
  const [trash,setTrash] = useState([]);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [loaded,setLoaded] = useState(false);
  const superAdmin = isSuper(currentUser);
  useEffect(()=>{
    if(!superAdmin) return;
    return onSnapshot(collection(db,"deletedProjects"), snap=>{
      setTrash(snap.docs.map(d=>({...d.data(),id:d.id})));setLoaded(true);setError("");
    },err=>{setError(err.message);setLoaded(true);});
  },[superAdmin]);
  async function restore(item){
    if(!superAdmin || busy || !window.confirm("Restore this project and its saved work?"))return;
    setBusy(true);
    try{
      await runTransaction(db,async tx=>{
        const user=await tx.get(doc(db,"admins",currentUser.id));
        const archived=doc(db,"deletedProjects",item.id);
        const target=doc(db,"projects",item.id);
        const source=await tx.get(archived);
        const existing=await tx.get(target);
        if(!isSuper(user.data()) || !source.exists() || existing.exists())throw Error("Restore unavailable or project ID already exists.");
        tx.set(target,source.data().project);tx.delete(archived);
      });
    }catch(err){alert(err.message);}finally{setBusy(false);}
  }
  async function purge(item){
    if(!superAdmin || busy)return;
    const label = item.project?.name || item.id;
    const wo = String(item.project?.projectId ?? "");
    if(!window.confirm("Permanently delete "+label+" (WO "+wo+")? All linked works, remarks and sub-works will be removed from Firestore. This cannot be restored. Local tasks and notifications on this browser will also be removed. Close other ERP tabs first."))return;
    if(window.prompt("Type DELETE to confirm permanent deletion.") !== "DELETE")return;
    setBusy(true);
    setNotice("");
    try{
      await permanentProjectDelete(currentUser,item);
      if(wo.trim()){
        removeProjectTasks(wo);
        removeProjectNotifications(wo);
      }
      setNotice("Project and linked records permanently deleted.");
    }catch(err){
      alert("Permanent deletion failed: "+err.message);
    }finally{setBusy(false);}
  }
  function download(name,data){
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download=name+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function exportProjects(){
    if(!superAdmin || busy)return;
    setBusy(true);
    try{
      const names=["projects","projectWorks","projectSubWorks","deletedProjects"];
      const snapshots=await Promise.all(names.map(n=>getDocs(collection(db,n))));
      download("CMS-Pro-project-backup",Object.fromEntries(names.map((n,i)=>[n,snapshots[i].docs.map(d=>({id:d.id,data:d.data()}))])));
    }catch(err){alert(err.message);}finally{setBusy(false);}
  }
  // -----------------------------
  // Tabs
  // -----------------------------

  const [activeTab, setActiveTab] =
    useState("profile");

  // -----------------------------
  // Profile
  // -----------------------------

  const [name, setName] = useState("");

  const [email, setEmail] =
    useState("");

  // Future

  const [phone, setPhone] =
    useState("");

  const [company, setCompany] =
    useState("");

  // -----------------------------
  // Password
  // -----------------------------

  const [
    currentPassword,
    setCurrentPassword,
  ] = useState("");

  const [
    newPassword,
    setNewPassword,
  ] = useState("");

  const [
    confirmPassword,
    setConfirmPassword,
  ] = useState("");

  // -----------------------------
  // Load User
  // -----------------------------

  const [previousSource, setPreviousSource] = useState(null);
  if (previousSource !== currentUser) {
    setPreviousSource(currentUser);
    if (currentUser) {

    setName(currentUser.name || "");

    setEmail(currentUser.email || "");

    setPhone(
      currentUser.phone || ""
    );

    setCompany(
      currentUser.company || ""
    );
    }
  }

  // -----------------------------
  // Save Profile
  // -----------------------------

  const handleProfileSave =
    async () => {

      if (!name.trim()) {

        alert("Enter Name");

        return;

      }

      if (!email.trim()) {

        alert("Enter Login ID");

        return;

      }

      const emailExists =
        admins.find(
          (admin) =>
            admin.email
              .toLowerCase()
              .trim() ===
              email
                .toLowerCase()
                .trim() &&
            admin.id !==
              currentUser.id
        );

      if (emailExists) {

        alert(
          "Login ID already exists."
        );

        return;

      }

      try {

        await updateProfile(

          currentUser.id,

          name.trim(),

          email.trim(), {phone:phone.trim(),company:company.trim()}

        );

        refreshCurrentUser();

        alert(
          "Profile Updated Successfully."
        );

      } catch (err) {

        console.log(err);

        alert(
          "Failed to Update Profile."
        );

      }

    };

  // -----------------------------
  // Change Password
  // -----------------------------

  const handlePasswordChange =
    async () => {

      if (
        !currentPassword ||
        !newPassword ||
        !confirmPassword
      ) {

        alert(
          "Please fill all fields."
        );

        return;

      }

      if (
        !/^\d{6}$/.test(newPassword)
      ) {

        alert(
          "Enter exactly 6 digits for your new PIN."
        );

        return;

      }

      if (
        newPassword !==
        confirmPassword
      ) {

        alert(
          "Passwords do not match."
        );

        return;

      }

      try {

        await changePassword(

          currentPassword,

          newPassword

        );

        refreshCurrentUser();

        alert(
          "PIN updated. This browser is activated for 30 days."
        );

        setCurrentPassword("");

        setNewPassword("");

        setConfirmPassword("");

      } catch (err) {

        const messages = {
          "auth/invalid-credential": "Current password is incorrect.",
          "auth/wrong-password": "Current password is incorrect.",
          "auth/weak-password": "Choose a stronger password.",
          "auth/password-does-not-meet-requirements": "The new password does not meet the Firebase password policy.",
          "auth/too-many-requests": "Too many attempts. Try again later.",
          "auth/requires-recent-login": "Sign in again and retry.",
          "auth/network-request-failed": "Check your internet connection and try again.",
        };
        alert(messages[err?.code] || err.message || "PIN update failed. Sign in again and retry.");

      }

    };

  return (<div style={{ display: "flex" }}>
  <Sidebar />

  <div className="cms-page-content" style={{marginLeft: "260px",
      width: "100%",
      background: "var(--bg)",
      minHeight: "100vh",
      padding: "30px",
    }}
  >
    <Navbar />

    <header className="settings-heading"><h1>Settings</h1><p>Manage your account, appearance and project recovery.</p></header>


    {/* Tabs */}

    <div className="settings-tabs">

      <button
        className={
          activeTab === "profile"
            ? "active"
            : ""
        }
        onClick={() =>
          setActiveTab("profile")
        }
      >
        👤 Profile
      </button>

      <button
        className={
          activeTab === "security"
            ? "active"
            : ""
        }
        onClick={() =>
          setActiveTab("security")
        }
      >
        🔒 Security
      </button>

      <button
        className={
          activeTab === "appearance"
            ? "active"
            : ""
        }
        onClick={() =>
          setActiveTab("appearance")
        }
      >
        🎨 Appearance
      </button>

      <button
        className={
          activeTab === "backup"
            ? "active"
            : ""
        }
        onClick={() =>
          setActiveTab("backup")
        }
      >
        Backup & Recovery
      </button>

    </div>

    <div className="settings-content">

      {/* PROFILE */}

      {activeTab === "profile" && (

        <div className="setting-card">

          <h2>👤 Profile</h2>

          <input
            type="text"
            placeholder="Admin Name"
            value={name}
            onChange={(e) =>
              setName(e.target.value)
            }
          />

          <input
            type="text"
            placeholder="Login ID"
            readOnly
            value={email}
            onChange={(e) =>
              setEmail(e.target.value)
            }
          />

          <p>Login ID is managed in Admin Management.</p>
          <input
            type="text"
            placeholder="Phone Number"
            value={phone}
            onChange={(e) =>
              setPhone(e.target.value)
            }
          />

          <input
            type="text"
            placeholder="Company"
            value={company}
            onChange={(e) =>
              setCompany(e.target.value)
            }
          />

          <button
            className="save-btn"
            onClick={handleProfileSave}
          >
            Save Profile
          </button>

        </div>

      )}

      {/* SECURITY */}

      {activeTab === "security" && (

        <div className="setting-card">

          <h2>🔒 Security</h2>

          <input
            type="password"
            placeholder={currentUser?.recoveryLogin||!currentUser?.pinVersion?"Existing Firebase Password":"Current PIN"}
            value={currentPassword}
            onChange={(e) =>
              setCurrentPassword(
                e.target.value
              )
            }
          />

          <input
            type="password"
            placeholder="New 6-digit PIN" inputMode="numeric" maxLength={6}
            value={newPassword}
            onChange={(e) =>
              setNewPassword(
                e.target.value
              )
            }
          />

          <input
            type="password"
            placeholder="Confirm PIN" inputMode="numeric" maxLength={6}
            value={confirmPassword}
            onChange={(e) =>
              setConfirmPassword(
                e.target.value
              )
            }
          />

          <button
            className="save-btn"
            onClick={handlePasswordChange}
          >
            Set / Update PIN
          </button>

        </div>

      )}
            {/* APPEARANCE */}

      {activeTab === "appearance" && (

        <div className="setting-card">

          <h2>🎨 Appearance</h2>

          <div className="switch-row">

            <span>Dark Mode</span>

            <label className="switch">

              <input
                type="checkbox"
                checked={darkMode}
                onChange={() =>
                  setDarkMode(!darkMode)
                }
              />

              <span className="slider"></span>

            </label>

          </div>

        </div>

      )}

      {/* BACKUP */}

      {activeTab === "backup" && (

        <div className="setting-card">

          <h2>Backup & Recovery</h2>
          <p>Deleted projects are retained with their work records. Restore them using the original project ID.</p>
          <div className="settings-export"><button className="save-btn" disabled={busy} onClick={exportProjects}>Export project backup</button><button className="save-btn" onClick={()=>download("CMS-Pro-local-tasks",tasks)}>Export local tasks</button></div>
          <h3>Recycle Bin ({trash.length})</h3>
          <p>Permanent Delete removes the project and linked work records instead of keeping another copy.</p>
          {notice && <p className="settings-purge-notice" role="status">{notice}</p>}
          {error && <p role="alert">{error}</p>}
          {!loaded && <p>Loading deleted projects…</p>}
          {loaded && !error && !trash.length && <p>No deleted projects.</p>}
          {trash.map(item=><div className="settings-trash-row" key={item.id}><div><strong>{item.project?.name || item.id}</strong><p>WO {item.project?.projectId} · {item.project?.client} · Deleted by {item.deletedBy} · {item.deletedAt?.toDate?.().toLocaleString() || "Pending"}</p></div><div className="settings-trash-actions"><button className="save-btn" disabled={busy} onClick={()=>restore(item)}>Restore</button><button type="button" className="settings-purge" disabled={busy || !superAdmin} onClick={()=>purge(item)}>Permanent Delete</button></div></div>)}
        </div>

      )}

    </div>

  </div>

</div>

  );

}

export default Settings;