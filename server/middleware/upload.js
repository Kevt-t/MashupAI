'use strict';

const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { UPLOAD_PATH, MAX_FILE_SIZE_BYTES, ALLOWED_EXTENSIONS, ALLOWED_MIME_TYPES } = require('../utils/constants');

// Some clients (and automated tests) send audio files with the generic binary
// MIME type. We treat these as acceptable when the file extension is valid.
const GENERIC_BINARY_MIMES = ['application/octet-stream', 'binary/octet-stream'];

/**
 * Multer storage: files go to ./uploads/{sessionId}/{trackId}{ext}
 * The session directory is created on demand.
 */
const storage = multer.diskStorage({
  destination(req, _file, cb) {
    const sessionDir = path.join(UPLOAD_PATH, req.sessionId);
    fs.mkdirSync(sessionDir, { recursive: true });
    cb(null, sessionDir);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const trackId = uuidv4();
    // Store trackId on the file object so the route handler can access it
    file.trackId = trackId;
    cb(null, `${trackId}${ext}`);
  },
});

/**
 * File filter: accept mp3 and wav files.
 *
 * Acceptance rules (applied in order):
 *  1. Extension must be .mp3 or .wav  (primary gatekeeper).
 *  2. MIME type must be a recognised audio type OR the generic binary type
 *     (some browsers/clients omit a specific audio MIME type).
 *
 * Both conditions must be satisfied. A .txt file with audio/mpeg mime is
 * still rejected; a .wav file with application/octet-stream is accepted.
 */
function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const extOk = ALLOWED_EXTENSIONS.includes(ext);
  const mimeOk = ALLOWED_MIME_TYPES.includes(file.mimetype) || GENERIC_BINARY_MIMES.includes(file.mimetype);

  if (extOk && mimeOk) {
    return cb(null, true);
  }

  const err = new multer.MulterError('LIMIT_UNEXPECTED_FILE');
  err.message = `Invalid file type. Only MP3 and WAV files are accepted. Received extension: "${ext}", MIME: "${file.mimetype}".`;
  err.status = 400;
  cb(err);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
});

module.exports = upload;
