// Same rule as the server (kisna-chatbot routes/system_sub_routes/auth.py).
export const MIN_PASSWORD_LENGTH = 10

// The first problem with the change-password form, or null when it can be sent.
export function passwordProblem({ current, next, confirm }) {
  if (!current) return 'Enter your current password.'
  if (next.trim().length === 0 || next.length < MIN_PASSWORD_LENGTH)
    return `The new password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  if (next === current) return 'The new password must be different from the current one.'
  if (next !== confirm) return 'The two new passwords don’t match.'
  return null
}
