
import {
  describe,
  it,
  before,
  beforeEach,
  after,
} from "node:test";

import assert from "node:assert/strict";
import request from "supertest";

import { createApp } from "../src/app.js";
import { User } from "../src/models/index.js";
import { verifyAccessToken } from "../src/utils/jwt.js";
import { withAdmin } from "./helpers/auth.js";

import {
  setupTestDatabase,
  cleanTestDatabase,
  closeTestDatabase,
} from "./setup.js";

const app = createApp();

const validUser = {
  name: "Usuario de prueba",
  email: "hospital.test@example.com",
  password: "Demo_12345678!",
};

describe("Users API - Regression Tests", () => {
  before(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await cleanTestDatabase();
  });

  after(async () => {
    await closeTestDatabase();
  });

  it("POST /api/users crea un usuario", async () => {
    const response = await withAdmin(
      request(app).post("/api/users"),
    ).send(validUser);

    assert.equal(response.status, 201);
    assert.ok(response.body.data.id);

    assert.equal(response.body.data.email, validUser.email);
    assert.equal(response.body.data.role, "RECEPTIONIST");
    assert.equal(response.body.data.isActive, true);

    assert.equal(response.body.data.password, undefined);
    assert.equal(response.body.data.passwordHash, undefined);
    assert.equal(response.body.data.createdAt, undefined);
  });

  it("GET /api/users devuelve una lista de usuarios", async () => {
    const created = await withAdmin(
      request(app).post("/api/users"),
    ).send(validUser);

    assert.equal(created.status, 201);

    const response = await withAdmin(
      request(app).get("/api/users"),
    );

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(response.body.data));

    // Administrador de testing + usuario creado.
    assert.equal(response.body.data.length, 2);

    const user = response.body.data.find(
      (item) => item.id === created.body.data.id,
    );

    assert.ok(user);
    assert.equal(user.email, validUser.email);

    // Ningun usuario debe exponer credenciales.
    for (const item of response.body.data) {
      assert.equal(item.password, undefined);
      assert.equal(item.passwordHash, undefined);
    }
  });

  it("GET /api/users/:id devuelve un usuario existente", async () => {
    const created = await withAdmin(
      request(app).post("/api/users"),
    ).send(validUser);

    assert.equal(created.status, 201);

    const userId = created.body.data.id;

    const response = await withAdmin(
      request(app).get(`/api/users/${userId}`),
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.data.id, userId);
    assert.equal(response.body.data.role, "RECEPTIONIST");
    assert.equal(response.body.data.password, undefined);
    assert.equal(response.body.data.passwordHash, undefined);
  });

  it("POST /api/users rechaza emails duplicados", async () => {
    const first = await withAdmin(
      request(app).post("/api/users"),
    ).send(validUser);

    assert.equal(first.status, 201);

    const response = await withAdmin(
      request(app).post("/api/users"),
    ).send(validUser);

    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, "EMAIL_TAKEN");
  });

  it("POST /api/users rechaza un body invalido", async () => {
    const response = await withAdmin(
      request(app).post("/api/users"),
    ).send({
      email: "no-es-email",
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  });

  it("POST /api/auth/login devuelve un Access Token valido", async () => {
    const created = await withAdmin(
      request(app).post("/api/users"),
    ).send(validUser);

    assert.equal(created.status, 201);

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: validUser.email,
        password: validUser.password,
      });

    assert.equal(response.status, 200);
    assert.equal(typeof response.body.accessToken, "string");
    assert.equal(response.body.tokenType, "Bearer");
    assert.equal(response.body.expiresIn, 900);

    const payload = verifyAccessToken(
      response.body.accessToken,
    );

    assert.equal(payload.sub, String(created.body.data.id));
    assert.equal(payload.role, "RECEPTIONIST");
    assert.equal(payload.iss, "hospital-api");
    assert.equal(payload.aud, "hospital-clients");
    assert.equal(payload.exp - payload.iat, 900);

    assert.equal(response.body.password, undefined);
    assert.equal(response.body.passwordHash, undefined);

    assert.equal(payload.password, undefined);
    assert.equal(payload.passwordHash, undefined);

    assert.equal(response.headers["cache-control"], "no-store");
  });

  it("LOGIN rechaza una contraseña incorrecta", async () => {
    const created = await withAdmin(
      request(app).post("/api/users"),
    ).send(validUser);

    assert.equal(created.status, 201);

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: validUser.email,
        password: "PasswordIncorrecta123!",
      });

    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "INVALID_CREDENTIALS");
    assert.equal(
      response.body.error.message,
      "Invalid email or password",
    );
    assert.equal(response.body.accessToken, undefined);
  });

  it("LOGIN rechaza un email inexistente", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "inexistente@example.com",
        password: validUser.password,
      });

    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "INVALID_CREDENTIALS");
    assert.equal(
      response.body.error.message,
      "Invalid email or password",
    );
    assert.equal(response.body.accessToken, undefined);
  });

  it("LOGIN rechaza un usuario inactivo", async () => {
    const created = await withAdmin(
      request(app).post("/api/users"),
    ).send(validUser);

    assert.equal(created.status, 201);

    await User.update(
      { isActive: false },
      {
        where: {
          id: created.body.data.id,
        },
      },
    );

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: validUser.email,
        password: validUser.password,
      });

    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "INVALID_CREDENTIALS");
    assert.equal(
      response.body.error.message,
      "Invalid email or password",
    );
    assert.equal(response.body.accessToken, undefined);
  });

  it("LOGIN rechaza un body invalido", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "email-invalido",
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  });
});