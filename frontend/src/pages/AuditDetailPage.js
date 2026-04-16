import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  auditsApi, commentsApi, filesApi, reportsApi, issuesApi, usersApi,
  auditAssignmentsApi, workspaceApi, procedureControlApi, procedureWorkflowApi,
  getApiErrorMessage, getApiErrorDetail,
  franchiseMeetingsApi, correctiveActionsApi,
  franchiseNoticesApi, franchiseProgramsApi, franchiseActsApi, franchisePrescriptionsApi,
  franchiseRemediationReportsApi, franchiseClosureRegistryApi, franchiseObjectionsApi, franchiseOrdersApi, franchiseEscalationsApi, franchiseClosuresApi,
} from '../api';
import { useAuth } from '../store/AuthContext';
import {
  ArrowLeft, Download, Send, CheckCircle, Play, Clock, MessageCircle,
  PlusCircle, AlertTriangle, ExternalLink, CalendarDays, Users,
  ClipboardList, FileText, BookOpen, Wrench, ChevronDown, ChevronUp,
  Eye, Building2, MapPin, UserCheck, X, ArrowRight, ShieldCheck, Lock,
} from 'lucide-react';
import ChecklistSection from '../components/audits/ChecklistSection';
import AssignAuditorsModal from '../components/audits/AssignAuditorsModal';
import AttachmentItem from '../components/common/AttachmentItem';
import Badge from '../components/ui/Badge';

const fmt = (dt) => {
  if (!dt) return '—';
  try {
    const d = new Date(dt);
    const mo = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
    return `${d.getDate()} ${mo[d.getMonth()]} ${d.getFullYear()}`;
  } catch { return dt; }
};
const fmtTime = (dt) => {
  if (!dt) return '';
  try { return new Date(dt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}); } catch { return ''; }
};

const STATUS_MAP = {
  not_started: { label:'Не начат',           cls:'badge-gray',   icon:<Clock size={12}/> },
  in_progress:  { label:'В работе',           cls:'badge-blue',   icon:<Play size={12}/> },
  ready:        { label:'Готов к завершению', cls:'badge-orange', icon:<CheckCircle size={12}/> },
  completed:    { label:'Завершён',           cls:'badge-green',  icon:<CheckCircle size={12}/> },
};

const ISSUE_STATUS = [
  {value:'open',        label:'Открыто'},
  {value:'in_progress', label:'В работе'},
  {value:'resolved',    label:'Решено'},
  {value:'closed',      label:'Закрыто'},
];

const ISSUE_PRIORITY = [
  {value:'significant',   label:'Значительное несоответствие'},
  {value:'minor',         label:'Незначительное несоответствие'},
  {value:'recommendation',label:'Рекомендация аудитора'},
];

const MEETING_TYPE_LABELS = {
  opening:      'Вводное совещание',
  intermediate: 'Промежуточное совещание',
  closing:      'Итоговое совещание',
};

const EXTRA_Q_TYPES = [
  {value:'text',     label:'Текст'},
  {value:'yesno',    label:'Да / Нет'},
  {value:'number',   label:'Число'},
  {value:'select',   label:'Список'},
  {value:'photo',    label:'Файл / фото'},
  {value:'signature',label:'Подпись'},
];

const SCOPE_TEXT = {auditor:'Аудитор',customer:'Проверяемый',both:'Оба участника'};

const CONTROL_MODE_META = {
  none: { label: 'Контроль не нужен', variant: 'neutral', hint: 'Аудит можно закрыть без отдельной верификации.' },
  aas: { label: 'Контроль ведёт ААС', variant: 'info', hint: 'Верификацию и контроль выполнения ведёт команда ААС.' },
  customer: { label: 'Контроль ведёт заказчик', variant: 'warning', hint: 'Исполнение контролирует владелец процесса или заказчик.' },
};

const VERIFICATION_META = {
  not_required: { label: 'Не требуется', variant: 'neutral' },
  pending: { label: 'Ждёт проверки', variant: 'warning' },
  in_progress: { label: 'Проверяется', variant: 'info' },
  verified: { label: 'Подтверждено', variant: 'success' },
  rejected: { label: 'Нужно доработать', variant: 'danger' },
};

const ESCALATION_META = {
  none: { label: 'Нет', variant: 'neutral' },
  first_warning: { label: '1-е предупреждение', variant: 'warning' },
  second_warning: { label: '2-е предупреждение', variant: 'warning' },
  rights_limited: { label: 'Ограничение прав', variant: 'danger' },
  suspension: { label: 'Приостановка', variant: 'danger' },
  terminated: { label: 'Расторжение', variant: 'danger' },
};

const CLOSURE_META = {
  open: { label: 'Открыт', variant: 'neutral' },
  pending: { label: 'Готов к закрытию', variant: 'warning' },
  closed: { label: 'Формально закрыт', variant: 'success' },
  closed_verified: { label: 'Закрыт и подтверждён', variant: 'success' },
};

const ACCESS_STATUS_META = {
  view_only: { label: 'Только просмотр', variant: 'neutral' },
  pending: { label: 'Запрос отправлен', variant: 'warning' },
  approved: { label: 'Доступ выдан', variant: 'success' },
  rejected: { label: 'Запрос отклонён', variant: 'danger' },
  granted: { label: 'Можно редактировать', variant: 'success' },
};

const DOCUMENT_STATUS_META = {
  draft: { label: 'Черновик', variant: 'neutral' },
  generated: { label: 'Сформирован', variant: 'info' },
  sent: { label: 'Отправлен', variant: 'warning' },
  signed: { label: 'Подписан', variant: 'success' },
  verified: { label: 'Подтверждён', variant: 'success' },
};

function pickMeta(map, value, fallbackLabel = '—') {
  if (!value) return { label: fallbackLabel, variant: 'neutral' };
  return map[value] || { label: String(value), variant: 'neutral' };
}

const getValidationFromError = (err) => {
  const detail = getApiErrorDetail(err);
  if (detail && typeof detail === 'object' && detail.validation)
    return {message: detail.message||'Есть незавершённые обязательные пункты', validation: detail.validation};
  return null;
};

const mkVM = (src) => {
  const v = src?.validation || src || null;
  if (!v) return null;
  return {
    message: src?.message || null,
    missingRequired: Array.isArray(v.missing_required) ? v.missing_required : [],
    missingRequiredPhotos: Array.isArray(v.missing_required_photos) ? v.missing_required_photos : [],
    openIssuesCount: Number(v.open_issues_count||0),
    canMoveToReady: Boolean(v.can_move_to_ready),
    canComplete: Boolean(v.can_complete),
  };
};

const isQAnswered = (q, answers, auditFiles) => {
  const key = q.frontend_key || (q.extra_question_id ? `extra-${q.extra_question_id}` : `q-${q.question_id||q.id}`);
  if (q.question_type==='photo') return (auditFiles||[]).some(f=>f.frontend_key===key);
  const ans = answers[key];
  if (!ans) return false;
  if (q.question_type==='yesno') return ans.value_bool !== null && ans.value_bool !== undefined;
  if (q.question_type==='number') return ans.value_number !== null && ans.value_number !== undefined && String(ans.value_number).trim() !== '';
  return !!(ans.value_text && String(ans.value_text).trim());
};


function savePdfBlob(response, filename) {
  const blob = new Blob([response.data], { type: response.headers['content-type'] || 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

function DocumentStatusCard({ label, entry, to, onPdf, createLabel, onGenerate, generateLabel, generationBusy, generationHint }) {
  const exists = !!entry?.exists;
  return (
    <div className="workspace-next-step">
      <div style={{ display:'flex', justifyContent:'space-between', gap:8, alignItems:'flex-start' }}>
        <div className="workspace-item-title">{label}</div>
        <Badge variant={exists ? 'success' : 'neutral'}>{exists ? 'Есть' : 'Нет'}</Badge>
      </div>
      <div className="workspace-muted" style={{ marginTop:6 }}>{entry?.title || 'Документ пока не оформлен'}</div>
      <div className="workspace-muted" style={{ marginTop:4 }}>{pickMeta(DOCUMENT_STATUS_META, entry?.status, entry?.status || 'Статус не указан').label}</div>
      {generationHint ? <div className="workspace-muted" style={{ marginTop:4 }}>{generationHint}</div> : null}
      <div className="workspace-chip-row" style={{ marginTop:10 }}>
        {entry?.date ? <div className="workspace-date-pill"><CalendarDays size={14} /> {fmt(entry.date)}</div> : null}
        <Link className="btn btn-outline btn-sm" to={to}>{exists ? 'Открыть' : (createLabel || 'Создать')}</Link>
        {onGenerate ? <button type="button" className="btn btn-outline btn-sm" disabled={generationBusy} onClick={onGenerate}>{generationBusy ? 'Формируем…' : (generateLabel || (exists ? 'Обновить из аудита' : 'Автосформировать'))}</button> : null}
        {exists && onPdf ? <button type="button" className="btn btn-outline btn-sm" onClick={onPdf}>PDF</button> : null}
      </div>
    </div>
  );
}

function MeetingCard({meeting, canEdit, onEdit, onPdf}) {
  const [open, setOpen] = useState(false);
  const typeLabel = MEETING_TYPE_LABELS[meeting.meeting_type] || meeting.meeting_type;
  const typeColor = {opening:'#1d4ed8',intermediate:'#a16207',closing:'#16a34a'}[meeting.meeting_type]||'#666';
  return (
    <div className="card" style={{marginBottom:10}}>
      <div className="card-body" style={{display:'flex',gap:12,alignItems:'flex-start'}}>
        <div style={{flex:1}}>
          <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
            <span style={{fontWeight:700,fontSize:14}}>{typeLabel}</span>
            <span style={{fontSize:12,background:`${typeColor}18`,color:typeColor,borderRadius:999,padding:'2px 8px',fontWeight:600}}>
              {meeting.meeting_date ? String(meeting.meeting_date).slice(0,10) : '—'}
            </span>
          </div>
          {meeting.location && <div style={{fontSize:12,color:'#666',marginTop:4}}><MapPin size={11} style={{display:'inline',marginRight:3}}/>{meeting.location}</div>}
          {meeting.responsible_name && <div style={{fontSize:12,color:'#666'}}><Users size={11} style={{display:'inline',marginRight:3}}/>{meeting.responsible_name}</div>}
        </div>
        <div style={{display:'flex',gap:6,flexShrink:0}}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={()=>setOpen(v=>!v)}>{open?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={()=>onPdf(meeting.id)}>PDF</button>
          {canEdit && <button type="button" className="btn btn-outline btn-sm" onClick={()=>onEdit(meeting)}>Изменить</button>}
        </div>
      </div>
      {open && (
        <div className="card-body" style={{borderTop:'1px solid #f0f0f0',fontSize:13}}>
          {meeting.participants?.length>0 && <div style={{marginBottom:8}}><strong>Участники:</strong><ul style={{margin:'4px 0 0 16px',padding:0}}>{meeting.participants.map((p,i)=><li key={i}>{p}</li>)}</ul></div>}
          {meeting.agenda?.length>0 && <div style={{marginBottom:8}}><strong>Повестка:</strong><ol style={{margin:'4px 0 0 16px',padding:0}}>{meeting.agenda.map((a,i)=><li key={i}>{a}</li>)}</ol></div>}
          {meeting.decisions?.length>0 && <div style={{marginBottom:8}}><strong>Решения:</strong><ol style={{margin:'4px 0 0 16px',padding:0}}>{meeting.decisions.map((d,i)=><li key={i}>{d}</li>)}</ol></div>}
          {meeting.note && <div><strong>Примечание:</strong> {meeting.note}</div>}
        </div>
      )}
    </div>
  );
}

export default function AuditDetailPage() {
  const {id} = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {user} = useAuth();

  const [audit, setAudit] = useState(null);
  const [loading, setLoading] = useState(true);
  const initialTab = searchParams.get('tab') || 'checklist';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState([]);
  const [issueForm, setIssueForm] = useState({title:'',description:'',priority:'minor',question_id:'',assigned_to:'',due_date:''});
  const [issueMessages, setIssueMessages] = useState({});
  const [comment, setComment] = useState('');
  const [uploadProgress, setUploadProgress] = useState({});
  const [showExtraForm, setShowExtraForm] = useState(false);
  const [extraForm, setExtraForm] = useState({section_title:'Дополнительные вопросы',text:'',question_type:'text',options_raw:'',required:false,answer_scope:'auditor',allow_comment:false,allow_photo:false});
  const [draftState, setDraftState] = useState({dirty:false,saving:false,savedAt:null,serverCount:0});
  const [statusBlocker, setStatusBlocker] = useState(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignmentBusy, setAssignmentBusy] = useState(false);
  const [procedureSummary, setProcedureSummary] = useState(null);
  const [procedureControl, setProcedureControl] = useState(null);
  const [procedureWorkflow, setProcedureWorkflow] = useState(null);
  const [accessRequests, setAccessRequests] = useState([]);
  const [documentBundle, setDocumentBundle] = useState({});
  const [generationState, setGenerationState] = useState({ busy:false, type:null, result:null });
  const [accessRequestBusy, setAccessRequestBusy] = useState(false);
  const [procedureBusy, setProcedureBusy] = useState(false);

  const [meetings, setMeetings] = useState([]);
  const [meetingForm, setMeetingForm] = useState({meeting_type:'opening',meeting_date:'',location:'',participants:'',agenda:'',decisions:'',responsible_name:'',note:''});
  const [editingMeeting, setEditingMeeting] = useState(null);
  const [meetingFormOpen, setMeetingFormOpen] = useState(false);
  const [meetingSaving, setMeetingSaving] = useState(false);

  const [correctiveActions, setCorrectiveActions] = useState([]);
  const [caForm, setCAForm] = useState({title:'',description:'',due_date:'',assigned_to:'',status:'open'});
  const [caFormOpen, setCAFormOpen] = useState(false);
  const [caSaving, setCASaving] = useState(false);

  const fileRef = useRef();
  const autosaveTimer = useRef(null);
  const skipNext = useRef(false);
  const tabsRef = useRef(null);
  const checklistRef = useRef(null);
  const issuesRef = useRef(null);
  const meetingsRef = useRef(null);
  const documentsRef = useRef(null);
  const historyRef = useRef(null);

  const isAdmin = user?.role==='admin';
  const isAuditor = user?.role==='auditor';
  const isCustomer = user?.role==='customer';

  const procedureTimeline = procedureSummary?.stage_timeline || [];
  const procedureActions = procedureSummary?.next_actions || [];
  const procedureDocuments = procedureSummary?.documents || {};
  const documentCounts = {
    objections: Array.isArray(documentBundle.objections) ? documentBundle.objections.length : 0,
  };
  const canGenerateBundle = isAdmin || isAuditor;
  const generationSummary = generationState.result?.summary || null;
  const actFindings = Array.isArray(documentBundle.act?.findings) ? documentBundle.act.findings : [];
  const objectionCountByTarget = useMemo(() => {
    const bucket = {};
    (documentBundle.objections || []).forEach((item) => {
      const ref = item?.target?.ref;
      if (!ref) return;
      bucket[ref] = (bucket[ref] || 0) + 1;
    });
    return bucket;
  }, [documentBundle.objections]);

  const load = useCallback(async () => {
    try {
      const [auditRes, usersRes, draftsRes] = await Promise.all([
        auditsApi.get(id),
        (isAdmin||isAuditor) ? usersApi.list().catch(()=>({data:[]})) : Promise.resolve({data:[]}),
        auditsApi.getDrafts(id).catch(()=>({data:{items:[]}})),
      ]);
      const procedureRes = await workspaceApi.auditProcedure(id).catch(()=>({data:null}));
      setAudit(auditRes.data);
      setProcedureSummary(procedureRes?.data || null);
      setStatusBlocker(null);
      setUsers(Array.isArray(usersRes?.data) ? usersRes.data : []);
      const ansMap = {};
      (auditRes.data.answers||[]).forEach(a => {
        ansMap[a.frontend_key||(a.extra_question_id?`extra-${a.extra_question_id}`:`q-${a.question_id}`)] = a;
      });
      const draftItems = draftsRes?.data?.items||[];
      draftItems.forEach(a => {
        const key = a.frontend_key||(a.extra_question_id?`extra-${a.extra_question_id}`:`q-${a.question_id}`);
        if (!ansMap[key]||ansMap[key].is_draft) ansMap[key] = a;
      });
      skipNext.current = true;
      setAnswers(ansMap);
      setDraftState(p=>({...p,dirty:false,serverCount:draftItems.length,savedAt:draftItems[0]?.answered_at||p.savedAt}));

      const [mtRes, caRes, noticesRes, programsRes, actsRes, prescriptionsRes, remediationRes, registryRes, objectionsRes, ordersRes, controlRes, workflowRes, accessRes, escalationsRes, closuresRes] = await Promise.all([
        franchiseMeetingsApi.list({audit_id:id}).catch(()=>({data:[]})),
        correctiveActionsApi.list({audit_id:id}).catch(()=>({data:[]})),
        franchiseNoticesApi.list().catch(()=>({data:[]})),
        franchiseProgramsApi.list().catch(()=>({data:[]})),
        franchiseActsApi.list().catch(()=>({data:[]})),
        franchisePrescriptionsApi.list().catch(()=>({data:[]})),
        franchiseRemediationReportsApi.list().catch(()=>({data:[]})),
        franchiseClosureRegistryApi.list().catch(()=>({data:[]})),
        franchiseObjectionsApi.list().catch(()=>({data:[]})),
        franchiseOrdersApi.list().catch(()=>({data:[]})),
        procedureControlApi.get(id).catch(()=>({data:null})),
        procedureWorkflowApi.getByAudit(id).catch(()=>({data:null})),
        auditsApi.listEditAccessRequests(id).catch(()=>({data:[]})),
        franchiseEscalationsApi.list().catch(()=>({data:[]})),
        franchiseClosuresApi.list().catch(()=>({data:[]})),
      ]);
      setMeetings(Array.isArray(mtRes.data)?mtRes.data:Array.isArray(mtRes.data?.items)?mtRes.data.items:[]);
      setCorrectiveActions(Array.isArray(caRes.data)?caRes.data:Array.isArray(caRes.data?.items)?caRes.data.items:[]);
      const pickOne = (res) => (Array.isArray(res?.data) ? res.data : []).filter((item) => Number(item.audit_id) === Number(id))[0] || null;
      const pickMany = (res) => (Array.isArray(res?.data) ? res.data : []).filter((item) => Number(item.audit_id) === Number(id));
      setProcedureControl(controlRes?.data || null);
      setProcedureWorkflow(workflowRes?.data || null);
      setAccessRequests(Array.isArray(accessRes?.data) ? accessRes.data : []);
      setDocumentBundle({
        notice: pickOne(noticesRes),
        program: pickOne(programsRes),
        act: pickOne(actsRes),
        prescription: pickOne(prescriptionsRes),
        remediation: pickOne(remediationRes),
        registry: pickOne(registryRes),
        objections: pickMany(objectionsRes),
        order: pickOne(ordersRes),
        escalations: pickMany(escalationsRes),
        closure: pickOne(closuresRes),
      });
    } catch (e) {
      console.error(e);
      alert(getApiErrorMessage(e));
    }
    setLoading(false);
  }, [id, isAdmin, isAuditor]);

  useEffect(()=>{load();},[load]);

  const allowedTabs = useMemo(() => new Set([
    'checklist','issues','meetings','corrective','comments','files','documents','history',
    ...(isAdmin ? ['admin'] : []),
  ]), [isAdmin]);

  const sectionRefs = useMemo(() => ({
    checklist: checklistRef,
    issues: issuesRef,
    meetings: meetingsRef,
    documents: documentsRef,
    history: historyRef,
  }), []);

  const openTab = useCallback((tab, options = {}) => {
    const nextTab = allowedTabs.has(tab) ? tab : 'checklist';
    setActiveTab(nextTab);
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'checklist') next.delete('tab');
    else next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
    if (options.scroll) {
      setTimeout(() => {
        const ref = sectionRefs[nextTab]?.current || tabsRef.current;
        ref?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }, [allowedTabs, searchParams, setSearchParams, sectionRefs]);

  const resolveInternalTarget = useCallback((target, fallbackTab = 'documents') => {
    if (!target || typeof target !== 'string') return { tab: fallbackTab, route: null, anchor: null };
    if (target.startsWith('?tab=')) return { tab: target.replace('?tab=', ''), route: null, anchor: null };
    const sameAuditPrefix = `/audits/${id}`;
    if (target.startsWith(sameAuditPrefix)) {
      const suffix = target.slice(sameAuditPrefix.length);
      if (!suffix || suffix === '/') return { tab: 'checklist', route: null, anchor: null };
      if (suffix.startsWith('?')) {
        const params = new URLSearchParams(suffix.slice(1));
        return { tab: params.get('tab') || fallbackTab, route: null, anchor: params.get('anchor') || null };
      }
      return { tab: fallbackTab, route: target, anchor: null };
    }
    if (target.startsWith('/')) return { tab: null, route: target, anchor: null };
    return { tab: fallbackTab, route: null, anchor: null };
  }, [id]);

  const openActionTarget = useCallback((target, fallbackTab = 'documents') => {
    const resolved = resolveInternalTarget(target, fallbackTab);
    if (resolved.route) {
      navigate(resolved.route);
      return;
    }
    if (resolved.tab) {
      openTab(resolved.tab, { scroll: true });
      return;
    }
    openTab(fallbackTab, { scroll: true });
  }, [navigate, openTab, resolveInternalTarget]);

  useEffect(()=>{
    const tabFromQuery = searchParams.get('tab') || 'checklist';
    const safeTab = allowedTabs.has(tabFromQuery) ? tabFromQuery : 'checklist';
    if (safeTab !== activeTab) setActiveTab(safeTab);
  }, [searchParams, allowedTabs]);

  useEffect(()=>{
    if (!audit||loading) return;
    if (skipNext.current){skipNext.current=false;return;}
    const canSave = isAdmin || canEdit || user?.id===audit?.customer?.id;
    if (!canSave) return;
    setDraftState(p=>({...p,dirty:true}));
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(async()=>{
      const payload = Object.values(answers).map(a=>({
        question_id:a.question_id||null,extra_question_id:a.extra_question_id||null,
        value_text:a.value_text||null,
        value_number:a.value_number!==''&&a.value_number!=null?Number(a.value_number):null,
        value_bool:a.value_bool!=null?a.value_bool:null,comment_text:a.comment_text||null,
      })).filter(a=>a.question_id!=null||a.extra_question_id!=null);
      if (!payload.length) return;
      try {
        setDraftState(p=>({...p,saving:true}));
        const res = await auditsApi.saveDrafts(id,payload);
        setDraftState(p=>({...p,saving:false,dirty:false,savedAt:res?.data?.saved_at||new Date().toISOString(),serverCount:payload.length}));
      } catch { setDraftState(p=>({...p,saving:false,dirty:true})); }
    },1200);
    return ()=>{if(autosaveTimer.current)clearTimeout(autosaveTimer.current);};
  },[answers,audit,id,loading,isAdmin,user]);

  const allQuestions = useMemo(()=>(
    (audit?.template?.sections||[]).flatMap(s=>(s.questions||[]).map(q=>({...q,sectionTitle:s.title})))
  ),[audit]);

  const answeredQ = useMemo(()=>{
    const af=audit?.files||[];
    return allQuestions.filter(q=>isQAnswered(q,answers,af)).length;
  },[allQuestions,answers,audit]);

  const teamAssignments = audit?.assignments || [];
  const myAssignment = teamAssignments.find(a => a.auditor_user_id === user?.id) || null;
  const ownAccessRequest = accessRequests.find((item) => item.requester_user_id === user?.id) || null;
  const approvedAccess = ownAccessRequest?.status === 'approved';
  const isAuditOwner = isAdmin || user?.id===audit?.auditor?.id || user?.id===audit?.customer?.id;
  const canManageAccess = isAuditOwner;
  const pendingAccessRequests = accessRequests.filter((item) => item.status === 'pending' && item.requester_user_id !== user?.id);
  const canEdit = isAdmin || user?.id===audit?.auditor?.id || teamAssignments.some(a => a.auditor_user_id === user?.id && a.status === 'accepted') || approvedAccess;
  const canParticipate = canEdit||user?.id===audit?.customer?.id;
  const openIssues = (audit?.issues||[]).filter(i=>['open','in_progress'].includes(i.status)).length;
  const vv = mkVM(statusBlocker||audit?.validation);

  const missingKeys = useMemo(()=>{
    if (vv?.missingRequired?.length>0){
      const ks=new Set(vv.missingRequired.map(i=>i.frontend_key).filter(Boolean));
      if(ks.size>0) return ks;
    }
    const af=audit?.files||[];
    return new Set(allQuestions.filter(q=>q.required&&!isQAnswered(q,answers,af)).map(q=>
      q.frontend_key||(q.extra_question_id?`extra-${q.extra_question_id}`:`q-${q.question_id||q.id}`)
    ));
  },[vv,allQuestions,answers,audit]);

  const handleAnswerChange = (question,field,value)=>{
    const key = question.frontend_key||(question.extra_question_id?`extra-${question.extra_question_id}`:`q-${question.question_id||question.id}`);
    setAnswers(p=>({...p,[key]:{...(p[key]||{}),frontend_key:key,question_id:question.question_id||(!question.is_extra?(question.id||null):null),extra_question_id:question.extra_question_id||(question.is_extra?(question.id||null):null),[field]:value}}));
  };

  const buildPayload = ()=>Object.values(answers).map(a=>({
    question_id:a.question_id||null,extra_question_id:a.extra_question_id||null,
    value_text:a.value_text||null,value_number:a.value_number!==''&&a.value_number!=null?Number(a.value_number):null,
    value_bool:a.value_bool!=null?a.value_bool:null,comment_text:a.comment_text||null,
  }));

  const handleSave = async()=>{
    setSaving(true);
    try {
      await auditsApi.submitAnswers(id,buildPayload());
      await auditsApi.clearDrafts(id).catch(()=>null);
      setDraftState({dirty:false,saving:false,savedAt:null,serverCount:0});
      await load();
    } catch(e){alert(getApiErrorMessage(e));}
    setSaving(false);
  };

  const handleStatusChange = async(newStatus)=>{
    try {
      setStatusBlocker(null);
      await auditsApi.update(id,{status:newStatus});
      await load();
    } catch(e){
      const b=getValidationFromError(e);
      if(b){setStatusBlocker(b);openTab(b.validation?.open_issues_count>0?'issues':'checklist');window.scrollTo({top:0,behavior:'smooth'});return;}
      alert(getApiErrorMessage(e));
    }
  };

  const handleComment = async()=>{
    if(!comment.trim())return;
    try{await commentsApi.create({audit_id:parseInt(id,10),text:comment});setComment('');await load();}
    catch(e){alert(getApiErrorMessage(e));}
  };

  const handleFileUpload = async(e)=>{
    const file=e.target.files?.[0];if(!file)return;
    try{await filesApi.upload({auditId:parseInt(id,10),file});await load();}
    catch(e){alert(getApiErrorMessage(e));}
  };

  const handleQPhoto = async(question,file)=>{
    if(!file)return;
    const pk=question.frontend_key||(question.extra_question_id?`extra-${question.extra_question_id}`:`q-${question.question_id||question.id}`);
    try {
      await filesApi.upload({auditId:parseInt(id,10),questionId:question.question_id||null,extraQuestionId:question.extra_question_id||null,file,
        onUploadProgress:(evt)=>{if(evt.total)setUploadProgress(p=>({...p,[pk]:Math.round(evt.loaded/evt.total*100)}));}});
      setUploadProgress(p=>({...p,[pk]:100}));await load();
      setTimeout(()=>setUploadProgress(p=>({...p,[pk]:0})),800);
    } catch(e){setUploadProgress(p=>({...p,[pk]:0}));alert(getApiErrorMessage(e));}
  };

  const handlePdf = async()=>{
    try{const res=await reportsApi.pdf(id);const url=URL.createObjectURL(new Blob([res.data],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=`audit_${id}.pdf`;a.click();}
    catch{alert('Ошибка PDF');}
  };

  const handleCreateIssue = async()=>{
    if(!issueForm.title.trim())return alert('Введите заголовок');
    try{await issuesApi.create({audit_id:parseInt(id,10),question_id:issueForm.question_id?Number(issueForm.question_id):null,title:issueForm.title,description:issueForm.description,priority:issueForm.priority,classification:issueForm.priority,assigned_to:issueForm.assigned_to?Number(issueForm.assigned_to):null,due_date:issueForm.due_date||null});
      setIssueForm({title:'',description:'',priority:'minor',question_id:'',assigned_to:'',due_date:''});await load();}
    catch(e){alert(getApiErrorMessage(e));}
  };

  const handleIssueStatus = async(issueId,status)=>{
    try{await issuesApi.update(issueId,{status});await load();}catch(e){alert(getApiErrorMessage(e));}
  };

  const handleIssueMsg = async(issueId)=>{
    const text=(issueMessages[issueId]||'').trim();if(!text)return;
    try{await issuesApi.addMessage(issueId,{text});setIssueMessages(p=>({...p,[issueId]:''}));await load();}
    catch(e){alert(getApiErrorMessage(e));}
  };

  const handleSaveMeeting = async()=>{
    if(!meetingForm.meeting_date)return alert('Укажите дату совещания');
    setMeetingSaving(true);
    try {
      const payload={...meetingForm,audit_id:Number(id),participants:meetingForm.participants.split('\n').filter(Boolean),agenda:meetingForm.agenda.split('\n').filter(Boolean),decisions:meetingForm.decisions.split('\n').filter(Boolean)};
      if(editingMeeting){
        // try update, fallback to create
        try{await franchiseMeetingsApi.update?.(editingMeeting.id,payload);}
        catch{await franchiseMeetingsApi.create(payload);}
      } else {
        await franchiseMeetingsApi.create(payload);
      }
      setMeetingForm({meeting_type:'opening',meeting_date:'',location:'',participants:'',agenda:'',decisions:'',responsible_name:'',note:''});
      setEditingMeeting(null);setMeetingFormOpen(false);await load();
    } catch(e){alert(getApiErrorMessage(e));}
    setMeetingSaving(false);
  };

  const handleEditMeeting = (m)=>{
    setEditingMeeting(m);
    setMeetingForm({meeting_type:m.meeting_type||'opening',meeting_date:m.meeting_date?String(m.meeting_date).slice(0,10):'',location:m.location||'',participants:(m.participants||[]).join('\n'),agenda:(m.agenda||[]).join('\n'),decisions:(m.decisions||[]).join('\n'),responsible_name:m.responsible_name||'',note:m.note||''});
    setMeetingFormOpen(true);
  };

  const handleMeetingPdf = async(meetingId)=>{
    try{const r=await franchiseMeetingsApi.pdf(meetingId);savePdfBlob(r, `meeting_${meetingId}.pdf`);}
    catch(e){alert(getApiErrorMessage(e));}
  };

  const handleGenerateDocuments = async (documentType = 'all', overwrite = false) => {
    try {
      setGenerationState({ busy:true, type:documentType, result:null });
      const res = await workspaceApi.generateDocuments(id, { document_type: documentType, overwrite });
      setGenerationState({ busy:false, type:null, result:res.data });
      await load();
      openTab('documents');
    } catch (e) {
      setGenerationState({ busy:false, type:null, result:null });
      alert(getApiErrorMessage(e));
    }
  };

  const handleRequestEditAccess = async () => {
    try {
      setAccessRequestBusy(true);
      const note = window.prompt('Коротко опишите, зачем вам нужен доступ к редактированию этого аудита.', '') || '';
      await auditsApi.requestEditAccess(id, { note });
      await load();
      alert('Запрос отправлен владельцу аудита.');
    } catch (e) {
      alert(getApiErrorMessage(e));
    } finally {
      setAccessRequestBusy(false);
    }
  };

  const handleApproveEditAccess = async (requestId) => {
    try {
      setAccessRequestBusy(true);
      await auditsApi.approveEditAccess(id, requestId, {});
      await load();
    } catch (e) {
      alert(getApiErrorMessage(e));
    } finally {
      setAccessRequestBusy(false);
    }
  };

  const handleRejectEditAccess = async (requestId) => {
    try {
      setAccessRequestBusy(true);
      const decision_note = window.prompt('Комментарий к отказу (необязательно):', '') || '';
      await auditsApi.rejectEditAccess(id, requestId, { decision_note });
      await load();
    } catch (e) {
      alert(getApiErrorMessage(e));
    } finally {
      setAccessRequestBusy(false);
    }
  };

  const handleControlModeChange = async (value) => {
    try {
      setProcedureBusy(true);
      const payload = {
        audit_id: Number(id),
        control_mode_snapshot: value,
        program_status: procedureControl?.program_status || 'draft',
        report_status: procedureControl?.report_status || 'draft',
        disagreement_status: procedureControl?.disagreement_status || 'none',
        corrective_status: procedureControl?.corrective_status || 'not_required',
        verification_status: procedureControl?.verification_status || (value === 'none' ? 'not_required' : 'pending'),
        closing_status: procedureControl?.closing_status || 'open',
        conflict_checked: !!procedureControl?.conflict_checked,
        confidentiality_ack: !!procedureControl?.confidentiality_ack,
        kickoff_done: !!procedureControl?.kickoff_done,
        closing_meeting_done: !!procedureControl?.closing_meeting_done,
        object_notified_at: procedureControl?.object_notified_at || null,
        evidence_verified_at: procedureControl?.evidence_verified_at || null,
        verified_by_name: procedureControl?.verified_by_name || null,
        disagreement_note: procedureControl?.disagreement_note || null,
        closing_note: procedureControl?.closing_note || null,
      };
      await procedureControlApi.upsert(payload);
      await load();
    } catch (e) {
      alert(getApiErrorMessage(e));
    } finally {
      setProcedureBusy(false);
    }
  };

  const handleMarkVerified = async () => {
    try {
      setProcedureBusy(true);
      await procedureWorkflowApi.saveByAudit(id, { mark_evidence_verified: true });
      await procedureControlApi.upsert({
        audit_id: Number(id),
        control_mode_snapshot: procedureControl?.control_mode_snapshot || procedureSummary?.control_mode?.value || 'customer',
        program_status: procedureControl?.program_status || 'draft',
        report_status: procedureControl?.report_status || 'draft',
        disagreement_status: procedureControl?.disagreement_status || 'none',
        corrective_status: procedureControl?.corrective_status || 'in_progress',
        verification_status: 'verified',
        closing_status: procedureControl?.closing_status || 'open',
        conflict_checked: !!procedureControl?.conflict_checked,
        confidentiality_ack: !!procedureControl?.confidentiality_ack,
        kickoff_done: !!procedureControl?.kickoff_done,
        closing_meeting_done: !!procedureControl?.closing_meeting_done,
        object_notified_at: procedureControl?.object_notified_at || null,
        evidence_verified_at: new Date().toISOString(),
        verified_by_name: user?.full_name || procedureControl?.verified_by_name || null,
        disagreement_note: procedureControl?.disagreement_note || null,
        closing_note: procedureControl?.closing_note || null,
      });
      await load();
    } catch (e) {
      alert(getApiErrorMessage(e));
    } finally {
      setProcedureBusy(false);
    }
  };

  const handleEscalateNow = async () => {
    try {
      const prescription = documentBundle.prescription;
      if (!prescription?.id) return alert('Сначала нужен оформленный документ предписания / ПКПД.');
      const dueDate = prescription.due_date ? new Date(prescription.due_date) : null;
      const now = new Date();
      const daysOverdue = dueDate ? Math.max(1, Math.ceil((now - dueDate) / (1000 * 60 * 60 * 24))) : 1;
      const stage = daysOverdue <= 5 ? 'first_warning' : daysOverdue <= 10 ? 'second_warning' : daysOverdue <= 20 ? 'rights_limited' : 'suspension';
      setProcedureBusy(true);
      await franchiseEscalationsApi.create({
        audit_id: Number(id),
        prescription_id: prescription.id,
        stage,
        event_date: new Date().toISOString(),
        reason: 'Запущено из карточки аудита: срок исполнения истёк, а верификация ещё не завершена.',
        owner_name: user?.full_name || '',
        due_date: new Date().toISOString(),
        status: 'open',
      });
      await load();
    } catch (e) {
      alert(getApiErrorMessage(e));
    } finally {
      setProcedureBusy(false);
    }
  };

  const handleFormalClose = async () => {
    try {
      setProcedureBusy(true);
      await franchiseClosuresApi.upsert({ audit_id: Number(id), approved_by_name: user?.full_name || '' });
      await procedureWorkflowApi.saveByAudit(id, { mark_closed: true, closing_status: 'closed', closing_basis: 'Формальное закрытие выполнено из карточки аудита' });
      await load();
    } catch (e) {
      alert(getApiErrorMessage(e));
    } finally {
      setProcedureBusy(false);
    }
  };

  const handleDocumentPdf = async(kind, itemId)=>{
    try {
      if (!itemId) return;
      const map = {
        notice: () => franchiseNoticesApi.pdf(itemId),
        program: () => franchiseProgramsApi.pdf(itemId),
        act: () => franchiseActsApi.pdf(itemId),
        prescription: () => franchisePrescriptionsApi.pdf(itemId),
        remediation: () => franchiseRemediationReportsApi.pdf(itemId),
        registry: () => franchiseClosureRegistryApi.pdf(itemId),
        order: () => franchiseOrdersApi.pdf(itemId),
      };
      const loader = map[kind];
      if (!loader) return;
      const res = await loader();
      savePdfBlob(res, `${kind}_${itemId}.pdf`);
    } catch (e) {
      alert(getApiErrorMessage(e));
    }
  };

  const handleSaveCA = async()=>{
    if(!caForm.title.trim())return alert('Укажите название');
    setCASaving(true);
    try{await correctiveActionsApi.create({...caForm,audit_id:Number(id),assigned_to:caForm.assigned_to?Number(caForm.assigned_to):null});
      setCAForm({title:'',description:'',due_date:'',assigned_to:'',status:'open'});setCAFormOpen(false);await load();}
    catch(e){alert(getApiErrorMessage(e));}
    setCASaving(false);
  };

  const handleCreateExtraQ = async()=>{
    if(!extraForm.text.trim())return alert('Введите текст');
    try{await auditsApi.createExtraQuestion(id,{section_title:extraForm.section_title||'Дополнительные вопросы',text:extraForm.text.trim(),question_type:extraForm.question_type,options:extraForm.question_type==='select'?extraForm.options_raw.split(/\n|,/).map(v=>v.trim()).filter(Boolean):null,required:!!extraForm.required,answer_scope:extraForm.answer_scope,allow_comment:!!extraForm.allow_comment,allow_photo:!!extraForm.allow_photo});
      setExtraForm({section_title:'Дополнительные вопросы',text:'',question_type:'text',options_raw:'',required:false,answer_scope:'auditor',allow_comment:false,allow_photo:false});
      setShowExtraForm(false);await load();}
    catch(e){alert(getApiErrorMessage(e));}
  };

  const handleAssignmentResponse = async(action)=>{
    if(!myAssignment?.id) return;
    const note = action === 'decline' ? (window.prompt('Причина отказа (необязательно):','') || '') : '';
    try {
      setAssignmentBusy(true);
      await auditAssignmentsApi.respond(myAssignment.id, { action, note: note.trim() || null });
      await load();
    } catch (e) {
      alert(getApiErrorMessage(e));
    } finally {
      setAssignmentBusy(false);
    }
  };

  const latestEscalation = useMemo(() => {
    const list = Array.isArray(documentBundle.escalations) ? [...documentBundle.escalations] : [];
    list.sort((a, b) => new Date(b.event_date || b.created_at || 0) - new Date(a.event_date || a.created_at || 0));
    return list[0] || null;
  }, [documentBundle.escalations]);

  if(loading) return <div className="loading-center"><div className="spinner"/></div>;
  if(!audit) return <div className="empty-state"><h3>Аудит не найден</h3></div>;

  const s = STATUS_MAP[audit.status]||{label:audit.status,cls:'badge-gray'};
  const totalQ = allQuestions.length;
  const pct = totalQ>0?Math.round(answeredQ/totalQ*100):0;
  const quickOpenTab = (tab) => openTab(tab, { scroll: true });
  const controlModeValue = procedureControl?.control_mode_snapshot || procedureSummary?.control_mode?.value || audit?.meta?.control_mode || 'customer';
  const verificationValue = procedureControl?.verification_status || (controlModeValue === 'none' ? 'not_required' : 'pending');
  const escalationValue = latestEscalation?.stage || (procedureSummary?.escalation_active ? 'first_warning' : 'none');
  const closureValue = documentBundle.closure?.closure_status || procedureControl?.closing_status || procedureWorkflow?.closing_status || 'open';
  const accessValue = canEdit ? 'granted' : (ownAccessRequest?.status || 'view_only');
  const cockpitStatuses = [
    { key: 'stage', title: 'Стадия аудита', meta: { label: procedureSummary?.current_stage_label || s.label, variant: 'info' }, hint: 'Показывает, на каком шаге процесса вы находитесь сейчас.' },
    { key: 'control', title: 'Режим контроля', meta: pickMeta(CONTROL_MODE_META, controlModeValue, 'Не задан'), hint: pickMeta(CONTROL_MODE_META, controlModeValue, 'Не задан').hint },
    { key: 'verification', title: 'Верификация', meta: pickMeta(VERIFICATION_META, verificationValue, 'Не задана'), hint: 'Подтверждение, что замечания устранены и доказательства проверены.' },
    { key: 'escalation', title: 'Эскалация', meta: pickMeta(ESCALATION_META, escalationValue, 'Нет'), hint: 'Включается, когда сроки сорваны или замечания не устранены.' },
    { key: 'closure', title: 'Формальное закрытие', meta: pickMeta(CLOSURE_META, closureValue, 'Открыт'), hint: 'Последний шаг, после которого аудит считается завершённым формально.' },
    { key: 'access', title: 'Ваш доступ', meta: pickMeta(ACCESS_STATUS_META, accessValue, 'Только просмотр'), hint: 'Можно смотреть чужой аудит, но редактирование требует отдельного доступа.' },
  ];
  const cockpitPrimaryActions = [
    canGenerateBundle ? { key: 'bundle', label: generationState.busy && generationState.type === 'bundle' ? 'Формируем комплект…' : 'Сформировать комплект', onClick: () => handleGenerateDocuments('bundle', true), disabled: generationState.busy } : null,
    !canEdit ? { key: 'request-access', label: accessRequestBusy ? 'Отправляем запрос…' : (ownAccessRequest?.status === 'pending' ? 'Запрос уже отправлен' : 'Запросить доступ'), onClick: handleRequestEditAccess, disabled: accessRequestBusy || ownAccessRequest?.status === 'pending' || ownAccessRequest?.status === 'approved' } : null,
    { key: 'objection', label: 'Подать возражение', onClick: () => openTab('documents', { scroll: true }), disabled: false },
    canEdit ? { key: 'verify', label: procedureBusy ? 'Проверяем…' : 'Запустить верификацию', onClick: handleMarkVerified, disabled: procedureBusy } : null,
    canEdit ? { key: 'close', label: procedureBusy ? 'Закрываем…' : 'Закрыть аудит', onClick: handleFormalClose, disabled: procedureBusy } : null,
  ].filter(Boolean);
  const focusItems = [
    openIssues > 0 ? { key: 'issues', title: `Открытых замечаний: ${openIssues}`, text: 'Сначала разберите замечания, чтобы не заблокировать завершение аудита.', actionLabel: 'Перейти к замечаниям', onClick: () => quickOpenTab('issues') } : null,
    missingKeys.size > 0 ? { key: 'checklist', title: `Не заполнено обязательных пунктов: ${missingKeys.size}`, text: 'Проверьте чек-лист и дозаполните обязательные ответы.', actionLabel: 'Открыть чек-лист', onClick: () => quickOpenTab('checklist') } : null,
    procedureActions[0] ? { key: 'procedure', title: procedureActions[0].title, text: procedureActions[0].text, actionLabel: 'Открыть шаг', onClick: () => openActionTarget(procedureActions[0].to || `/audits/${id}?tab=documents`, 'documents') } : null,
    ownAccessRequest?.status === 'pending' ? { key: 'access', title: 'Ждём решение по доступу', text: 'Пока доступ не выдан, аудит можно только просматривать.', actionLabel: 'Остаться в просмотре', onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }) } : null,
  ].filter(Boolean).slice(0, 4);

  const nextSteps = [
    myAssignment?.status === 'pending' && user?.role === 'auditor' ? {
      key:'assignment',
      tone:'warning',
      title:'Подтвердите участие в аудите',
      description:'Пока приглашение не принято, у вас не будет полного рабочего доступа внутри проверки.',
      actionLabel:'Открыть приглашение',
      onClick:() => handleAssignmentResponse('accept'),
    } : null,
    audit.status === 'not_started' && canEdit ? {
      key:'start',
      tone:'info',
      title:'Запустите аудит',
      description:'После старта будет проще вести чек-лист, протоколы и замечания по ходу проверки.',
      actionLabel:'Начать аудит',
      onClick:() => handleStatusChange('in_progress'),
    } : null,
    missingKeys.size > 0 ? {
      key:'checklist',
      tone:'danger',
      title:'Дозаполните обязательные пункты',
      description:`Не заполнено обязательных ответов: ${missingKeys.size}. Это блокирует движение по процедуре.`,
      actionLabel:'Открыть чек-лист',
      onClick:() => quickOpenTab('checklist'),
    } : null,
    openIssues > 0 ? {
      key:'issues',
      tone:'warning',
      title:'Разберите открытые замечания',
      description:`Сейчас открыто ${openIssues} замеч. Проверьте статусы, комментарии и корректирующие действия.`,
      actionLabel:'Открыть замечания',
      onClick:() => quickOpenTab('issues'),
    } : null,
    meetings.length === 0 && canEdit ? {
      key:'meeting',
      tone:'neutral',
      title:'Добавьте протокол совещания',
      description:'История совещаний помогает восстановить решения и договорённости по аудиту.',
      actionLabel:'Открыть протоколы',
      onClick:() => quickOpenTab('meetings'),
    } : null,
    audit.status === 'ready' && canEdit ? {
      key:'finish',
      tone: vv?.canComplete ? 'success' : 'neutral',
      title: vv?.canComplete ? 'Аудит можно завершать' : 'Проверьте готовность к завершению',
      description: vv?.canComplete ? 'Все обязательные шаги закрыты, можно переводить аудит в завершённый.' : 'Перед завершением убедитесь, что обязательные ответы и замечания закрыты.',
      actionLabel: vv?.canComplete ? 'Завершить аудит' : 'Открыть историю',
      onClick:() => vv?.canComplete ? handleStatusChange('completed') : quickOpenTab('history'),
    } : null,
  ].filter(Boolean).slice(0, 3);

  return (
    <div>
      {/* Header */}
      <div style={{display:'flex',alignItems:'flex-start',gap:16,marginBottom:20}}>
        <button type="button" className="btn btn-outline btn-sm" onClick={()=>navigate('/audits')} style={{marginTop:2}}>
          <ArrowLeft size={14}/> Назад
        </button>
        <div style={{flex:1}}>
          <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
            <h1 style={{fontSize:20,fontWeight:700}}>{audit.title}</h1>
            <span className={`badge ${s.cls}`}>{s.icon} {s.label}</span>
            {openIssues>0 && (
              <button type="button" className="badge badge-red" style={{cursor:'pointer',border:'none',display:'inline-flex',alignItems:'center',gap:4}}
                onClick={()=>{openTab('issues', { scroll: true });}}>
                <AlertTriangle size={11}/> {openIssues} откр. замеч.
              </button>
            )}
          </div>
          {audit.description && <p style={{color:'#666',marginTop:4,fontSize:13}}>{audit.description}</p>}
        </div>
        <div style={{display:'flex',gap:8,flexShrink:0,flexWrap:'wrap',justifyContent:'flex-end'}}>
          {canEdit && audit.status!=='completed' && (
            <button type="button" className="btn btn-outline btn-sm" onClick={()=>{openTab('issues', { scroll: true });}}>
              <AlertTriangle size={14}/> Замечание
            </button>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={handlePdf}><Download size={14}/> PDF</button>
          {canEdit && audit.status==='not_started' && <button type="button" className="btn btn-primary btn-sm" onClick={()=>handleStatusChange('in_progress')}><Play size={14}/> Начать</button>}
          {canEdit && audit.status==='in_progress' && <button type="button" className="btn btn-primary btn-sm" onClick={()=>handleStatusChange('ready')}><CheckCircle size={14}/> Готов</button>}
          {canEdit && audit.status==='ready' && <button type="button" className="btn btn-primary btn-sm" onClick={()=>handleStatusChange('completed')}><CheckCircle size={14}/> Завершить</button>}
        </div>
      </div>

      <div className="audit-cockpit" style={{marginBottom:16}}>
        <div className="audit-cockpit-main">
          <div className="card">
            <div className="card-header" style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:16,flexWrap:'wrap'}}>
              <div>
                <div className="card-title">Единое рабочее место аудита</div>
                <div style={{fontSize:13,color:'#667085',marginTop:4}}>Здесь видно, где вы находитесь в процессе, что важно прямо сейчас и какие действия доступны без перехода по разным разделам.</div>
              </div>
              <div className="workspace-chip-row">
                {cockpitStatuses.slice(0, 3).map((item) => <Badge key={item.key} variant={item.meta.variant}>{item.title}: {item.meta.label}</Badge>)}
              </div>
            </div>
            <div className="card-body" style={{display:'grid',gap:14}}>
              <div className="audit-status-bar">
                {cockpitStatuses.map((item) => (
                  <div key={item.key} className="audit-status-pill">
                    <div className="audit-status-pill-title">{item.title}</div>
                    <div className="audit-status-pill-row">
                      <Badge variant={item.meta.variant}>{item.meta.label}</Badge>
                    </div>
                    <div className="audit-status-pill-hint">{item.hint}</div>
                  </div>
                ))}
              </div>
              <div>
                <div className="workspace-section-label" style={{marginBottom:8}}>Быстрые действия</div>
                <div className="audit-action-bar">
                  {cockpitPrimaryActions.map((action) => (
                    <button key={action.key} type="button" className={`btn btn-sm ${action.key === 'close' ? 'btn-primary' : 'btn-outline'}`} disabled={action.disabled} onClick={action.onClick}>
                      {action.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <aside className="audit-cockpit-side">
          <div className="card">
            <div className="card-header">
              <div className="card-title">Что важно сейчас</div>
              <div style={{fontSize:12,color:'#667085'}}>Без лишних переходов по вкладкам</div>
            </div>
            <div className="card-body" style={{display:'grid',gap:10}}>
              {focusItems.length ? focusItems.map((item) => (
                <div key={item.key} className="workspace-next-step">
                  <div className="workspace-item-title">{item.title}</div>
                  <div className="workspace-item-meta" style={{marginTop:6}}>{item.text}</div>
                  <button type="button" className="btn btn-outline btn-sm" style={{marginTop:10}} onClick={item.onClick}>{item.actionLabel}</button>
                </div>
              )) : <div className="workspace-empty">Сейчас критичных блокеров нет. Можно продолжать работу по аудиту.</div>}
            </div>
          </div>
        </aside>
      </div>

      {/* Info grid */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(155px,1fr))',gap:10,marginBottom:16}}>
        {[
          {label:'Аудитор',     value:audit.auditor?.full_name||'—',     icon:<Users size={11}/>},
          {label:'Проверяемый', value:audit.customer?.full_name||'—',    icon:<Eye size={11}/>},
          {label:'Шаблон',      value:audit.template?.name||'—',         icon:<BookOpen size={11}/>},
          {label:'Дата',        value:fmt(audit.scheduled_date),          icon:<CalendarDays size={11}/>},
          {label:'Прогресс',    value:`${answeredQ}/${totalQ} (${pct}%)`, icon:<ClipboardList size={11}/>, highlight:missingKeys.size>0},
          ...(meetings.length>0 ? [{label:'Протоколов',value:meetings.length,icon:<FileText size={11}/>}] : []),
          ...(correctiveActions.length>0 ? [{label:'Мероприятия',value:`${correctiveActions.filter(c=>c.status==='open').length} откр./${correctiveActions.length}`,icon:<Wrench size={11}/>}] : []),
        ].map(m=>(
          <div key={m.label} style={{background:m.highlight?'#fff5f5':'white',border:`1px solid ${m.highlight?'#fca5a5':'#e5e7eb'}`,borderRadius:10,padding:'12px 14px'}}>
            <div style={{fontSize:11,color:m.highlight?'#dc2626':'#888',marginBottom:4,display:'flex',alignItems:'center',gap:4}}>{m.icon}{m.label}</div>
            <div style={{fontSize:14,fontWeight:600,color:m.highlight?'#dc2626':'inherit'}}>{m.value}</div>
            {m.highlight && <div style={{fontSize:11,color:'#dc2626',marginTop:2}}>Есть незаполненные обязательные</div>}
          </div>
        ))}
      </div>

      {nextSteps.length ? (
        <div className="card" style={{marginBottom:16}}>
          <div className="card-header">
            <div className="card-title">Следующие шаги по аудиту</div>
            <div style={{fontSize:12,color:'#667085'}}>Что стоит сделать после закрытия текущих блокеров</div>
          </div>
          <div className="card-body audit-next-steps-grid">
            {nextSteps.map((step) => (
              <div key={step.key} className="workspace-next-step">
                <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'flex-start'}}>
                  <div className="workspace-item-title">{step.title}</div>
                  <Badge variant={step.tone === 'danger' ? 'danger' : step.tone === 'warning' ? 'warning' : step.tone === 'success' ? 'success' : step.tone === 'info' ? 'info' : 'neutral'}>{step.tone === 'danger' ? 'Важно' : step.tone === 'warning' ? 'Скоро' : step.tone === 'success' ? 'Готово' : step.tone === 'info' ? 'Шаг' : 'Подсказка'}</Badge>
                </div>
                <div className="workspace-item-meta" style={{marginTop:8}}>{step.description}</div>
                <button type="button" className="btn btn-outline btn-sm" style={{marginTop:12}} onClick={step.onClick}>{step.actionLabel} <ArrowRight size={14} /></button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {(audit.recent_activity || []).length ? (
        <div className="card" style={{marginBottom:16}}>
          <div className="card-header">
            <div className="card-title">Последние действия по аудиту</div>
            <Badge variant="info">{(audit.recent_activity || []).length}</Badge>
          </div>
          <div className="card-body workspace-list">
            {(audit.recent_activity || []).slice(0, 6).map((item) => (
              <Link key={item.id} to={item.to || `/audits/${id}?tab=history`} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{item.title}</div>
                  <div className="workspace-muted">{item.meta}{item.details ? ` · ${item.details}` : ''}</div>
                </div>
                <div className="workspace-date-pill">{fmt(item.date)} {fmtTime(item.date)}</div>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {myAssignment && user?.role === 'auditor' && (
        <div className="card" style={{marginBottom:16, borderColor: myAssignment.status === 'pending' ? '#FCD34D' : myAssignment.status === 'accepted' ? '#86EFAC' : '#FCA5A5', background: myAssignment.status === 'pending' ? '#FFFBEB' : myAssignment.status === 'accepted' ? '#F0FDF4' : '#FEF2F2'}}>
          <div className="card-body" style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center',flexWrap:'wrap'}}>
            <div>
              <div style={{fontWeight:700,fontSize:14}}>Ваше участие в аудите</div>
              <div style={{fontSize:13,color:'#666',marginTop:4}}>
                {myAssignment.status === 'pending' && 'Администратор пригласил вас в команду аудита. Подтвердите участие, чтобы получить право вести чек-лист и материалы.'}
                {myAssignment.status === 'accepted' && 'Вы подтверждены как участник команды аудита. Можно работать с чек-листом, замечаниями и протоколами.'}
                {myAssignment.status === 'declined' && 'Вы отказались от участия. При необходимости администратор может назначить вас повторно.'}
              </div>
              {myAssignment.note && <div style={{fontSize:12,color:'#444',marginTop:6}}>Примечание администратора: {myAssignment.note}</div>}
              {myAssignment.response_note && <div style={{fontSize:12,color:'#444',marginTop:6}}>Ваш комментарий: {myAssignment.response_note}</div>}
            </div>
            {myAssignment.status === 'pending' && (
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                <button type="button" className="btn btn-primary btn-sm" disabled={assignmentBusy} onClick={()=>handleAssignmentResponse('accept')}><CheckCircle size={14}/> Принять участие</button>
                <button type="button" className="btn btn-outline btn-sm" disabled={assignmentBusy} onClick={()=>handleAssignmentResponse('decline')}><X size={14}/> Отказаться</button>
              </div>
            )}
          </div>
        </div>
      )}

      {isAdmin && (
        <div className="card" style={{marginBottom:16, borderColor:'#DBEAFE', background:'#F8FBFF'}}>
          <div className="card-header">
            <div className="card-title" style={{display:'flex',alignItems:'center',gap:8}}><UserCheck size={16}/> Администрирование аудита</div>
            <button type="button" className="btn btn-primary btn-sm" onClick={()=>setShowAssignModal(true)}>Назначить / изменить состав</button>
          </div>
          <div className="card-body" style={{display:'grid',gap:12}}>
            <div style={{fontSize:13,color:'#475467'}}>
              Здесь администратор управляет составом команды. Назначение отправляет приглашение аудитору. Только подтвердившие аудиторы получают рабочие права внутри аудита.
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:10}}>
              <div style={{border:'1px solid #E5E7EB',borderRadius:12,padding:'12px 14px',background:'#fff'}}>
                <div style={{fontSize:12,color:'#667085'}}>Ведущий аудитор</div>
                <div style={{fontWeight:700,marginTop:4}}>{audit.auditor?.full_name || 'Не определён'}</div>
                <div style={{fontSize:12,color:'#667085',marginTop:4}}>Поле автоматически синхронизируется по принятым назначениям.</div>
              </div>
              <div style={{border:'1px solid #E5E7EB',borderRadius:12,padding:'12px 14px',background:'#fff'}}>
                <div style={{fontSize:12,color:'#667085'}}>Состояние команды</div>
                <div style={{fontWeight:700,marginTop:4}}>Приняли: {teamAssignments.filter(a=>a.status==='accepted').length} · Ожидают: {teamAssignments.filter(a=>a.status==='pending').length}</div>
                <div style={{fontSize:12,color:'#667085',marginTop:4}}>Отказались: {teamAssignments.filter(a=>a.status==='declined').length}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Validation panel */}
      {vv && (
        <div className="card" style={{marginBottom:16,borderColor:statusBlocker?'#FECACA':'#E5E7EB',background:statusBlocker?'#FFF7F7':'#fff'}}>
          <div className="card-body" style={{display:'grid',gap:12,fontSize:13}}>
            <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap',alignItems:'flex-start'}}>
              <div>
                <div style={{fontWeight:700,fontSize:14}}>{statusBlocker?'Статус пока нельзя изменить':'Проверка готовности'}</div>
                <div style={{color:'#666',marginTop:4}}>{vv.message||'Ниже — что осталось до перевода статуса.'}</div>
              </div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                <span className={`badge ${vv.canMoveToReady?'badge-green':'badge-orange'}`}>Ready: {vv.canMoveToReady?'✓':'✗'}</span>
                <span className={`badge ${vv.canComplete?'badge-green':'badge-red'}`}>Completed: {vv.canComplete?'✓':'✗'}</span>
              </div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:8}}>
              {[
                {label:'Незаполненных обяз.',val:vv.missingRequired.length},
                {label:'Без обяз. вложения', val:vv.missingRequiredPhotos.length},
                {label:'Открытых замечаний', val:vv.openIssuesCount},
              ].map(item=>(
                <div key={item.label} style={{border:'1px solid #eee',borderRadius:8,padding:'10px 12px',background:'#fff'}}>
                  <div style={{fontSize:11,color:'#888'}}>{item.label}</div>
                  <div style={{fontSize:20,fontWeight:700,color:item.val?'#dc2626':'#16a34a'}}>{item.val}</div>
                </div>
              ))}
            </div>
            {vv.missingRequired.length>0 && (
              <div>
                <div style={{fontWeight:600,marginBottom:8}}>Что нужно дозаполнить</div>
                {vv.missingRequired.slice(0,8).map(item=>(
                  <div key={`mr-${item.frontend_key||item.question_text}`} style={{border:'1px solid #FEE2E2',borderLeft:'3px solid #dc2626',borderRadius:8,padding:'8px 12px',background:'#fff5f5',marginBottom:6}}>
                    <div style={{fontWeight:600}}>{item.question_text}</div>
                    <div style={{color:'#666',fontSize:12}}>{item.section_title} · {SCOPE_TEXT[item.answer_scope]||item.answer_scope}</div>
                  </div>
                ))}
                {vv.missingRequired.length>8 && <div style={{fontSize:12,color:'#666'}}>И ещё {vv.missingRequired.length-8}…</div>}
              </div>
            )}
          </div>
        </div>
      )}

      {procedureSummary && (
        <div style={{display:'grid',gap:12,marginBottom:12}}>
          <div className="card">
            <div className="card-header" style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
              <div className="card-title">Маршрут аудита по регламенту</div>
              <span className="badge badge-blue">Текущий этап: {procedureSummary.current_stage_label || '—'}</span>
            </div>
            <div className="card-body" style={{display:'grid',gap:12}}>
              <div style={{fontSize:13,color:'#475467'}}>Система показывает не только статус аудита, но и где вы находитесь в обязательном процессе: уведомление, программа, встреча, акт, предписание, верификация и закрытие.</div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:10}}>
                {procedureTimeline.map((item)=> (
                  <div key={item.key} style={{border:'1px solid #E4E7EC',borderRadius:14,padding:'12px 14px',background:item.done?'#F6FFFB':'#FFF'}}>
                    <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'flex-start'}}>
                      <div style={{fontWeight:700,fontSize:13}}>{item.label}</div>
                      <span className={`badge ${item.done?'badge-green':'badge-gray'}`}>{item.done?'Готово':'Далее'}</span>
                    </div>
                    {item.note && <div style={{fontSize:12,color:'#667085',marginTop:6}}>{item.note}</div>}
                    {item.date && <div style={{fontSize:12,color:'#98A2B3',marginTop:6}}>{fmt(item.date)} {fmtTime(item.date)}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:12}}>
            <div className="card">
              <div className="card-header"><div className="card-title">Следующий обязательный шаг</div></div>
              <div className="card-body" style={{display:'grid',gap:10}}>
                {procedureActions.length===0 ? (
                  <div style={{fontSize:13,color:'#475467'}}>Критичных шагов по регламенту сейчас нет. Можно переходить к текущей работе по чек-листу и замечаниям.</div>
                ) : procedureActions.map((action)=>(
                  <button key={action.key} type="button" onClick={() => openActionTarget(action.to || `/audits/${id}?tab=documents`, 'documents')} className="workspace-action-tile" style={{textDecoration:'none',color:'inherit',border:'1px solid #E4E7EC',borderRadius:14,padding:'12px 14px',display:'grid',gap:6,textAlign:'left',background:'#fff'}}>
                    <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center'}}>
                      <div style={{fontWeight:700,fontSize:13}}>{action.title}</div>
                      <span className={`badge ${action.tone==='danger'?'badge-red':action.tone==='warning'?'badge-orange':action.tone==='success'?'badge-green':'badge-blue'}`}>{action.due_date ? fmt(action.due_date) : 'без срока'}</span>
                    </div>
                    <div style={{fontSize:12,color:'#667085'}}>{action.text}</div>
                    <div style={{display:'inline-flex',alignItems:'center',gap:6,color:'#C0392B',fontWeight:700,fontSize:12}}>Открыть <ArrowRight size={13}/></div>
                  </button>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><div className="card-title">Официальные документы</div></div>
              <div className="card-body" style={{display:'grid',gap:10}}>
                {Object.entries({
                  order:'Приказ',
                  notice:'Уведомление',
                  program:'Программа',
                  act:'Акт / отчёт',
                  corrective:'Предписание / ПКПД',
                  remediation:'Отчёт об устранении',
                  registry:'Реестр устранения',
                  closure:'Закрытие',
                }).map(([key,label])=>{
                  const doc = procedureDocuments[key] || {};
                  return (
                    <div key={key} style={{border:'1px solid #E4E7EC',borderRadius:12,padding:'10px 12px',display:'flex',justifyContent:'space-between',gap:10,alignItems:'center'}}>
                      <div>
                        <div style={{fontWeight:700,fontSize:13}}>{label}</div>
                        <div style={{fontSize:12,color:'#667085'}}>{doc.title || '—'}</div>
                      </div>
                      <div style={{display:'grid',justifyItems:'end',gap:4}}>
                        <span className={`badge ${doc.exists?'badge-green':'badge-gray'}`}>{doc.exists?'Есть':'Нет'}</span>
                        <span style={{fontSize:11,color:'#98A2B3'}}>{doc.date ? fmt(doc.date) : '—'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Procedure details */}
      <div className="card" style={{marginBottom:12}}>
        <div className="card-header"><div className="card-title"><Building2 size={15} style={{display:'inline',marginRight:6,verticalAlign:'middle'}}/>Сведения по процедуре</div></div>
        <div className="card-body">
          <div className="form-row">
            <div className="form-group"><label className="form-label">Вид аудита</label><div className="form-control" style={{background:'#fafafa'}}>{audit?.meta?.audit_type||'—'}</div></div>
            <div className="form-group"><label className="form-label">Режим контроля</label><div className="form-control" style={{background:'#fafafa'}}>{audit?.meta?.control_mode||'—'}</div></div>
            <div className="form-group"><label className="form-label">Адрес площадки</label><div className="form-control" style={{background:'#fafafa'}}>{audit?.meta?.site_address||'—'}</div></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Объект аудита</label><div className="form-control" style={{background:'#fafafa'}}>{audit?.meta?.audited_company?.name||'—'}</div></div>
            <div className="form-group"><label className="form-label">Заказчик / франчайзер</label><div className="form-control" style={{background:'#fafafa'}}>{audit?.meta?.customer_company?.name||audit?.meta?.external_customer_name||'—'}</div></div>
            <div className="form-group"><label className="form-label">Подписант</label><div className="form-control" style={{background:'#fafafa'}}>{audit?.meta?.signature_name||'—'}</div></div>
          </div>
        </div>
      </div>

      {!canEdit ? (
        <div className="card" style={{marginBottom:12, border:'1px solid #dbeafe', background:'#f8fbff'}}>
          <div className="card-body" style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center',flexWrap:'wrap'}}>
            <div>
              <div style={{fontWeight:700, display:'flex', alignItems:'center', gap:8}}><Lock size={16}/> Режим просмотра</div>
              <div style={{fontSize:13, color:'#475467', marginTop:4}}>Вы можете смотреть чужой аудит и документы, но редактирование доступно только владельцу или после подтверждённого запроса.</div>
              {ownAccessRequest ? <div style={{fontSize:12, color:'#667085', marginTop:6}}>Статус запроса: <strong>{ownAccessRequest.status === 'pending' ? 'ожидает решения' : ownAccessRequest.status === 'approved' ? 'доступ выдан' : 'отклонён'}</strong></div> : null}
            </div>
            <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
              {!ownAccessRequest || ownAccessRequest.status === 'rejected' ? <button type="button" className="btn btn-primary btn-sm" disabled={accessRequestBusy} onClick={handleRequestEditAccess}>{accessRequestBusy ? 'Отправляем…' : 'Запросить доступ на редактирование'}</button> : null}
              {ownAccessRequest?.status === 'approved' ? <span className="badge badge-green">Доступ выдан</span> : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Draft bar */}
      <div className="card" style={{marginBottom:12}}>
        <div className="card-body" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',fontSize:13}}>
          <div>
            <strong>Черновик ответов</strong>
            <div style={{color:'#666',marginTop:2}}>
              {draftState.saving?'Идёт автосохранение…':draftState.dirty?'Есть несохранённые изменения…':draftState.savedAt?`Сохранён ${fmt(draftState.savedAt)} ${fmtTime(draftState.savedAt)}`:'Черновик пока не создавался'}
            </div>
          </div>
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            {draftState.serverCount>0 && <span className="badge badge-blue">Черновиков: {draftState.serverCount}</span>}
            <button type="button" className="btn btn-outline btn-sm" onClick={async()=>{try{await auditsApi.clearDrafts(id);setDraftState({dirty:false,saving:false,savedAt:null,serverCount:0});await load();}catch(e){alert(getApiErrorMessage(e));}}}>Очистить</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={handleSave}>{saving?'Сохранение…':'💾 Сохранить'}</button>
          </div>
        </div>
      </div>

      {/* TABS */}
      <div ref={tabsRef} style={{display:'flex',gap:5,flexWrap:'wrap',marginBottom:14}}>
        {[
          ['checklist',  `Чек-лист (${totalQ})`],
          ['issues',     `Замечания (${audit.issues?.length||0})${openIssues>0?` · ${openIssues} откр.`:''}`],
          ['meetings',   `Протоколы (${meetings.length})`],
          ['corrective', `Корр. действия (${correctiveActions.length})`],
          ['comments',   `Комментарии (${audit.comments?.length||0})`],
          ['files',      `Вложения (${audit.files?.length||0})`],
          ['documents',  `Документы (${Object.values(procedureDocuments).filter((x)=>x?.exists).length})`],
          ...(isAdmin ? [['admin', `Администрирование (${teamAssignments.length})`]] : []),
          ['history',    'История'],
        ].map(([val,label])=>(
          <button key={val} className={`tab-btn${activeTab===val?' active':''}`} type="button" onClick={()=>openTab(val)}>{label}</button>
        ))}
      </div>

      {/* ═══ CHECKLIST ═══ */}
      {activeTab==='checklist' && (
        <div ref={checklistRef}>
          {canEdit && audit.status!=='completed' && (
            <div className="card" style={{marginBottom:16}}>
              <div className="card-header" style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <div className="card-title">Дополнительные вопросы по месту</div>
                <button type="button" className="btn btn-outline btn-sm" onClick={()=>setShowExtraForm(v=>!v)}><PlusCircle size={14}/> {showExtraForm?'Скрыть':'Добавить'}</button>
              </div>
              {showExtraForm && (
                <div className="card-body" style={{display:'grid',gap:10}}>
                  <input className="form-control" placeholder="Раздел" value={extraForm.section_title} onChange={e=>setExtraForm(p=>({...p,section_title:e.target.value}))}/>
                  <textarea className="form-control" rows={2} placeholder="Текст вопроса" value={extraForm.text} onChange={e=>setExtraForm(p=>({...p,text:e.target.value}))}/>
                  <div className="form-row">
                    <div className="form-group"><label className="form-label">Тип</label><select className="form-control" value={extraForm.question_type} onChange={e=>setExtraForm(p=>({...p,question_type:e.target.value}))}>{EXTRA_Q_TYPES.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
                    <div className="form-group"><label className="form-label">Кто отвечает</label><select className="form-control" value={extraForm.answer_scope} onChange={e=>setExtraForm(p=>({...p,answer_scope:e.target.value}))}><option value="auditor">Аудитор</option><option value="customer">Проверяемый</option><option value="both">Оба</option></select></div>
                  </div>
                  {extraForm.question_type==='select' && <textarea className="form-control" rows={3} placeholder="Варианты, каждый с новой строки" value={extraForm.options_raw} onChange={e=>setExtraForm(p=>({...p,options_raw:e.target.value}))}/>}
                  <div style={{display:'flex',gap:16,flexWrap:'wrap'}}>
                    <label style={{display:'flex',gap:8,alignItems:'center',fontSize:13}}><input type="checkbox" checked={extraForm.required} onChange={e=>setExtraForm(p=>({...p,required:e.target.checked}))}/> Обязательный</label>
                    <label style={{display:'flex',gap:8,alignItems:'center',fontSize:13}}><input type="checkbox" checked={!!extraForm.allow_comment} onChange={e=>setExtraForm(p=>({...p,allow_comment:e.target.checked}))}/> Текстовое пояснение</label>
                    <label style={{display:'flex',gap:8,alignItems:'center',fontSize:13}}><input type="checkbox" checked={!!extraForm.allow_photo} onChange={e=>setExtraForm(p=>({...p,allow_photo:e.target.checked}))}/> Файл</label>
                  </div>
                  <div style={{display:'flex',justifyContent:'flex-end'}}><button type="button" className="btn btn-primary" onClick={handleCreateExtraQ}>Сохранить вопрос</button></div>
                </div>
              )}
            </div>
          )}
          {audit.template?.sections?.map(section=>(
            <ChecklistSection key={section.id} section={section} answers={answers} onAnswerChange={handleAnswerChange}
              canEdit={canParticipate&&audit.status!=='completed'} currentUserRole={user?.role}
              onFileUpload={handleQPhoto} auditFiles={audit.files||[]}
              onChangeQuestionScope={async(qId,scope)=>{try{await auditsApi.setQuestionScope(id,{question_id:qId,answer_scope:scope});await load();}catch(e){alert(getApiErrorMessage(e));}}}
              canChangeScope={canEdit&&audit.status!=='completed'} uploadProgress={uploadProgress} missingRequiredKeys={missingKeys}/>
          ))}
          {canParticipate && audit.status!=='completed' && (
            <div style={{marginTop:16,display:'flex',justifyContent:'flex-end'}}>
              <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving?'Сохранение...':'💾 Сохранить ответы'}</button>
            </div>
          )}
        </div>
      )}

      {/* ═══ ISSUES — видят все участники, включая Проверяемого ═══ */}
      {activeTab==='issues' && (
        <div ref={issuesRef} style={{display:'grid',gap:14}}>
          {isCustomer && (
            <div className="card" style={{background:'#fffbf0',border:'1px solid #fed7aa'}}>
              <div className="card-body" style={{fontSize:13,color:'#92400e'}}>
                <strong>Замечания по аудиту</strong> — ниже все выявленные несоответствия. Вы можете оставлять сообщения по каждому пункту.
              </div>
            </div>
          )}
          {canEdit && audit.status!=='completed' && (
            <div className="card">
              <div className="card-header" style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <div className="card-title">Добавить замечание</div>
                <span className="badge badge-orange">Из аудита</span>
              </div>
              <div className="card-body" style={{display:'grid',gap:10}}>
                <input className="form-control" placeholder="Краткий заголовок" value={issueForm.title} onChange={e=>setIssueForm(p=>({...p,title:e.target.value}))}/>
                <textarea className="form-control" rows={3} placeholder="Описание" value={issueForm.description} onChange={e=>setIssueForm(p=>({...p,description:e.target.value}))}/>
                <div className="form-row">
                  <div className="form-group"><label className="form-label">Классификация</label><select className="form-control" value={issueForm.priority} onChange={e=>setIssueForm(p=>({...p,priority:e.target.value}))}>{ISSUE_PRIORITY.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
                  <div className="form-group"><label className="form-label">Привязать к вопросу</label><select className="form-control" value={issueForm.question_id} onChange={e=>setIssueForm(p=>({...p,question_id:e.target.value}))}><option value="">Без привязки</option>{allQuestions.filter(q=>!q.is_extra).map(q=><option key={q.frontend_key||q.id} value={q.question_id||q.id}>{q.sectionTitle} — {q.text.slice(0,80)}</option>)}</select></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label className="form-label">Исполнитель</label><select className="form-control" value={issueForm.assigned_to} onChange={e=>setIssueForm(p=>({...p,assigned_to:e.target.value}))}><option value="">Не назначен</option>{users.map(u=><option key={u.id} value={u.id}>{u.full_name}</option>)}</select></div>
                  <div className="form-group"><label className="form-label">Срок</label><input className="form-control" type="date" value={issueForm.due_date} onChange={e=>setIssueForm(p=>({...p,due_date:e.target.value}))}/></div>
                </div>
                <div style={{display:'flex',justifyContent:'flex-end'}}><button type="button" className="btn btn-primary" onClick={handleCreateIssue}>Добавить замечание</button></div>
              </div>
            </div>
          )}
          {(audit.issues||[]).length===0 ? (
            <div className="empty-state"><p>Замечаний пока нет</p></div>
          ) : (audit.issues||[]).map(issue=>(
            <div key={issue.id} className="card">
              <div className="card-body" style={{display:'grid',gap:10}}>
                <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
                  <div>
                    <div style={{fontWeight:700,fontSize:14}}>{issue.title}</div>
                    <div style={{fontSize:12,color:'#666',marginTop:2}}>{issue.description||'Без описания'}</div>
                    <div style={{fontSize:12,color:'#888',marginTop:4}}>
                      Создал: <strong>{issue.creator?.full_name||'—'}</strong> · Исполнитель: <strong>{issue.assignee?.full_name||'—'}</strong> · Срок: <strong>{fmt(issue.due_date)}</strong>
                    </div>
                  </div>
                  <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'flex-start'}}>
                    <span className={`badge ${issue.priority==='significant'||issue.priority==='critical'?'badge-red':issue.priority==='minor'?'badge-orange':'badge-gray'}`}>
                      {ISSUE_PRIORITY.find(x=>x.value===issue.priority)?.label||issue.priority}
                    </span>
                    <span className="badge badge-blue">{ISSUE_STATUS.find(x=>x.value===issue.status)?.label||issue.status}</span>
                  </div>
                </div>
                {canEdit && (
                  <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                    {ISSUE_STATUS.map(opt=>(
                      <button type="button" key={opt.value} className={`btn btn-sm ${issue.status===opt.value?'btn-primary':'btn-outline'}`} onClick={()=>handleIssueStatus(issue.id,opt.value)}>{opt.label}</button>
                    ))}
                  </div>
                )}
                <div style={{borderTop:'1px solid #eee',paddingTop:10}}>
                  <div style={{fontWeight:600,marginBottom:8,display:'flex',alignItems:'center',gap:6}}><MessageCircle size={14}/> Переписка</div>
                  {(issue.messages||[]).length===0 ? <div style={{fontSize:12,color:'#888'}}>Сообщений пока нет</div> : (
                    <div style={{display:'grid',gap:8,marginBottom:10}}>
                      {issue.messages.map(msg=>(
                        <div key={msg.id} style={{border:'1px solid #f0f0f0',borderRadius:8,padding:'8px 12px',background:msg.author?.role==='customer'?'#f0fff4':'#fff'}}>
                          <div style={{fontSize:11,color:'#888',marginBottom:3}}>{msg.author?.full_name} · {msg.author?.role==='customer'?'проверяемый':msg.author?.role==='auditor'?'аудитор':'администратор'} · {fmt(msg.created_at)}</div>
                          <div style={{fontSize:13}}>{msg.text}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {canParticipate && audit.status!=='completed' && (
                    <div style={{display:'flex',gap:8}}>
                      <textarea className="form-control" rows={2} placeholder="Написать сообщение…" value={issueMessages[issue.id]||''} onChange={e=>setIssueMessages(p=>({...p,[issue.id]:e.target.value}))}/>
                      <button type="button" className="btn btn-primary" onClick={()=>handleIssueMsg(issue.id)}><Send size={14}/></button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ═══ DOCUMENTS ═══ */}
      {activeTab==='documents' && (
        <div ref={documentsRef} style={{display:'grid',gap:16}}>
          <div className="card">
            <div className="card-header" style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
              <div className="card-title">Официальные документы аудита</div>
              <div className="workspace-chip-row">
                <Badge variant="neutral">Этап: {procedureSummary?.current_stage_label || '—'}</Badge>
                <Link className="btn btn-outline btn-sm" to="/franchise/registry">Открыть реестр ПКПД</Link>
                {canGenerateBundle ? <button type="button" className="btn btn-primary btn-sm" disabled={generationState.busy} onClick={()=>handleGenerateDocuments('all', false)}>{generationState.busy && generationState.type==='all' ? 'Формируем комплект…' : 'Сформировать комплект'}</button> : null}
              </div>
            </div>
            <div className="card-body" style={{display:'grid',gap:16}}>
              {generationState.result ? (
                <div className="workspace-empty-state" style={{alignItems:'stretch', textAlign:'left'}}>
                  <div className="workspace-empty-state-title">Комплект документов обновлён из карточки аудита</div>
                  <div className="workspace-empty-state-text">{generationState.result.results?.map((item) => `${item.type}: ${item.created ? 'создан' : item.updated ? 'обновлён' : 'без изменений'}`).join(' · ') || 'Готово.'}</div>
                  {generationSummary ? (
                    <div className="workspace-chip-row" style={{marginTop:8}}>
                      <Badge variant="info">ИС: {generationSummary.compliance_index ?? '—'}</Badge>
                      <Badge variant="neutral">КН: {generationSummary.critical_count ?? 0}</Badge>
                      <Badge variant="neutral">ЗН: {generationSummary.significant_count ?? 0}</Badge>
                      <Badge variant="neutral">НН: {generationSummary.minor_count ?? 0}</Badge>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className="workspace-action-grid">
                <DocumentStatusCard label="Приказ о назначении группы" entry={procedureDocuments.order} to="/franchise/orders" onPdf={documentBundle.order?.id ? ()=>handleDocumentPdf('order', documentBundle.order.id) : null} createLabel="Оформить" onGenerate={canGenerateBundle ? ()=>handleGenerateDocuments('order', true) : null} generationBusy={generationState.busy && generationState.type==='order'} generationHint="Заполняется из карточки аудита, назначений и дат проверки." />
                <DocumentStatusCard label="Уведомление" entry={procedureDocuments.notice} to="/franchise/notices" onPdf={documentBundle.notice?.id ? ()=>handleDocumentPdf('notice', documentBundle.notice.id) : null} createLabel="Сформировать" onGenerate={canGenerateBundle ? ()=>handleGenerateDocuments('notice', true) : null} generationBusy={generationState.busy && generationState.type==='notice'} generationHint="Подтягивает даты, состав группы, перечень документов и программу дней." />
                <DocumentStatusCard label="Программа аудита" entry={procedureDocuments.program} to="/franchise/programs" onPdf={documentBundle.program?.id ? ()=>handleDocumentPdf('program', documentBundle.program.id) : null} createLabel="Подготовить" onGenerate={canGenerateBundle ? ()=>handleGenerateDocuments('program', true) : null} generationBusy={generationState.busy && generationState.type==='program'} generationHint="Формируется из областей проверки, интервью и графика аудита." />
                <DocumentStatusCard label="Итоговый акт / отчёт" entry={procedureDocuments.act} to="/franchise/acts" onPdf={documentBundle.act?.id ? ()=>handleDocumentPdf('act', documentBundle.act.id) : null} createLabel="Оформить" onGenerate={canGenerateBundle ? ()=>handleGenerateDocuments('act', true) : null} generationBusy={generationState.busy && generationState.type==='act'} generationHint="Собирает замечания в пункты акта и пересчитывает индекс соответствия." />
                <DocumentStatusCard label="Предписание / ПКПД" entry={procedureDocuments.corrective} to="/franchise/prescriptions" onPdf={documentBundle.prescription?.id ? ()=>handleDocumentPdf('prescription', documentBundle.prescription.id) : null} createLabel="Выдать" onGenerate={canGenerateBundle ? ()=>handleGenerateDocuments('prescription', true) : null} generationBusy={generationState.busy && generationState.type==='prescription'} generationHint="Берёт только КН и ЗН из акта и создаёт управляемый план устранения." />
                <DocumentStatusCard label="Отчёт об устранении" entry={procedureDocuments.remediation} to="/franchise/remediation-reports" onPdf={documentBundle.remediation?.id ? ()=>handleDocumentPdf('remediation', documentBundle.remediation.id) : null} createLabel="Ожидаем" onGenerate={canGenerateBundle ? ()=>handleGenerateDocuments('remediation', true) : null} generationBusy={generationState.busy && generationState.type==='remediation'} generationHint="Создаёт заготовку отчёта по пунктам предписания." />
                <DocumentStatusCard label="Реестр устранения" entry={procedureDocuments.registry} to="/franchise/closure-registry" onPdf={documentBundle.registry?.id ? ()=>handleDocumentPdf('registry', documentBundle.registry.id) : null} createLabel="Открыть" onGenerate={canGenerateBundle ? ()=>handleGenerateDocuments('registry', true) : null} generationBusy={generationState.busy && generationState.type==='registry'} generationHint="Синхронизируется автоматически из предписания и верификации пунктов." />
              </div>
              <div className="workspace-link-grid">
                <Link className="workspace-link-card" to="/franchise/objections">Возражения по акту{documentCounts.objections ? ` · ${documentCounts.objections}` : ''}</Link>
                <Link className="workspace-link-card" to="/franchise/escalations">Эскалации и ограничения</Link>
                <Link className="workspace-link-card" to="/franchise/delivery">Подтверждения отправки документов</Link>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header" style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
              <div className="card-title">Контроль, верификация и закрытие</div>
              <div className="workspace-chip-row">
                <Badge variant={procedureControl?.verification_status === 'verified' ? 'success' : procedureControl?.verification_status === 'rejected' ? 'danger' : 'warning'}>Верификация: {procedureControl?.verification_status || '—'}</Badge>
                <Badge variant={documentBundle.closure?.closure_status?.startsWith('closed') ? 'success' : 'neutral'}>Закрытие: {documentBundle.closure?.closure_status || procedureWorkflow?.closing_status || 'open'}</Badge>
              </div>
            </div>
            <div className="card-body" style={{display:'grid',gap:16}}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Режим контроля</label>
                  <select className="form-control" value={procedureControl?.control_mode_snapshot || procedureSummary?.control_mode?.value || 'customer'} disabled={!canEdit || procedureBusy} onChange={(e)=>handleControlModeChange(e.target.value)}>
                    <option value="none">Контроль не требуется</option>
                    <option value="aas">Контроль ведёт ААС</option>
                    <option value="customer">Контроль ведёт заказчик / франчайзер</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Подтверждение верификации</label>
                  <div className="form-control" style={{background:'#fafafa'}}>{procedureControl?.verified_by_name || '—'}{procedureControl?.evidence_verified_at ? ` · ${fmt(procedureControl.evidence_verified_at)}` : ''}</div>
                </div>
              </div>
              <div className="workspace-chip-row">
                {canEdit ? <button type="button" className="btn btn-outline btn-sm" disabled={procedureBusy} onClick={handleMarkVerified}><ShieldCheck size={14}/> Подтвердить верификацию</button> : null}
                {canEdit ? <button type="button" className="btn btn-outline btn-sm" disabled={procedureBusy} onClick={handleEscalateNow}>Запустить эскалацию</button> : null}
                {canEdit ? <button type="button" className="btn btn-primary btn-sm" disabled={procedureBusy} onClick={handleFormalClose}>Формально закрыть аудит</button> : null}
              </div>
              <div className="workspace-grid-two">
                <div className="workspace-next-step">
                  <div className="workspace-item-title">Что значит режим контроля</div>
                  <div className="workspace-muted" style={{marginTop:6}}>none — аудит закрывается после документов; aas — контроль и верификация ведутся внутри системы; customer — контроль исполнения ведёт заказчик / франчайзер.</div>
                </div>
                <div className="workspace-next-step">
                  <div className="workspace-item-title">Текущая логика закрытия</div>
                  <div className="workspace-muted" style={{marginTop:6}}>До формального закрытия нужно оформить документы, получить и проверить доказательства устранения, затем зафиксировать результат верификации.</div>
                </div>
              </div>
            </div>
          </div>

          {canManageAccess && pendingAccessRequests.length > 0 ? (
            <div className="card">
              <div className="card-header"><div className="card-title">Запросы на доступ к редактированию</div></div>
              <div className="card-body workspace-list">
                {pendingAccessRequests.map((item) => (
                  <div key={item.id} className="workspace-list-item" style={{alignItems:'flex-start'}}>
                    <div style={{flex:1}}>
                      <div className="workspace-item-title">{item.requester?.full_name || `Пользователь #${item.requester_user_id}`}</div>
                      <div className="workspace-muted">{item.request_note || 'Без комментария'} · {fmt(item.requested_at)}</div>
                    </div>
                    <div className="workspace-chip-row">
                      <button type="button" className="btn btn-primary btn-sm" disabled={accessRequestBusy} onClick={()=>handleApproveEditAccess(item.id)}>Выдать доступ</button>
                      <button type="button" className="btn btn-outline btn-sm" disabled={accessRequestBusy} onClick={()=>handleRejectEditAccess(item.id)}>Отклонить</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {documentBundle.act ? (
            <div className="card">
              <div className="card-header" style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center',flexWrap:'wrap'}}>
                <div className="card-title">Пункты акта и возражения</div>
                <div className="workspace-chip-row">
                  <Badge variant="info">Акт: {documentBundle.act.act_number || `#${documentBundle.act.id}`}</Badge>
                  <Link className="btn btn-outline btn-sm" to={`/franchise/objections?auditId=${id}&actId=${documentBundle.act.id}&targetKind=act&targetRef=act-${documentBundle.act.id}&targetTitle=${encodeURIComponent('Акт в целом')}`}>Возразить на акт целиком</Link>
                </div>
              </div>
              <div className="card-body workspace-list">
                {actFindings.length === 0 ? (
                  <div className="workspace-empty-state">
                    <div className="workspace-empty-state-title">В акте пока нет пунктов несоответствий</div>
                    <div className="workspace-empty-state-text">Как только аудитор зафиксирует пункты в итоговом акте, здесь можно будет подать возражение на каждый пункт отдельно.</div>
                    <Link className="btn btn-outline btn-sm" to="/franchise/acts">Открыть акты</Link>
                  </div>
                ) : actFindings.map((finding, index) => {
                  const targetRef = `finding-${index + 1}`;
                  const objectionCount = objectionCountByTarget[targetRef] || 0;
                  const title = finding.description || `Пункт ${index + 1}`;
                  const q = new URLSearchParams({
                    auditId: String(id),
                    actId: String(documentBundle.act.id),
                    targetKind: 'finding',
                    targetRef,
                    targetTitle: title,
                  });
                  if (finding.requirement_ref) q.set('requirementRef', finding.requirement_ref);
                  if (finding.classification) q.set('classification', finding.classification);
                  return (
                    <div key={targetRef} className="workspace-list-item" style={{alignItems:'flex-start'}}>
                      <div style={{flex:1}}>
                        <div className="workspace-item-title">Пункт {index + 1}. {title}</div>
                        <div className="workspace-muted">{finding.classification || '—'}{finding.requirement_ref ? ` · ${finding.requirement_ref}` : ''}</div>
                        {finding.evidence ? <div className="workspace-muted" style={{marginTop:4}}>Доказательства: {finding.evidence}</div> : null}
                        {finding.root_cause ? <div className="workspace-muted" style={{marginTop:4}}>Причина: {finding.root_cause}</div> : null}
                      </div>
                      <div style={{display:'grid',gap:8,minWidth:220}}>
                        <Badge variant={finding.classification === 'КН' ? 'danger' : finding.classification === 'ЗН' ? 'warning' : 'neutral'}>{finding.classification || 'Пункт акта'}</Badge>
                        <div className="workspace-date-pill">Возражений: {objectionCount}</div>
                        <Link className="btn btn-outline btn-sm" to={`/franchise/objections?${q.toString()}`}>Подать возражение по пункту</Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="workspace-grid-two">
            <div className="card">
              <div className="card-header"><div className="card-title">Что ещё не оформлено</div></div>
              <div className="card-body workspace-list">
                {procedureActions.length === 0 ? (
                  <div className="workspace-empty-state">
                    <div className="workspace-empty-state-title">Критичных пробелов нет</div>
                    <div className="workspace-empty-state-text">Основные обязательные шаги по документам уже зафиксированы. Можно переходить к контролю исполнения и верификации.</div>
                    <Link className="btn btn-outline btn-sm" to="/franchise/registry">Открыть реестр контроля</Link>
                  </div>
                ) : procedureActions.map((item) => (
                  <button key={item.key} type="button" onClick={() => openActionTarget(item.to || `/audits/${id}?tab=documents`, 'documents')} className="workspace-list-item workspace-list-item-button">
                    <div>
                      <div className="workspace-item-title">{item.title}</div>
                      <div className="workspace-muted">{item.text}</div>
                    </div>
                    <div className="workspace-chip-row">
                      {item.due_date ? <div className="workspace-date-pill"><CalendarDays size={14} /> {fmt(item.due_date)}</div> : null}
                      <Badge variant={item.tone || 'info'}>{item.tone === 'danger' ? 'Критично' : item.tone === 'warning' ? 'Важно' : 'Далее'}</Badge>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="card">
              <div className="card-header"><div className="card-title">Возражения и реестр устранения</div></div>
              <div className="card-body workspace-list">
                {documentCounts.objections === 0 ? (
                  <div className="workspace-empty-state">
                    <div className="workspace-empty-state-title">Возражений пока нет</div>
                    <div className="workspace-empty-state-text">Когда партнёр подаст письменные возражения на акт или отдельные пункты, они появятся здесь.</div>
                    <Link className="btn btn-outline btn-sm" to="/franchise/objections">Открыть раздел возражений</Link>
                  </div>
                ) : documentBundle.objections.map((item) => (
                  <Link key={item.id} to="/franchise/objections" className="workspace-list-item">
                    <div>
                      <div className="workspace-item-title">{item.objection_number || `Возражение #${item.id}`}</div>
                      <div className="workspace-muted">{item.author_name || 'Автор не указан'} · {item.status_label || item.status}</div>
                    </div>
                    <div className="workspace-date-pill"><CalendarDays size={14} /> {fmt(item.submitted_at || item.updated_at)}</div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}


      {/* ═══ MEETINGS ═══ */}
      {activeTab==='meetings' && (
        <div>
          {isCustomer && (
            <div className="card" style={{background:'#f0f9ff',border:'1px solid #bae6fd',marginBottom:14}}>
              <div className="card-body" style={{fontSize:13,color:'#075985'}}>
                <strong>Протоколы совещаний</strong> — ознакомьтесь с материалами вводного, промежуточных и итогового совещания по данному аудиту.
              </div>
            </div>
          )}
          {canEdit && (
            <div style={{marginBottom:14,display:'flex',justifyContent:'flex-end',gap:8}}>
              {meetingFormOpen ? (
                <button type="button" className="btn btn-outline btn-sm" onClick={()=>{setMeetingFormOpen(false);setEditingMeeting(null);}}>Отмена</button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" onClick={()=>setMeetingFormOpen(true)}><PlusCircle size={14}/> Новый протокол</button>
              )}
            </div>
          )}
          {canEdit && meetingFormOpen && (
            <div className="card" style={{marginBottom:16}}>
              <div className="card-header"><div className="card-title">{editingMeeting?'Редактирование протокола':'Новый протокол совещания'}</div></div>
              <div className="card-body" style={{display:'grid',gap:10}}>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Тип совещания</label>
                    <select className="form-control" value={meetingForm.meeting_type} onChange={e=>setMeetingForm(p=>({...p,meeting_type:e.target.value}))}>
                      <option value="opening">Вводное совещание</option>
                      <option value="intermediate">Промежуточное совещание</option>
                      <option value="closing">Итоговое совещание</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label required">Дата</label>
                    <input type="date" className="form-control" value={meetingForm.meeting_date} onChange={e=>setMeetingForm(p=>({...p,meeting_date:e.target.value}))}/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Место</label>
                    <input className="form-control" value={meetingForm.location} onChange={e=>setMeetingForm(p=>({...p,location:e.target.value}))}/>
                  </div>
                </div>
                <div className="form-group"><label className="form-label">Ответственный</label><input className="form-control" value={meetingForm.responsible_name} onChange={e=>setMeetingForm(p=>({...p,responsible_name:e.target.value}))}/></div>
                <div className="form-row">
                  <div className="form-group"><label className="form-label">Участники (каждый с новой строки)</label><textarea className="form-control" rows={4} value={meetingForm.participants} onChange={e=>setMeetingForm(p=>({...p,participants:e.target.value}))}/></div>
                  <div className="form-group"><label className="form-label">Повестка (каждый пункт с новой строки)</label><textarea className="form-control" rows={4} value={meetingForm.agenda} onChange={e=>setMeetingForm(p=>({...p,agenda:e.target.value}))}/></div>
                  <div className="form-group"><label className="form-label">Решения (каждый пункт с новой строки)</label><textarea className="form-control" rows={4} value={meetingForm.decisions} onChange={e=>setMeetingForm(p=>({...p,decisions:e.target.value}))}/></div>
                </div>
                <div className="form-group"><label className="form-label">Примечание</label><textarea className="form-control" rows={2} value={meetingForm.note} onChange={e=>setMeetingForm(p=>({...p,note:e.target.value}))}/></div>
                <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
                  <button type="button" className="btn btn-outline" onClick={()=>{setMeetingFormOpen(false);setEditingMeeting(null);}}>Отмена</button>
                  <button type="button" className="btn btn-primary" disabled={meetingSaving} onClick={handleSaveMeeting}>{meetingSaving?'Сохранение…':'Сохранить протокол'}</button>
                </div>
              </div>
            </div>
          )}
          {meetings.length===0 ? (
            <div className="empty-state"><FileText size={32} color="#ddd"/><p style={{marginTop:8}}>Протоколов совещаний пока нет</p></div>
          ) : meetings.map(m=><MeetingCard key={m.id} meeting={m} canEdit={canEdit} onEdit={handleEditMeeting} onPdf={handleMeetingPdf}/>)}
        </div>
      )}

      {/* ═══ CORRECTIVE ACTIONS ═══ */}
      {activeTab==='corrective' && (
        <div>
          {canEdit && (
            <div style={{marginBottom:14,display:'flex',justifyContent:'flex-end'}}>
              <button type="button" className="btn btn-primary btn-sm" onClick={()=>setCAFormOpen(v=>!v)}><PlusCircle size={14}/> Добавить мероприятие</button>
            </div>
          )}
          {canEdit && caFormOpen && (
            <div className="card" style={{marginBottom:16}}>
              <div className="card-header"><div className="card-title">Корректирующее мероприятие</div></div>
              <div className="card-body" style={{display:'grid',gap:10}}>
                <input className="form-control" placeholder="Название мероприятия" value={caForm.title} onChange={e=>setCAForm(p=>({...p,title:e.target.value}))}/>
                <textarea className="form-control" rows={3} placeholder="Описание" value={caForm.description} onChange={e=>setCAForm(p=>({...p,description:e.target.value}))}/>
                <div className="form-row">
                  <div className="form-group"><label className="form-label">Ответственный</label><select className="form-control" value={caForm.assigned_to} onChange={e=>setCAForm(p=>({...p,assigned_to:e.target.value}))}><option value="">Не назначен</option>{users.map(u=><option key={u.id} value={u.id}>{u.full_name}</option>)}</select></div>
                  <div className="form-group"><label className="form-label">Срок</label><input type="date" className="form-control" value={caForm.due_date} onChange={e=>setCAForm(p=>({...p,due_date:e.target.value}))}/></div>
                </div>
                <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
                  <button type="button" className="btn btn-outline" onClick={()=>setCAFormOpen(false)}>Отмена</button>
                  <button type="button" className="btn btn-primary" disabled={caSaving} onClick={handleSaveCA}>{caSaving?'Сохранение…':'Добавить'}</button>
                </div>
              </div>
            </div>
          )}
          {correctiveActions.length===0 ? (
            <div className="empty-state"><Wrench size={32} color="#ddd"/><p style={{marginTop:8}}>Корректирующих мероприятий нет</p></div>
          ) : correctiveActions.map(ca=>(
            <div key={ca.id} className="card" style={{marginBottom:10}}>
              <div className="card-body">
                <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
                  <div>
                    <div style={{fontWeight:700}}>{ca.title}</div>
                    {ca.description && <div style={{fontSize:12,color:'#666',marginTop:2}}>{ca.description}</div>}
                    <div style={{fontSize:12,color:'#888',marginTop:4}}>
                      {ca.assignee?.full_name&&<>Ответственный: <strong>{ca.assignee.full_name}</strong> · </>}
                      Срок: <strong>{fmt(ca.due_date)}</strong>
                    </div>
                  </div>
                  <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                    <span className={`badge ${ca.status==='open'?'badge-red':ca.status==='in_progress'?'badge-blue':ca.status==='resolved'?'badge-orange':'badge-green'}`}>
                      {ISSUE_STATUS.find(x=>x.value===ca.status)?.label||ca.status}
                    </span>
                    {canEdit && ISSUE_STATUS.map(st=>(
                      <button type="button" key={st.value} className={`btn btn-sm ${ca.status===st.value?'btn-primary':'btn-outline'}`}
                        onClick={async()=>{try{await correctiveActionsApi.update(ca.id,{status:st.value});await load();}catch(e){alert(getApiErrorMessage(e));}}}>
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
          <div style={{marginTop:12,textAlign:'center'}}>
            <Link to="/corrective-actions" className="btn btn-outline btn-sm">
              <ExternalLink size={13}/> Полный реестр корректирующих действий
            </Link>
          </div>
        </div>
      )}

      {/* ═══ COMMENTS ═══ */}
      {activeTab==='comments' && (
        <div>
          {(!audit.comments||!audit.comments.length) && <div className="empty-state" style={{padding:24}}><p>Комментариев пока нет</p></div>}
          {(audit.comments||[]).map(c=>(
            <div key={c.id} className="comment-item">
              <div style={{display:'flex',justifyContent:'space-between'}}>
                <span className="comment-author">{c.author?.full_name}</span>
                <span className="comment-meta">{fmt(c.created_at)}</span>
              </div>
              <div className="comment-text">{c.text}</div>
            </div>
          ))}
          {canParticipate && (
            <div style={{display:'flex',gap:8,marginTop:12}}>
              <textarea className="form-control" placeholder="Добавить комментарий…" value={comment} onChange={e=>setComment(e.target.value)} rows={3}/>
              <button type="button" className="btn btn-primary" onClick={handleComment} disabled={!comment.trim()}><Send size={14}/></button>
            </div>
          )}
        </div>
      )}

      {/* ═══ FILES ═══ */}
      {activeTab==='files' && (
        <div className="card">
          <div className="card-header" style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <div className="card-title">Вложения</div>
            {canParticipate && audit.status!=='completed' && (
              <><button type="button" className="btn btn-outline btn-sm" onClick={()=>fileRef.current?.click()}>Загрузить файл</button><input ref={fileRef} type="file" style={{display:'none'}} onChange={handleFileUpload}/></>
            )}
          </div>
          <div className="card-body">
            {!(audit.files||[]).length ? <div style={{color:'#777'}}>Вложений пока нет</div> : (
              <div style={{display:'grid',gap:10}}>{(audit.files||[]).map(file=><AttachmentItem key={file.id} file={file}/>)}</div>
            )}
          </div>
        </div>
      )}

      {activeTab==='admin' && isAdmin && (
        <div style={{display:'grid',gap:12}}>
          <div className="card">
            <div className="card-header">
              <div className="card-title">Команда аудита и права</div>
              <button type="button" className="btn btn-primary btn-sm" onClick={()=>setShowAssignModal(true)}>Изменить состав</button>
            </div>
            <div className="card-body" style={{display:'grid',gap:10}}>
              <div style={{fontSize:13,color:'#475467'}}>
                Администратор может назначать и переназначать аудиторов из карточки аудита и из календаря. Аудитор получает приглашение, подтверждает участие или отказывается с причиной.
              </div>
              {teamAssignments.length === 0 ? (
                <div className="empty-state" style={{padding:24}}><p>Пока никто не назначен</p></div>
              ) : teamAssignments.map(item => (
                <div key={item.id} style={{border:'1px solid #E5E7EB',borderRadius:12,padding:'12px 14px',display:'flex',justifyContent:'space-between',gap:12,alignItems:'flex-start',flexWrap:'wrap'}}>
                  <div>
                    <div style={{fontWeight:700}}>{item.auditor_name || `Аудитор #${item.auditor_user_id}`}</div>
                    <div style={{fontSize:12,color:'#667085',marginTop:3}}>{item.auditor_job_title || 'Роль не заполнена'}</div>
                    {!!item.auditor_specializations?.length && <div style={{fontSize:12,color:'#667085',marginTop:4}}>Скиллы: {item.auditor_specializations.join(', ')}</div>}
                    {item.note && <div style={{fontSize:12,color:'#444',marginTop:4}}>Примечание: {item.note}</div>}
                    {item.response_note && <div style={{fontSize:12,color:'#444',marginTop:4}}>Ответ аудитора: {item.response_note}</div>}
                  </div>
                  <span className={`badge ${item.status==='accepted'?'badge-green':item.status==='pending'?'badge-orange':'badge-red'}`}>
                    {item.status==='accepted'?'Подтверждён':item.status==='pending'?'Ожидает ответа':'Отказался'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ═══ HISTORY ═══ */}
      {activeTab==='history' && (
        <div className="card">
          <div className="card-body">
            {(!audit.history||!audit.history.length) && <div style={{color:'#888',textAlign:'center',padding:16}}>История пуста</div>}
            {(audit.history||[]).map(h=>(
              <div key={h.id} className="history-item">
                <div className="history-dot"/>
                <div style={{flex:1}}>
                  <span style={{fontWeight:600}}>{h.action}</span>
                  {h.user && <span style={{color:'#888'}}> — {h.user.full_name}</span>}
                  {h.details && <div style={{color:'#888',fontSize:12}}>{h.details}</div>}
                </div>
                <div style={{color:'#aaa',fontSize:11}}>{fmt(h.created_at)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAssignModal && isAdmin && (
        <AssignAuditorsModal
          audit={audit}
          onClose={() => setShowAssignModal(false)}
          onAssigned={load}
        />
      )}
    </div>
  );
}
