import React, { useEffect, useState } from 'react';
import { auditProgramsApi, outgoingEmailsApi, getApiErrorMessage } from '../api';
import { ClipboardList } from 'lucide-react';

export default function AuditProgramsPage() {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await auditProgramsApi.list();
      setPrograms(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const queue = async (id, target) => {
    try {
      await outgoingEmailsApi.queueProgram(id, target);
      alert(target === 'object' ? 'Программа поставлена в очередь на отправку объекту.' : 'Программа поставлена в очередь на отправку заказчику.');
      load();
    } catch (e) {
      alert(getApiErrorMessage(e));
    }
  };

  if (loading) return <div>Загрузка...</div>;

  return (
    <div style={{ padding: 20 }}>
      <div className="page-header">
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}><ClipboardList size={22} /> Программы аудита</h1>
        <p>Отсюда можно не только вести программу аудита, но и направлять её объекту и заказчику с постановкой письма в очередь отправки.</p>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      {programs.length === 0 ? (
        <div>Нет программ аудита</div>
      ) : (
        <div className="card">
          <div className="card-body" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: 10 }}>ID</th>
                  <th style={{ textAlign: 'left', padding: 10 }}>Номер</th>
                  <th style={{ textAlign: 'left', padding: 10 }}>Объект</th>
                  <th style={{ textAlign: 'left', padding: 10 }}>Площадка</th>
                  <th style={{ textAlign: 'left', padding: 10 }}>Статус</th>
                  <th style={{ textAlign: 'left', padding: 10 }}>Действия</th>
                </tr>
              </thead>
              <tbody>
                {programs.map((p) => (
                  <tr key={p.id} style={{ borderTop: '1px solid #e5e7eb' }}>
                    <td style={{ padding: 10 }}>{p.id}</td>
                    <td style={{ padding: 10 }}>{p.number || `Программа #${p.id}`}</td>
                    <td style={{ padding: 10 }}>{p.audited_company?.name || p.audit_object || '-'}</td>
                    <td style={{ padding: 10 }}>{p.site_address || '-'}</td>
                    <td style={{ padding: 10 }}>{p.status}</td>
                    <td style={{ padding: 10 }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button className="btn btn-outline btn-sm" onClick={() => queue(p.id, 'object')}>Направить объекту</button>
                        <button className="btn btn-outline btn-sm" onClick={() => queue(p.id, 'customer')}>Направить заказчику</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
