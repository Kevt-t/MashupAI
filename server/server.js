'use strict';

const fs = require('fs');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const { PORT, UPLOAD_PATH, FRONTEND_ORIGIN } = require('./utils/constants');
const sessionMiddleware = require('./middleware/session');
const errorHandler = require('./middleware/errorHandler');
const healthRouter = require('./routes/health');
const tracksRouter = require('./routes/tracks');
const mashupsRouter = require('./routes/mashups');
const { startCleanupInterval } = require('./services/cleanupService');

// Ensure the uploads directory exists at startup
fs.mkdirSync(UPLOAD_PATH, { recursive: true });

const app = express();

// ---------------------------------------------------------------------------
// Global middleware
// ---------------------------------------------------------------------------

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json());

// Attach anonymous session to every request
app.use(sessionMiddleware);

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.use('/api/health', healthRouter);
app.use('/api/tracks', tracksRouter);
app.use('/api/mashups', mashupsRouter);

// 404 catch-all for unknown API paths
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// ---------------------------------------------------------------------------
// Central error handler (must be last)
// ---------------------------------------------------------------------------

app.use(errorHandler);

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------

const server = app.listen(PORT, () => {
  console.info(`[Server] AI Mashup API running on http://localhost:${PORT}`);
  console.info(`[Server] CORS origin: ${FRONTEND_ORIGIN}`);
  console.info(`[Server] Upload path: ${UPLOAD_PATH}`);
});

// Start the session/file cleanup background job
startCleanupInterval();

// Graceful shutdown
function shutdown(signal) {
  console.info(`[Server] Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.info('[Server] HTTP server closed.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = app; // exported for testing
