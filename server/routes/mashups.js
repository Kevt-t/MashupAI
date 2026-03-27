'use strict';

const fs = require('fs');
const path = require('path');
const { Router } = require('express');
const { jobs, tracks } = require('../utils/store');
const { createMashupJob } = require('../services/mashupService');

const router = Router();

/**
 * POST /api/mashups
 * Body: { trackIds: [id1, id2] }
 * Validates that exactly two existing track IDs were provided, then enqueues a mashup job.
 * Returns 202 with { jobId, status: "processing" }.
 */
router.post('/', (req, res) => {
  const { trackIds } = req.body || {};

  if (!Array.isArray(trackIds) || trackIds.length !== 2) {
    return res.status(400).json({
      error: 'Request body must contain a "trackIds" array with exactly two track IDs.',
    });
  }

  const [id1, id2] = trackIds;

  if (!tracks.has(id1)) {
    return res.status(404).json({ error: `Track not found: ${id1}` });
  }
  if (!tracks.has(id2)) {
    return res.status(404).json({ error: `Track not found: ${id2}` });
  }

  const { jobId, status } = createMashupJob(req.sessionId, trackIds);

  return res.status(202).json({ jobId, status });
});

/**
 * GET /api/mashups/:jobId
 * Returns the current job status and, when completed, a result URL.
 */
router.get('/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);

  if (!job) {
    return res.status(404).json({ error: 'Job not found.' });
  }

  const response = {
    jobId: job.jobId,
    status: job.status,
    trackIds: job.trackIds,
    createdAt: job.createdAt.toISOString(),
    completedAt: job.completedAt ? job.completedAt.toISOString() : null,
    error: job.error || null,
  };

  if (job.status === 'completed') {
    response.audioUrl = `/api/mashups/${job.jobId}/audio`;
    response.downloadUrl = `/api/mashups/${job.jobId}/download`;
  }

  return res.json(response);
});

/**
 * GET /api/mashups/:jobId/audio
 * Streams the generated mashup audio file.
 * Supports Range headers for in-browser seeking.
 */
router.get('/:jobId/audio', (req, res) => {
  const job = jobs.get(req.params.jobId);

  if (!job || job.status !== 'completed' || !job.outputPath) {
    return res.status(404).json({ error: 'Mashup audio not found or not yet ready.' });
  }

  const filePath = job.outputPath;

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Mashup file no longer exists (session may have expired).' });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const rangeHeader = req.headers.range;

  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Accept-Ranges', 'bytes');

  if (rangeHeader) {
    const parts = rangeHeader.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    if (start >= fileSize || end >= fileSize || start > end) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).json({ error: 'Requested range not satisfiable.' });
    }

    const chunkSize = end - start + 1;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    res.setHeader('Content-Length', chunkSize);
    res.status(206);

    const stream = fs.createReadStream(filePath, { start, end });
    stream.on('error', (err) => {
      console.error('[Audio Stream] Read error:', err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to stream audio.' });
      }
    });
    return stream.pipe(res);
  }

  // Full file response
  res.setHeader('Content-Length', fileSize);
  const stream = fs.createReadStream(filePath);
  stream.on('error', (err) => {
    console.error('[Audio Stream] Read error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to stream audio.' });
    }
  });
  return stream.pipe(res);
});

/**
 * GET /api/mashups/:jobId/download
 * Triggers a browser file download of the mashup WAV.
 * Content-Disposition includes the source track original names.
 */
router.get('/:jobId/download', (req, res) => {
  const job = jobs.get(req.params.jobId);

  if (!job || job.status !== 'completed' || !job.outputPath) {
    return res.status(404).json({ error: 'Mashup not found or not yet ready.' });
  }

  const filePath = job.outputPath;

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Mashup file no longer exists (session may have expired).' });
  }

  // Build a descriptive filename from source track original names
  const trackNames = job.trackIds
    .map((id) => {
      const t = tracks.get(id);
      if (!t) return 'unknown';
      return path.basename(t.originalName, path.extname(t.originalName));
    })
    .join('_x_');

  const downloadName = `mashup_${trackNames}.wav`.replace(/[^a-zA-Z0-9_\-\.]/g, '_');

  const stat = fs.statSync(filePath);

  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Content-Length', stat.size);
  res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);

  const stream = fs.createReadStream(filePath);
  stream.on('error', (err) => {
    console.error('[Download Stream] Read error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to serve download.' });
    }
  });
  return stream.pipe(res);
});

module.exports = router;
