import "./Navbar.css";
import { FiBell, FiCamera, FiClock, FiLogOut, FiMenu, FiUser, FiX } from "react-icons/fi";
import { useEffect, useRef, useState } from "react";
import { useNotification } from "../../context/NotificationContext";
import { useAuth } from "../../context/AuthContext";
import { useAdmin } from "../../context/AdminContext";
import Sidebar from "../Sidebar/Sidebar";
import PinChangeDialog from "./PinChangeDialog";
import { useNavigate } from "react-router-dom";

export default function Navbar() {
  const [time, setTime] = useState(() => new Date());
  const [showPanel, setShowPanel] = useState(false);
  const [pinOpen,setPinOpen]=useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const notificationRef = useRef(null);
  const bellRef = useRef(null);
  const menuRef = useRef(null);
  const menuButton = useRef(null);
  const { notifications } = useNotification();
  const { currentUser, logout, refreshCurrentUser } = useAuth();
  const { updateProfilePhoto } = useAdmin();
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!showPanel) return;
    function outside(e) {
      if (!notificationRef.current?.contains(e.target)) setShowPanel(false);
    }
    function escape(e) {
      if (e.key === "Escape") {
        setShowPanel(false);
        bellRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [showPanel]);

  async function handleImageChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !currentUser?.id || uploading) return;
    if (!file.type.startsWith("image/")) {
      alert("Please select an image.");
      return;
    }
    setUploading(true);
    try {
      const photo = await new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      await updateProfilePhoto(currentUser.id, photo);
      refreshCurrentUser();
      alert("Profile Photo Updated Successfully.");
    } catch (error) {
      console.error(error);
      alert("Failed to update profile photo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleLogout() {
    try { await logout(); navigate("/"); } catch { alert("Logout failed. Please try again."); }
  }
  const count = notifications.length;
  const clock = time.toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
  });
  const date = time.toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });

  return <header className="navbar cms-navbar">
    <button ref={menuButton} type="button" className="cms-mobile-menu" aria-label="Open navigation" onClick={()=>menuRef.current?.showModal()}><FiMenu/></button>
    <dialog ref={menuRef} className="cms-mobile-drawer" aria-label="Navigation"
      onClick={e=>{if(e.target===e.currentTarget||e.target.closest("a[href]"))menuRef.current?.close()}}
      onClose={()=>menuButton.current?.focus()}>
      <div className="cms-drawer-body">
        <button type="button" className="cms-drawer-close" aria-label="Close navigation" onClick={()=>menuRef.current?.close()}><FiX/></button>
        <Sidebar/>
      </div>
    </dialog>
    <div className="live-clock">
      <span className="cms-clock-icon" aria-hidden="true"><FiClock/></span>
      <div className="cms-clock-text">
        <time className="cms-clock-time" dateTime={time.toISOString()}>{clock}</time>
        <p>{date}</p>
      </div>
    </div>
    <div className="nav-right">
      <div className="profile">
        <button type="button" className="profile-image-box"
          aria-label="Change profile photo" title="Change profile photo"
          disabled={!currentUser?.id || uploading}
          onClick={() => fileInputRef.current?.click()}>
          {currentUser?.photo
            ? <img className="profile-image" src={currentUser.photo} alt=""/>
            : <FiUser className="profile-icon" aria-hidden="true"/>}
          <span className="camera-icon" aria-hidden="true"><FiCamera/></span>
        </button>
        <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleImageChange}/>
        <div className="profile-text">
          <h4 title={currentUser?.name || "Guest"}>{currentUser?.name || "Guest"}</h4>
          <p>{currentUser?.role || ""}</p>
          {currentUser?.role!=="Super Admin"&&<button type="button" className="cms-change-pin" onClick={()=>setPinOpen(true)}>Change Password</button>}
        </div>
      </div>
      <div className="notification-box" ref={notificationRef}>
        <button type="button" className="cms-bell" ref={bellRef}
          aria-label={count ? `Notifications, ${count} items` : "Notifications"}
          aria-expanded={showPanel}
          onClick={() => setShowPanel(v => !v)}>
          <FiBell aria-hidden="true"/>
          {count > 0 && <span className="notification-badge">{count > 99 ? "99+" : count}</span>}
        </button>
        {showPanel && <section className="notification-panel" aria-label="Notifications">
          <div className="cms-notice-heading">
            <h4>Notifications <span>{count}</span></h4>
            <button type="button" className="cms-notice-close" aria-label="Close notifications" onClick={() => {setShowPanel(false);bellRef.current?.focus()}}><FiX/></button>
          </div>
          {count === 0
            ? <div className="cms-no-notices"><FiBell aria-hidden="true"/><p>No notifications</p></div>
            : <div className="cms-notice-list">{notifications.map(item =>
              <div className="notification-item" key={item.id}>
                <strong>{item.message}</strong><small>{item.time}</small>
              </div>
            )}</div>}
        </section>}
      </div>
      <button className="logout-btn" type="button" aria-label="Logout" onClick={handleLogout}>
        <FiLogOut aria-hidden="true"/><span>Logout</span>
      </button>
    </div>
    {pinOpen&&<PinChangeDialog close={()=>setPinOpen(false)}/>}
  </header>;
}
