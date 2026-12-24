/** The body h3 sends for a failed request: the message, and our extra data (field errors on a 422). */
type ErrorBody = { message?: string, data?: { fields?: Record<string, string> } }

/** What went wrong with an API call, in the form the pages show it. */
export function apiError(e: unknown, fallback: string): { message: string, fields: Record<string, string> } {
  const failure = e as { data?: ErrorBody, message?: string } | null
  return { message: failure?.data?.message ?? fallback, fields: failure?.data?.data?.fields ?? {} }
}

// Typed as a plain string on purpose: Nitro's route types match `/api/garments/${id}` against
// `/api/garments/counts` too and then allow only GET.
export const garmentUrl = (id: string): string => `/api/garments/${id}`
