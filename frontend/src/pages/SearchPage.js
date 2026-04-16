import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock3, Filter, FolderSearch, Search, Star, X } from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { searchApi, getApiErrorMessage } from '../api';

const RECENT_KEY = 'workspace_recent_searches';
const TYPE_META = {
  all: { label: 'Все' },
  audit: { label: 'Аудиты' },
  request: { label: 'Заявки' },
  issue: { label: 'Замечания' },
  company: { label: 'Компании' },
};

function readRecentSearches() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(Boolean).slice(0, 8) : [];
  } catch {
    return [];
  }
}

function storeRecentSearch(query) {
  const value = (query || '').trim();
  if (!value) return readRecentSearches();
  const next = [value, ...readRecentSearches().filter((item) => item !== value)].slice(0, 8);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  return next;
}

function ResultCard({ item, onOpen }) {
  return (
    <button className="workspace-search-result" onClick={() => onOpen(item)}>
      <div className="workspace-search-result-head">
        <div className="workspace-item-title">{item.title}</div>
        <Badge variant="info">{TYPE_META[item.entity_type]?.label || item.entity_type}</Badge>
      </div>
      <div className="workspace-item-meta">{item.subtitle || 'Без дополнительного описания'}</div>
    </button>
  );
}

export default function SearchPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [savedViews, setSavedViews] = useState([]);
  const [viewName, setViewName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [activeType, setActiveType] = useState('all');
  const [recentSearches, setRecentSearches] = useState(() => readRecentSearches());

  const loadSavedViews = async () => {
    try {
      const res = await searchApi.savedViews();
      setSavedViews(res.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadSavedViews();
  }, []);

  const run = async (forcedQuery) => {
    const actual = (forcedQuery ?? q).trim();
    if (!actual) return;
    setLoading(true);
    setMessage('');
    try {
      const res = await searchApi.query(actual);
      setQ(actual);
      setItems(res.data?.items || []);
      setRecentSearches(storeRecentSearch(actual));
    } catch (e) {
      setMessage(getApiErrorMessage(e));
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const saveCurrentView = async () => {
    const name = viewName.trim();
    const query = q.trim();
    if (!name || !query) {
      setMessage('Укажи название представления и поисковый запрос.');
      return;
    }
    try {
      await searchApi.saveView({ name, entity_type: 'search', filters: { q: query } });
      setViewName('');
      setMessage('Представление сохранено.');
      await loadSavedViews();
    } catch (e) {
      setMessage(getApiErrorMessage(e));
    }
  };

  const go = (item) => {
    if (item.entity_type === 'audit') navigate(`/audits/${item.entity_id}`);
    else if (item.entity_type === 'request') navigate(`/requests/${item.entity_id}`);
    else if (item.entity_type === 'issue') navigate('/issues');
    else if (item.entity_type === 'company') navigate('/companies');
  };

  const counts = useMemo(() => {
    return items.reduce((acc, item) => {
      const key = item.entity_type || 'other';
      acc[key] = (acc[key] || 0) + 1;
      acc.all = (acc.all || 0) + 1;
      return acc;
    }, { all: 0 });
  }, [items]);

  const filteredItems = useMemo(() => {
    if (activeType === 'all') return items;
    return items.filter((item) => item.entity_type === activeType);
  }, [activeType, items]);

  const grouped = useMemo(() => {
    return filteredItems.reduce((acc, item) => {
      const type = item.entity_type || 'other';
      acc[type] = acc[type] || [];
      acc[type].push(item);
      return acc;
    }, {});
  }, [filteredItems]);

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Единая навигация"
        title="Глобальный поиск"
        description="Ищите аудиты, заявки, замечания и компании из одного окна. Результаты можно быстро сохранять как персональные представления."
        aside={<div className="workspace-side-actions"><button className="btn btn-primary" onClick={() => run()} disabled={loading}><Search size={15} /> {loading ? 'Ищу…' : 'Найти'}</button></div>}
      >
        <HelpText>Сначала введите свободный запрос, затем при необходимости сузьте список по типу сущности. Для повторяющихся сценариев сохраните представление.</HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/notifications">Уведомления</Link>
          <Link className="btn btn-outline" to="/my-work">Моя работа</Link>
        </QuickActions>
      </PageIntro>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'grid', gap: 14 }}>
          <div className="workspace-search-toolbar">
            <div className="workspace-search-input-wrap">
              <Search size={16} className="workspace-search-input-icon" />
              <input
                className="form-control workspace-search-input"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Например: магазин Казань, плановый аудит, замечание по санзоне"
                onKeyDown={(e) => e.key === 'Enter' && run()}
              />
              {q ? (
                <button className="workspace-search-clear" onClick={() => setQ('')} aria-label="Очистить">
                  <X size={14} />
                </button>
              ) : null}
            </div>
            <button className="btn btn-outline" onClick={saveCurrentView}><Star size={15} /> Сохранить вид</button>
          </div>

          <div className="workspace-search-toolbar">
            <input
              className="form-control"
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              placeholder="Название сохранённого представления"
            />
            <div className="workspace-chip-row">
              <Badge variant="info">Найдено: {counts.all || 0}</Badge>
              {q ? <Badge variant="neutral">Запрос: {q}</Badge> : null}
            </div>
          </div>

          {message ? <div className={`alert ${message.includes('сохранено') ? 'alert-success' : 'alert-error'}`}>{message}</div> : null}

          <div className="workspace-chip-row">
            {Object.keys(TYPE_META).map((key) => (
              <button
                key={key}
                className={`workspace-segment ${activeType === key ? 'active' : ''}`}
                onClick={() => setActiveType(key)}
              >
                <Filter size={14} /> {TYPE_META[key].label}
                <span className="workspace-segment-count">{counts[key] || 0}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="workspace-two-column" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header"><div className="card-title">Быстрый доступ</div></div>
          <div className="card-body" style={{ display: 'grid', gap: 16 }}>
            <div>
              <div className="workspace-list-title"><Clock3 size={15} /> Недавние запросы</div>
              <div className="workspace-chip-row" style={{ marginTop: 10 }}>
                {recentSearches.length === 0 ? <div className="workspace-empty">Недавних запросов пока нет.</div> : recentSearches.map((item) => (
                  <button key={item} className="workspace-chip" onClick={() => run(item)}>{item}</button>
                ))}
              </div>
            </div>

            <div>
              <div className="workspace-list-title"><Star size={15} /> Сохранённые представления</div>
              <div className="workspace-list" style={{ marginTop: 10 }}>
                {savedViews.length === 0 ? <div className="workspace-empty">Пока ничего не сохранено.</div> : savedViews.map((view) => (
                  <button key={view.id} className="workspace-list-item" onClick={() => run(view.filters?.q || '')}>
                    <div>
                      <div className="workspace-item-title">{view.name}</div>
                      <div className="workspace-item-meta">{view.filters?.q || 'Без поискового запроса'}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title"><FolderSearch size={16} /> Результаты</div></div>
          <div className="card-body workspace-notifications-list-page">
            {!q ? <div className="workspace-empty">Введите запрос, чтобы найти аудит, заявку, замечание или компанию.</div> : null}
            {q && !loading && filteredItems.length === 0 ? <div className="workspace-empty">По текущему фильтру ничего не найдено. Попробуйте снять фильтр или изменить формулировку.</div> : null}
            {Object.entries(grouped).map(([type, rows]) => (
              <div key={type} className="workspace-notification-group">
                <div className="workspace-notification-group-title">{TYPE_META[type]?.label || type}</div>
                {rows.map((item) => <ResultCard key={`${item.entity_type}-${item.entity_id}`} item={item} onOpen={go} />)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
