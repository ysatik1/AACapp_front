import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  auditArchiveApi,
  franchiseActsApi,
  franchiseAuditsApi,
  franchiseClosuresApi,
  franchiseDeliveryApi,
  franchiseEscalationsApi,
  franchiseMeetingsApi,
  franchiseNoticesApi,
  franchiseObjectionsApi,
  franchiseOrdersApi,
  franchisePrescriptionsApi,
  franchiseProgramsApi,
  franchiseRemediationReportsApi,
  getApiErrorMessage,
  procedureControlApi,
} from '../api';
import Badge from '../components/ui/Badge';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import { formatDate } from '../utils/formatters';

const STAGE_META = [
  {
    key: 'preparation',
    title: '1. Подготовка и назначение',
    description: 'Приказ, уведомление и программа должны быть собраны до выезда.',
  },
  {
    key: 'fieldwork',
    title: '2. Проведение аудита',
    description: 'Открывающая встреча, интервью, рабочие записи и итоговый акт.',
  },
  {
    key: 'remediation',
    title: '3. Устранение и верификация',
    description: 'Предписание, отчёт об устранении, верификация по пунктам и возможная эскалация.',
  },
  {
    key: 'closure',
    title: '4. Документооборот и закрытие',
    description: 'Подтверждение получения документов, возражения, formal closure и архив.',
  },
];

function pickAuditId(franchiseAudit) {
  return franchiseAudit?.audit_id || franchiseAudit?.audit?.id || franchiseAudit?.id || null;
}

function normalizeDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function isOverdue(value) {
  const date = normalizeDate(value);
  if (!date) return false;
  const now = new Date();
  return date.getTime() < now.getTime();
}

function documentBadgeVariant(status, overdue = false) {
  if (overdue) return 'danger';
  if (!status) return 'neutral';
  const normalized = String(status).toLowerCase();
  if (/(closed|confirmed|accepted|verified|resolved|done|completed|issued|sent)/.test(normalized)) return 'success';
  if (/(open|pending|review|in_progress|draft|ready)/.test(normalized)) return 'warning';
  if (/(rejected|blocked|declined|overdue|critical)/.test(normalized)) return 'danger';
  return 'neutral';
}

function statusLabel(status) {
  if (!status) return '—';
  const map = {
    draft: 'Черновик',
    agreed: 'Согласована',
    active: 'В работе',
    completed: 'Завершена',
    open: 'Открыто',
    closed: 'Закрыто',
    issued: 'Выпущено',
    sent: 'Направлено',
    confirmed: 'Подтверждено',
    pending: 'Ожидается',
    in_review: 'На проверке',
    verified: 'Подтверждено',
    rejected: 'Отклонено',
    accepted: 'Принято',
    resolved: 'Урегулировано',
    archived: 'В архиве',
    eligible: 'Готово к архиву',
    active_state: 'Активно',
  };
  return map[status] || status;
}

function EntityCard({ title, description, items, emptyText, actionTo, actionLabel }) {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">{title}</div>
        {actionTo ? <Link className="btn btn-ghost btn-sm" to={actionTo}>{actionLabel || 'Открыть'}</Link> : null}
      </div>
      <div className="card-body" style={{ display: 'grid', gap: 10 }}>
        <div className="workspace-muted">{description}</div>
        {!items?.length ? (
          <div className="workspace-empty">{emptyText}</div>
        ) : items.map((item) => {
          const overdue = !!item.overdue;
          return (
            <div key={item.key} className="workspace-list-item" style={{ borderRadius: 12 }}>
              <div>
                <div className="workspace-item-title">{item.title}</div>
                <div className="workspace-muted">{item.meta}</div>
              </div>
              <div className="workspace-chip-row">
                {item.date ? <Badge variant={overdue ? 'danger' : 'neutral'}>{formatDate(item.date)}</Badge> : null}
                <Badge variant={documentBadgeVariant(item.status, overdue)}>{statusLabel(item.status)}</Badge>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StageCard({ meta, complete, progressText, blockers, children }) {
  return (
    <div className="card" style={{ borderLeft: `4px solid ${complete ? '#16a34a' : '#f59e0b'}` }}>
      <div className="card-header">
        <div>
          <div className="card-title">{meta.title}</div>
          <div className="workspace-muted" style={{ marginTop: 4 }}>{meta.description}</div>
        </div>
        <Badge variant={complete ? 'success' : 'warning'}>{complete ? 'Готово' : progressText}</Badge>
      </div>
      <div className="card-body" style={{ display: 'grid', gap: 14 }}>
        {blockers?.length ? (
          <div className="alert alert-error" style={{ marginBottom: 0 }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Что блокирует следующий шаг</div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {blockers.map((blocker, idx) => <li key={`${meta.key}-blocker-${idx}`}>{blocker}</li>)}
            </ul>
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}

export default function FranchiseAuditFlowPage() {
  const { auditId } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [state, setState] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    const franchiseAuditRes = await franchiseAuditsApi.get(auditId);
    const franchiseAudit = franchiseAuditRes?.data || {};
    const genericAuditId = pickAuditId(franchiseAudit);

    const [
      procedureControlRes,
      noticesRes,
      ordersRes,
      programsRes,
      actsRes,
      meetingsRes,
      prescriptionsRes,
      remediationRes,
      escalationsRes,
      deliveriesRes,
      objectionsRes,
      closuresRes,
      archiveRes,
    ] = await Promise.allSettled([
      genericAuditId ? procedureControlApi.get(genericAuditId) : Promise.resolve({ data: null }),
      franchiseNoticesApi.list(),
      franchiseOrdersApi.list(),
      franchiseProgramsApi.list(),
      franchiseActsApi.list(),
      franchiseMeetingsApi.list(),
      franchisePrescriptionsApi.list(),
      franchiseRemediationReportsApi.list(),
      franchiseEscalationsApi.list(),
      franchiseDeliveryApi.list(),
      franchiseObjectionsApi.list(genericAuditId ? { audit_id: genericAuditId } : undefined),
      franchiseClosuresApi.list(),
      genericAuditId ? auditArchiveApi.getByAudit(genericAuditId) : Promise.resolve({ data: null }),
    ]);

    const collect = (result, label, fallback = []) => {
      if (result.status === 'fulfilled') return result.value?.data ?? fallback;
      setError((prev) => [prev, `${label}: ${getApiErrorMessage(result.reason)}`].filter(Boolean).join(' · '));
      return fallback;
    };

    const byAudit = (row) => String(row?.audit_id || row?.audit?.id || row?.audit?.audit_id || '') === String(genericAuditId);
    const byFranchiseAudit = (row) => String(row?.audit_id || row?.audit?.id || '') === String(genericAuditId) || String(row?.franchise_audit_id || '') === String(auditId);

    const notices = (collect(noticesRes, 'Уведомления', []) || []).filter(byAudit);
    const orders = (collect(ordersRes, 'Приказы', []) || []).filter(byAudit);
    const programs = (collect(programsRes, 'Программы', []) || []).filter(byAudit);
    const acts = (collect(actsRes, 'Акты', []) || []).filter(byAudit);
    const meetings = (collect(meetingsRes, 'Совещания', []) || []).filter(byAudit);
    const prescriptions = (collect(prescriptionsRes, 'Предписания', []) || []).filter(byAudit);
    const remediations = (collect(remediationRes, 'Отчёты об устранении', []) || []).filter(byAudit);
    const escalations = (collect(escalationsRes, 'Эскалации', []) || []).filter(byAudit);
    const deliveries = (collect(deliveriesRes, 'Доставка', []) || []).filter(byFranchiseAudit);
    const objections = (collect(objectionsRes, 'Возражения', []) || []).filter(byAudit);
    const closures = (collect(closuresRes, 'Закрытие', []) || []).filter(byAudit);

    setState({
      franchiseAudit,
      genericAuditId,
      procedureControl: collect(procedureControlRes, 'Контур процедуры', null),
      notices,
      orders,
      programs,
      acts,
      meetings,
      prescriptions,
      remediations,
      escalations,
      deliveries,
      objections,
      closures,
      archive: collect(archiveRes, 'Архив', null),
    });
    setLoading(false);
  }, [auditId]);

  useEffect(() => {
    load().catch((e) => {
      setError(getApiErrorMessage(e));
      setLoading(false);
    });
  }, [load]);

  const flow = useMemo(() => {
    const procedureControl = state.procedureControl || {};
    const notices = state.notices || [];
    const orders = state.orders || [];
    const programs = state.programs || [];
    const acts = state.acts || [];
    const meetings = state.meetings || [];
    const prescriptions = state.prescriptions || [];
    const remediations = state.remediations || [];
    const escalations = state.escalations || [];
    const deliveries = state.deliveries || [];
    const objections = state.objections || [];
    const closures = state.closures || [];
    const archive = state.archive || {};
    const blockers = Array.isArray(procedureControl?.blockers) ? procedureControl.blockers : Array.isArray(procedureControl?.sla?.blockers) ? procedureControl.sla.blockers : [];

    const preparationComplete = Boolean(notices.length && programs.length && orders.length);
    const fieldworkComplete = Boolean(acts.length) && (meetings.some((item) => /closing|итог/i.test(String(item.meeting_type || item.type || item.title || ''))) || procedureControl.closing_meeting_done);
    const remediationComplete = Boolean(!prescriptions.length || (prescriptions.every((row) => /closed|done/i.test(String(row.status || ''))) && remediations.length > 0 && !escalations.some((row) => !/resolved|closed/i.test(String(row.status || row.stage || 'open')))));
    const allDeliveriesConfirmed = deliveries.length > 0 && deliveries.every((row) => row.confirmed_at || /confirmed|received/i.test(String(row.delivery_status || row.status || '')));
    const allObjectionsClosed = objections.every((row) => /accepted|rejected|resolved|closed/i.test(String(row.status || '')));
    const closureComplete = Boolean(closures.length) && allDeliveriesConfirmed && allObjectionsClosed;

    return {
      blockers,
      preparationComplete,
      fieldworkComplete,
      remediationComplete,
      closureComplete,
      archive,
      counts: {
        openPrescriptionItems: prescriptions.reduce((acc, row) => {
          const items = Array.isArray(row.item_rows) ? row.item_rows : Array.isArray(row.items) ? row.items : [];
          return acc + items.filter((item) => !/closed|verified/i.test(String(item.status || item.verification_result || 'open'))).length;
        }, 0),
        pendingDeliveries: deliveries.filter((row) => !(row.confirmed_at || /confirmed|received/i.test(String(row.delivery_status || row.status || '')))).length,
        openObjections: objections.filter((row) => !/accepted|rejected|resolved|closed/i.test(String(row.status || ''))).length,
        openEscalations: escalations.filter((row) => !/resolved|closed/i.test(String(row.status || row.stage || 'open'))).length,
      },
    };
  }, [state]);

  const handleConfirmDelivery = async (deliveryId) => {
    setBusyAction(`confirm-${deliveryId}`);
    setError('');
    try {
      await franchiseDeliveryApi.confirm(deliveryId, { confirm_method: 'ui', signer_name: 'Подтверждено из master-flow' });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusyAction('');
    }
  };

  const handleResendDelivery = async (deliveryId) => {
    setBusyAction(`resend-${deliveryId}`);
    setError('');
    try {
      await franchiseDeliveryApi.resend(deliveryId, { comment: 'Повторная отправка из master-flow' });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusyAction('');
    }
  };

  const handleArchive = async () => {
    if (!state.genericAuditId) return;
    setBusyAction('archive');
    setError('');
    try {
      await auditArchiveApi.archive(state.genericAuditId, { reason: 'Архивировано из master-flow' });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusyAction('');
    }
  };

  const handleUnarchive = async () => {
    if (!state.genericAuditId) return;
    setBusyAction('unarchive');
    setError('');
    try {
      await auditArchiveApi.unarchive(state.genericAuditId, { reason: 'Возвращено в активный контур из master-flow' });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusyAction('');
    }
  };

  const franchiseAudit = state.franchiseAudit || {};
  const auditTitle = franchiseAudit?.audit?.title || franchiseAudit?.title || `Франчайзинговый аудит #${auditId}`;

  const preparationItems = [
    ...((state.orders || []).map((row) => ({ key: `order-${row.id}`, title: row.number || `Приказ #${row.id}`, meta: row.basis || 'Назначение группы и основания проверки', status: row.status || 'issued', date: row.created_at || row.order_date }))),
    ...((state.notices || []).map((row) => ({ key: `notice-${row.id}`, title: row.number || `Уведомление #${row.id}`, meta: row.delivery_channel || row.recipients || 'Официальное уведомление франчайзи', status: row.status || 'sent', date: row.sent_at || row.notice_date, overdue: row.deadline_at ? isOverdue(row.deadline_at) : false }))),
    ...((state.programs || []).map((row) => ({ key: `program-${row.id}`, title: row.number || `Программа #${row.id}`, meta: row.scope_summary || row.audit_scope || 'Состав областей и график проверки', status: row.status || row.program_status || 'draft', date: row.approved_at || row.created_at }))),
  ];

  const fieldworkItems = [
    ...((state.meetings || []).map((row) => ({ key: `meeting-${row.id}`, title: row.title || row.meeting_type || `Совещание #${row.id}`, meta: row.summary || row.note || 'Встреча в ходе аудита', status: row.status || 'completed', date: row.meeting_date || row.created_at }))),
    ...((state.acts || []).map((row) => ({ key: `act-${row.id}`, title: row.number || `Акт #${row.id}`, meta: row.conclusion || row.general_conclusion || 'Итоговый акт аудита', status: row.status || 'issued', date: row.date_end || row.issued_at || row.created_at }))),
  ];

  const remediationItems = [
    ...((state.prescriptions || []).map((row) => ({ key: `prescription-${row.id}`, title: row.number || `Предписание #${row.id}`, meta: `${Array.isArray(row.item_rows) ? row.item_rows.length : Array.isArray(row.items) ? row.items.length : 0} пунктов · стадия ${row.escalation_stage || 'none'}`, status: row.status || 'open', date: row.due_date, overdue: row.due_date ? isOverdue(row.due_date) && !/closed/i.test(String(row.status || '')) : false }))),
    ...((state.remediations || []).map((row) => ({ key: `remediation-${row.id}`, title: row.number || `Отчёт об устранении #${row.id}`, meta: row.summary || row.verification_comment || 'Доказательства устранения нарушений', status: row.status || row.verification_status || 'pending', date: row.submitted_at || row.created_at }))),
    ...((state.escalations || []).map((row) => ({ key: `escalation-${row.id}`, title: row.number || `Эскалация #${row.id}`, meta: row.reason || row.note || 'Требуется внимание к просрочке или отказу', status: row.status || row.stage || 'open', date: row.created_at }))),
  ];

  const closureItems = [
    ...((state.deliveries || []).map((row) => ({ key: `delivery-${row.id}`, title: `${row.document_type || 'document'} #${row.document_id || row.id}`.replace(/^./, (m) => m.toUpperCase()), meta: `${row.sent_to_name || row.sent_to_email || 'Получатель не указан'} · ${row.delivery_channel || 'канал не указан'}`, status: row.delivery_status || row.status || 'pending', date: row.confirmation_due_at || row.sent_at || row.created_at, overdue: row.confirmation_due_at ? isOverdue(row.confirmation_due_at) && !(row.confirmed_at || /confirmed|received/i.test(String(row.delivery_status || ''))) : false }))),
    ...((state.objections || []).map((row) => ({ key: `objection-${row.id}`, title: row.objection_number || `Возражение #${row.id}`, meta: row.target_title || row.requested_resolution || 'Возражение по акту или пункту', status: row.status || 'open', date: row.review_due_at || row.created_at, overdue: row.review_due_at ? isOverdue(row.review_due_at) && !/accepted|rejected|resolved|closed/i.test(String(row.status || '')) : false }))),
    ...((state.closures || []).map((row) => ({ key: `closure-${row.id}`, title: row.number || `Закрытие #${row.id}`, meta: row.result_note || row.reason || 'Формальное закрытие аудита', status: row.status || 'closed', date: row.closed_at || row.created_at }))),
  ];

  if (loading) {
    return <div className="page-container"><div className="loading-center"><div className="spinner" /></div></div>;
  }

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Master-flow"
        title={auditTitle}
        description="Один экран для всего жизненного цикла франчайзингового аудита: подготовка, выезд, корректирующие действия, документооборот и архив."
        aside={<div className="workspace-side-actions"><button className="btn btn-outline" onClick={load}>Обновить</button></div>}
      >
        <HelpText>
          Экран собран поверх уже существующих журналов. Он не заменяет их, а показывает, что происходит сейчас, что блокирует движение и какой следующий обязательный шаг по регламенту.
        </HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to={`/audits/${state.genericAuditId || franchiseAudit.audit_id || auditId}`}>Карточка аудита</Link>
          <Link className="btn btn-outline" to="/franchise/registry">Реестр ПКПД</Link>
          <Link className="btn btn-outline" to="/franchise/attachments">Вложения</Link>
        </QuickActions>
      </PageIntro>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="workspace-stats-grid">
        <div className="workspace-stat"><div className="workspace-stat-value">{flow.counts.openPrescriptionItems}</div><div className="workspace-stat-label">Открытые пункты</div></div>
        <div className="workspace-stat workspace-stat-warning"><div className="workspace-stat-value">{flow.counts.pendingDeliveries}</div><div className="workspace-stat-label">Ждут подтверждения</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{flow.counts.openObjections}</div><div className="workspace-stat-label">Возражения в работе</div></div>
        <div className="workspace-stat workspace-stat-danger"><div className="workspace-stat-value">{flow.counts.openEscalations}</div><div className="workspace-stat-label">Открытые эскалации</div></div>
      </div>

      <div className="workspace-grid-two">
        <StageCard meta={STAGE_META[0]} complete={flow.preparationComplete} progressText="Нужна подготовка" blockers={flow.preparationComplete ? [] : flow.blockers.filter((item) => /(program|notify|conflict|order|подготов|программ|уведом)/i.test(String(item)))}>
          <EntityCard title="Документы подготовки" description="Собираем основания проверки, уведомление и согласованную программу." items={preparationItems} emptyText="Пока нет приказа, уведомления или программы." actionTo="/franchise/programs" actionLabel="Программы" />
        </StageCard>

        <StageCard meta={STAGE_META[1]} complete={flow.fieldworkComplete} progressText="Идёт выезд" blockers={flow.fieldworkComplete ? [] : flow.blockers.filter((item) => /(report|meeting|field|act|совещан|акт|выезд)/i.test(String(item)))}>
          <EntityCard title="Проведение и акт" description="Открывающая встреча, интервью, выезд и выпуск акта по итогам проверки." items={fieldworkItems} emptyText="Полевой контур ещё не зафиксирован: нет встреч или акта." actionTo="/franchise/acts" actionLabel="Акты" />
        </StageCard>

        <StageCard meta={STAGE_META[2]} complete={flow.remediationComplete} progressText="Идёт устранение" blockers={flow.remediationComplete ? [] : flow.blockers.filter((item) => /(verification|prescription|remediation|escalation|пкпд|эскалац|верификац|предписан)/i.test(String(item)))}>
          <EntityCard title="Устранение и верификация" description="Предписание живёт до тех пор, пока все значимые пункты не верифицированы и не сняты с эскалации." items={remediationItems} emptyText="Контур корректирующих действий ещё не стартовал." actionTo="/franchise/remediation-reports" actionLabel="Отчёты об устранении" />
        </StageCard>

        <StageCard meta={STAGE_META[3]} complete={flow.closureComplete} progressText="Ждёт закрытия" blockers={flow.closureComplete ? [] : flow.blockers.filter((item) => /(delivery|objection|closure|archive|document|достав|возраж|закрыт|архив)/i.test(String(item)))}>
          <EntityCard title="Документооборот и закрытие" description="Формально закрывать аудит можно только после доставки документов, обработки возражений и фиксации closure." items={closureItems} emptyText="По этому аудиту ещё нет delivery/objection/closure контура." actionTo="/franchise/delivery" actionLabel="Доставка" />

          {(state.deliveries || []).length ? (
            <div className="card" style={{ boxShadow: 'none', border: '1px solid #e5e7eb' }}>
              <div className="card-header"><div className="card-title">Быстрые действия по доставке</div></div>
              <div className="card-body" style={{ display: 'grid', gap: 10 }}>
                {state.deliveries.map((delivery) => {
                  const confirmed = delivery.confirmed_at || /confirmed|received/i.test(String(delivery.delivery_status || ''));
                  return (
                    <div key={`delivery-action-${delivery.id}`} className="workspace-list-item" style={{ borderRadius: 12 }}>
                      <div>
                        <div className="workspace-item-title">{(delivery.document_type || 'document').toUpperCase()} #{delivery.document_id || delivery.id}</div>
                        <div className="workspace-muted">{delivery.sent_to_name || delivery.sent_to_email || 'Получатель не указан'} · дедлайн подтверждения {formatDate(delivery.confirmation_due_at)}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button className="btn btn-outline btn-sm" disabled={busyAction === `resend-${delivery.id}`} onClick={() => handleResendDelivery(delivery.id)}>
                          {busyAction === `resend-${delivery.id}` ? 'Отправляем…' : 'Повторить отправку'}
                        </button>
                        <button className="btn btn-primary btn-sm" disabled={confirmed || busyAction === `confirm-${delivery.id}`} onClick={() => handleConfirmDelivery(delivery.id)}>
                          {confirmed ? 'Подтверждено' : busyAction === `confirm-${delivery.id}` ? 'Фиксируем…' : 'Подтвердить получение'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="card" style={{ boxShadow: 'none', border: '1px solid #e5e7eb' }}>
            <div className="card-header">
              <div className="card-title">Архив и retention</div>
              <Badge variant={documentBadgeVariant(state.archive?.status || state.archive?.archive_status || 'active')}>{statusLabel(state.archive?.status || state.archive?.archive_status || 'active')}</Badge>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 10 }}>
              <div className="workspace-muted">
                {state.archive?.retention_basis || 'Политика хранения ещё не рассчитана'} · старт {formatDate(state.archive?.retention_started_at)} · готов к архиву {formatDate(state.archive?.archive_eligible_at)} · выбытие {formatDate(state.archive?.retention_until)}
              </div>
              {Array.isArray(state.archive?.blockers) && state.archive.blockers.length ? (
                <div className="alert alert-error" style={{ marginBottom: 0 }}>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {state.archive.blockers.map((item, idx) => <li key={`archive-blocker-${idx}`}>{typeof item === 'string' ? item : item?.message || JSON.stringify(item)}</li>)}
                  </ul>
                </div>
              ) : null}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Link className="btn btn-outline btn-sm" to="/franchise/archive">Центр архива</Link>
                <button className="btn btn-primary btn-sm" disabled={!state.genericAuditId || busyAction === 'archive' || state.archive?.legal_hold} onClick={handleArchive}>{busyAction === 'archive' ? 'Архивируем…' : 'Архивировать'}</button>
                <button className="btn btn-outline btn-sm" disabled={!state.genericAuditId || busyAction === 'unarchive'} onClick={handleUnarchive}>{busyAction === 'unarchive' ? 'Возвращаем…' : 'Вернуть в активный контур'}</button>
              </div>
            </div>
          </div>
        </StageCard>
      </div>
    </div>
  );
}
