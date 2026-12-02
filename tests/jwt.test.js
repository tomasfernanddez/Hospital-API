import { describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";

import { jwtConfig } from "../src/config/jwt.config.js";

import {
  issueAccessToken,
  verifyAccessToken,
} from "../src/utils/jwt.js";

const validUser = {
  id: 1,
  role: "ADMIN",
};

describe("JWT utilities", () => {
  it("Genera un Access Token valido", () => {
    const token = issueAccessToken(validUser);

    assert.equal(typeof token, "string");
    assert.equal(token.split(".").length, 3);
  });

  it("El token contiene los claims esperados", () => {
    const token = issueAccessToken(validUser);
    const payload = verifyAccessToken(token);

    assert.equal(payload.sub, "1");
    assert.equal(payload.role, "ADMIN");
    assert.equal(payload.iss, "hospital-api");
    assert.equal(payload.aud, "hospital-clients");

    assert.ok(payload.iat);
    assert.ok(payload.exp);

    assert.equal(payload.exp - payload.iat, 900);
  });

  it("Rechaza un token alterado", () => {
    const token = issueAccessToken(validUser);

    const [header, payload, signature] =
      token.split(".");

    const decoded = JSON.parse(
      Buffer.from(payload, "base64url")
        .toString("utf8"),
    );

    decoded.role = "DOCTOR";

    const modifiedPayload = Buffer.from(
      JSON.stringify(decoded),
    ).toString("base64url");

    const modifiedToken =
      `${header}.${modifiedPayload}.${signature}`;

    assert.throws(
      () => verifyAccessToken(modifiedToken),
      { name: "JsonWebTokenError" },
    );
  });

  it("Rechaza un token expirado", () => {
    const token = jwt.sign(
      {
        sub: "1",
        role: "ADMIN",
      },
      jwtConfig.secret,
      {
        algorithm: jwtConfig.algorithm,
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
        expiresIn: -1,
      },
    );

    assert.throws(
      () => verifyAccessToken(token),
      { name: "TokenExpiredError" },
    );
  });

  it("Rechaza un token firmado con otro secreto", () => {
    const token = jwt.sign(
      {
        sub: "1",
        role: "ADMIN",
      },
      randomBytes(32).toString("hex"),
      {
        algorithm: jwtConfig.algorithm,
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
        expiresIn: "15m",
      },
    );

    assert.throws(
      () => verifyAccessToken(token),
      { name: "JsonWebTokenError" },
    );
  });

  it("Rechaza un token con emisor incorrecto", () => {
    const token = jwt.sign(
      {
        sub: "1",
        role: "ADMIN",
      },
      jwtConfig.secret,
      {
        algorithm: jwtConfig.algorithm,
        issuer: "invalid-issuer",
        audience: jwtConfig.audience,
        expiresIn: "15m",
      },
    );

    assert.throws(
      () => verifyAccessToken(token),
      { name: "JsonWebTokenError" },
    );
  });

  it("Rechaza un token con destinatario incorrecto", () => {
    const token = jwt.sign(
      {
        sub: "1",
        role: "ADMIN",
      },
      jwtConfig.secret,
      {
        algorithm: jwtConfig.algorithm,
        issuer: jwtConfig.issuer,
        audience: "invalid-audience",
        expiresIn: "15m",
      },
    );

    assert.throws(
      () => verifyAccessToken(token),
      { name: "JsonWebTokenError" },
    );
  });

  it("El token no contiene datos sensibles", () => {
    const token = issueAccessToken({
      ...validUser,
      email: "admin@hospital.local",
      password: "Admin123!",
      passwordHash: "example-hash",
    });

    const payload = verifyAccessToken(token);

    assert.equal(payload.password, undefined);
    assert.equal(payload.passwordHash, undefined);
    assert.equal(payload.email, undefined);
  });
});
