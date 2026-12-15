import type { Response } from 'express';

export interface ProblemDetailsInput {
  status: number;
  typeSlug: string;
  title: string;
  detail: string;
  instance: string;
  correlationId: string;
  fieldErrors?: Record<string, string>;
}

/**
 * Sends a standardized RFC 9457 Problem Details JSON response.
 * Never exposes stack traces, internal SQL details, secrets, or internal hostnames.
 */
export function sendProblem(res: Response, input: ProblemDetailsInput): void {
  const payload: Record<string, unknown> = {
    type: `https://api.govshield.ai/problems/${input.typeSlug}`,
    title: input.title,
    status: input.status,
    detail: input.detail,
    instance: input.instance,
    correlation_id: input.correlationId,
  };

  if (input.fieldErrors && Object.keys(input.fieldErrors).length > 0) {
    payload.field_errors = input.fieldErrors;
  }

  res.status(input.status).type('application/problem+json').json(payload);
}
