/** Unsigned JWT-shaped token for tests (the proxy and /bff only decode, never verify). */
export function jwt(claims: {
  aal?: "aal1" | "aal2";
  exp?: number;
  sub?: string;
  email?: string;
  /** Sign-in time in seconds (Supabase `amr`); defaults to now. */
  startedS?: number;
}) {
  const b64 = (o: object) =>
    Buffer.from(JSON.stringify(o)).toString("base64url");
  const { startedS = Math.floor(Date.now() / 1000), ...rest } = claims;
  return `${b64({ alg: "none" })}.${b64({
    sub: "u1",
    email: "priya@hearthly.in",
    exp: Math.floor(Date.now() / 1000) + 3600,
    amr: [{ method: "password", timestamp: startedS }],
    ...rest,
  })}.sig`;
}
