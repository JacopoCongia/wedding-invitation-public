// What the visitor of /admin may see
export type AccessStatus =
  | "checking"
  | "signed_out"
  | "not_admin" // signed in, but not in this wedding's admin list
  | "admin"
  | "unavailable"; // the admin list couldn't be read, for example offline

// Why signing in or resetting a password failed. Each has a text in
// "admin_login" in the translation files.
export type AuthProblem =
  | "wrong_details"
  | "too_many_attempts"
  | "no_connection"
  | "failed";
