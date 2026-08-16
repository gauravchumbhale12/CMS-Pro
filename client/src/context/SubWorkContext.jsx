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

const SubWorkContext = createContext();

export function SubWorkProvider({ children }) {

  const [subWorks, setSubWorks] = useState([]);

  useEffect(() => {

    const q = query(
      collection(db, "projectSubWorks"),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {

      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setSubWorks(data);

    });

    return () => unsubscribe();

  }, []);

  const addSubWork = async (data) => {

    await addDoc(collection(db, "projectSubWorks"), {

      workId: data.workId,

      title: data.title,

      checked: false,

      createdAt: Date.now(),

    });

  };

  const updateSubWork = async (id, data) => {

    await updateDoc(
      doc(db, "projectSubWorks", id),
      data
    );

  };

  const toggleSubWork = async (sub) => {

    await updateDoc(
      doc(db, "projectSubWorks", sub.id),
      {
        checked: !sub.checked,
      }
    );

  };

  const deleteSubWork = async (id) => {

    await deleteDoc(
      doc(db, "projectSubWorks", id)
    );

  };

  const getSubWorks = (workId) => {

    return subWorks.filter(
      (item) => item.workId === workId
    );

  };

  return (

    <SubWorkContext.Provider
      value={{
        addSubWork,
        updateSubWork,
        toggleSubWork,
        deleteSubWork,
        getSubWorks,
      }}
    >

      {children}

    </SubWorkContext.Provider>

  );

}

export const useSubWork = () =>
useContext(SubWorkContext);