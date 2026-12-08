const errorHandler = (err, req, res, _next) => {
  // Mongoose ValidationError -> 400
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.join('; ') || 'Validation failed',
      errors: messages,
    });
  }

  // MongoDB Duplicate Key Error -> 409
  if (err.code === 11000) {
    const duplicateFields = Object.keys(err.keyValue || {});
    const fieldLabel = duplicateFields.length ? duplicateFields.join(', ') : 'field';
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${fieldLabel}. Please use a different value.`,
    });
  }

  // Mongoose CastError (invalid ObjectId, etc.) -> 400
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'identifier'} format.`,
    });
  }

  // Invalid JSON body syntax -> 400
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body.',
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? 'Internal server error' : err.message,
  });
};

module.exports = errorHandler;
