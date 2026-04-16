import React, { useEffect, useMemo, useState } from 'react';
import { CheckCheck, FileCheck2, ShieldAlert, Sparkles } from 'lucide-react';
import {
  franchiseClosureRegistryApi,
  franchisePrescriptionsApi,
  getApiErrorMessage,
} from '../api';

function saveBlob(r, f) {
  const b = new Blob([r.data], { type: r.headers['content-type'] || 'application/pdf' });
  const u = window.URL.createObjectURL(b);
  const a = document.createElement('a');
  a.href = u;
  a.download = f;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(u);
}

function toDate(value) {
  return value ? String(value).slice(0, 10) : '—';
}

export default function FranchiseClosureRegistryPage() {
  const [items, setItems] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [editItem, setEditItem] = useState(null);
  const [editForm, setEditForm] = useState({ closed_items: '', total_items: '', status: '', closed_at: '', notes: '' });
  const [editSaving, setEditSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [r, p] = await Promise.all([
        franchiseClosureRegistryApi.list(),
        franchisePrescriptionsApi.list(),
      ]);
      setItems(Array.isArray(r.data) ? r.data : []);
      setPrescriptions(Array.isArray(p.data) ? p.data : []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const summary = useMemo(() => {
    const total = items.reduce((sum, item) => sum + Number(item.total_items || 0), 0);
    const closed = items.reduce((sum, item) => sum + Number(item.closed_items || 0), 0);
    const fullyClosed = items.filter((item) => item.status === 'closed').length;
    const partial = items.filter((item) => item.status !== 'closed').length;
    return { total, closed, fullyClosed, partial };
  }, [items]);

  const prescriptionMap = useMemo(
    () => new Map(prescriptions.map((row) => [String(row.id), row])),
    [prescriptions]
  );

  return (
    <div>
      <div className="page-header hero-header">
        <div>
          <div className="page-eyebrow"><Sparkles size={14} /> Реестр без ручной рассинхронизации</div>
          <h1>Реестр закрытия пунктов</h1>
          <p>
            Записи реестра теперь синхронизируются из корректирующего предписания автоматически.
            Это убирает двойной ввод и не даёт потерять связь между пунктом, доказательством и результатом верификации.
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={load}>
          Обновить реестр
        </button>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="wow-stats-grid" style={{ marginBottom: 18 }}>
        <div className="wow-stat-card">
          <div className="wow-stat-icon ok"><CheckCheck size={18} /></div>
          <div className="wow-stat-value">{summary.closed}</div>
          <div className="wow-stat-label">Закрыто пунктов</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon calm"><FileCheck2 size={18} /></div>
          <div className="wow-stat-value">{summary.total}</div>
          <div className="wow-stat-label">Всего пунктов КН/ЗН</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon ok"><CheckCheck size={18} /></div>
          <div className="wow-stat-value">{summary.fullyClosed}</div>
          <div className="wow-stat-label">Полностью закрытых реестров</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon danger"><ShieldAlert size={18} /></div>
          <div className="wow-stat-value">{summary.partial}</div>
          <div className="wow-stat-label">Открытых реестров</div>
        </div>
      </div>

      <div className="card card-premium-table">
        <div className="card-header">
          <div className="card-title">Реестр закрытия</div>
        </div>
        <div className="card-body table-wrap">
          <table>
            <thead>
              <tr>
                <th>Аудит</th>
                <th>Номер реестра</th>
                <th>Предписание</th>
                <th>Закрыто / всего</th>
                <th>Статус</th>
                <th>Дата</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {!loading && items.length ? items.map((item) => {
                const prescription = prescriptionMap.get(String(item.prescription_id));
                return (
                  <tr key={item.id}>
                    <td>{item.audit?.title || '—'}</td>
                    <td>{item.registry_number || '—'}</td>
                    <td>{prescription?.number || '—'}</td>
                    <td>{item.closed_items} / {item.total_items}</td>
                    <td>
                      <span className={`status-badge status-${item.status || 'open'}`}>
                        {item.status === 'closed' ? 'Закрыт' : 'В работе'}
                      </span>
                    </td>
                    <td>{toDate(item.closed_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ marginRight: 4 }}
                        onClick={() => {
                          setEditItem(item);
                          setEditForm({
                            closed_items: item.closed_items || 0,
                            total_items: item.total_items || 0,
                            status: item.status || 'open',
                            closed_at: item.closed_at ? String(item.closed_at).slice(0, 10) : '',
                            notes: '',
                          });
                        }}
                      >
                        Изменить
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          try {
                            const r = await franchiseClosureRegistryApi.pdf(item.id);
                            saveBlob(r, `franchise_closure_registry_${item.id}.pdf`);
                          } catch (err) {
                            setError(getApiErrorMessage(err));
                          }
                        }}
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={7}>{loading ? 'Собираем реестр…' : 'Пока нет записей.'}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editItem && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setEditItem(null)}>
          <div className="modal">
            <div className="modal-header">
              <div className="modal-title">Редактировать реестр #{editItem.registry_number || editItem.id}</div>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditItem(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Закрыто пунктов</label>
                  <input
                    type="number"
                    className="form-control"
                    value={editForm.closed_items}
                    onChange={e => setEditForm(p => ({ ...p, closed_items: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Всего пунктов</label>
                  <input
                    type="number"
                    className="form-control"
                    value={editForm.total_items}
                    onChange={e => setEditForm(p => ({ ...p, total_items: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Статус</label>
                  <select
                    className="form-control"
                    value={editForm.status}
                    onChange={e => setEditForm(p => ({ ...p, status: e.target.value }))}
                  >
                    <option value="open">В работе</option>
                    <option value="closed">Закрыт</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Дата закрытия</label>
                  <input
                    type="date"
                    className="form-control"
                    value={editForm.closed_at}
                    onChange={e => setEditForm(p => ({ ...p, closed_at: e.target.value }))}
                  />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setEditItem(null)}>Отмена</button>
              <button
                className="btn btn-primary"
                disabled={editSaving}
                onClick={async () => {
                  setEditSaving(true);
                  try {
                    await franchiseClosureRegistryApi.upsert({
                      id: editItem.id,
                      ...editForm,
                      closed_items: Number(editForm.closed_items),
                      total_items: Number(editForm.total_items),
                    });
                    setEditItem(null);
                    load();
                  } catch (err) {
                    setError(getApiErrorMessage(err));
                  }
                  setEditSaving(false);
                }}
              >
                {editSaving ? 'Сохранение…' : 'Сохранить'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
