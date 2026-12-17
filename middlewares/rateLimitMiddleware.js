function createRateLimiter(options = {}) {
  const windowMs = Number(options.windowMs) || 15 * 60 * 1000;
  const maxRequests = Number(options.max) || 100;
  const requestsByClient = new Map();

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const clientId = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = requestsByClient.get(clientId);
    const windowStart = existing && now - existing.start < windowMs
      ? existing.start
      : now;
    const requestCount = windowStart === existing?.start
      ? existing.count + 1
      : 1;

    requestsByClient.set(clientId, { start: windowStart, count: requestCount });

    const resetTime = new Date(windowStart + windowMs);
    res.set({
      'X-RateLimit-Limit': String(maxRequests),
      'X-RateLimit-Remaining': String(Math.max(0, maxRequests - requestCount)),
      'X-RateLimit-Reset': resetTime.toISOString(),
    });

    if (requestCount > maxRequests) {
      return res.status(429).json({ error: 'Too many requests, please try again later' });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
