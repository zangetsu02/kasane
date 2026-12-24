import type { ErrorCode } from '../../shared/errors'

/** Extra details sent with an error; `fields` maps a form field to its error code, `params` fill the message. */
export type ErrorData = { fields?: Record<string, ErrorCode>, params?: Record<string, string | number> } & Record<string, unknown>

/**
 * Thrown by server/utils so they stay testable without h3; handlers turn it into createError via toHttp.
 * The message is a code, never text: the app translates it.
 */
export class HttpError extends Error {
  constructor(public statusCode: number, code: ErrorCode, public data: ErrorData = {}) { super(code) }
}

export function toHttp<T>(fn: () => T): T {
  try {
    const r = fn()
    return r instanceof Promise ? r.catch(rethrow) as T : r
  } catch (e) {
    return rethrow(e)
  }
}
function rethrow(e: unknown): never {
  if (e instanceof HttpError) throw createError({ statusCode: e.statusCode, message: e.message, data: e.data })
  throw e
}
