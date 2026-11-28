import { sendError } from '../utils/apiResponse.js';

export function validateBody(schema) {
  return function validateRequestBody(req, res, next) {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      // FIX: Route validation failures through the shared response envelope.
      return sendError(
        res,
        result.error.issues
          .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
          .join('; '),
        400
      );
    }

    req.body = result.data;
    return next();
  };
}

export function validateParams(schema) {
  return function validateRequestParams(req, res, next) {
    const result = schema.safeParse(req.params);

    if (!result.success) {
      // FIX: Route validation failures through the shared response envelope.
      return sendError(
        res,
        result.error.issues
          .map((issue) => `${issue.path.join('.') || 'params'}: ${issue.message}`)
          .join('; '),
        400
      );
    }

    req.params = result.data;
    return next();
  };
}
