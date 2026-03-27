/**
 * API service layer.
 * All requests include credentials: 'include' to forward session cookies.
 */

const API_BASE = 'http://localhost:3001/api';

const DEFAULT_OPTIONS = {
  credentials: 'include',
};

/**
 * Generic JSON fetch helper.
 * @param {string} path - Path relative to API_BASE
 * @param {RequestInit} options - Additional fetch options
 * @returns {Promise<any>} Parsed JSON response
 */
async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const response = await fetch(url, {
    ...DEFAULT_OPTIONS,
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed: ${response.status} ${response.statusText}`;
    try {
      const body = await response.json();
      message = body.error || body.message || message;
    } catch {
      // Response body is not JSON — use status text
    }
    throw new Error(message);
  }

  // 204 No Content
  if (response.status === 204) return null;

  return response.json();
}

/**
 * Fetch all tracks in the library.
 * @returns {Promise<Array<{id: string, filename: string}>>}
 */
export async function fetchTracks() {
  return apiFetch('/tracks');
}

/**
 * Upload an audio file to the server.
 * Uses XMLHttpRequest to support upload progress events.
 *
 * @param {File} file - The audio file to upload
 * @param {(percent: number) => void} onProgress - Progress callback (0–100)
 * @returns {Promise<{id: string, filename: string}>}
 */
export function uploadTrack(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.withCredentials = true;

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          resolve(data);
        } catch {
          resolve({ filename: file.name });
        }
      } else {
        let message = `Upload failed: ${xhr.status}`;
        try {
          const body = JSON.parse(xhr.responseText);
          message = body.error || body.message || message;
        } catch {
          // Not JSON
        }
        reject(new Error(message));
      }
    });

    xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
    xhr.addEventListener('abort', () => reject(new Error('Upload cancelled')));

    const formData = new FormData();
    formData.append('file', file);

    xhr.open('POST', `${API_BASE}/tracks`);
    xhr.send(formData);
  });
}

/**
 * Start a mashup generation job.
 * @param {string} trackIdA
 * @param {string} trackIdB
 * @returns {Promise<{jobId: string}>}
 */
export async function startMashup(trackIdA, trackIdB) {
  return apiFetch('/mashups', {
    method: 'POST',
    body: JSON.stringify({ trackIds: [trackIdA, trackIdB] }),
  });
}

/**
 * Poll job status.
 * @param {string} jobId
 * @returns {Promise<{status: string, message?: string, error?: string}>}
 */
export async function getMashupStatus(jobId) {
  return apiFetch(`/mashups/${jobId}`);
}

/**
 * Build the download URL for a completed mashup.
 * @param {string} jobId
 * @returns {string}
 */
export function getMashupDownloadUrl(jobId) {
  return `${API_BASE}/mashups/${jobId}/download`;
}

/**
 * Build the streaming/audio URL for a completed mashup.
 * @param {string} jobId
 * @returns {string}
 */
export function getMashupAudioUrl(jobId) {
  return `${API_BASE}/mashups/${jobId}/download`;
}
