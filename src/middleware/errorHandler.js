import mongoose from 'mongoose';
import { sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req, res) {
  return sendError(res, 'Route not found', 404);
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof mongoose.Error.ValidationError) {
    const message = Object.values(error.errors).map((item) => item.message).join('; ');
    return sendError(res, message, 400);
  }

  if (error?.code === 11000) {
    return sendError(res, 'A record with that value already exists', 409);
  }

  if (error?.type === 'entity.too.large') {
    return sendError(res, 'Request body is too large', 413);
  }

  if (error?.code === 'LIMIT_FILE_SIZE') {
    return sendError(res, 'Uploaded file must be 8 MB or smaller', 413);
  }

  if (error?.name === 'MulterError') {
    return sendError(res, error.message, 400);
  }

  if (error?.status === 400 && error?.type === 'entity.parse.failed') {
    return sendError(res, 'Malformed JSON request body', 400);
  }

  if (error?.status && error.status >= 400 && error.status < 500) {
    return sendError(res, error.message || 'Invalid request', error.status);
  }

  console.error('Unhandled request error:', error);
  return sendError(
    res,
    process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message,
    500
  );
}
