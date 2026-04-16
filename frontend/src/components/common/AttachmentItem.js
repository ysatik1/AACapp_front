import React, { useState } from 'react';
import { formatFileSize, getFileIcon, getFileKind } from '../../utils/fileMeta';
import AttachmentPreviewModal from './AttachmentPreviewModal';

export default function AttachmentItem({ file }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const url = file.url || `/uploads/${file.filename}`;
  const kind = getFileKind(file);
  const canPreview = Boolean(file.is_previewable);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, border: '1px solid #eee', borderRadius: 8, padding: '10px 12px', background: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div style={{ fontSize: 20 }}>{getFileIcon(file)}</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 320 }}>{file.original_name}</div>
            <div style={{ fontSize: 12, color: '#777' }}>{kind} · {formatFileSize(file.file_size)}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          {canPreview && <button className="btn btn-outline btn-sm" onClick={() => setPreviewOpen(true)}>Предпросмотр</button>}
          <a className="btn btn-outline btn-sm" href={url} target="_blank" rel="noreferrer">Открыть</a>
          <a className="btn btn-outline btn-sm" href={url} target="_blank" rel="noreferrer" download={file.original_name}>Скачать</a>
        </div>
      </div>
      {previewOpen && <AttachmentPreviewModal file={file} onClose={() => setPreviewOpen(false)} />}
    </>
  );
}
