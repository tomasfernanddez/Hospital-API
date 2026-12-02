import jwt from "jsonwebtoken";
import { jwtConfig } from "../config/jwt.config.js";

export function issueAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
    },
    jwtConfig.secret,
    {
      algorithm: jwtConfig.algorithm,
      issuer: jwtConfig.issuer,
      audience: jwtConfig.audience,
      expiresIn: jwtConfig.expiresIn,
    },
  );
}

export function verifyAccessToken(token) {
  const payload = jwt.verify(
    token,
    jwtConfig.secret,
    {
      algorithms: [jwtConfig.algorithm],
      issuer: jwtConfig.issuer,
      audience: jwtConfig.audience,
    },
  );

  if (
    typeof payload !== "object" ||
    typeof payload.sub !== "string" ||
    !/^[1-9]\d*$/.test(payload.sub) ||
    !Number.isSafeInteger(Number(payload.sub)) ||
    !Number.isInteger(payload.exp) ||
    !["ADMIN", "DOCTOR", "RECEPTIONIST"].includes(
      payload.role,
    )
  ) {
    throw new jwt.JsonWebTokenError(
      "Invalid token payload",
    );
  }

  return payload;
}
