import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { authApi } from '../api';

const AUTH_TABS = [
  { key: 'login', label: 'Вход' },
  { key: 'customer', label: 'Регистрация аудируемого' },
  { key: 'auditor', label: 'Регистрация аудитора' },
  { key: 'analyst', label: 'Регистрация аналитика' },
];

function QuestionField({ question, value, onChange }) {
  if (question.type === 'yesno') {
    return (
      <select className="form-control" value={value || ''} onChange={e => onChange(question.id, e.target.value)}>
        <option value="">Не выбрано</option>
        <option value="Да">Да</option>
        <option value="Нет">Нет</option>
      </select>
    );
  }
  if (question.type === 'select') {
    return (
      <select className="form-control" value={value || ''} onChange={e => onChange(question.id, e.target.value)}>
        <option value="">Не выбрано</option>
        {(question.options || []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
      </select>
    );
  }
  return <textarea className="form-control" rows={2} value={value || ''} onChange={e => onChange(question.id, e.target.value)} />;
}

export default function LoginPage() {
  React.useEffect(() => {
    document.documentElement.classList.add('login-route-active');
    document.body.classList.add('login-route-active');
    return () => {
      document.documentElement.classList.remove('login-route-active');
      document.body.classList.remove('login-route-active');
    };
  }, []);
  const navigate = useNavigate();
  const { login } = useAuth();
  const [activeTab, setActiveTab] = useState('login');
  const [questionBank, setQuestionBank] = useState([]);
  const [questionnaireExpanded, setQuestionnaireExpanded] = useState(false);

  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [customerForm, setCustomerForm] = useState({
    username: '', email: '', full_name: '', password: '', representative_title: '', phone: '',
    company_name: '', company_legal_name: '', company_inn: '', company_kpp: '', company_address: '', company_site: '', company_description: '',
  });
  const [auditorForm, setAuditorForm] = useState({
    username: '', email: '', full_name: '', password: '', phone: '', company_name: '', job_title: '', specialization: '', experience_years: '', certifications: '', about: ''
  });
  const [analystForm, setAnalystForm] = useState({
    username: '', email: '', full_name: '', password: '', phone: '', department: '', job_title: '', specialization: '', experience_years: '', skills: '', about: ''
  });
  const [questionnaireAnswers, setQuestionnaireAnswers] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotToken, setForgotToken] = useState('');
  const [forgotPassword, setForgotPassword] = useState('');
  const [forgotPasswordConfirm, setForgotPasswordConfirm] = useState('');
  const [health, setHealth] = useState(null);

  useEffect(() => {
    authApi.questionnaireTemplate().then(r => setQuestionBank(r.data || [])).catch(() => setQuestionBank([]));
    fetch('/api/health').then(r => r.json()).then(setHealth).catch(() => setHealth(null));
  }, []);

  const groupedQuestions = useMemo(() => {
    const map = {};
    for (const q of questionBank) {
      if (!map[q.section]) map[q.section] = [];
      map[q.section].push(q);
    }
    return Object.entries(map);
  }, [questionBank]);

  const setQuestionAnswer = (id, value) => setQuestionnaireAnswers(prev => ({ ...prev, [id]: value }));

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setLoading(true);
    try {
      await login(loginForm.username, loginForm.password);
      navigate('/audits');
    } catch (err) {
      setError(err.response?.data?.detail || 'Неверный логин или пароль');
    } finally {
      setLoading(false);
    }
  };


  const handleForgotRequest = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setLoading(true);
    try {
      const res = await authApi.requestPasswordReset({ email: forgotEmail });
      const token = res?.data?.reset_token || '';
      if (token) setForgotToken(token || forgotToken);
      setSuccess(token ? `Тестовый токен для сброса: ${token}` : 'Если email найден, инструкция по сбросу отправлена или создана.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось запросить сброс пароля');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotConfirm = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (forgotPassword !== forgotPasswordConfirm) {
      setError('Новый пароль и подтверждение не совпадают');
      return;
    }
    setLoading(true);
    try {
      await authApi.confirmPasswordReset({ token: forgotToken, new_password: forgotPassword });
      setSuccess('Пароль обновлён. Теперь можно войти.');
      setForgotMode(false);
      setForgotToken('');
      setForgotPassword('');
      setForgotPasswordConfirm('');
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось подтвердить сброс пароля');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomerRegister = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setLoading(true);
    try {
      await authApi.registerCustomer({ ...customerForm, questionnaire_answers: questionnaireAnswers });
      setSuccess('Регистрация аудируемого завершена. Теперь можно войти под своими данными.');
      setActiveTab('login');
      setCustomerForm({ username: '', email: '', full_name: '', password: '', representative_title: '', phone: '', company_name: '', company_legal_name: '', company_inn: '', company_kpp: '', company_address: '', company_site: '', company_description: '' });
      setQuestionnaireAnswers({});
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось зарегистрировать аудируемого');
    } finally {
      setLoading(false);
    }
  };

  const handleAuditorRegister = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setLoading(true);
    try {
      await authApi.registerAuditor({
        ...auditorForm,
        experience_years: auditorForm.experience_years ? Number(auditorForm.experience_years) : null,
      });
      setSuccess('Заявка аудитора отправлена администратору. После одобрения можно будет войти.');
      setActiveTab('login');
      setAuditorForm({ username: '', email: '', full_name: '', password: '', phone: '', company_name: '', job_title: '', specialization: '', experience_years: '', certifications: '', about: '' });
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось отправить заявку аудитора');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalystRegister = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setLoading(true);
    try {
      await authApi.registerAnalyst({
        ...analystForm,
        experience_years: analystForm.experience_years ? Number(analystForm.experience_years) : null,
      });
      setSuccess('Заявка аналитика отправлена администратору. После одобрения можно будет войти.');
      setActiveTab('login');
      setAnalystForm({ username: '', email: '', full_name: '', password: '', phone: '', department: '', job_title: '', specialization: '', experience_years: '', skills: '', about: '' });
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось отправить заявку аналитика');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell" style={{ position: 'relative', zIndex: 1, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className={`login-card ${activeTab === 'login' ? 'login-card-compact' : 'login-card-wide'}`} style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: activeTab === 'login' ? 460 : 1020, display: 'block', visibility: 'visible', opacity: 1 }}>
        <div className="login-brand-block">
          <div className="login-brand-glow" aria-hidden="true" />
          <img src="/aac-logo.png" alt="AAC App" style={{ maxWidth: 320, width: '100%', margin: '0 auto 12px', objectFit: 'contain' }} />
          <div style={{ fontSize: '20px', fontWeight: 700, color: '#9F243D' }}>AAC App</div>
          <div style={{ fontSize: '13px', color: '#666', marginTop: 2 }}>Аудит · Анализ · Соответствие</div>
        </div>

        <div className="tabs login-tabs">
          {AUTH_TABS.map(tab => (
            <button key={tab.key} className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`} type="button" onClick={() => { setActiveTab(tab.key); setError(''); setSuccess(''); }}>
              {tab.label}
            </button>
          ))}
        </div>

        {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
        {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

        {activeTab === 'login' && (
          <div className="login-stack">
            {!forgotMode ? (
              <form onSubmit={handleLogin}>
                <div className="form-group">
                  <label className="form-label required">Логин</label>
                  <input className="form-control" type="text" value={loginForm.username} onChange={e => setLoginForm(prev => ({ ...prev, username: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label required">Пароль</label>
                  <input className="form-control" type="password" value={loginForm.password} onChange={e => setLoginForm(prev => ({ ...prev, password: e.target.value }))} required />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '12px' }}>
                  {loading ? 'Вход...' : 'Войти'}
                </button>
                <button type="button" className="btn btn-outline" style={{ width: '100%', justifyContent: 'center', marginTop: 10 }} onClick={() => { setForgotMode(true); setError(''); setSuccess(''); }}>
                  Забыл пароль
                </button>
                <div className="login-helper-panel">
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 6, color: '#555' }}>Тестовые учётные данные:</div>
                    <div>admin / admin123 — Администратор</div>
                    <div>ivanov / auditor123 — Аудитор</div>
                    <div>petrov / auditor123 — Аудитор</div>
                    <div>shell_user / customer123 — Заказчик</div>
                    <div>rosneft_user / customer123 — Заказчик</div>
                    <div>analyst / analyst123 — Аналитик</div>
                  </div>
                  {health ? (
                    <div style={{ padding: 12, borderRadius: 10, background: health.status === 'ok' ? '#ecfdf3' : '#fff7ed', color: health.status === 'ok' ? '#027a48' : '#b54708' }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>Состояние системы: {health.status === 'ok' ? 'готово к работе' : 'требует внимания'}</div>
                      <div>База: {health?.checks?.db?.ok ? 'OK' : 'ошибка'} · таблиц: {health?.checks?.db?.tables ?? '—'}</div>
                      <div>Автозаполнение: {health?.bootstrap?.seeded ? 'выполнено на старте' : 'не требовалось'}</div>
                    </div>
                  ) : null}
                </div>
              </form>
            ) : (
              <div className="login-stack">
                <form onSubmit={handleForgotRequest} style={{ display: 'grid', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label required">Email для сброса</label>
                    <input className="form-control" type="email" value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} required />
                  </div>
                  <button type="submit" className="btn btn-outline" disabled={loading}>
                    {loading ? 'Отправка...' : 'Запросить токен'}
                  </button>
                </form>
                <form onSubmit={handleForgotConfirm} style={{ display: 'grid', gap: 12, borderTop: '1px solid #eee', paddingTop: 16 }}>
                  <div className="form-group">
                    <label className="form-label required">Токен</label>
                    <input className="form-control" value={forgotToken} onChange={e => setForgotToken(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label required">Новый пароль</label>
                    <input className="form-control" type="password" value={forgotPassword} onChange={e => setForgotPassword(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label required">Подтверждение пароля</label>
                    <input className="form-control" type="password" value={forgotPasswordConfirm} onChange={e => setForgotPasswordConfirm(e.target.value)} required />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Сохранение...' : 'Подтвердить сброс'}
                  </button>
                  <button type="button" className="btn btn-outline" onClick={() => { setForgotMode(false); setError(''); setSuccess(''); }}>
                    Назад ко входу
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {activeTab === 'customer' && (
          <form onSubmit={handleCustomerRegister}>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h1 style={{ fontSize: 18 }}>Регистрация аудируемого</h1>
              <p>Заполните данные представителя и компании. Анкета ниже необязательна, но помогает аудитору быстрее подготовиться.</p>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">ФИО представителя</label><input className="form-control" value={customerForm.full_name} onChange={e => setCustomerForm(p => ({ ...p, full_name: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label required">Должность представителя</label><input className="form-control" value={customerForm.representative_title} onChange={e => setCustomerForm(p => ({ ...p, representative_title: e.target.value }))} required /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Логин</label><input className="form-control" value={customerForm.username} onChange={e => setCustomerForm(p => ({ ...p, username: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label required">Пароль</label><input className="form-control" type="password" value={customerForm.password} onChange={e => setCustomerForm(p => ({ ...p, password: e.target.value }))} required /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Email</label><input className="form-control" type="email" value={customerForm.email} onChange={e => setCustomerForm(p => ({ ...p, email: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label">Телефон</label><input className="form-control" value={customerForm.phone} onChange={e => setCustomerForm(p => ({ ...p, phone: e.target.value }))} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Краткое название компании</label><input className="form-control" value={customerForm.company_name} onChange={e => setCustomerForm(p => ({ ...p, company_name: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label">Юридическое наименование</label><input className="form-control" value={customerForm.company_legal_name} onChange={e => setCustomerForm(p => ({ ...p, company_legal_name: e.target.value }))} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">ИНН</label><input className="form-control" value={customerForm.company_inn} onChange={e => setCustomerForm(p => ({ ...p, company_inn: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label">КПП</label><input className="form-control" value={customerForm.company_kpp} onChange={e => setCustomerForm(p => ({ ...p, company_kpp: e.target.value }))} /></div>
            </div>
            <div className="form-group"><label className="form-label">Адрес компании</label><input className="form-control" value={customerForm.company_address} onChange={e => setCustomerForm(p => ({ ...p, company_address: e.target.value }))} /></div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Сайт</label><input className="form-control" value={customerForm.company_site} onChange={e => setCustomerForm(p => ({ ...p, company_site: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label">Описание бизнеса</label><input className="form-control" value={customerForm.company_description} onChange={e => setCustomerForm(p => ({ ...p, company_description: e.target.value }))} /></div>
            </div>

            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-header">
                <div className="card-title">Анкета компании — {questionBank.length} типовых вопросов</div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuestionnaireExpanded(v => !v)}>
                  {questionnaireExpanded ? 'Свернуть' : 'Заполнить сейчас'}
                </button>
              </div>
              {questionnaireExpanded && (
                <div className="card-body" style={{ maxHeight: 420, overflowY: 'auto' }}>
                  {groupedQuestions.map(([section, items]) => (
                    <div key={section} style={{ marginBottom: 18 }}>
                      <div style={{ fontWeight: 700, marginBottom: 10 }}>{section}</div>
                      <div style={{ display: 'grid', gap: 12 }}>
                        {items.map((question) => (
                          <div key={question.id} className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">{question.text}</label>
                            <QuestionField question={question} value={questionnaireAnswers[question.id]} onChange={setQuestionAnswer} />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center' }}>
              {loading ? 'Регистрация...' : 'Зарегистрировать аудируемого'}
            </button>
          </form>
        )}

        {activeTab === 'auditor' && (
          <form onSubmit={handleAuditorRegister}>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h1 style={{ fontSize: 18 }}>Заявка на роль аудитора</h1>
              <p>После отправки заявки администратор проверит данные и одобрит доступ аудитора.</p>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">ФИО</label><input className="form-control" value={auditorForm.full_name} onChange={e => setAuditorForm(p => ({ ...p, full_name: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label">Телефон</label><input className="form-control" value={auditorForm.phone} onChange={e => setAuditorForm(p => ({ ...p, phone: e.target.value }))} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Логин</label><input className="form-control" value={auditorForm.username} onChange={e => setAuditorForm(p => ({ ...p, username: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label required">Пароль</label><input className="form-control" type="password" value={auditorForm.password} onChange={e => setAuditorForm(p => ({ ...p, password: e.target.value }))} required /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Email</label><input className="form-control" type="email" value={auditorForm.email} onChange={e => setAuditorForm(p => ({ ...p, email: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label">Компания / ИП</label><input className="form-control" value={auditorForm.company_name} onChange={e => setAuditorForm(p => ({ ...p, company_name: e.target.value }))} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Текущая должность</label><input className="form-control" value={auditorForm.job_title} onChange={e => setAuditorForm(p => ({ ...p, job_title: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label">Опыт, лет</label><input className="form-control" type="number" min="0" value={auditorForm.experience_years} onChange={e => setAuditorForm(p => ({ ...p, experience_years: e.target.value }))} /></div>
            </div>
            <div className="form-group"><label className="form-label">Специализация</label><input className="form-control" value={auditorForm.specialization} onChange={e => setAuditorForm(p => ({ ...p, specialization: e.target.value }))} placeholder="API 580/581, RBI, NDT, FFS..." /></div>
            <div className="form-group"><label className="form-label">Сертификаты и допуски</label><textarea className="form-control" rows={3} value={auditorForm.certifications} onChange={e => setAuditorForm(p => ({ ...p, certifications: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Кратко о себе</label><textarea className="form-control" rows={4} value={auditorForm.about} onChange={e => setAuditorForm(p => ({ ...p, about: e.target.value }))} /></div>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center' }}>
              {loading ? 'Отправка...' : 'Отправить заявку аудитора'}
            </button>
          </form>
        )}

        {activeTab === 'analyst' && (
          <form onSubmit={handleAnalystRegister}>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h1 style={{ fontSize: 18 }}>Заявка на роль аналитика</h1>
              <p>После отправки заявки администратор проверит данные и одобрит доступ аналитика к модулю аналитики.</p>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">ФИО</label><input className="form-control" value={analystForm.full_name} onChange={e => setAnalystForm(p => ({ ...p, full_name: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label">Телефон</label><input className="form-control" value={analystForm.phone} onChange={e => setAnalystForm(p => ({ ...p, phone: e.target.value }))} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Логин</label><input className="form-control" value={analystForm.username} onChange={e => setAnalystForm(p => ({ ...p, username: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label required">Пароль</label><input className="form-control" type="password" value={analystForm.password} onChange={e => setAnalystForm(p => ({ ...p, password: e.target.value }))} required /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label required">Email</label><input className="form-control" type="email" value={analystForm.email} onChange={e => setAnalystForm(p => ({ ...p, email: e.target.value }))} required /></div>
              <div className="form-group"><label className="form-label">Отдел / Департамент</label><input className="form-control" value={analystForm.department} onChange={e => setAnalystForm(p => ({ ...p, department: e.target.value }))} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Текущая должность</label><input className="form-control" value={analystForm.job_title} onChange={e => setAnalystForm(p => ({ ...p, job_title: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label">Опыт, лет</label><input className="form-control" type="number" min="0" value={analystForm.experience_years} onChange={e => setAnalystForm(p => ({ ...p, experience_years: e.target.value }))} /></div>
            </div>
            <div className="form-group"><label className="form-label">Специализация</label><input className="form-control" value={analystForm.specialization} onChange={e => setAnalystForm(p => ({ ...p, specialization: e.target.value }))} placeholder="Бизнес-аналитика, системный анализ, data analysis..." /></div>
            <div className="form-group"><label className="form-label">Навыки и технологии</label><textarea className="form-control" rows={3} value={analystForm.skills} onChange={e => setAnalystForm(p => ({ ...p, skills: e.target.value }))} placeholder="SQL, Python, Power BI, Excel, UML..." /></div>
            <div className="form-group"><label className="form-label">Кратко о себе</label><textarea className="form-control" rows={4} value={analystForm.about} onChange={e => setAnalystForm(p => ({ ...p, about: e.target.value }))} /></div>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center' }}>
              {loading ? 'Отправка...' : 'Отправить заявку аналитика'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
