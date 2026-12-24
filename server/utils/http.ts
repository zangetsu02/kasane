/** Extra details sent with an error; `fields` maps a form field to what is wrong with it. */
export type ErrorData = { fields?: Record<string, string> } & Record<string, unknown>

/** Thrown by server/utils so they stay testable without h3; handlers turn it into createError via toHttp. */
export class HttpError extends Error {
  constructor(public statusCode: number, message: string, public data: ErrorData = {}) { super(message) }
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
