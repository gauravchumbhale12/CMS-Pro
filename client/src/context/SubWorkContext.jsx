import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  collection,
  runTransaction,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

import {useAuth} from "./AuthContext";

const SubWorkContext = createContext();

export function SubWorkProvider({ children }) {

  const {currentUser}=useAuth();
  const superAdmin=currentUser?.role==="Super Admin";
  const [subWorks, setSubWorks] = useState([]);

  useEffect(() => {
    if(!superAdmin)return;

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

  }, [superAdmin]);

  const addSubWork = async (data) => {

    const child = doc(collection(db,"projectSubWorks"));
    await runTransaction(db,async tx=>{
      const work = await tx.get(doc(db,"projectWorks",String(data.workId)));
      if(!work.exists() || work.data().deleted===true) throw Error("Work no longer available.");
      const parent = await tx.get(doc(db,"projects",String(work.data().projectId)));
      if(!parent.exists()) throw Error("Project no longer available.");
      tx.set(child,{

      workId: data.workId,

      title: data.title,

      checked: false,

      createdAt: Date.now(),
      });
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