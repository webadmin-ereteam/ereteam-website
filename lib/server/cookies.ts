export const sessionCookies = {
  presales: "presales_admin_session",
  spark: "spark_session",
} as const;

export type Audience = keyof typeof sessionCookies;
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export const sessionOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: SESSION_MAX_AGE_SECONDS,
  path: "/",
} as const;
