/** Where Supabase OAuth should return after Google (or other) sign-in. */
export function supabaseOAuthRedirectTo(): string {
  if (typeof window === "undefined") return "/";
  const { origin, pathname } = window.location;
  return `${origin}${pathname || "/"}`;
}