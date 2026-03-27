'use strict';

const path = require('path');

const PORT = parseInt(process.env.PORT, 10) || 3001;
const UPLOAD_PATH = path.resolve(process.env.UPLOAD_PATH || './uploads');
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

// Session TTL: 30 minutes of inactivity
const SESSION_TTL_MS = parseInt(process.env.SESSION_TTL_MS, 10) || 30 * 60 * 1000;

// Cleanup runs every 5 minutes
const CLEANUP_INTERVAL_MS = parseInt(process.env.CLEANUP_INTERVAL_MS, 10) || 5 * 60 * 1000;

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const ALLOWED_MIME_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave'];
const ALLOWED_EXTENSIONS = ['.mp3', '.wav'];

const MASHUP_MAX_DURATION_SECONDS = 180; // 3 minutes

const SESSION_COOKIE_NAME = 'mashup_session';
const SESSION_COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 1 day cookie lifetime; TTL is inactivity-based

module.exports = {
  PORT,
  UPLOAD_PATH,
  FRONTEND_ORIGIN,
  SESSION_TTL_MS,
  CLEANUP_INTERVAL_MS,
  MAX_FILE_SIZE_BYTES,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  MASHUP_MAX_DURATION_SECONDS,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_MAX_AGE_MS,
};
