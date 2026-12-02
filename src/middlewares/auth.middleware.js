
import { AppError } from "../errors/app-error.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { User } from "../models/index.js";

const VALID_ROLES = [
  "ADMIN",
  "DOCTOR",
  "RECEPTIONIST",
];

// ==========================================
// AUTENTICACION
// ==========================================

export const authenticate = async (req, res, next) => {
  const authorization =
    req.headers.authorization ?? "";

  const match = authorization.match(
    /^Bearer\s+(\S+)$/i,
  );

  if (!match) {
    res.set("WWW-Authenticate", "Bearer");

    return next(
      new AppError("Authentication token is required", {
        status: 401,
        code: "UNAUTHENTICATED",
      }),
    );
  }

  const token = match[1];

  let payload;

  // Verificar firma, expiracion y claims del JWT.
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    if (
      error.name !== "JsonWebTokenError" &&
      error.name !== "TokenExpiredError" &&
      error.name !== "NotBeforeError"
    ) {
      return next(error);
    }

    res.set(
      "WWW-Authenticate",
      'Bearer error="invalid_token"',
    );

    return next(
      new AppError("Invalid or expired token", {
        status: 401,
        code: "INVALID_TOKEN",
      }),
    );
  }

  // Verificar el estado actual del usuario.
  try {
    const userId = Number(payload.sub);

    const user = await User.findByPk(userId, {
      attributes: [
        "id",
        "role",
        "isActive",
      ],
    });

    // Rechazar usuarios eliminados o desactivados.
    if (!user || !user.isActive) {
      res.set(
        "WWW-Authenticate",
        'Bearer error="invalid_token"',
      );

      return next(
        new AppError(
          "Authenticated user no longer active",
          {
            status: 401,
            code: "UNAUTHENTICATED",
          },
        ),
      );
    }

    // Invalidar tokens emitidos con un rol anterior.
    if (user.role !== payload.role) {
      res.set(
        "WWW-Authenticate",
        'Bearer error="invalid_token"',
      );

      return next(
        new AppError(
          "User permissions have changed. Please log in again",
          {
            status: 401,
            code: "INVALID_TOKEN",
          },
        ),
      );
    }

    // Identidad autenticada y verificada.
    req.auth = payload;

    return next();
  } catch (error) {
    return next(error);
  }
};

// ==========================================
// AUTORIZACION
// ==========================================

export const authorize = (...allowedRoles) => {
  // Validar la configuracion del middleware.
  if (
    allowedRoles.length === 0 ||
    allowedRoles.some(
      (role) => !VALID_ROLES.includes(role),
    )
  ) {
    throw new Error(
      "authorize requires at least one valid role",
    );
  }

  return (req, res, next) => {
    // Verificar que exista una identidad autenticada.
    if (!req.auth) {
      res.set("WWW-Authenticate", "Bearer");

      return next(
        new AppError("Authentication is required", {
          status: 401,
          code: "UNAUTHENTICATED",
        }),
      );
    }

    // Verificar que el usuario tenga permisos.
    if (!allowedRoles.includes(req.auth.role)) {
      return next(
        new AppError(
          "Insufficient permissions for this resource",
          {
            status: 403,
            code: "FORBIDDEN",
          },
        ),
      );
    }

    return next();
  };
};