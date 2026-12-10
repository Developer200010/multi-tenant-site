import ApiError from '../utils/ApiError.js';

// validate(schema) — parses req.body with a zod schema; replaces body with parsed data.
export default function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_';
        if (!details[key]) details[key] = issue.message;
      }
      return next(ApiError.badRequest('Validation failed', details));
    }
    if (source === 'body') req.body = result.data;
    else req.validated = result.data;
    next();
  };
}
