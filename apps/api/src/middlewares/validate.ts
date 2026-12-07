import { NextFunction, Request, Response } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { ApiError } from '../utils/ApiError';

type Source = 'body' | 'query' | 'params';

export const validate =
  (schema: AnyZodObject, source: Source = 'body') =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[source]);
      if (source === 'body') req.body = parsed;
      else if (source === 'query') req.query = parsed as unknown as Request['query'];
      else req.params = parsed as Request['params'];
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(new ApiError(422, 'VALIDATION_ERROR', 'Validation failed', err.issues));
      } else {
        next(err);
      }
    }
  };
