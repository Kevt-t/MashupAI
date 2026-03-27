'use strict';

const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { v4: uuidv4 } = require('uuid');
const { jobs, tracks, sessions } = require('../utils/store');
const { UPLOAD_PATH } = require('../utils/constants');

const SEPARATE_SCRIPT = path.join(__dirname, 'separate.py');

/**
 * Creates a new job record in the store and kicks off async processing.
 *
 * @param {string} sessionId
 * @param {string[]} trackIds  - exactly two track IDs
 * @returns {{ jobId: string, status: string }}
 */
function createMashupJob(sessionId, trackIds) {
  const jobId = uuidv4();
  const job = {
    jobId,
    sessionId,
    trackIds: [...trackIds],
    status: 'processing',
    outputPath: null,
    outputFilename: null,
    createdAt: new Date(),
    completedAt: null,
    error: null,
  };

  jobs.set(jobId, job);

  // Associate job with session so cleanup can find it
  if (sessions.has(sessionId)) {
    sessions.get(sessionId).jobIds.add(jobId);
  }

  // Fire-and-forget – do not await
  processMashup(jobId).catch((err) => {
    console.error(`[MashupService] Unexpected error in processMashup for job ${jobId}:`, err);
  });

  return { jobId, status: 'processing' };
}

/**
 * Core ffmpeg processing pipeline.
 *
 * Strategy (MVP "AI" blend):
 *  1. Normalize each track to -14 LUFS loudness (loudnorm filter).
 *  2. Trim each track to MASHUP_MAX_DURATION_SECONDS.
 *  3. Overlay / mix both tracks with amix, weights equalized.
 *  4. Apply a gentle crossfade at the end so the mashup fades out cleanly.
 *  5. Output WAV (pcm_s16le, 44100 Hz, stereo).
 *
 * Because loudnorm requires a two-pass analysis for true I-integrated normalization,
 * and that would double processing time, we use the single-pass linear mode here
 * which is accurate enough for an MVP.
 *
 * @param {string} jobId
 */
async function processMashup(jobId) {
  const job = jobs.get(jobId);
  if (!job) return;

  const [trackA, trackB] = job.trackIds.map((id) => tracks.get(id));

  if (!trackA || !trackB) {
    job.status = 'failed';
    job.error = 'One or more source tracks no longer exist.';
    job.completedAt = new Date();
    return;
  }

  // Output lives alongside the uploaded tracks in the session directory
  const sessionDir = path.join(UPLOAD_PATH, job.sessionId);
  fs.mkdirSync(sessionDir, { recursive: true });

  const outputFilename = `mashup_${jobId}.wav`;
  const outputPath = path.join(sessionDir, outputFilename);

  try {
    await runDemucs(trackA.filePath, trackB.filePath, outputPath);
    job.status = 'completed';
    job.outputPath = outputPath;
    job.outputFilename = outputFilename;
    job.completedAt = new Date();
  } catch (err) {
    job.status = 'failed';
    job.error = err.message || 'Mashup processing failed.';
    job.completedAt = new Date();
    console.error(`[MashupService] Demucs failed for job ${jobId}:`, err.message);
  }
}

/**
 * Runs the Demucs-based Python separation/mashup script.
 *
 * The script:
 *  1. Separates both tracks into stems (vocals, drums, bass, other)
 *  2. Takes vocals from Track A + instrumentals from Track B
 *  3. Mixes and normalizes the output
 *  4. Saves as WAV
 *
 * @param {string} inputA
 * @param {string} inputB
 * @param {string} output
 * @returns {Promise<void>}
 */
function runDemucs(inputA, inputB, output) {
  return new Promise((resolve, reject) => {
    console.info(`[MashupService] Starting Demucs separation...`);

    const child = execFile(
      'python',
      [SEPARATE_SCRIPT, inputA, inputB, output],
      { timeout: 600000 }, // 10 minute timeout
      (err, stdout, stderr) => {
        if (stderr) {
          console.info(`[MashupService] Demucs output:\n${stderr}`);
        }
        if (err) {
          return reject(new Error(`Demucs processing failed: ${err.message}`));
        }
        if (!fs.existsSync(output)) {
          return reject(new Error('Demucs completed but output file was not created.'));
        }
        resolve();
      }
    );
  });
}

module.exports = { createMashupJob };
