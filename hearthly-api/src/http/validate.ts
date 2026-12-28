import { z } from 'zod';
import { errors } from './errors.js';

/**
 * Parses `input` with `schema` or throws VALIDATION_FAILED (400).
 * `details` holds field errors keyed by field name; errors about the whole body go under `_form`.
 */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const { formErrors, fieldErrors } = z.flattenError(result.error);
  const details: Record<string, unknown> = { ...fieldErrors };
  if (formErrors.length > 0) details._form = formErrors;
  throw errors.validation(details);
}
