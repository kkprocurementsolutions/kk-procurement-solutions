export function normalizeUsername(value: string) {
  const name = value.trim().toLowerCase();
  return /^[a-z][a-z0-9_]{2,29}$/.test(name) ? name : null;
}

export function passwordIssue(password: string, confirm: string) {
  if (
    password.trim().length < 12 ||
    new TextEncoder().encode(password).length > 72
  )
    return "Use at least 12 characters and no more than 72 bytes. Some symbols count as multiple bytes.";
  if (password !== confirm) return "Passwords don’t match.";
  return null;
}
