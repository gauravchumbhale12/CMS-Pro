import {useEffect,useRef,useState} from "react";
import {FiFolder,FiX} from "react-icons/fi";
import "../Projects/NewProjectDialog.css";

export default function WorkDialog({work,section,sections,onClose,onSave}) {
  const dialog=useRef(null);
  const lock=useRef(false);
  const [name,setName]=useState(work?.title || "");
  const [group,setGroup]=useState(work?.section || section || sections[0]);
  const [description,setDescription]=useState(work?.description || "");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    const node=dialog.current;
    node.showModal();
    return ()=>{if(node.open)node.close()};
  },[]);
  const close=()=>{if(!lock.current)onClose()};
  async function submit(e) {
    e.preventDefault();
    if(lock.current)return;
    if(!name.trim()){setError("Enter a work name.");return;}
    lock.current=true;
    setBusy(true);
    setError("");
    try {
      await onSave({title:name.trim(),description,section:group});
    } catch(err) {
      setError(err?.message || "Unable to save. Please try again.");
      lock.current=false;
      setBusy(false);
    }
  }
  return <dialog ref={dialog} className="cms-new wr-dialog" aria-labelledby="wr-dialog-title"
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget){
      const r=e.currentTarget.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
    }}}>
    <form onSubmit={submit}>
      <header><span className="wr-dialog-icon"><FiFolder size={23}/></span><div><h2 id="wr-dialog-title">{work?"Edit Work":"Add New Work"}</h2></div>
        <button type="button" className="cn-close" aria-label="Close" disabled={busy} onClick={close}><FiX/></button></header>
      <fieldset disabled={busy}>
        <label className="cn-wide">Section
          {work?<input value={group} readOnly/>:<select value={group} onChange={e=>setGroup(e.target.value)}>{sections.map(s=><option key={s}>{s}</option>)}</select>}
        </label>
        <label className="cn-wide">Work name<input autoFocus required placeholder="Enter work name" value={name} onChange={e=>setName(e.target.value)}/></label>
        <label className="cn-wide">Description (optional)<textarea rows={3} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Additional details"/></label>
        {error&&<p className="cn-wide" role="alert">{error}</p>}
      </fieldset>
      <footer><button type="button" disabled={busy} onClick={close}>Cancel</button><button type="submit" disabled={busy}>{busy?"Saving…":work?"Save changes":"+ Add work"}</button></footer>
    </form>
  </dialog>
}
