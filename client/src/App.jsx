import { useState, useCallback, useEffect, useRef } from 'react';
import Header from './components/Header.jsx';
import UploadZone from './components/UploadZone.jsx';
import TrackLibrary from './components/TrackLibrary.jsx';
import MashupControls from './components/MashupControls.jsx';
import AudioPlayer from './components/AudioPlayer.jsx';
import { fetchTracks, uploadTrack, startMashup, getMashupStatus } from './services/api.js';

const POLL_INTERVAL_MS = 2000;

/**
 * Top-level app state machine
 *   idle -> generating -> complete | error
 */
export default function App() {
  // Track library
  const [tracks, setTracks] = useState([]);
  const [tracksLoading, setTracksLoading] = useState(true);
  const [tracksError, setTracksError] = useState(null);

  // Selection (max 2, FIFO eviction)
  const [selectedIds, setSelectedIds] = useState([]);

  // Upload
  const [uploadProgress, setUploadProgress] = useState(null); // null | 0-100
  const [uploadError, setUploadError] = useState(null);

  // Mashup generation
  const [mashupState, setMashupState] = useState('idle'); // idle | generating | complete | error
  const [jobId, setJobId] = useState(null);
  const [mashupError, setMashupError] = useState(null);
  const [statusText, setStatusText] = useState('');

  const pollRef = useRef(null);

  // Load tracks on mount
  useEffect(() => {
    loadTracks();
  }, []);

  // Cleanup poll on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  async function loadTracks() {
    setTracksLoading(true);
    setTracksError(null);
    try {
      const data = await fetchTracks();
      setTracks(data);
    } catch (err) {
      setTracksError(err.message || 'Failed to load tracks');
    } finally {
      setTracksLoading(false);
    }
  }

  const handleUpload = useCallback(async (file) => {
    setUploadError(null);
    setUploadProgress(0);

    try {
      await uploadTrack(file, (pct) => setUploadProgress(pct));
      setUploadProgress(100);
      // Refresh track list
      await loadTracks();
      setTimeout(() => setUploadProgress(null), 1200);
    } catch (err) {
      setUploadError(err.message || 'Upload failed');
      setUploadProgress(null);
    }
  }, []);

  const handleSelectTrack = useCallback((trackId) => {
    setSelectedIds((prev) => {
      if (prev.includes(trackId)) {
        // Deselect
        return prev.filter((id) => id !== trackId);
      }
      if (prev.length < 2) {
        return [...prev, trackId];
      }
      // Evict oldest (index 0), keep index 1 and add new
      return [prev[1], trackId];
    });
  }, []);

  const handleGenerateMashup = useCallback(async () => {
    if (selectedIds.length !== 2) return;

    setMashupState('generating');
    setMashupError(null);
    setJobId(null);
    setStatusText('Submitting job...');

    let id;
    try {
      const result = await startMashup(selectedIds[0], selectedIds[1]);
      id = result.jobId;
      setJobId(id);
      setStatusText('Processing audio...');
    } catch (err) {
      setMashupState('error');
      setMashupError(err.message || 'Failed to start mashup');
      return;
    }

    // Begin polling
    pollRef.current = setInterval(async () => {
      try {
        const status = await getMashupStatus(id);
        if (status.status === 'complete' || status.status === 'completed') {
          clearInterval(pollRef.current);
          setMashupState('complete');
          setStatusText('');
        } else if (status.status === 'failed' || status.status === 'error') {
          clearInterval(pollRef.current);
          setMashupState('error');
          setMashupError(status.error || 'Mashup generation failed');
          setStatusText('');
        } else {
          setStatusText(status.message || status.status || 'Processing audio...');
        }
      } catch (err) {
        clearInterval(pollRef.current);
        setMashupState('error');
        setMashupError(err.message || 'Lost connection while generating');
        setStatusText('');
      }
    }, POLL_INTERVAL_MS);
  }, [selectedIds]);

  const handleRetry = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    setMashupState('idle');
    setJobId(null);
    setMashupError(null);
    setStatusText('');
  }, []);

  const selectedTracks = tracks.filter((t) => selectedIds.includes(t.trackId ?? t.id));

  return (
    <div className="app-layout">
      <Header />

      <main className="app-main">
        {/* Left column: upload + library */}
        <div className="app-main__left">
          <UploadZone
            onUpload={handleUpload}
            progress={uploadProgress}
            error={uploadError}
          />
          <TrackLibrary
            tracks={tracks}
            loading={tracksLoading}
            error={tracksError}
            selectedIds={selectedIds}
            onSelectTrack={handleSelectTrack}
            onRefresh={loadTracks}
          />
        </div>

        {/* Right column: controls + player */}
        <div className="app-main__right">
          <MashupControls
            selectedTracks={selectedTracks}
            mashupState={mashupState}
            statusText={statusText}
            mashupError={mashupError}
            onGenerate={handleGenerateMashup}
            onRetry={handleRetry}
          />

          {(mashupState === 'complete' && jobId) && (
            <AudioPlayer jobId={jobId} />
          )}
        </div>
      </main>
    </div>
  );
}
