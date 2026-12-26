import {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import {
  collection,
  updateDoc,
  doc,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

import {useAuth} from "./AuthContext";
import {accountRequest} from "../firebase/adminApi";
import {can} from "../rights";

const AdminContext = createContext();

export function AdminProvider({ children }) {
  const {currentUser}=useAuth();
  const listAllowed=currentUser?.role==="Super Admin"||can(currentUser,"projects","assign");
  const id=currentUser?.id;
  const [ready,setReady]=useState(false);
  const [admins, setAdmins] = useState([]);

  // =========================
  // Realtime Listener
  // =========================

  useEffect(() => {
    if(!id)return;
    const unsubscribe = onSnapshot(
      listAllowed?collection(db, "admins"):doc(db,"admins",id),
      (snapshot) => {
        const list = (listAllowed?snapshot.docs:[snapshot].filter(d=>d.exists())).map((doc) => ({
          ...doc.data(),
          id: doc.id,
        }));

        setAdmins(list); setReady(true);
      }, () => {setAdmins([]);setReady(true)}
    );

    return () => unsubscribe();
  }, [id,listAllowed]);

  // =========================
  // Add Admin
  // =========================

  const addAdmin = async admin => accountRequest("save",admin);
  const updateAdmin = async admin => accountRequest("save",admin);
  const deleteAdmin = async id => {
    const admin=admins.find(a=>a.id===id);
    if(!admin||admin.role==="Super Admin"||!window.confirm("Delete Admin and disable their login?"))return;
    try{await accountRequest("delete",{id});}catch(e){alert(e.message)}
  };

  // =========================
  // Active / Inactive
  // =========================

  const toggleStatus = async (id) => {
    const admin = admins.find((a) => a.id === id);

    if (!admin || admin.role==="Super Admin") return;

    await updateDoc(doc(db, "admins", id), {
      status:
        admin.status === "Active"
          ? "Inactive"
          : "Active",
    });
  };

  // =========================
  // Update Permissions
  // =========================

  const updatePermissions = async (
    id,
    permissions
  ) => {
    await updateDoc(doc(db, "admins", id), {
      permissions,
    });
  };

  // =========================
  // Change Password
  // =========================

  // =========================
  // Update Profile
  // =========================

  const updateProfile = async (
    id,
    name,
    _email,
    extra = {}
  ) => {
    void _email;
    await updateDoc(doc(db, "admins", id), {
      name,
      ...extra,
    });
  };

  // =========================
  // Update Profile Photo
  // =========================

  const updateProfilePhoto = async (
    id,
    photo
  ) => {
    await updateDoc(doc(db, "admins", id), {
      photo,
    });
  };

  return (
    <AdminContext.Provider
      value={{
        admins, ready,

        addAdmin,

        updateAdmin,

        deleteAdmin,

        toggleStatus,

        updatePermissions,


        updateProfile,

        updateProfilePhoto,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export const useAdmin = () =>
  useContext(AdminContext);