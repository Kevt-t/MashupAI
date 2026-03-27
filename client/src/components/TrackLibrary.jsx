import { useState } from 'react';
import styles from './TrackLibrary.module.css';

/**
 * Normalise the id field that the server might send under different key names.
 */
function getTrackId(track) {
  return track.trackId ?? track.id ?? track._id ?? String(Math.random());
}

function getTrackName(track) {
  return track.filename ?? track.name ?? track.title ?? 'Unknown Track';
}

export default function TrackLibrary({
  tracks,
  loading,
  error,
  selectedIds,
  onSelectTrack,
  onRefresh,
}) {
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitle}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9 18V5l12-2v13"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="6" cy="18" r="3" stroke="currentColor" strokeWidth="2" />
            <circle cx="18" cy="16" r="3" stroke="currentColor" strokeWidth="2" />
          </svg>
          Track Library
          {!loading && !error && (
            <span className={styles.trackCount}>{tracks.length}</span>
          )}
        </div>

        <button
          className={[styles.refreshBtn, refreshing ? styles.spinning : ''].filter(Boolean).join(' ')}
          onClick={handleRefresh}
          disabled={refreshing}
          aria-label="Refresh track library"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <polyline
              points="1 4 1 10 7 10"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M3.51 15a9 9 0 1 0 .49-3.69"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Refresh
        </button>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className={styles.skeleton} aria-label="Loading tracks">
          {[1, 2, 3].map((i) => (
            <div key={i} className={styles.skeletonItem} />
          ))}
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className={styles.errorState} role="alert">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
            <line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {error}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && tracks.length === 0 && (
        <div className={styles.emptyState}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9 18V5l12-2v13"
              stroke="var(--color-text-secondary)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="6" cy="18" r="3" stroke="var(--color-text-secondary)" strokeWidth="1.5" />
            <circle cx="18" cy="16" r="3" stroke="var(--color-text-secondary)" strokeWidth="1.5" />
          </svg>
          <div className={styles.emptyStateText}>No tracks yet</div>
          <div className={styles.emptyStateHint}>Upload an MP3 or WAV file to get started</div>
        </div>
      )}

      {/* Track list */}
      {!loading && !error && tracks.length > 0 && (
        <div className={styles.listWrapper}>
          <ul className={styles.list} role="listbox" aria-label="Available tracks" aria-multiselectable="true">
            {tracks.map((track) => {
              const id = getTrackId(track);
              const name = getTrackName(track);
              const selectionIndex = selectedIds.indexOf(id);
              const isSelected = selectionIndex !== -1;
              const isFirst = selectionIndex === 0;
              const isSecond = selectionIndex === 1;

              const cardClasses = [
                styles.trackCard,
                isSelected && !isSecond ? styles.selected : '',
                isSecond ? styles.selectedSecond : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <li key={id} role="option" aria-selected={isSelected}>
                  <button
                    className={cardClasses}
                    onClick={() => onSelectTrack(id)}
                    aria-pressed={isSelected}
                    title={name}
                  >
                    <div className={styles.trackIcon} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M9 18V5l12-2v13"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="6" cy="18" r="3" stroke="currentColor" strokeWidth="2" />
                        <circle cx="18" cy="16" r="3" stroke="currentColor" strokeWidth="2" />
                      </svg>
                    </div>

                    <div className={styles.trackInfo}>
                      <div className={styles.trackName}>{name}</div>
                    </div>

                    {isSelected && (
                      <span className={styles.selectionBadge}>
                        {isFirst && !isSecond ? 'Track A' : 'Track B'}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
