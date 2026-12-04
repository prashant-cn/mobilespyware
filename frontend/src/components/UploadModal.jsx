import React, { useState, useRef } from 'react';
import { X, UploadSimple, Image, Check, WarningCircle } from '@phosphor-icons/react';
import { api } from '../services/api';

export function UploadModal({
  initialFile,
  initialDeviceId = '',
  initialBrand = '',
  initialModel = '',
  onClose,
  onUploaded
}) {
  const [file, setFile] = useState(initialFile || null);
  const [preview, setPreview] = useState(initialFile ? URL.createObjectURL(initialFile) : null);
  const [title, setTitle] = useState(initialFile ? initialFile.name.replace(/\.[^/.]+$/, '') : '');
  const [tags, setTags] = useState('');
  const [deviceId, setDeviceId] = useState(initialDeviceId || '');
  const [brand, setBrand] = useState(initialBrand || '');
  const [model, setModel] = useState(initialModel || '');
  const [packageName, setPackageName] = useState('');
  const [screenShotType, setScreenShotType] = useState('manual');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileSelect = (selectedFile) => {
    if (!selectedFile) return;
    if (!selectedFile.type.startsWith('image/')) {
      setError('Please choose a valid image file (PNG, JPG, WEBP, GIF)');
      return;
    }
    setError(null);
    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
    if (!title) {
      setTitle(selectedFile.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select an image file to upload.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.uploadScreenshot(file, {
        title,
        tags,
        deviceId,
        brand,
        model,
        packageName,
        screenShotType
      });
      if (res.success) {
        onUploaded(res.data);
        onClose();
      } else {
        setError(res.error || 'Upload failed');
      }
    } catch (err) {
      setError(err.message || 'Failed to upload screenshot');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UploadSimple size={18} color="var(--accent)" />
            <h2 className="modal-title">Upload Screenshot</h2>
          </div>
          <button onClick={onClose} className="btn-ghost" style={{ padding: '4px' }}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {error && (
              <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', color: 'var(--danger)', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <WarningCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {!file ? (
              <div
                className={`dropzone ${isDragOver ? 'active' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="dropzone-icon">
                  <Image size={24} />
                </div>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                    Drop screenshot here, or browse
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    PNG, JPG, WEBP, GIF up to 25 MB
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" style={{ pointerEvents: 'none' }}>
                  Select File
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center', padding: '12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                {preview && (
                  <img
                    src={preview}
                    alt="Preview"
                    style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: 'var(--radius-sm)' }}
                  />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {file.name}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    {(file.size / 1024).toFixed(1)} KB • {file.type}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setFile(null); setPreview(null); }}
                  className="btn-ghost"
                  style={{ padding: '6px' }}
                  title="Remove"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => handleFileSelect(e.target.files[0])}
            />

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Title (Optional)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="E.g. Homepage Redesign Review"
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Tags (Comma-separated)
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="E.g. bugs, ui, staging, chrome"
                style={{ width: '100%' }}
              />
            </div>

            {/* Segregation Metadata Section */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Device & App Segregation (Optional)
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Providing a Device ID groups this upload into a device folder in the Devices tab. If left empty, it appears in All Flat.
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Device ID
                  </label>
                  <input
                    type="text"
                    value={deviceId}
                    onChange={(e) => setDeviceId(e.target.value)}
                    placeholder="E.g. pixel-7-pro or emu-5554"
                    style={{ width: '100%' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Package Name
                  </label>
                  <input
                    type="text"
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    placeholder="E.g. com.company.app"
                    style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Brand
                  </label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="E.g. Google, Samsung, Apple"
                    style={{ width: '100%' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Model
                  </label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="E.g. Pixel 7 Pro, Galaxy S24"
                    style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  Screenshot Type (<span style={{ fontFamily: 'var(--font-mono)' }}>screenShotType</span>)
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setScreenShotType('manual')}
                    className={`btn btn-sm ${screenShotType === 'manual' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1, fontSize: '12px', padding: '6px 12px' }}
                  >
                    <span>Manual</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreenShotType('auto')}
                    className={`btn btn-sm ${screenShotType === 'auto' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1, fontSize: '12px', padding: '6px 12px' }}
                  >
                    <span>Auto</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary btn-sm" disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading || !file}>
              <UploadSimple size={16} weight="bold" />
              <span>{loading ? 'Uploading...' : 'Upload Now'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
