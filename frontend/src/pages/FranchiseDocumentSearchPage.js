
import React, { useState } from 'react';
import { franchiseDocumentSearchApi, franchiseReportsApi, getApiErrorMessage } from '../api';

function saveBlob(response, filename) {
  const blob = new Blob([response.data], { type: response.headers['content-type'] || 'application/octet-stream' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export default function FranchiseDocumentSearchPage() {
  const [filters, setFilters] = useState({ q: '', entity_type: '', status: '', classification: '' });
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const res = await franchiseDocumentSearchApi.search(filters);
      setRows(res.data.items || []);
      setError('');
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header-row">
        <div className="page-header">
          <h1>Поиск и фильтрация по франчайзинговым документам</h1>
          <p>Полнотекстовый поиск по актам, предписаниям, возражениям и приложениям. Поддерживает фильтры по типу документа, статусу и типу несоответствия.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={async ()=>saveBlob(await franchiseReportsApi.summaryXlsx(), 'franchise_summary.xlsx')}>Excel-реестр</button>
          <button className="btn btn-outline" onClick={async ()=>saveBlob(await franchiseReportsApi.summaryPdf(), 'franchise_summary.pdf')}>PDF-сводка</button>
        </div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'grid', gap: 12 }}>
          <div className="form-row">
            <input className="input" placeholder="Поиск по номеру, описанию, доказательству, комментарию" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
            <select className="form-control" value={filters.entity_type} onChange={(e) => setFilters({ ...filters, entity_type: e.target.value })}>
              <option value="">Все документы</option>
              <option value="franchise_act">Акты</option>
              <option value="franchise_prescription">Предписания</option>
              <option value="franchise_objection">Возражения</option>
              <option value="franchise_attachment">Приложения</option>
            </select>
            <select className="form-control" value={filters.classification} onChange={(e) => setFilters({ ...filters, classification: e.target.value })}>
              <option value="">Все классы</option><option value="КН">КН</option><option value="ЗН">ЗН</option><option value="НН">НН</option>
            </select>
            <button className="btn btn-primary" onClick={run}>{loading ? 'Поиск…' : 'Найти'}</button>
          </div>
          {error ? <div className="alert alert-error">{error}</div> : null}
        </div>
      </div>
      <div className="card"><div className="card-header"><div className="card-title">Результаты</div></div><div className="card-body table-wrap"><table><thead><tr><th>Тип</th><th>Документ</th><th>Подзаголовок</th><th>Статус/доп.</th></tr></thead><tbody>{rows.length ? rows.map((r)=><tr key={`${r.entity_type}-${r.entity_id}`}><td>{r.entity_type}</td><td>{r.title}</td><td>{r.subtitle || '—'}</td><td>{r.status || r.extra || '—'}</td></tr>) : <tr><td colSpan={4}>{loading ? 'Идёт поиск…' : 'Запусти поиск, чтобы увидеть результаты.'}</td></tr>}</tbody></table></div></div>
    </div>
  );
}
