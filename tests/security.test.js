
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import request from "supertest";

import { createApp } from "../src/app.js";

describe("HTTP Security - OWASP", () => {
  // ==========================================
  // HELMET
  // ==========================================

  it("Incluye la cabecera X-Content-Type-Options", async () => {
    const app = createApp();

    const response = await request(app)
      .get("/api/health");

    assert.equal(response.status, 200);

    assert.equal(
      response.headers["x-content-type-options"],
      "nosniff",
    );
  });

  it("Incluye la cabecera X-Frame-Options", async () => {
    const app = createApp();

    const response = await request(app)
      .get("/api/health");

    assert.equal(response.status, 200);

    assert.equal(
      response.headers["x-frame-options"],
      "SAMEORIGIN",
    );
  });

  it("Incluye Content Security Policy", async () => {
    const app = createApp();

    const response = await request(app)
      .get("/api/health");

    assert.equal(response.status, 200);

    assert.ok(
      response.headers["content-security-policy"],
    );
  });

  it("No expone la cabecera X-Powered-By", async () => {
    const app = createApp();

    const response = await request(app)
      .get("/api/health");

    assert.equal(response.status, 200);

    assert.equal(
      response.headers["x-powered-by"],
      undefined,
    );
  });

  // ==========================================
  // CORS
  // ==========================================

  it("CORS permite un origen autorizado", async () => {
    const app = createApp();

    const allowedOrigin = (
      process.env.CORS_ORIGIN ??
      "http://localhost:5173"
    )
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)[0];

    assert.ok(allowedOrigin);

    const response = await request(app)
      .get("/api/health")
      .set("Origin", allowedOrigin);

    assert.equal(response.status, 200);

    assert.equal(
      response.headers["access-control-allow-origin"],
      allowedOrigin,
    );
  });

  it("CORS no autoriza un origen desconocido", async () => {
    const app = createApp();

    const response = await request(app)
      .get("/api/health")
      .set(
        "Origin",
        "https://unauthorized.invalid",
      );

    assert.equal(response.status, 200);

    assert.equal(
      response.headers["access-control-allow-origin"],
      undefined,
    );
  });

  // ==========================================
  // LIMITE DEL BODY JSON
  // ==========================================

  it("Rechaza peticiones JSON superiores a 100kb", async () => {
    const app = createApp();

    const oversizedBody = {
      email: "test@example.com",
      password: "a".repeat(110 * 1024),
    };

    const response = await request(app)
      .post("/api/auth/login")
      .send(oversizedBody);

    assert.equal(response.status, 413);
  });

  // ==========================================
  // RATE LIMITING
  // ==========================================

  it("Bloquea el intento de login numero 11", async () => {
    const app = createApp();

    // Los primeros 10 intentos llegan al validador.
    // El body invalido evita consultar PostgreSQL.
    for (let attempt = 1; attempt <= 10; attempt++) {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "email-invalido",
        });

      assert.equal(
        response.status,
        400,
        `El intento ${attempt} debe llegar al validador`,
      );
    }

    // El intento 11 debe ser bloqueado.
    const blockedResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: "email-invalido",
      });

    assert.equal(
      blockedResponse.status,
      429,
    );

    assert.equal(
      blockedResponse.body.error.code,
      "TOO_MANY_REQUESTS",
    );

    assert.ok(
      blockedResponse.headers["retry-after"],
    );
  });

  it("El limite de login no bloquea el health check", async () => {
    const app = createApp();

    for (let attempt = 1; attempt <= 10; attempt++) {
      await request(app)
        .post("/api/auth/login")
        .send({
          email: "email-invalido",
        });
    }

    const blockedResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: "email-invalido",
      });

    assert.equal(blockedResponse.status, 429);

    const healthResponse = await request(app)
      .get("/api/health");

    assert.equal(healthResponse.status, 200);

    assert.equal(
      healthResponse.body.status,
      "ok",
    );
  });
});
