import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

import {useAuth} from "./AuthContext";

const TemplateContext = createContext();

export function TemplateProvider({ children }) {
  const {currentUser}=useAuth();
  const superAdmin=currentUser?.role==="Super Admin";
  const [sections, setSections] = useState([]);
  const [points, setPoints] = useState([]);

  // ===========================
  // Sections Realtime
  // ===========================

  useEffect(() => {
    if(!superAdmin)return;
    const q = query(
      collection(db, "templateSections"),
      orderBy("order", "asc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setSections(data);
    });

    return () => unsubscribe();
  }, [superAdmin]);

  // ===========================
  // Points Realtime
  // ===========================

  useEffect(() => {
    if(!superAdmin)return;
    const q = query(
      collection(db, "templatePoints"),
      orderBy("order", "asc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setPoints(data);
    });

    return () => unsubscribe();
  }, [superAdmin]);

  // ===========================
  // SECTION CRUD
  // ===========================

  const addSection = async (section) => {
    await addDoc(collection(db, "templateSections"), {
      name: section.name,
      icon: section.icon,
      order: Number(section.order),
      createdAt: Date.now(),
    });
  };

  const updateSection = async (section) => {
    await updateDoc(
      doc(db, "templateSections", section.id),
      {
        name: section.name,
        icon: section.icon,
        order: Number(section.order),
      }
    );
  };

  const deleteSection = async (id) => {
    if (!window.confirm("Delete Section?")) return;

    await deleteDoc(
      doc(db, "templateSections", id)
    );
  };

  // ===========================
  // POINT CRUD
  // ===========================

  const addPoint = async (point) => {
    await addDoc(collection(db, "templatePoints"), {
      sectionId: point.sectionId,
      title: point.title,
      options: point.options || [],
      order: Number(point.order),
      createdAt: Date.now(),
    });
  };

  const updatePoint = async (point) => {
    await updateDoc(
      doc(db, "templatePoints", point.id),
      {
        title: point.title,
        options: point.options,
        order: Number(point.order),
      }
    );
  };

  const deletePoint = async (id) => {
    if (!window.confirm("Delete Point?")) return;

    await deleteDoc(
      doc(db, "templatePoints", id)
    );
  };

  // ===========================
  // Helpers
  // ===========================

  const getPointsBySection = (sectionId) => {
    return points.filter(
      (item) => item.sectionId === sectionId
    );
  };

  return (
    <TemplateContext.Provider
      value={{
        sections,
        points,

        addSection,
        updateSection,
        deleteSection,

        addPoint,
        updatePoint,
        deletePoint,

        getPointsBySection,
      }}
    >
      {children}
    </TemplateContext.Provider>
  );
}

export const useTemplate = () =>
  useContext(TemplateContext);