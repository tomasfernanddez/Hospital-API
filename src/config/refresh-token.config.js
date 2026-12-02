
import "dotenv/config";

const expiresInDays = Number(
  process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS ?? 7,
);

const cookieName =
  process.env.REFRESH_TOKEN_COOKIE_NAME ??
  "refreshToken";

const isProduction =
  process.env.NODE_ENV === "production";

// Validar la duracion del refresh token.
if (
  !Number.isInteger(expiresInDays) ||
  expiresInDays < 1 ||
  expiresInDays > 30
) {
  throw new Error(
    "REFRESH_TOKEN_EXPIRES_IN_DAYS must be an integer between 1 and 30",
  );
}

// Validar el nombre de la cookie.
if (!/^[a-zA-Z0-9_-]+$/.test(cookieName)) {
  throw new Error(
    "REFRESH_TOKEN_COOKIE_NAME is invalid",
  );
}

const expiresInMs =
  expiresInDays * 24 * 60 * 60 * 1000;

export const refreshTokenConfig = Object.freeze({
  expiresInDays,
  expiresInMs,
  cookieName,

  cookieOptions: Object.freeze({
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/api/auth",
  }),
});
