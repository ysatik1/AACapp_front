import React, { useState } from 'react';
import { authApi, getApiErrorMessage } from '../api';

export default function SecurityPage() {
  const [changeForm, setChangeForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [resetForm, setResetForm] = useState({ email: '', token: '', new_password: '', confirm_password: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const clearStatus = () => { setMessage(''); setError(''); };

  const submitChange = async (e) => {
    e.preventDefault();
    clearStatus();
    if (changeForm.new_password !== changeForm.confirm_password) {
      setError('Новый пароль и подтверждение не совпадают.');
      return;
    }
    setLoading(true);
    try {
      await authApi.changePassword({
        current_password: changeForm.current_password,
        new_password: changeForm.new_password,
      });
      setMessage('Пароль успешно изменён.');
      setChangeForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    } finally {
      setLoading(false);
    }
  };

  const requestReset = async (e) => {
    e.preventDefault();
    clearStatus();
    setLoading(true);
    try {
      const res = await authApi.requestPasswordReset({ email: resetForm.email });
      const token = res?.data?.reset_token || '';
      setMessage(token ? `Тестовый токен для сброса: ${token}` : 'Если email найден, инструкция по сбросу отправлена или создана. В production токен не возвращается в интерфейс.');
      if (token) setResetForm(prev => ({ ...prev, token: token || prev.token }));
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (e) => {
    e.preventDefault();
    clearStatus();
    if (resetForm.new_password !== resetForm.confirm_password) {
      setError('Новый пароль и подтверждение не совпадают.');
      return;
    }
    setLoading(true);
    try {
      await authApi.confirmPasswordReset({ token: resetForm.token, new_password: resetForm.new_password });
      setMessage('Пароль по токену успешно обновлён.');
      setResetForm(prev => ({ ...prev, token: '', new_password: '', confirm_password: '', email: prev.email }));
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="page-header">
        <h1>Безопасность</h1>
        <p>Смена пароля и безопасный поток сброса пароля. В production токен сброса не показывается в интерфейсе.</p>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-row" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header"><div className="card-title">Сменить пароль</div></div>
          <form className="card-body" onSubmit={submitChange} style={{ display: 'grid', gap: 12 }}>
            <div className="form-group">
              <label className="form-label required">Текущий пароль</label>
              <input className="form-control" type="password" value={changeForm.current_password} onChange={(e) => setChangeForm(prev => ({ ...prev, current_password: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="form-label required">Новый пароль</label>
              <input className="form-control" type="password" minLength={8} value={changeForm.new_password} onChange={(e) => setChangeForm(prev => ({ ...prev, new_password: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="form-label required">Подтверждение</label>
              <input className="form-control" type="password" minLength={8} value={changeForm.confirm_password} onChange={(e) => setChangeForm(prev => ({ ...prev, confirm_password: e.target.value }))} required />
            </div>
            <button className="btn btn-primary" disabled={loading}>{loading ? 'Сохраняю…' : 'Изменить пароль'}</button>
          </form>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Сброс пароля</div></div>
          <div className="card-body" style={{ display: 'grid', gap: 16 }}>
            <form onSubmit={requestReset} style={{ display: 'grid', gap: 12 }}>
              <div className="form-group">
                <label className="form-label required">Email пользователя</label>
                <input className="form-control" type="email" value={resetForm.email} onChange={(e) => setResetForm(prev => ({ ...prev, email: e.target.value }))} required />
              </div>
              <button className="btn btn-outline" disabled={loading}>{loading ? 'Отправляю…' : 'Запросить токен сброса'}</button>
            </form>

            <form onSubmit={confirmReset} style={{ display: 'grid', gap: 12, borderTop: '1px solid #eee', paddingTop: 16 }}>
              <div className="form-group">
                <label className="form-label required">Токен сброса</label>
                <input className="form-control" value={resetForm.token} onChange={(e) => setResetForm(prev => ({ ...prev, token: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label required">Новый пароль</label>
                <input className="form-control" type="password" minLength={8} value={resetForm.new_password} onChange={(e) => setResetForm(prev => ({ ...prev, new_password: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label required">Подтверждение</label>
                <input className="form-control" type="password" minLength={8} value={resetForm.confirm_password} onChange={(e) => setResetForm(prev => ({ ...prev, confirm_password: e.target.value }))} required />
              </div>
              <button className="btn btn-primary" disabled={loading}>{loading ? 'Подтверждаю…' : 'Подтвердить сброс'}</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
