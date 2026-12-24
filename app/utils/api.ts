// Relative import: the unit tests load this file outside Nuxt.
import { isErrorCode } from '../../shared/errors'

/** The body h3 sends for a failed request: our error code as the message, and its extra data. */
type ErrorBody = { message?: string, data?: { fields?: Record<string, string>, params?: Record<string, unknown> } }
/** vue-i18n's `t`, as the pages get it from useI18n(). */
type Translate = (key: string, named: Record<string, unknown>) => string

/** A server error code in the owner's language; any other text (an error stored before codes) as it is. */
export const errorText = (t: Translate, code: string, params: Record<string, unknown> = {}): string =>
  isErrorCode(code) ? t(`errors.${code}`, params) : code

/** What went wrong with an API call, in the form the pages show it: `fallback` when the server sent no code of ours. */
export function apiError(e: unknown, t: Translate, fallback: string): { message: string, fields: Record<string, string> } {
  const body = (e as { data?: ErrorBody } | null)?.data
  const code = body?.message
  return {
    message: isErrorCode(code) ? t(`errors.${code}`, body?.data?.params ?? {}) : fallback,
    fields: Object.fromEntries(Object.entries(body?.data?.fields ?? {}).map(([field, c]) => [field, errorText(t, c)]))
  }
}

// Typed as a plain string on purpose: Nitro's route types match `/api/garments/${id}` against
// `/api/garments/counts` too and then allow only GET.
export const garmentUrl = (id: string): string => `/api/garments/${id}`
