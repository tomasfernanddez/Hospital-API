
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiration,
  isValidRefreshTokenFormat,
  createRefreshTokenData,
} from "../src/utils/refresh-token.js";

import {
  refreshTokenConfig,
} from "../src/config/refresh-token.config.js";

describe("Refresh Token Utils", () => {
  it("Genera un refresh token de 64 caracteres", () => {
    const token = generateRefreshToken();

    assert.equal(typeof token, "string");
    assert.equal(token.length, 64);
    assert.match(token, /^[A-Za-z0-9_-]{64}$/);
  });

  it("Genera refresh tokens diferentes", () => {
    const tokens = new Set();

    for (let index = 0; index < 100; index++) {
      tokens.add(generateRefreshToken());
    }

    assert.equal(tokens.size, 100);
  });

  it("Genera un hash SHA-256 hexadecimal", () => {
    const token = generateRefreshToken();
    const hash = hashRefreshToken(token);

    assert.equal(hash.length, 64);
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.notEqual(hash, token);
  });

  it("El mismo token genera el mismo hash", () => {
    const token = generateRefreshToken();

    const firstHash = hashRefreshToken(token);
    const secondHash = hashRefreshToken(token);

    assert.equal(firstHash, secondHash);
  });

  it("Tokens diferentes generan hashes diferentes", () => {
    const firstToken = generateRefreshToken();
    const secondToken = generateRefreshToken();

    assert.notEqual(
      hashRefreshToken(firstToken),
      hashRefreshToken(secondToken),
    );
  });

  it("Calcula correctamente la fecha de expiracion", () => {
    const before = Date.now();

    const expiresAt =
      getRefreshTokenExpiration();

    const after = Date.now();

    assert.ok(expiresAt instanceof Date);

    assert.ok(
      expiresAt.getTime() >=
        before + refreshTokenConfig.expiresInMs,
    );

    assert.ok(
      expiresAt.getTime() <=
        after + refreshTokenConfig.expiresInMs,
    );
  });

  it("Acepta un refresh token con formato valido", () => {
    const token = generateRefreshToken();

    assert.equal(
      isValidRefreshTokenFormat(token),
      true,
    );
  });

  it("Rechaza refresh tokens con formato invalido", () => {
    const invalidTokens = [
      undefined,
      null,
      "",
      123,
      {},
      [],
      "invalid-token",
      "a".repeat(63),
      "a".repeat(65),
      "*".repeat(64),
      " ".repeat(64),
    ];

    for (const token of invalidTokens) {
      assert.equal(
        isValidRefreshTokenFormat(token),
        false,
      );
    }
  });

  it("Genera todos los datos necesarios para persistir un refresh token", () => {
    const data = createRefreshTokenData();

    assert.equal(
      isValidRefreshTokenFormat(data.refreshToken),
      true,
    );

    assert.equal(
      data.tokenHash,
      hashRefreshToken(data.refreshToken),
    );

    assert.ok(data.expiresAt instanceof Date);

    assert.ok(
      data.expiresAt.getTime() > Date.now(),
    );
  });
});
