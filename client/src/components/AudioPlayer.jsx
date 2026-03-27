import { useEffect, useRef, useState, useCallback } from 'react';
import styles from './AudioPlayer.module.css';
import { getMashupAudioUrl, getMashupDownloadUrl } from '../services/api.js';

/**
 * Format seconds as mm:ss
 */
function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Generate a decorative waveform pattern (deterministic, seeded by jobId)
 */
function generateWaveformHeights(count, seed) {
  const heights = [];
  let state = seed.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  for (let i = 0; i < count; i++) {
    state = (state * 1664525 + 1013904223) & 0xffffffff;
    const norm = Math.abs(state) / 0xffffffff;
    // Bias towards middle heights for a natural waveform look
    heights.push(0.2 + norm * 0.8);
  }
  return heights;
}

const BAR_COUNT = 60;

export default function AudioPlayer({ jobId }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [canPlay, setCanPlay] = useState(false);

  const audioUrl = getMashupAudioUrl(jobId);
  const downloadUrl = getMashupDownloadUrl(jobId);
  const waveformHeights = generateWaveformHeights(BAR_COUNT, jobId);

  // Reset state when jobId changes
  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoadError(null);
    setCanPlay(false);
  }, [jobId]);

  // Wire up audio element events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onDurationChange = () => {
      if (isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onEnded = () => setPlaying(false);
    const onCanPlay = () => setCanPlay(true);
    const onError = () => {
      setLoadError('Unable to load audio. The file may still be processing.');
      setCanPlay(false);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('error', onError);
    };
  }, [jobId]);

  // Sync volume/mute to audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  const handlePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play().catch((err) => {
        setLoadError(`Playback error: ${err.message}`);
      });
      setPlaying(true);
    }
  }, [playing]);

  const handleSeek = useCallback((e) => {
    const audio = audioRef.current;
    if (!audio) return;
    const newTime = Number(e.target.value);
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  }, []);

  const handleVolumeChange = useCallback((e) => {
    const val = Number(e.target.value);
    setVolume(val);
    if (val === 0) setMuted(true);
    else setMuted(false);
  }, []);

  const handleMuteToggle = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const progress = duration > 0 ? currentTime / duration : 0;
  const activeBarCount = Math.round(progress * BAR_COUNT);

  const VolumeIcon = () => {
    if (muted || volume === 0) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="23" y1="9" x2="17" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="17" y1="9" x2="23" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    if (volume < 0.5) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  };

  return (
    <section className={styles.section}>
      {/* Hidden native audio element */}
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        crossOrigin="use-credentials"
      />

      <div className={styles.sectionTitle}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
          <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
        </svg>
        Playback
      </div>

      {/* Error */}
      {loadError && (
        <div className={styles.errorMsg} role="alert">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
            <line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {loadError}
        </div>
      )}

      {/* Loading */}
      {!canPlay && !loadError && (
        <div className={styles.loadingState} role="status">
          <div className={styles.loadingSpinner} aria-hidden="true" />
          Preparing audio...
        </div>
      )}

      {/* Player UI */}
      {canPlay && !loadError && (
        <>
          {/* Decorative waveform */}
          <div className={styles.waveformBar} aria-hidden="true">
            {waveformHeights.map((h, i) => (
              <div
                key={i}
                className={[styles['waveformBar__bar'], i < activeBarCount ? styles.active : '']
                  .filter(Boolean)
                  .join(' ')}
                style={{ height: `${Math.round(h * 100)}%` }}
              />
            ))}
          </div>

          {/* Seek bar */}
          <div className={styles.seekRow}>
            <span className={styles.timeLabel} aria-label={`Current time: ${formatTime(currentTime)}`}>
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              className={styles.seekTrack}
              min={0}
              max={duration || 0}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={duration}
              aria-valuenow={currentTime}
              aria-valuetext={formatTime(currentTime)}
            />
            <span className={`${styles.timeLabel} ${styles.right}`} aria-label={`Total duration: ${formatTime(duration)}`}>
              {formatTime(duration)}
            </span>
          </div>

          {/* Controls */}
          <div className={styles.controlsRow}>
            <button
              className={styles.playBtn}
              onClick={handlePlayPause}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? (
                // Pause icon
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="6" y="4" width="4" height="16" rx="1" fill="white" />
                  <rect x="14" y="4" width="4" height="16" rx="1" fill="white" />
                </svg>
              ) : (
                // Play icon
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <polygon points="5 3 19 12 5 21 5 3" fill="white" />
                </svg>
              )}
            </button>

            {/* Volume */}
            <div className={styles.volumeGroup}>
              <button
                className={styles.volumeIcon}
                onClick={handleMuteToggle}
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                <VolumeIcon />
              </button>
              <input
                type="range"
                className={styles.volumeSlider}
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={handleVolumeChange}
                aria-label="Volume"
                aria-valuemin={0}
                aria-valuemax={1}
                aria-valuenow={muted ? 0 : volume}
              />
            </div>
          </div>

          {/* Download */}
          <div className={styles.downloadRow}>
            <a
              href={downloadUrl}
              download
              className={styles.downloadBtn}
              aria-label="Download mashup audio file"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <polyline points="7 10 12 15 17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Download Mashup
            </a>
          </div>
        </>
      )}
    </section>
  );
}
