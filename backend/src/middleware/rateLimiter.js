const rateLimit = require('express-rate-limit');

// General rate limiter for normal API usage (e.g., fetching lists)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per window
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  message: {
    error: 'Too many requests from this IP. Please try again after 15 minutes.'
  }
});

// Stricter rate limiter for sensitive authentication endpoints (Login/Register)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // Limit each IP to 15 authentication attempts per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please try again after 15 minutes.'
  }
});

// Stricter rate limiter for creating AI tasks to avoid spamming the Redis queue
const taskCreationLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 10, // Limit each IP to 10 task creations per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many tasks created. Please wait a minute before running more tasks.'
  }
});

module.exports = {
  apiLimiter,
  authLimiter,
  taskCreationLimiter
};
