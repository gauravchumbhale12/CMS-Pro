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

const TemplateSectionContext =
  createContext();

export function TemplateSectionProvider({
  children,
}) {

  const [sections, setSections] =
    useState([]);

  useEffect(() => {

    const q = query(

      collection(
        db,
        "templateSections"
      ),

      orderBy("order", "asc")

    );

    const unsubscribe =
      onSnapshot(q, (snapshot) => {

        const list =
          snapshot.docs.map((doc) => ({

            id: doc.id,

            ...doc.data(),

          }));

        setSections(list);

      });

    return () => unsubscribe();

  }, []);

    // Add Section
  const addSection = async (section) => {

    try {

      await addDoc(
        collection(db, "templateSections"),
        {
          name: section.name,
          icon: section.icon,
          order: section.order,
          createdAt: Date.now(),
        }
      );

    } catch (err) {

      console.log(err);

    }

  };

  // Update Section
  const updateSection = async (
    id,
    data
  ) => {

    try {

      await updateDoc(
        doc(db, "templateSections", id),
        data
      );

    } catch (err) {

      console.log(err);

    }

  };

  // Delete Section
  const deleteSection = async (id) => {

    if (
      !window.confirm(
        "Delete this section?"
      )
    )
      return;

    try {

      await deleteDoc(
        doc(db, "templateSections", id)
      );

    } catch (err) {

      console.log(err);

    }

  };

  return (

    <TemplateSectionContext.Provider
      value={{

        sections,

        addSection,

        updateSection,

        deleteSection,

      }}
    >

      {children}

    </TemplateSectionContext.Provider>

  );

}

export const useTemplateSection = () =>
  useContext(
    TemplateSectionContext
  );