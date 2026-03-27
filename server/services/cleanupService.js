'use strict';

const fs = require('fs');
const path = require('path');
const { sessions, tracks, jobs } = require('../utils/store');
const { SESSION_TTL_MS, CLEANUP_INTERVAL_MS, UPLOAD_PATH } = require('../utils/constants');

/**
 * Deletes a directory and all its contents, silently ignoring missing paths.
 * @param {string} dirPath
 */
function removeDir(dirPath) {
  try {
    fs.rmSync(dirPath, { recursive: true, force: true });
  } catch (_) {
    // Ignore – directory may have already been removed
  }
}

/**
 * Runs one cleanup pass:
 * 1. Finds all sessions whose lastActive is older than SESSION_TTL_MS.
 * 2. Removes their associated tracks and jobs from the in-memory stores.
 * 3. Deletes their upload directory (which contains both uploaded tracks and
 *    generated mashup files) from the filesystem.
 */
function runCleanup() {
  const now = Date.now();
  const expiredSessionIds = [];

  for (const [sessionId, session] of sessions.entries()) {
    const age = now - session.lastActive.getTime();
    if (age >= SESSION_TTL_MS) {
      expiredSessionIds.push(sessionId);
    }
  }

  if (expiredSessionIds.length === 0) {
    return;
  }

  for (const sessionId of expiredSessionIds) {
    const session = sessions.get(sessionId);

    // Remove tracks belonging to this session
    for (const trackId of session.trackIds) {
      tracks.delete(trackId);
    }

    // Remove jobs belonging to this session
    for (const jobId of session.jobIds) {
      jobs.delete(jobId);
    }

    // Remove session record
    sessions.delete(sessionId);

    // Remove session directory from disk (uploaded tracks + mashup output)
    const sessionDir = path.join(UPLOAD_PATH, sessionId);
    removeDir(sessionDir);
  }

  console.info(`[Cleanup] Removed ${expiredSessionIds.length} expired session(s).`);
}

/**
 * Starts the recurring cleanup interval.
 * Returns the interval handle so the caller can stop it if needed (e.g. tests).
 * @returns {NodeJS.Timeout}
 */
function startCleanupInterval() {
  const handle = setInterval(runCleanup, CLEANUP_INTERVAL_MS);
  // Allow the process to exit even if the interval is still active
  handle.unref();
  console.info(`[Cleanup] Interval started (every ${CLEANUP_INTERVAL_MS / 1000}s, TTL ${SESSION_TTL_MS / 1000}s).`);
  return handle;
}

module.exports = { startCleanupInterval, runCleanup };
