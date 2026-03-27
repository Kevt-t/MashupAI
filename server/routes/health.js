'use strict';

const { Router } = require('express');

const router = Router();

/**
 * GET /api/health
 * Basic liveness check – no session required.
 */
router.get('/', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;
