import React,{useEffect,useState,useRef} from "react";
import {Link} from "react-router-dom";
import {useQuery} from "@tanstack/react-query";
import {usePermission} from "../../hooks/usePermission";
import {bookingError,getSelectionConfig,saveSelectionConfig} from "../../services/bookingServices";
import {configPayload,date} from "./bookingRules.mjs";
import {ErrorBox} from "./BookingOperations";
import s from "./bookingOperations.module.css";
const valid = c => c && ["matchCaste","matchGotra","isActive"].every(k=>typeof c[k]==="boolean") && [null,true,false].includes(c.autoAssignmentEnabled) && ["rating","completedBookings","acceptanceRate"].includes(c.sortBy) && ["asc","desc"].includes(c.sortOrder) && Number.isFinite(c.minRating) && Number.isSafeInteger(c.minCompletedBookings);
export default function CoordinatorSelectionSettings(){
  const {canAccess}=usePermission(), editable=canAccess("booking.config_change");
  const q=useQuery({queryKey:["bookingSelectionConfig"],queryFn:getSelectionConfig,retry:false});
  const [draft,setDraft]=useState(null),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const locked=useRef(false);
  useEffect(()=>{if(!dirty&&valid(q.data))setDraft(q.data)},[q.data,dirty]);
  const update=(name,value)=>{setDraft(d=>({...d,[name]:value}));setDirty(true);setMessage("");};
  async function save(e){e.preventDefault();if(locked.current||!editable||!dirty||q.isError||q.isFetching)return;setError("");setMessage("");try{const payload=configPayload(draft);if(!window.confirm("Save coordinator selection rules for future assignments?"))return;locked.current=true;setSaving(true);const saved=await saveSelectionConfig(payload);if(!valid(saved))throw new Error("Invalid configuration response; refresh before trying again.");setDraft(saved);setDirty(false);await q.refetch();setMessage("Coordinator selection rules saved.");}catch(e){setError(bookingError(e));}finally{locked.current=false;setSaving(false);}}
  const disabled=!editable||saving||q.isFetching||q.isError;
  return <div className={s.page}><div className={s.header}><div><h1>Coordinator selection</h1><p className={s.sub}>Configure eligibility, automatic assignment and ranking for future selections.</p></div><div className={s.actions}>{canAccess("booking.read")&&<Link to="/bookings" className={s.btn}>All bookings</Link>}<button className={s.btn} disabled={saving||q.isFetching} onClick={()=>{if(!dirty||window.confirm("Discard unsaved changes?")){setDirty(false);q.refetch();}}}>Refresh</button></div></div>
  {q.isError?<ErrorBox error={q.error} retry={q.refetch}/>:q.isLoading?<div className={s.card}>Loading configuration…</div>:!draft||!valid(q.data)?<div className={s.error}>Invalid coordinator configuration response.</div>:<form className={s.form} onSubmit={save}>
    {!editable&&<div className={s.notice}>Read-only: you do not have permission to change selection rules.</div>}
    <div className={s.card}><h3>Eligibility criteria</h3><div className={s.form}>
      <label className={s.check}><input disabled={disabled} type="checkbox" checked={draft.matchCaste} onChange={e=>update("matchCaste",e.target.checked)}/>Match caste when specified</label>
      <label className={s.check}><input disabled={disabled} type="checkbox" checked={draft.matchGotra} onChange={e=>update("matchGotra",e.target.checked)}/>Match gotra when specified</label>
      <div className={s.grid}><label className={s.field}><span>Minimum rating (0–5)</span><input disabled={disabled} className={s.input} type="number" min={0} max={5} step="any" value={draft.minRating} onChange={e=>update("minRating",e.target.value)} required/></label><label className={s.field}><span>Minimum completed bookings</span><input disabled={disabled} className={s.input} type="number" min={0} step="1" value={draft.minCompletedBookings} onChange={e=>update("minCompletedBookings",e.target.value)} required/></label></div>
    </div></div>
    <div className={s.card}><h3>Assignment & ranking</h3><div className={s.grid}>
      <label className={s.field}><span>Automatic assignment</span><select disabled={disabled} className={s.input} value={String(draft.autoAssignmentEnabled)} onChange={e=>update("autoAssignmentEnabled",e.target.value==="null"?null:e.target.value==="true")}><option value="null">Use backend default</option><option value="true">Enabled</option><option value="false">Disabled</option></select></label>
      <label className={s.field}><span>Sort coordinators by</span><select disabled={disabled} className={s.input} value={draft.sortBy} onChange={e=>update("sortBy",e.target.value)}><option value="rating">Rating</option><option value="completedBookings">Completed bookings</option><option value="acceptanceRate">Acceptance rate</option></select></label>
      <label className={s.field}><span>Sort order</span><select disabled={disabled} className={s.input} value={draft.sortOrder} onChange={e=>update("sortOrder",e.target.value)}><option value="desc">Highest first</option><option value="asc">Lowest first</option></select></label>
    </div></div>
    <div className={s.card}><h3>Configuration status</h3><label className={s.check}><input disabled={disabled} type="checkbox" checked={draft.isActive} onChange={e=>update("isActive",e.target.checked)}/>Use this configuration (inactive uses backend defaults)</label><p className={s.sub}>Last saved: {date(q.data.updatedAt)} (IST)</p></div>
    {error&&<div className={s.error} role="alert">{error}</div>}{message&&<div className={s.success} role="status">{message}</div>}
    {editable&&<div className={s.actions}><button className={s.primary} disabled={disabled||!dirty} type="submit">{saving?"Saving…":"Save configuration"}</button><button type="button" className={s.btn} disabled={disabled||!dirty} onClick={()=>{setDraft(q.data);setDirty(false);setError("");}}>Discard changes</button></div>}
  </form>}</div>;
}
