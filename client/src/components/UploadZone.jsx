import { useState, useRef, useCallback } from 'react';
import styles from './UploadZone.module.css';

const ACCEPTED_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/wave', 'audio/x-wav'];
const ACCEPTED_EXTENSIONS = ['.mp3', '.wav'];

function isAcceptedFile(file) {
  if (ACCEPTED_TYPES.includes(file.type)) return true;
  const name = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export default function UploadZone({ onUpload, progress, error }) {
  const [dragging, setDragging] = useState(false);
  const [formatError, setFormatError] = useState(null);
  const [lastUploadedName, setLastUploadedName] = useState(null);
  const inputRef = useRef(null);
  const dragCounterRef = useRef(0);

  const handleFile = useCallback(
    (file) => {
      setFormatError(null);
      setLastUploadedName(null);

      if (!isAcceptedFile(file)) {
        setFormatError(`"${file.name}" is not supported. Please upload an MP3 or WAV file.`);
        return;
      }

      setLastUploadedName(file.name);
      onUpload(file);
    },
    [onUpload]
  );

  // Drag events — use counter to handle child element re-entry
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    setDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current === 0) setDragging(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setDragging(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) handleFile(files[0]);
  };

  const handleInputChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      handleFile(files[0]);
      // Reset input so same file can be re-selected
      e.target.value = '';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  const isUploading = progress !== null && progress < 100;
  const uploadComplete = progress === 100;

  const displayError = formatError || error;

  return (
    <section className={styles.section}>
      <div className={styles.sectionTitle}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="17 8 12 3 7 8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="12"
            y1="3"
            x2="12"
            y2="15"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        Upload Track
      </div>

      <div
        className={[
          styles.dropzone,
          dragging ? styles.dragging : '',
          isUploading ? styles.uploading : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => !isUploading && inputRef.current?.click()}
        onKeyDown={handleKeyDown}
        tabIndex={isUploading ? -1 : 0}
        role="button"
        aria-label="Upload audio file — click or drag and drop"
      >
        <input
          ref={inputRef}
          type="file"
          accept=".mp3,.wav,audio/mpeg,audio/wav"
          className={styles.fileInput}
          onChange={handleInputChange}
          tabIndex={-1}
          aria-hidden="true"
          disabled={isUploading}
        />

        <div className={styles.dropzoneIcon} aria-hidden="true">
          {isUploading ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="32"
                strokeDashoffset="8"
                style={{ animation: 'spin 1s linear infinite', transformOrigin: 'center' }}
              />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points="17 8 12 3 7 8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line
                x1="12"
                y1="3"
                x2="12"
                y2="15"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>

        <div className={styles.dropzoneHeading}>
          {dragging ? 'Drop to upload' : isUploading ? 'Uploading...' : 'Drag & drop or click to upload'}
        </div>
        <div className={styles.dropzoneHint}>
          {isUploading ? `${progress}% complete` : 'Select an audio file from your computer'}
        </div>

        {!isUploading && (
          <div className={styles.dropzoneFormats}>
            <span className={styles.formatBadge}>MP3</span>
            <span className={styles.formatBadge}>WAV</span>
          </div>
        )}
      </div>

      {/* Progress bar */}
      {isUploading && (
        <div className={styles.progressWrapper} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className={styles.progressHeader}>
            <span className={styles.progressLabel}>Uploading {lastUploadedName}</span>
            <span className={styles.progressPercent}>{progress}%</span>
          </div>
          <div className={styles.progressTrack}>
            <div className={styles.progressFill} style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {/* Success state */}
      {uploadComplete && lastUploadedName && !displayError && (
        <div className={styles.successMsg} role="status">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Uploaded: {lastUploadedName}
        </div>
      )}

      {/* Error */}
      {displayError && (
        <div className={styles.errorMsg} role="alert">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
            <line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {displayError}
        </div>
      )}
    </section>
  );
}
