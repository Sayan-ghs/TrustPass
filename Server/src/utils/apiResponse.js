export function sendSuccess(res, data, status = 200) {
  // FIX: Keep the response envelope keys consistent for successes and errors.
  return res.status(status).json({ success: true, data, error: null });
}

export function sendError(res, error, status = 500) {
  // FIX: Keep the response envelope keys consistent for successes and errors.
  return res.status(status).json({ success: false, data: null, error });
}
