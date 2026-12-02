
import { Op } from "sequelize";

import {
  sequelize,
  User,
  RefreshToken,
} from "../models/index.js";

import { AppError } from "../errors/app-error.js";

import {
  createRefreshTokenData,
  hashRefreshToken,
  isValidRefreshTokenFormat,
} from "../utils/refresh-token.js";

import {
  issueAccessToken,
} from "../utils/jwt.js";

// ==========================================
// ERRORES
// ==========================================

function invalidRefreshToken() {
  return new AppError(
    "Invalid or expired refresh token",
    {
      status: 401,
      code: "INVALID_REFRESH_TOKEN",
    },
  );
}

// ==========================================
// REVOCACION DE SESIONES
// ==========================================

async function revokeUserSessions(
  userId,
  transaction,
) {
  const [affectedRows] = await RefreshToken.update(
    {
      revokedAt: new Date(),
    },
    {
      where: {
        userId,
        revokedAt: null,
      },
      transaction,
    },
  );

  return affectedRows;
}

// ==========================================
// PERSISTENCIA DE REFRESH TOKENS
// ==========================================

async function persistRefreshToken(
  userId,
  transaction,
) {
  const {
    refreshToken,
    tokenHash,
    expiresAt,
  } = createRefreshTokenData();

  await RefreshToken.create(
    {
      userId,
      tokenHash,
      expiresAt,
      revokedAt: null,
    },
    {
      transaction,
    },
  );

  return {
    refreshToken,
    expiresAt,
  };
}

// ==========================================
// CREAR UNA NUEVA SESION
// ==========================================

export async function createRefreshSession(userId) {
  return sequelize.transaction(
    async (transaction) => {
      // Bloquear el usuario para serializar
      // las operaciones sobre sus sesiones.
      const user = await User.findByPk(userId, {
        attributes: ["id", "role", "isActive"],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!user || !user.isActive) {
        throw new AppError(
          "Authentication is required",
          {
            status: 401,
            code: "UNAUTHENTICATED",
          },
        );
      }

      const session = await persistRefreshToken(
        user.id,
        transaction,
      );

      const accessToken = issueAccessToken({
        id: user.id,
        role: user.role,
      });

      return {
        accessToken,
        refreshToken: session.refreshToken,
        expiresAt: session.expiresAt,
      };
    },
  );
}

// ==========================================
// RENOVACION Y ROTACION
// ==========================================

export async function rotateRefreshToken(token) {
  if (!isValidRefreshTokenFormat(token)) {
    throw invalidRefreshToken();
  }

  const tokenHash = hashRefreshToken(token);

  const result = await sequelize.transaction(
    async (transaction) => {
      // Identificar al propietario del token.
      const reference = await RefreshToken.findOne({
        where: {
          tokenHash,
        },
        attributes: ["userId"],
        transaction,
      });

      if (!reference) {
        return {
          success: false,
        };
      }

      // Bloquear primero al usuario.
      // Todas las operaciones respetan este orden.
      const user = await User.findByPk(
        reference.userId,
        {
          attributes: ["id", "role", "isActive"],
          transaction,
          lock: transaction.LOCK.UPDATE,
        },
      );

      if (!user) {
        return {
          success: false,
        };
      }

      // Recuperar el estado vigente del token.
      const storedToken = await RefreshToken.findOne({
        where: {
          tokenHash,
          userId: user.id,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!storedToken) {
        return {
          success: false,
        };
      }

      // ======================================
      // DETECCION DE REUTILIZACION
      // ======================================

      if (storedToken.revokedAt !== null) {
        // Posible robo o reutilizacion de un token.
        // Revocar todas las sesiones del usuario.
        await revokeUserSessions(
          user.id,
          transaction,
        );

        return {
          success: false,
        };
      }

      // ======================================
      // VALIDACION DE EXPIRACION
      // ======================================

      if (
        storedToken.expiresAt.getTime() <= Date.now()
      ) {
        return {
          success: false,
        };
      }

      // ======================================
      // VALIDACION DE CUENTA ACTIVA
      // ======================================

      if (!user.isActive) {
        await revokeUserSessions(
          user.id,
          transaction,
        );

        return {
          success: false,
        };
      }

      // ======================================
      // ROTACION DEL REFRESH TOKEN
      // ======================================

      // Revocar el token utilizado.
      await storedToken.update(
        {
          revokedAt: new Date(),
        },
        {
          transaction,
        },
      );

      // Crear un nuevo refresh token.
      const session = await persistRefreshToken(
        user.id,
        transaction,
      );

      // Emitir un access token con el rol vigente.
      const accessToken = issueAccessToken({
        id: user.id,
        role: user.role,
      });

      return {
        success: true,
        accessToken,
        refreshToken: session.refreshToken,
        expiresAt: session.expiresAt,
      };
    },
  );

  // Lanzar el error despues de finalizar
  // la transaccion para no revertir revocaciones.
  if (!result.success) {
    throw invalidRefreshToken();
  }

  return {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    expiresAt: result.expiresAt,
  };
}

// ==========================================
// LOGOUT - REVOCAR UNA SESION
// ==========================================

export async function revokeRefreshToken(token) {
  if (!isValidRefreshTokenFormat(token)) {
    return false;
  }

  const tokenHash = hashRefreshToken(token);

  return sequelize.transaction(
    async (transaction) => {
      const reference = await RefreshToken.findOne({
        where: {
          tokenHash,
        },
        attributes: ["userId"],
        transaction,
      });

      if (!reference) {
        return false;
      }

      const user = await User.findByPk(
        reference.userId,
        {
          attributes: ["id"],
          transaction,
          lock: transaction.LOCK.UPDATE,
        },
      );

      if (!user) {
        return false;
      }

      const [affectedRows] =
        await RefreshToken.update(
          {
            revokedAt: new Date(),
          },
          {
            where: {
              tokenHash,
              userId: user.id,
              revokedAt: null,
            },
            transaction,
          },
        );

      return affectedRows > 0;
    },
  );
}

// ==========================================
// REVOCAR TODAS LAS SESIONES
// ==========================================

export async function revokeAllRefreshTokens(userId) {
  return sequelize.transaction(
    async (transaction) => {
      const user = await User.findByPk(userId, {
        attributes: ["id"],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!user) {
        return 0;
      }

      return revokeUserSessions(
        user.id,
        transaction,
      );
    },
  );
}
