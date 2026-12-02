
import bcrypt from "bcrypt";

import { User } from "../models/user.model.js";
import { AppError } from "../errors/app-error.js";

import { toUserResponse } from "../dtos/user.dto.js";

import { verifyAccessToken } from "../utils/jwt.js";

import {
  refreshTokenConfig,
} from "../config/refresh-token.config.js";

import {
  createRefreshSession,
  rotateRefreshToken,
  revokeRefreshToken,
} from "../services/refresh-token.service.js";

const DUMMY_HASH = await bcrypt.hash(
  "dummy-password-for-timing",
  12,
);

const invalidCredentials = () =>
  new AppError("Invalid email or password", {
    status: 401,
    code: "INVALID_CREDENTIALS",
  });

// ==========================================
// HELPERS DE COOKIES Y TOKENS
// ==========================================

function setRefreshTokenCookie(
  res,
  refreshToken,
  expiresAt,
) {
  res.cookie(
    refreshTokenConfig.cookieName,
    refreshToken,
    {
      ...refreshTokenConfig.cookieOptions,
      expires: expiresAt,
    },
  );
}

function clearRefreshTokenCookie(res) {
  res.clearCookie(
    refreshTokenConfig.cookieName,
    refreshTokenConfig.cookieOptions,
  );
}

function getRefreshTokenCookie(req) {
  return req.cookies?.[
    refreshTokenConfig.cookieName
  ];
}

function sendTokenResponse(res, session) {
  const {
    accessToken,
    refreshToken,
    expiresAt,
  } = session;

  const payload = verifyAccessToken(accessToken);

  setRefreshTokenCookie(
    res,
    refreshToken,
    expiresAt,
  );

  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    accessToken,
    tokenType: "Bearer",
    expiresIn: payload.exp - payload.iat,
  });
}

// ==========================================
// LOGIN
// ==========================================

export const login = async (req, res) => {
  const { email, password } = req.dto;

  const user = await User.findOne({
    where: { email },
  });

  const valid = await bcrypt.compare(
    password,
    user?.passwordHash ?? DUMMY_HASH,
  );

  if (!user || !valid || !user.isActive) {
    throw invalidCredentials();
  }

  const session = await createRefreshSession(
    user.id,
  );

  return sendTokenResponse(res, session);
};

// ==========================================
// PERFIL DEL USUARIO AUTENTICADO
// ==========================================

export const getAuthenticatedUser = async (req, res) => {
  const userId = Number(req.auth.sub);

  const user = await User.findByPk(userId, {
    attributes: [
      "id",
      "name",
      "email",
      "role",
      "isActive",
    ],
  });

  if (!user || !user.isActive) {
    throw new AppError(
      "Authenticated user is no longer active",
      {
        status: 401,
        code: "UNAUTHENTICATED",
      },
    );
  }

  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    data: toUserResponse(user),
  });
};

// ==========================================
// REFRESH - RENOVACION DE TOKENS
// ==========================================

export const refresh = async (req, res) => {
  res.set("Cache-Control", "no-store");

  const refreshToken =
    getRefreshTokenCookie(req);

  try {
    const session = await rotateRefreshToken(
      refreshToken,
    );

    return sendTokenResponse(res, session);
  } catch (error) {
    if (error.code === "INVALID_REFRESH_TOKEN") {
      clearRefreshTokenCookie(res);
    }

    throw error;
  }
};

// ==========================================
// LOGOUT - REVOCACION DE SESION
// ==========================================

export const logout = async (req, res) => {
  res.set("Cache-Control", "no-store");

  const refreshToken =
    getRefreshTokenCookie(req);

  await revokeRefreshToken(refreshToken);

  clearRefreshTokenCookie(res);

  return res.status(204).end();
};
