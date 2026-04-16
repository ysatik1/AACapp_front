import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ArrowLeft, Calendar, CheckCircle2, Clock, Edit, FileText, 
  MessageSquare, Plus, Upload, User, AlertTriangle, Trash2 
} from 'lucide-react';
import PageIntro from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { formatDate } from '../utils/formatters';
import api from '../api.index';

function TaskStatusBadge({ status }) {
  const statusLabels = {
    'new': 'Новая',
    'in_progress': 'В работе',
    'clarification_needed': 'Требует уточнения',
    'approved': 'Согласовано',
    'in_development': 'В разработке',
    'completed': 'Завершено',
    'cancelled': 'Отменено'
  };

  const statusVariants = {
    'new': 'neutral',
    'in_progress': 'info',
    'clarification_needed': 'warning',
    'approved': 'success',
    'in_development': 'info',
    'completed': 'success',
    'cancelled': 'danger'
  };

  return (
    <Badge variant={statusVariants[status] || 'neutral'}>
      {statusLabels[status] || status}
    </Badge>
  );
}

export default function AnalyticsTaskDetailPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [task, setTask] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [files, setFiles] = useState([]);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [isClarificationRequest, setIsClarificationRequest] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState({});

  useEffect(() => {
    loadTask();
    loadSubmissions();
    loadFiles();
    loadComments();
  }, [taskId]);

  const loadTask = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/analytics/tasks/${taskId}`);
      setTask(response.data);
      setEditData({
        title: response.data.title,
        description: response.data.description,
        status: response.data.status,
        priority: response.data.priority,
        deadline: response.data.deadline ? response.data.deadline.split('T')[0] : '',
        completion_percentage: response.data.completion_percentage || 0
      });
    } catch (error) {
      console.error('Ошибка загрузки задачи:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSubmissions = async () => {
    try {
      const response = await api.get(`/analytics/tasks/${taskId}/submissions`);
      setSubmissions(response.data.submissions || []);
    } catch (error) {
      console.error('Ошибка загрузки форм:', error);
    }
  };

  const loadFiles = async () => {
    try {
      const response = await api.get(`/analytics/tasks/${taskId}/files`);
      setFiles(response.data.files || []);
    } catch (error) {
      console.error('Ошибка загрузки файлов:', error);
    }
  };

  const loadComments = async () => {
    try {
      const response = await api.get(`/analytics/tasks/${taskId}/comments`);
      setComments(response.data.comments || []);
    } catch (error) {
      console.error('Ошибка загрузки комментариев:', error);
    }
  };

  const handleUpdateTask = async () => {
    try {
      const formData = new FormData();
      Object.keys(editData).forEach(key => {
        if (editData[key] !== null && editData[key] !== undefined) {
          formData.append(key, editData[key]);
        }
      });

      await api.put(`/analytics/tasks/${taskId}`, formData);
      await loadTask();
      setEditMode(false);
      alert('Задача обновлена');
    } catch (error) {
      console.error('Ошибка обновления задачи:', error);
      alert('Ошибка обновления задачи');
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;

    try {
      const formData = new FormData();
      formData.append('text', newComment);
      formData.append('is_clarification_request', isClarificationRequest);

      await api.post(`/analytics/tasks/${taskId}/comments`, formData);
      setNewComment('');
      setIsClarificationRequest(false);
      await loadComments();
      await loadTask();
    } catch (error) {
      console.error('Ошибка добавления комментария:', error);
      alert('Ошибка добавления комментария');
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Проверка размера (50 МБ)
    if (file.size > 50 * 1024 * 1024) {
      alert('Файл превышает максимальный размер 50 МБ');
      return;
    }

    try {
      setUploadingFile(true);
      const formData = new FormData();
      formData.append('file', file);
      formData.append('comment', '');

      await api.post(`/analytics/tasks/${taskId}/files`, formData);
      await loadFiles();
      alert('Файл загружен');
    } catch (error) {
      console.error('Ошибка загрузки файла:', error);
      alert('Ошибка загрузки файла');
    } finally {
      setUploadingFile(false);
    }
  };

  if (loading) {
    return (
      <div className="workspace-container">
        <div className="workspace-loading">Загрузка...</div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="workspace-container">
        <div className="workspace-empty-state">
          <div className="workspace-empty-state-title">Задача не найдена</div>
          <Link className="btn btn-outline" to="/analytics/tasks">
            <ArrowLeft size={18} />
            Вернуться к списку
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-container">
      <div className="workspace-breadcrumb">
        <Link to="/analytics/tasks">Аналитические задачи</Link>
        <span>/</span>
        <span>{task.title}</span>
      </div>

      <PageIntro
        title={editMode ? 'Редактирование задачи' : task.title}
        description={!editMode && task.description}
      >
        <div className="workspace-actions">
          {editMode ? (
            <>
              <button className="btn btn-primary" onClick={handleUpdateTask}>
                <CheckCircle2 size={18} />
                Сохранить
              </button>
              <button className="btn btn-outline" onClick={() => setEditMode(false)}>
                Отмена
              </button>
            </>
          ) : (
            <>
              <button className="btn btn-outline" onClick={() => setEditMode(true)}>
                <Edit size={18} />
                Редактировать
              </button>
              <button className="btn btn-outline" onClick={() => navigate('/analytics/tasks')}>
                <ArrowLeft size={18} />
                Назад
              </button>
            </>
          )}
        </div>
      </PageIntro>

      <div className="workspace-grid workspace-grid-3-1">
        <div className="workspace-main-content">
          {/* Редактирование задачи */}
          {editMode ? (
            <div className="workspace-section">
              <div className="workspace-form">
                <div className="workspace-form-group">
                  <label>Название задачи</label>
                  <input
                    type="text"
                    className="workspace-input"
                    value={editData.title || ''}
                    onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                  />
                </div>

                <div className="workspace-form-group">
                  <label>Описание</label>
                  <textarea
                    className="workspace-textarea"
                    rows={4}
                    value={editData.description || ''}
                    onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                  />
                </div>

                <div className="workspace-form-row">
                  <div className="workspace-form-group">
                    <label>Статус</label>
                    <select
                      className="workspace-select"
                      value={editData.status || ''}
                      onChange={(e) => setEditData({ ...editData, status: e.target.value })}
                    >
                      <option value="new">Новая</option>
                      <option value="in_progress">В работе</option>
                      <option value="clarification_needed">Требует уточнения</option>
                      <option value="approved">Согласовано</option>
                      <option value="in_development">В разработке</option>
                      <option value="completed">Завершено</option>
                      <option value="cancelled">Отменено</option>
                    </select>
                  </div>

                  <div className="workspace-form-group">
                    <label>Приоритет</label>
                    <select
                      className="workspace-select"
                      value={editData.priority || ''}
                      onChange={(e) => setEditData({ ...editData, priority: e.target.value })}
                    >
                      <option value="low">Низкий</option>
                      <option value="normal">Обычный</option>
                      <option value="high">Высокий</option>
                      <option value="critical">Критический</option>
                    </select>
                  </div>
                </div>

                <div className="workspace-form-row">
                  <div className="workspace-form-group">
                    <label>Дедлайн</label>
                    <input
                      type="date"
                      className="workspace-input"
                      value={editData.deadline || ''}
                      onChange={(e) => setEditData({ ...editData, deadline: e.target.value })}
                    />
                  </div>

                  <div className="workspace-form-group">
                    <label>Процент выполнения</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      className="workspace-input"
                      value={editData.completion_percentage || 0}
                      onChange={(e) => setEditData({ ...editData, completion_percentage: parseInt(e.target.value) })}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Формы-опросники */}
              <div className="workspace-section">
                <div className="workspace-section-header">
                  <h3 className="workspace-section-title">
                    <FileText size={20} />
                    Заполненные формы ({task.submissions_count || 0})
                  </h3>
                  <button className="btn btn-outline btn-sm">
                    <Plus size={16} />
                    Добавить форму
                  </button>
                </div>
                {submissions.length === 0 ? (
                  <div className="workspace-empty-state">
                    <div className="workspace-empty-state-text">
                      Формы не заполнены
                    </div>
                  </div>
                ) : (
                  <div className="workspace-list">
                    {submissions.map((submission) => (
                      <div key={submission.id} className="workspace-list-item">
                        <div className="workspace-list-item-content">
                          <div className="workspace-list-item-title">
                            {submission.template_name}
                          </div>
                          <div className="workspace-list-item-meta">
                            Отправил: {submission.submitted_by} •{' '}
                            {formatDate(submission.submitted_at)}
                          </div>
                        </div>
                        <TaskStatusBadge status={submission.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Файлы */}
              <div className="workspace-section">
                <div className="workspace-section-header">
                  <h3 className="workspace-section-title">
                    <Upload size={20} />
                    Файлы ({task.files_count || 0})
                  </h3>
                  <label className="btn btn-outline btn-sm">
                    <Plus size={16} />
                    Загрузить файл
                    <input
                      type="file"
                      style={{ display: 'none' }}
                      onChange={handleFileUpload}
                      disabled={uploadingFile}
                    />
                  </label>
                </div>
                {uploadingFile && (
                  <div className="workspace-loading-inline">Загрузка файла...</div>
                )}
                {files.length === 0 ? (
                  <div className="workspace-empty-state">
                    <div className="workspace-empty-state-text">
                      Файлы не загружены
                    </div>
                  </div>
                ) : (
                  <div className="workspace-list">
                    {files.map((file) => (
                      <div key={file.id} className="workspace-list-item">
                        <div className="workspace-list-item-content">
                          <div className="workspace-list-item-title">
                            {file.file_name}
                          </div>
                          <div className="workspace-list-item-meta">
                            {(file.file_size / 1024 / 1024).toFixed(2)} МБ •{' '}
                            {file.uploaded_by} • {formatDate(file.created_at)}
                          </div>
                          {file.comment && (
                            <div className="workspace-list-item-description">
                              {file.comment}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Комментарии */}
              <div className="workspace-section">
                <div className="workspace-section-header">
                  <h3 className="workspace-section-title">
                    <MessageSquare size={20} />
                    Комментарии ({task.comments_count || 0})
                  </h3>
                </div>

                <div className="workspace-comment-input">
                  <textarea
                    className="workspace-textarea"
                    rows={3}
                    placeholder="Добавить комментарий..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                  />
                  <div className="workspace-comment-actions">
                    <label className="workspace-checkbox">
                      <input
                        type="checkbox"
                        checked={isClarificationRequest}
                        onChange={(e) => setIsClarificationRequest(e.target.checked)}
                      />
                      Запрос на уточнение
                    </label>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={handleAddComment}
                      disabled={!newComment.trim()}
                    >
                      Отправить
                    </button>
                  </div>
                </div>

                {comments.length === 0 ? (
                  <div className="workspace-empty-state">
                    <div className="workspace-empty-state-text">
                      Комментариев нет
                    </div>
                  </div>
                ) : (
                  <div className="workspace-comments-list">
                    {comments.map((comment) => (
                      <div
                        key={comment.id}
                        className={`workspace-comment ${
                          comment.is_clarification_request ? 'workspace-comment-warning' : ''
                        }`}
                      >
                        {comment.is_clarification_request && (
                          <div className="workspace-comment-badge">
                            <AlertTriangle size={14} />
                            Запрос на уточнение
                          </div>
                        )}
                        <div className="workspace-comment-header">
                          <span className="workspace-comment-author">
                            {comment.author}
                          </span>
                          <span className="workspace-comment-date">
                            {formatDate(comment.created_at)}
                          </span>
                        </div>
                        <div className="workspace-comment-text">{comment.text}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Сайдбар с информацией */}
        <div className="workspace-sidebar">
          <div className="workspace-section">
            <h3 className="workspace-section-title">Информация о задаче</h3>
            
            <div className="workspace-info-group">
              <div className="workspace-info-label">
                <User size={16} />
                Заказчик
              </div>
              <div className="workspace-info-value">
                {task.customer?.full_name || '—'}
              </div>
            </div>

            <div className="workspace-info-group">
              <div className="workspace-info-label">
                <User size={16} />
                Аналитик
              </div>
              <div className="workspace-info-value">
                {task.analyst?.full_name || 'Не назначен'}
              </div>
            </div>

            <div className="workspace-info-group">
              <div className="workspace-info-label">
                <Clock size={16} />
                Статус
              </div>
              <div className="workspace-info-value">
                <TaskStatusBadge status={task.status} />
              </div>
            </div>

            <div className="workspace-info-group">
              <div className="workspace-info-label">
                <AlertTriangle size={16} />
                Приоритет
              </div>
              <div className="workspace-info-value">
                {task.priority === 'critical' && '🔴 Критический'}
                {task.priority === 'high' && '🟠 Высокий'}
                {task.priority === 'normal' && '🟡 Обычный'}
                {task.priority === 'low' && '🟢 Низкий'}
              </div>
            </div>

            {task.deadline && (
              <div className="workspace-info-group">
                <div className="workspace-info-label">
                  <Calendar size={16} />
                  Дедлайн
                </div>
                <div className="workspace-info-value">
                  {formatDate(task.deadline)}
                </div>
              </div>
            )}

            <div className="workspace-info-group">
              <div className="workspace-info-label">
                Процент выполнения
              </div>
              <div className="workspace-progress">
                <div className="workspace-progress-bar">
                  <div
                    className="workspace-progress-fill"
                    style={{ width: `${task.completion_percentage || 0}%` }}
                  />
                </div>
                <span className="workspace-progress-label">
                  {task.completion_percentage || 0}%
                </span>
              </div>
            </div>

            <div className="workspace-info-group">
              <div className="workspace-info-label">Создана</div>
              <div className="workspace-info-value">
                {formatDate(task.created_at)}
              </div>
            </div>

            {task.updated_at && (
              <div className="workspace-info-group">
                <div className="workspace-info-label">Обновлена</div>
                <div className="workspace-info-value">
                  {formatDate(task.updated_at)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
