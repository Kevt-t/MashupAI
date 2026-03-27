'use strict';

/**
 * In-memory data stores.
 *
 * sessions  Map<sessionId, { lastActive: Date, trackIds: Set<string>, jobIds: Set<string> }>
 * tracks    Map<trackId,   { trackId, sessionId, filename, originalName, mimetype, size, uploadedAt, filePath }>
 * jobs      Map<jobId,     { jobId, sessionId, trackIds: [id1, id2], status, outputPath, outputFilename, createdAt, completedAt, error }>
 */

/** @type {Map<string, { lastActive: Date, trackIds: Set<string>, jobIds: Set<string> }>} */
const sessions = new Map();

/** @type {Map<string, object>} */
const tracks = new Map();

/** @type {Map<string, object>} */
const jobs = new Map();

module.exports = { sessions, tracks, jobs };
