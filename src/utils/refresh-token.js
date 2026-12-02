
import {
  randomBytes,
  createHash,
} from "node:crypto";

import {
  refreshTokenConfig,
} from "../config/refresh-token.config.js";

// ==========================================
// GENERACION DEL REFRESH TOKEN
// ==========================================

export function generateRefreshToken() {
  return randomBytes(48).toString("base64url");
}

// ==========================================
// HASH SHA-256
// ==========================================

export function hashRefreshToken(token) {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

// ==========================================
// FECHA DE EXPIRACION
// ==========================================

export function getRefreshTokenExpiration() {
  return new Date(
    Date.now() +
      refreshTokenConfig.expiresInMs,
  );
}

// ==========================================
// VALIDACION DEL FORMATO
// ==========================================

export function isValidRefreshTokenFormat(token) {
  return (
    typeof token === "string" &&
    /^[A-Za-z0-9_-]{64}$/.test(token)
  );
}

// ==========================================
// GENERACION COMPLETA
// ==========================================

export function createRefreshTokenData() {
  const refreshToken = generateRefreshToken();

  return {
    refreshToken,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: getRefreshTokenExpiration(),
  };
}
