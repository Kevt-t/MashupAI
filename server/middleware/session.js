'use strict';

const { v4: uuidv4 } = require('uuid');
const { sessions } = require('../utils/store');
const { SESSION_COOKIE_NAME, SESSION_COOKIE_MAX_AGE_MS } = require('../utils/constants');

/**
 * Session middleware.
 * Reads or creates a UUID cookie that acts as the anonymous session identifier.
 * Attaches req.sessionId and touches the session's lastActive timestamp.
 */
function sessionMiddleware(req, res, next) {
  let sessionId = req.cookies[SESSION_COOKIE_NAME];

  const isValidUuid = sessionId && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId);

  if (!isValidUuid) {
    sessionId = uuidv4();
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      httpOnly: true,
      maxAge: SESSION_COOKIE_MAX_AGE_MS,
      sameSite: 'lax',
    });
  }

  // Create or refresh session entry
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      lastActive: new Date(),
      trackIds: new Set(),
      jobIds: new Set(),
    });
  } else {
    sessions.get(sessionId).lastActive = new Date();
  }

  req.sessionId = sessionId;
  next();
}

module.exports = sessionMiddleware;
