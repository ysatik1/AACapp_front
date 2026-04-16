
import React, { useEffect, useRef, useState } from 'react';
import { auditsApi, franchiseAttachmentsApi, getApiErrorMessage } from '../api';
import { useAuth } from '../store/AuthContext';
import { hasRole } from '../utils/permissions';

function saveBlob(r, f){ const b=new Blob([r.data],{type:r.headers['content-type']||'application/octet-stream'}); const u=window.URL.createObjectURL(b); const a=document.createElement('a'); a.href=u; a.download=f; document.body.appendChild(a); a.click(); a.remove(); window.URL.revokeObjectURL(u); }

export default function FranchiseAttachmentsPage(){
  const { user } = useAuth();
  const canUpload = hasRole(user, ['admin','auditor','customer']);
  const canDelete = hasRole(user, ['admin','auditor']);
  const fileRef = useRef(null);
  const [audits,setAudits]=useState([]),[items,setItems]=useState([]),[error,setError]=useState(''),[uploading,setUploading]=useState(false);
  const [form,setForm]=useState({audit_id:'',entity_type:'act',entity_id:'',file_name:'',file_url:'',file_kind:'',uploaded_by_name:'',uploaded_at:'',note:''});
  const load=async()=>{try{const [a,i]=await Promise.all([auditsApi.list(),franchiseAttachmentsApi.list()]);setAudits(Array.isArray(a.data)?a.data:[]);setItems(Array.isArray(i.data)?i.data:[]);}catch(e){setError(getApiErrorMessage(e));}};
  useEffect(()=>{load();},[]);
  const submit=async(e)=>{e.preventDefault();try{await franchiseAttachmentsApi.create({...form,audit_id:Number(form.audit_id),entity_id:Number(form.entity_id)});setForm({...form,file_name:'',file_url:'',note:''});await load();}catch(e){setError(getApiErrorMessage(e));}};
  const upload=async()=>{try{const file=fileRef.current?.files?.[0]; if(!file) return; setUploading(true); await franchiseAttachmentsApi.upload({audit_id:Number(form.audit_id),entity_type:form.entity_type,entity_id:Number(form.entity_id),note:form.note,file_kind:form.file_kind,file}); fileRef.current.value=''; await load();}catch(e){setError(getApiErrorMessage(e));}finally{setUploading(false);}};
  return <div>
    <div className='page-header'><h1>Реальная файловая подсистема вложений</h1><p>Загрузка, скачивание и привязка доказательств к акту, предписанию, возражению и отчёту.</p></div>
    {error?<div className='alert alert-error' style={{marginBottom:16}}>{error}</div>:null}
    <div className='card' style={{marginBottom:16}}><div className='card-header'><div className='card-title'>Новое приложение</div></div><div className='card-body'><form onSubmit={submit} style={{display:'grid',gap:12}}>
      <div className='form-row'><div className='form-group'><label className='form-label'>Аудит</label><select className='form-control' value={form.audit_id} onChange={e=>setForm({...form,audit_id:e.target.value})} required><option value=''>Выберите аудит</option>{audits.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></div><div className='form-group'><label className='form-label'>Тип сущности</label><select className='form-control' value={form.entity_type} onChange={e=>setForm({...form,entity_type:e.target.value})}><option value='act'>Акт</option><option value='prescription'>Предписание</option><option value='objection'>Возражение</option><option value='report'>Отчёт</option></select></div><div className='form-group'><label className='form-label'>ID сущности</label><input type='number' className='form-control' value={form.entity_id} onChange={e=>setForm({...form,entity_id:e.target.value})}/></div></div>
      <div className='form-row'><div className='form-group'><label className='form-label'>Имя файла / ссылка</label><input className='form-control' value={form.file_name} onChange={e=>setForm({...form,file_name:e.target.value})}/></div><div className='form-group'><label className='form-label'>URL внешней ссылки</label><input className='form-control' value={form.file_url} onChange={e=>setForm({...form,file_url:e.target.value})}/></div><div className='form-group'><label className='form-label'>Вид файла</label><input className='form-control' value={form.file_kind} onChange={e=>setForm({...form,file_kind:e.target.value})}/></div></div>
      <div className='form-group'><label className='form-label'>Примечание</label><textarea className='form-control' rows={3} value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></div>
      {canUpload ? <div className='form-row'><input ref={fileRef} type='file' className='form-control'/><button type='button' className='btn btn-outline' disabled={!form.audit_id||!form.entity_id||uploading} onClick={upload}>{uploading?'Загрузка…':'Загрузить файл'}</button><button className='btn btn-primary'>Сохранить ссылку</button></div> : null}
    </form></div></div>
    <div className='card'><div className='card-header'><div className='card-title'>Реестр приложений</div></div><div className='card-body table-wrap'><table><thead><tr><th>Аудит</th><th>Тип</th><th>Файл</th><th>Источник</th><th></th></tr></thead><tbody>{items.length?items.map(item=><tr key={item.id}><td>{item.audit?.title||'—'}</td><td>{item.entity_type} #{item.entity_id}</td><td>{item.file_name}</td><td>{item.is_local_file ? 'Локальный файл' : (item.file_url||'—')}</td><td style={{display:'flex',gap:8,justifyContent:'flex-end'}}>{item.is_local_file ? <button type='button' className='btn btn-outline btn-sm' onClick={async()=>{try{const r=await franchiseAttachmentsApi.download(item.id);saveBlob(r,item.file_name||`attachment_${item.id}`)}catch(e){setError(getApiErrorMessage(e))}}}>Скачать</button> : null}<button type='button' className='btn btn-outline btn-sm' onClick={async()=>{try{const r=await franchiseAttachmentsApi.pdf(item.id);saveBlob(r,`franchise_attachment_${item.id}.pdf`)}catch(e){setError(getApiErrorMessage(e))}}}>PDF</button>{canDelete ? <button type='button' className='btn btn-outline btn-sm' onClick={async()=>{try{await franchiseAttachmentsApi.delete(item.id);await load();}catch(e){setError(getApiErrorMessage(e))}}}>Удалить</button> : null}</td></tr>):<tr><td colSpan={5}>Пока нет приложений.</td></tr>}</tbody></table></div></div>
  </div>;
}
