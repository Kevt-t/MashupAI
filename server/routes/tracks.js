'use strict';

const path = require('path');
const fs = require('fs');
const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const upload = require('../middleware/upload');
const { tracks, sessions } = require('../utils/store');

const router = Router();

/**
 * POST /api/tracks
 * Accepts a single multipart file upload (field name: "file").
 * Stores the file under ./uploads/{sessionId}/ and registers it in the track store.
 * Returns 201 with { trackId, filename, uploadedAt }.
 */
router.post('/', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return next(err);
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file provided. Include a file in the "file" field.' });
    }

    // Basic sanity-check: ensure the stored file has non-zero size
    let stats;
    try {
      stats = fs.statSync(req.file.path);
    } catch (_) {
      return res.status(400).json({ error: 'Uploaded file could not be verified. It may be corrupt.' });
    }

    if (stats.size === 0) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Uploaded file is empty or malformed.' });
    }

    // The trackId was embedded in the filename by the multer storage engine
    const ext = path.extname(req.file.filename);
    const trackId = path.basename(req.file.filename, ext);

    const track = {
      trackId,
      sessionId: req.sessionId,
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      uploadedAt: new Date(),
      filePath: req.file.path,
    };

    tracks.set(trackId, track);

    // Associate track with session
    if (sessions.has(req.sessionId)) {
      sessions.get(req.sessionId).trackIds.add(trackId);
    }

    return res.status(201).json({
      trackId: track.trackId,
      filename: track.originalName,
      uploadedAt: track.uploadedAt.toISOString(),
    });
  });
});

/**
 * GET /api/tracks
 * Returns all tracks across all active sessions, ordered most-recently-uploaded first.
 */
router.get('/', (_req, res) => {
  const allTracks = Array.from(tracks.values())
    .sort((a, b) => b.uploadedAt - a.uploadedAt)
    .map((t) => ({
      trackId: t.trackId,
      filename: t.originalName,
      uploadedAt: t.uploadedAt.toISOString(),
    }));

  res.json(allTracks);
});

module.exports = router;
