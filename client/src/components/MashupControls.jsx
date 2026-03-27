import styles from './MashupControls.module.css';

function getTrackName(track) {
  return track?.filename ?? track?.name ?? track?.title ?? 'Unknown Track';
}

export default function MashupControls({
  selectedTracks,
  mashupState,
  statusText,
  mashupError,
  onGenerate,
  onRetry,
}) {
  const trackA = selectedTracks[0] ?? null;
  const trackB = selectedTracks[1] ?? null;
  const canGenerate = selectedTracks.length === 2 && mashupState === 'idle';

  return (
    <section className={styles.section}>
      <div className={styles.sectionTitle}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon
            points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Mashup Controls
      </div>

      {/* Track selection summary */}
      <div className={styles.trackSummary}>
        <div
          className={[styles.trackSlot, trackA ? styles.filled : '', trackA ? styles.filledA : '']
            .filter(Boolean)
            .join(' ')}
        >
          <div className={styles.trackSlotLabel}>Track A</div>
          <div className={styles.trackSlotName}>
            {trackA ? getTrackName(trackA) : 'Not selected'}
          </div>
        </div>

        <div className={styles.connector} aria-hidden="true">+</div>

        <div
          className={[styles.trackSlot, trackB ? styles.filled : '', trackB ? styles.filledB : '']
            .filter(Boolean)
            .join(' ')}
        >
          <div className={styles.trackSlotLabel}>Track B</div>
          <div className={styles.trackSlotName}>
            {trackB ? getTrackName(trackB) : 'Not selected'}
          </div>
        </div>
      </div>

      {/* Idle state: show generate button */}
      {mashupState === 'idle' && (
        <>
          <button
            className={styles.generateBtn}
            onClick={onGenerate}
            disabled={!canGenerate}
            aria-label={
              canGenerate
                ? 'Generate mashup from selected tracks'
                : 'Select two tracks to generate a mashup'
            }
          >
            <span className={styles.btnInner}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <polygon
                  points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"
                  stroke="white"
                  fill="white"
                  strokeWidth="1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Generate Mashup
            </span>
          </button>
          {!canGenerate && (
            <p className={styles.btnHint}>
              {selectedTracks.length === 0
                ? 'Select two tracks from the library'
                : selectedTracks.length === 1
                ? 'Select one more track'
                : ''}
            </p>
          )}
        </>
      )}

      {/* Generating state: spinner + status */}
      {mashupState === 'generating' && (
        <div className={styles.generatingState} role="status" aria-live="polite">
          <div className={styles.spinner} aria-hidden="true">
            <div className={styles.spinnerRing} />
            <div className={[styles.spinnerRing, styles.spinnerRingOuter].join(' ')} />
          </div>
          <div className={styles.generatingTitle}>Generating Mashup</div>
          {statusText && (
            <div className={styles.generatingStatus}>{statusText}</div>
          )}
        </div>
      )}

      {/* Error state */}
      {mashupState === 'error' && (
        <div className={styles.errorState} role="alert">
          <div className={styles.errorIcon} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
              <line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>
          <div className={styles.errorTitle}>Mashup Failed</div>
          {mashupError && (
            <div className={styles.errorMessage}>{mashupError}</div>
          )}
          <button className={styles.retryBtn} onClick={onRetry}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <polyline points="1 4 1 10 7 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M3.51 15a9 9 0 1 0 .49-3.69" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Try Again
          </button>
        </div>
      )}

      {/* Complete state: brief confirmation (player renders separately below) */}
      {mashupState === 'complete' && (
        <div className={styles.generatingState} role="status">
          <div style={{ color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9375rem', fontWeight: 600 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Mashup Ready
          </div>
          <button className={styles.retryBtn} onClick={onRetry} aria-label="Create another mashup">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            New Mashup
          </button>
        </div>
      )}
    </section>
  );
}
