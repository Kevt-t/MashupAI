'use strict';

const multer = require('multer');

/**
 * Central error-handling middleware.
 * Must be registered last (after all routes).
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  // Multer file-size limit
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: 'File too large. Maximum allowed size is 50 MB.',
      });
    }
    // File filter rejection or other multer error
    return res.status(err.status || 400).json({
      error: err.message || 'File upload error.',
    });
  }

  // Explicit HTTP errors thrown by route handlers
  if (err.status) {
    return res.status(err.status).json({ error: err.message });
  }

  // Unexpected server error
  console.error('[Unhandled Error]', err);
  return res.status(500).json({ error: 'Internal server error.' });
}

module.exports = errorHandler;
