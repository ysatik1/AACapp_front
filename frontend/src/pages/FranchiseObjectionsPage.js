import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { auditsApi, franchiseActsApi, franchiseObjectionsApi, getApiErrorMessage, authApi } from '../api';

function saveBlob(response, filename) {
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

function buildTargetLabel(target) {
  if (!target) return 'Возражение на акт в целом';
  if (target.kind === 'finding') return target.title || `Пункт акта ${target.ref || 'без номера'}`;
  if (target.kind === 'act') return target.title || 'Возражение на акт в целом';
  return target.title || 'Связанный объект';
}

function buildTargetMeta(target) {
  if (!target) return 'Обжалуется итоговый акт полностью';
  const bits = [];
  if (target.ref) bits.push(`Ссылка: ${target.ref}`);
  if (target.classification) bits.push(`Класс: ${target.classification}`);
  if (target.requirement_ref) bits.push(`Требование: ${target.requirement_ref}`);
  return bits.join(' · ') || 'Привязано к конкретному пункту акта';
}

const INITIAL_FORM = {
  audit_id: '',
  act_id: '',
  objection_number: '',
  author_name: '',
  author_role: 'Франчайзи',
  content: '',
  requested_resolution: '',
  attachments_note: '',
  target_kind: '',
  target_ref: '',
  target_title: '',
  target_requirement_ref: '',
  target_classification: '',
};

export default function FranchiseObjectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [audits, setAudits] = useState([]);
  const [acts, setActs] = useState([]);
  const [items, setItems] = useState([]);
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const [reviewId, setReviewId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(INITIAL_FORM);
  const [reviewForm, setReviewForm] = useState({
    status: 'accepted',
    review_comment: '',
    reviewed_by_name: '',
    requires_act_revision: false,
    act_revision_note: '',
  });

  const contextFromQuery = useMemo(() => ({
    audit_id: searchParams.get('auditId') || '',
    act_id: searchParams.get('actId') || '',
    target_kind: searchParams.get('targetKind') || '',
    target_ref: searchParams.get('targetRef') || '',
    target_title: searchParams.get('targetTitle') || '',
    target_requirement_ref: searchParams.get('requirementRef') || '',
    target_classification: searchParams.get('classification') || '',
  }), [searchParams]);

  const applyContextToForm = (profile) => {
    setForm((prev) => ({
      ...prev,
      author_name: prev.author_name || profile?.full_name || '',
      audit_id: contextFromQuery.audit_id || prev.audit_id,
      act_id: contextFromQuery.act_id || prev.act_id,
      target_kind: contextFromQuery.target_kind || prev.target_kind,
      target_ref: contextFromQuery.target_ref || prev.target_ref,
      target_title: contextFromQuery.target_title || prev.target_title,
      target_requirement_ref: contextFromQuery.target_requirement_ref || prev.target_requirement_ref,
      target_classification: contextFromQuery.target_classification || prev.target_classification,
    }));
  };

  const load = async () => {
    setLoading(true);
    try {
      const objectionParams = {};
      if (contextFromQuery.audit_id) objectionParams.audit_id = Number(contextFromQuery.audit_id);
      if (contextFromQuery.act_id) objectionParams.act_id = Number(contextFromQuery.act_id);
      if (contextFromQuery.target_kind) objectionParams.target_kind = contextFromQuery.target_kind;
      if (contextFromQuery.target_ref) objectionParams.target_ref = contextFromQuery.target_ref;
      const [a, ac, ob, profile] = await Promise.all([
        auditsApi.list(),
        franchiseActsApi.list(),
        franchiseObjectionsApi.list(Object.keys(objectionParams).length ? objectionParams : undefined),
        authApi.me(),
      ]);
      setAudits(Array.isArray(a.data) ? a.data : []);
      setActs(Array.isArray(ac.data) ? ac.data : []);
      setItems(Array.isArray(ob.data) ? ob.data : []);
      setMe(profile.data || null);
      applyContextToForm(profile.data || null);
      setError('');
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [searchParams.toString()]);

  const visibleActs = useMemo(
    () => acts.filter((x) => !form.audit_id || String(x.audit?.id || x.audit_id) === String(form.audit_id)),
    [acts, form.audit_id]
  );

  const activeTarget = useMemo(() => {
    if (!form.target_kind && !contextFromQuery.target_kind) return null;
    return {
      kind: form.target_kind || contextFromQuery.target_kind,
      ref: form.target_ref || contextFromQuery.target_ref,
      title: form.target_title || contextFromQuery.target_title,
      requirement_ref: form.target_requirement_ref || contextFromQuery.target_requirement_ref,
      classification: form.target_classification || contextFromQuery.target_classification,
    };
  }, [form, contextFromQuery]);

  const stats = useMemo(() => ({
    total: items.length,
    open: items.filter((x) => ['submitted', 'in_review', 'expired'].includes(x.status)).length,
    revision: items.filter((x) => x.requires_act_revision).length,
  }), [items]);

  const clearContext = () => {
    setSearchParams({});
    setForm((prev) => ({
      ...prev,
      target_kind: '',
      target_ref: '',
      target_title: '',
      target_requirement_ref: '',
      target_classification: '',
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      await franchiseObjectionsApi.create({
        ...form,
        audit_id: Number(form.audit_id),
        act_id: Number(form.act_id),
        target_kind: form.target_kind || undefined,
        target_ref: form.target_ref || undefined,
        target_title: form.target_title || undefined,
        target_requirement_ref: form.target_requirement_ref || undefined,
        target_classification: form.target_classification || undefined,
      });
      setForm({
        ...INITIAL_FORM,
        author_name: me?.full_name || '',
        author_role: 'Франчайзи',
        audit_id: contextFromQuery.audit_id || '',
        act_id: contextFromQuery.act_id || '',
        target_kind: contextFromQuery.target_kind || '',
        target_ref: contextFromQuery.target_ref || '',
        target_title: contextFromQuery.target_title || '',
        target_requirement_ref: contextFromQuery.target_requirement_ref || '',
        target_classification: contextFromQuery.target_classification || '',
      });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const openReview = (row) => {
    setReviewId(row.id);
    setReviewForm({
      status: row.status === 'expired' ? 'rejected' : (row.status || 'accepted'),
      review_comment: row.review_comment || '',
      reviewed_by_name: me?.full_name || '',
      requires_act_revision: !!row.requires_act_revision,
      act_revision_note: row.act_revision_note || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await franchiseObjectionsApi.review(reviewId, reviewForm);
      setReviewId(null);
      setReviewForm({
        status: 'accepted',
        review_comment: '',
        reviewed_by_name: '',
        requires_act_revision: false,
        act_revision_note: '',
      });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const deleteItem = async (id) => {
    if (!window.confirm('Удалить возражение?')) return;
    try {
      await franchiseObjectionsApi.delete(id);
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const downloadPdf = async (row) => {
    try {
      const res = await franchiseObjectionsApi.pdf(row.id);
      saveBlob(res, `franchise_objection_${row.objection_number || row.id}.pdf`);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  return (
    <div>
      <div className="page-header hero-header">
        <div>
          <div className="page-eyebrow">Контур разногласий</div>
          <h1>Реестр возражений франчайзи</h1>
          <p>Полный контур: подача возражения на итоговый акт или конкретный пункт, срок рассмотрения, решение аудитора и признак необходимости пересмотра акта.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={load}>Обновить</button>
      </div>

      <div className="wow-stats-grid" style={{ marginBottom: 18 }}>
        <div className="wow-stat-card">
          <div className="wow-stat-value">{stats.total}</div>
          <div className="wow-stat-label">Всего возражений</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-value">{stats.open}</div>
          <div className="wow-stat-label">Открыто или на рассмотрении</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-value">{stats.revision}</div>
          <div className="wow-stat-label">Требуют пересмотра акта</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-value">{items.filter((x) => x.status === 'expired').length}</div>
          <div className="wow-stat-label">Просрочены</div>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      {activeTarget ? (
        <div className="card" style={{ marginBottom: 16, borderColor: '#BFDBFE', background: '#F8FBFF' }}>
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Сейчас вы работаете с привязкой к конкретному объекту</div>
              <div style={{ marginTop: 4 }}>{buildTargetLabel(activeTarget)}</div>
              <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>{buildTargetMeta(activeTarget)}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {contextFromQuery.audit_id ? <Link className="btn btn-outline btn-sm" to={`/audits/${contextFromQuery.audit_id}?tab=documents`}>Вернуться в аудит</Link> : null}
              <button type="button" className="btn btn-outline btn-sm" onClick={clearContext}>Снять привязку</button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="stats-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card"><div className="stat-label">Всего возражений</div><div className="stat-value">{loading ? '…' : stats.total}</div></div>
        <div className="stat-card"><div className="stat-label">Открытые</div><div className="stat-value">{loading ? '…' : stats.open}</div></div>
        <div className="stat-card"><div className="stat-label">Требуют пересмотра акта</div><div className="stat-value">{loading ? '…' : stats.revision}</div></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><div className="card-title">Подать возражение</div></div>
        <div className="card-body">
          <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Аудит</label>
                <select className="form-control" value={form.audit_id} onChange={(e) => setForm({ ...form, audit_id: e.target.value, act_id: '' })} required>
                  <option value="">Выберите аудит</option>
                  {audits.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Акт</label>
                <select className="form-control" value={form.act_id} onChange={(e) => setForm({ ...form, act_id: e.target.value })} required>
                  <option value="">Выберите акт</option>
                  {visibleActs.map((a) => <option key={a.id} value={a.id}>{a.act_number || `Акт #${a.id}`}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Номер возражения</label>
                <input className="form-control" value={form.objection_number} onChange={(e) => setForm({ ...form, objection_number: e.target.value })} placeholder="Можно оставить пустым для автогенерации" />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Автор</label>
                <input className="form-control" value={form.author_name} onChange={(e) => setForm({ ...form, author_name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Роль автора</label>
                <input className="form-control" value={form.author_role} onChange={(e) => setForm({ ...form, author_role: e.target.value })} />
              </div>
            </div>

            {activeTarget ? (
              <div className="card" style={{ border: '1px dashed #BFDBFE', background: '#F8FBFF' }}>
                <div className="card-body" style={{ display: 'grid', gap: 6 }}>
                  <div style={{ fontWeight: 600 }}>Предмет возражения</div>
                  <div>{buildTargetLabel(activeTarget)}</div>
                  <div style={{ fontSize: 12, color: '#667085' }}>{buildTargetMeta(activeTarget)}</div>
                </div>
              </div>
            ) : null}

            <div className="form-group">
              <label className="form-label">Содержание возражения</label>
              <textarea className="form-control" rows={5} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Какое решение ожидается</label>
              <textarea className="form-control" rows={3} value={form.requested_resolution} onChange={(e) => setForm({ ...form, requested_resolution: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Приложения / примечания</label>
              <textarea className="form-control" rows={2} value={form.attachments_note} onChange={(e) => setForm({ ...form, attachments_note: e.target.value })} />
            </div>

            <div><button className="btn btn-primary" type="submit">Подать возражение</button></div>
          </form>
        </div>
      </div>

      {reviewId ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header"><div className="card-title">Рассмотреть возражение</div></div>
          <div className="card-body">
            <form onSubmit={submitReview} style={{ display: 'grid', gap: 12 }}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Решение</label>
                  <select className="form-control" value={reviewForm.status} onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}>
                    <option value="in_review">На рассмотрении</option>
                    <option value="accepted">Принято</option>
                    <option value="partially_accepted">Частично принято</option>
                    <option value="rejected">Отклонено</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Рассмотрел</label>
                  <input className="form-control" value={reviewForm.reviewed_by_name} onChange={(e) => setReviewForm({ ...reviewForm, reviewed_by_name: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Комментарий по рассмотрению</label>
                <textarea className="form-control" rows={3} value={reviewForm.review_comment} onChange={(e) => setReviewForm({ ...reviewForm, review_comment: e.target.value })} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={reviewForm.requires_act_revision} onChange={(e) => setReviewForm({ ...reviewForm, requires_act_revision: e.target.checked })} />
                Требуется пересмотр акта
              </label>
              {reviewForm.requires_act_revision ? (
                <div className="form-group">
                  <label className="form-label">Что изменить в акте</label>
                  <textarea className="form-control" rows={3} value={reviewForm.act_revision_note} onChange={(e) => setReviewForm({ ...reviewForm, act_revision_note: e.target.value })} />
                </div>
              ) : null}
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary" type="submit">Сохранить решение</button>
                <button className="btn btn-outline" type="button" onClick={() => setReviewId(null)}>Отмена</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="card-title">Реестр возражений</div>
          {activeTarget ? <div style={{ fontSize: 12, color: '#667085' }}>Показаны только записи по выбранному акту / пункту</div> : null}
        </div>
        <div className="card-body workspace-list">
          {items.length ? items.map((row) => (
            <div key={row.id} className="workspace-list-item" style={{ alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <div className="workspace-item-title">{row.objection_number || `Возражение #${row.id}`}</div>
                <div className="workspace-muted">{row.author_name} · {row.status_label || row.status}</div>
                <div style={{ marginTop: 6, fontWeight: 600 }}>{buildTargetLabel(row.target)}</div>
                <div className="workspace-muted" style={{ marginTop: 4 }}>{buildTargetMeta(row.target)}</div>
                <div style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{row.content}</div>
                {row.requested_resolution ? <div style={{ marginTop: 8, color: '#475467' }}><strong>Ожидаемое решение:</strong> {row.requested_resolution}</div> : null}
                {row.attachments_note ? <div style={{ marginTop: 6, color: '#475467' }}><strong>Примечание:</strong> {row.attachments_note}</div> : null}
                {row.review_comment ? <div style={{ marginTop: 6, color: '#475467' }}><strong>Комментарий аудитора:</strong> {row.review_comment}</div> : null}
              </div>
              <div style={{ display: 'grid', gap: 8, minWidth: 180 }}>
                <div className="workspace-date-pill">Подано: {(row.submitted_at || row.updated_at || '').slice(0, 10) || '—'}</div>
                {row.deadline_at ? <div className="workspace-date-pill">Срок: {String(row.deadline_at).slice(0, 10)}</div> : null}
                <Link className="btn btn-outline btn-sm" to={`/audits/${row.audit_id}?tab=documents`}>Открыть аудит</Link>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => downloadPdf(row)}>PDF</button>
                {me?.role !== 'customer' ? <button type="button" className="btn btn-outline btn-sm" onClick={() => openReview(row)}>Рассмотреть</button> : null}
                {me?.role !== 'customer' ? <button type="button" className="btn btn-outline btn-sm" onClick={() => deleteItem(row.id)}>Удалить</button> : null}
              </div>
            </div>
          )) : (
            <div className="workspace-empty-state">
              <div className="workspace-empty-state-title">Возражений пока нет</div>
              <div className="workspace-empty-state-text">Когда франчайзи подаст письменное возражение на акт или отдельный пункт, оно появится здесь и будет привязано к аудиту.</div>
              {contextFromQuery.audit_id ? <Link className="btn btn-outline btn-sm" to={`/audits/${contextFromQuery.audit_id}?tab=documents`}>Вернуться в документы аудита</Link> : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
