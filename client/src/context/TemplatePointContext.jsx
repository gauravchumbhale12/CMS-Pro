import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

const TemplatePointContext =
  createContext();

export function TemplatePointProvider({
  children,
}) {

  const [points, setPoints] =
    useState([]);

  useEffect(() => {

    const q = query(

      collection(
        db,
        "templatePoints"
      ),

      orderBy("order","asc")

    );

    const unsubscribe =
      onSnapshot(q,(snapshot)=>{

        const list =
          snapshot.docs.map(doc=>({

            id:doc.id,

            ...doc.data(),

          }));

        setPoints(list);

      });

    return ()=>unsubscribe();

  },[]);
    // Add Point
  const addPoint = async (point) => {

    try {

      await addDoc(
        collection(db, "templatePoints"),
        {
          sectionId: point.sectionId,
          title: point.title,
          order: point.order || 0,
          createdAt: Date.now(),
        }
      );

    } catch (err) {

      console.log(err);

    }

  };

  // Update Point
  const updatePoint = async (
    id,
    data
  ) => {

    try {

      await updateDoc(
        doc(db, "templatePoints", id),
        data
      );

    } catch (err) {

      console.log(err);

    }

  };

  // Delete Point
  const deletePoint = async (id) => {

    if (!window.confirm("Delete this point?"))
      return;

    try {

      await deleteDoc(
        doc(db, "templatePoints", id)
      );

    } catch (err) {

      console.log(err);

    }

  };

  // Get Points By Section
  const getSectionPoints = (
    sectionId
  ) => {

    return points.filter(
      (item) => item.sectionId === sectionId
    );

  };

  return (

    <TemplatePointContext.Provider
      value={{

        points,

        addPoint,

        updatePoint,

        deletePoint,

        getSectionPoints,

      }}
    >

      {children}

    </TemplatePointContext.Provider>

  );

}

export const useTemplatePoint = () =>
  useContext(
    TemplatePointContext
  );