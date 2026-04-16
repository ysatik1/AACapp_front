import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { getFileKind } from '../../utils/fileMeta';

export default function AttachmentPreviewModal({ file, onClose }) {
  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  if (!file) return null;
  const url = file.url || `/uploads/${file.filename}`;
  const type = (file.file_type || file.detected_mime_type || '').toLowerCase();
  const kind = getFileKind(file);
  const isImage = type.startsWith('image/');
  const isPdf = type.includes('pdf');
  const isText = type.startsWith('text/') || type.includes('json') || type.includes('xml');

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: 24 }} onClick={onClose}>
      <div className="card" style={{ width: 'min(1100px, 96vw)', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
        <div className="card-header" style={{ justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div className="card-title" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{file.original_name}</div>
            <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>{kind}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <a className="btn btn-outline btn-sm" href={url} target="_blank" rel="noreferrer" download={file.original_name}>Скачать</a>
            <button className="btn btn-outline btn-sm" onClick={onClose}><X size={14} /> Закрыть</button>
          </div>
        </div>
        <div className="card-body" style={{ overflow: 'auto', minHeight: 320 }}>
          {isImage && <img src={url} alt={file.original_name} style={{ width: '100%', maxHeight: '72vh', objectFit: 'contain', background: '#f8fafc', borderRadius: 10 }} />}
          {isPdf && <iframe title={file.original_name} src={url} style={{ width: '100%', height: '72vh', border: '1px solid #e5e7eb', borderRadius: 10, background: '#fff' }} />}
          {isText && <iframe title={file.original_name} src={url} style={{ width: '100%', height: '72vh', border: '1px solid #e5e7eb', borderRadius: 10, background: '#fff' }} />}
          {!isImage && !isPdf && !isText && (
            <div className="empty-state">
              <h3>Предпросмотр для этого типа файла недоступен</h3>
              <p>Можно скачать вложение или открыть его в новой вкладке системным средством браузера.</p>
              <div style={{ marginTop: 12 }}>
                <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer">Открыть файл</a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
