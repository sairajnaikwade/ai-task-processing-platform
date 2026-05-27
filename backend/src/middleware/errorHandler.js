const errorHandler = (err, req, res, next) => {
  console.error('--- Unhandled Error ---');
  console.error(err.stack || err);
  console.error('------------------------');

  // Handle Mongoose Validation Error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(val => val.message);
    return res.status(400).json({ error: 'Validation Error', details: messages });
  }

  // Handle Mongoose Duplicate Key Error
  if (err.code && err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({ error: `Duplicate key: An account with this ${field} already exists.` });
  }

  // Handle CastError (invalid ObjectIds)
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Resource not found. Invalid identifier format.' });
  }

  const statusCode = err.status || 500;
  const message = err.message || 'An unexpected internal server error occurred.';

  res.status(statusCode).json({
    error: message,
    // Only return stack traces in development
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

module.exports = errorHandler;
