import React, { useRef } from 'react';
import AttachmentItem from '../common/AttachmentItem';

const QUESTION_TYPES = {
  text: 'Текст',
  yesno: 'Да/Нет',
  number: 'Число',
  select: 'Список',
  photo: 'Файл / фото',
  signature: 'Подпись',
};

const SCOPE_LABELS = {
  auditor: 'Для аудитора',
  customer: 'Для аудируемого',
  both: 'Оба',
};

const ACCEPTED_FILES = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.svg,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.ods,.ppt,.pptx,.zip,.rar,.7z';

export default function ChecklistSection({
  section,
  answers,
  onAnswerChange,
  canEdit,
  currentUserRole,
  onFileUpload,
  auditFiles = [],
  onChangeQuestionScope,
  canChangeScope,
  uploadProgress = {},
  // FIX: new prop — Set of frontend_keys for required-but-unanswered questions to highlight
  missingRequiredKeys = new Set(),
}) {
  const fileRefs = useRef({});
  const getQuestionFiles = (frontendKey) => auditFiles.filter(f => f.frontend_key === frontendKey);

  const renderUploadBox = (key, q, userCanAnswer, label) => {
    const progress = uploadProgress[key] || 0;
    return (
      <div style={{ marginTop: 10 }}>
        <input ref={el => { fileRefs.current[key] = el; }} type="file" accept={ACCEPTED_FILES} style={{ display: 'none' }} onChange={e => {
          const file = e.target.files?.[0];
          if (file && onFileUpload) onFileUpload(q, file);
          e.target.value = '';
        }} />
        <div style={{ border: '2px dashed #C0392B', borderRadius: '6px', padding: '12px 16px', textAlign: 'center', color: '#C0392B', fontSize: '13px', cursor: userCanAnswer ? 'pointer' : 'default', background: '#fefefe' }} onClick={() => userCanAnswer && fileRefs.current[key]?.click()}>
          📎 {userCanAnswer ? label : 'Вопрос не адресован вам'}
        </div>
        {progress > 0 && progress < 100 && (
          <div style={{ marginTop: 8 }}>
            <div style={{ height: 8, background: '#f1f1f1', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${progress}%`, height: '100%', background: '#C0392B', transition: 'width .15s linear' }} />
            </div>
            <div style={{ fontSize: 12, color: '#777', marginTop: 4 }}>Загрузка: {progress}%</div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="card" style={{ marginBottom: '12px' }}>
      <div className="card-header">
        <div className="card-title">{section.title}</div>
        <span style={{ fontSize: '12px', color: '#888' }}>{section.questions.length} вопросов</span>
      </div>
      <div className="card-body" style={{ padding: '0' }}>
        {section.questions.map((q, i) => {
          const key = q.frontend_key || (q.extra_question_id ? `extra-${q.extra_question_id}` : `q-${q.question_id || q.id}`);
          const ans = answers[key] || {};
          const questionFiles = getQuestionFiles(key);
          const scope = q.effective_answer_scope || q.answer_scope || 'auditor';
          const userCanAnswer = currentUserRole === 'customer' ? ['customer', 'both'].includes(scope) : canEdit;
          const changePayloadId = q.question_id || q.id;
          const canUploadAttachment = q.question_type === 'photo' || q.allow_photo;

          // FIX: highlight this question row if it's in the missing required keys set
          const isMissingRequired = missingRequiredKeys.has(key);

          return (
            <div
              key={key}
              style={{
                padding: '14px 20px',
                borderBottom: i < section.questions.length - 1 ? '1px solid #f0f0f0' : 'none',
                // Highlight: red left border + soft red background for unanswered required questions
                borderLeft: isMissingRequired ? '3px solid #dc2626' : '3px solid transparent',
                background: isMissingRequired ? '#fff8f8' : 'transparent',
                transition: 'background 0.2s, border-color 0.2s',
              }}
            >
              <div className="checklist-label">
                {i + 1}. {q.text}
                {q.required && (
                  <span
                    title={isMissingRequired ? 'Обязательный — не заполнен' : 'Обязательный вопрос'}
                    style={{
                      color: isMissingRequired ? '#dc2626' : '#C0392B',
                      marginLeft: '4px',
                      fontWeight: isMissingRequired ? '700' : '400',
                    }}
                  >*</span>
                )}
                {isMissingRequired && (
                  <span style={{
                    marginLeft: '8px',
                    fontSize: '10px',
                    fontWeight: '700',
                    color: '#dc2626',
                    background: '#fee2e2',
                    padding: '1px 6px',
                    borderRadius: '4px',
                  }}>
                    Не заполнен
                  </span>
                )}
                <span style={{ marginLeft: '8px', fontSize: '10px', color: '#aaa', fontWeight: '400' }}>[{QUESTION_TYPES[q.question_type] || q.question_type}]</span>
                {q.allow_comment && <span style={{ marginLeft: '6px', fontSize: '10px', color: '#555' }}>[+ пояснение]</span>}
                {q.allow_photo && q.question_type !== 'photo' && <span style={{ marginLeft: '6px', fontSize: '10px', color: '#555' }}>[+ файл]</span>}
                {q.is_extra && <span style={{ marginLeft: '8px', fontSize: '10px', color: '#C0392B', fontWeight: '600' }}>[добавлен в аудите]</span>}
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: '10px' }}>
                <span className={`badge ${scope === 'customer' ? 'badge-green' : scope === 'both' ? 'badge-blue' : 'badge-gray'}`}>{SCOPE_LABELS[scope]}</span>
                {ans.answered_by && <span className="badge badge-orange">Ответил: {ans.answered_by === 'customer' ? 'аудируемый' : 'аудитор'}</span>}
                {canChangeScope && !q.is_extra && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className={`btn btn-sm ${scope === 'auditor' ? 'btn-primary' : 'btn-outline'}`} onClick={() => onChangeQuestionScope(changePayloadId, 'auditor')}>Аудитор</button>
                    <button className={`btn btn-sm ${scope === 'customer' ? 'btn-primary' : 'btn-outline'}`} onClick={() => onChangeQuestionScope(changePayloadId, 'customer')}>Аудируемый</button>
                    <button className={`btn btn-sm ${scope === 'both' ? 'btn-primary' : 'btn-outline'}`} onClick={() => onChangeQuestionScope(changePayloadId, 'both')}>Оба</button>
                  </div>
                )}
              </div>

              {q.question_type === 'yesno' && (
                <div className="yesno-btns">
                  <button className={`yesno-btn yes${ans.value_bool === true ? ' active' : ''}`} onClick={() => userCanAnswer && onAnswerChange(q, 'value_bool', true)} disabled={!userCanAnswer}>✓ Да</button>
                  <button className={`yesno-btn no${ans.value_bool === false ? ' active' : ''}`} onClick={() => userCanAnswer && onAnswerChange(q, 'value_bool', false)} disabled={!userCanAnswer}>✗ Нет</button>
                </div>
              )}

              {q.question_type === 'text' && (
                <textarea
                  className={`form-control${isMissingRequired ? ' input-missing-required' : ''}`}
                  placeholder={userCanAnswer ? 'Введите ответ...' : 'Вопрос не адресован вам'}
                  value={ans.value_text || ''}
                  onChange={e => userCanAnswer && onAnswerChange(q, 'value_text', e.target.value)}
                  disabled={!userCanAnswer}
                  rows={2}
                />
              )}
              {q.question_type === 'number' && (
                <input
                  type="number"
                  className={`form-control${isMissingRequired ? ' input-missing-required' : ''}`}
                  placeholder="0"
                  value={ans.value_number ?? ''}
                  onChange={e => userCanAnswer && onAnswerChange(q, 'value_number', e.target.value)}
                  disabled={!userCanAnswer}
                  style={{ maxWidth: '200px' }}
                />
              )}
              {q.question_type === 'select' && (
                <select
                  className={`form-control${isMissingRequired ? ' input-missing-required' : ''}`}
                  value={ans.value_text || ''}
                  onChange={e => userCanAnswer && onAnswerChange(q, 'value_text', e.target.value)}
                  disabled={!userCanAnswer}
                  style={{ maxWidth: '300px' }}
                >
                  <option value="">Выберите вариант...</option>
                  {(q.options || []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              )}
              {q.question_type === 'photo' && renderUploadBox(key, q, userCanAnswer, 'Загрузить файл / фото')}
              {q.allow_comment && q.question_type !== 'text' && (
                <div style={{ marginTop: 10 }}>
                  <textarea className="form-control" placeholder={userCanAnswer ? 'Пояснение / комментарий...' : 'Вопрос не адресован вам'} value={ans.comment_text || ''} onChange={e => userCanAnswer && onAnswerChange(q, 'comment_text', e.target.value)} disabled={!userCanAnswer} rows={2} />
                </div>
              )}
              {canUploadAttachment && q.question_type !== 'photo' && renderUploadBox(`${key}-attachment`, q, userCanAnswer, 'Приложить файл')}
              {q.question_type === 'signature' && (
                <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                  <input className={`form-control${isMissingRequired ? ' input-missing-required' : ''}`} placeholder={userCanAnswer ? 'Введите ФИО подписанта или короткую подпись' : 'Подпись недоступна'} value={ans.value_text || ''} onChange={e => userCanAnswer && onAnswerChange(q, 'value_text', e.target.value)} disabled={!userCanAnswer} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: '6px', color: '#666', fontSize: '13px', background: '#fafafa' }}>
                    <span>✍️ {ans.value_text ? `Подписано: ${ans.value_text}` : 'Подпись не указана'}</span>
                    {userCanAnswer && <button type='button' className='btn btn-outline btn-sm' onClick={() => onAnswerChange(q, 'value_text', `${currentUserRole === 'customer' ? 'Представитель аудируемого' : 'Аудитор'} · ${new Date().toLocaleDateString('ru-RU')}`)}>Подписать</button>}
                  </div>
                </div>
              )}
              {questionFiles.length > 0 && <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>{questionFiles.map(f => <AttachmentItem key={f.id} file={f} />)}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
