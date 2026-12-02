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
import { withAdmin } from "./helpers/auth.js";

import {
  setupTestDatabase,
  cleanTestDatabase,
  closeTestDatabase,
} from "./setup.js";

const app = createApp();

const validUser = {
  name: "Administrador",
  email: "admin.me@example.com",
  password: "Admin123456!",
};

// Crear usuario utilizando autenticacion ADMIN
// e iniciar sesion para obtener su propio token.
async function createAndLogin() {
  const created = await withAdmin(
    request(app).post("/api/users"),
  ).send(validUser);

  assert.equal(created.status, 201);

  const login = await request(app)
    .post("/api/auth/login")
    .send({
      email: validUser.email,
      password: validUser.password,
    });

  assert.equal(login.status, 200);

  return {
    userId: created.body.data.id,
    token: login.body.accessToken,
  };
}

describe("Authenticated User API", () => {
  before(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await cleanTestDatabase();
  });

  after(async () => {
    await closeTestDatabase();
  });

  it("GET /api/auth/me devuelve el perfil autenticado", async () => {
    const { userId, token } = await createAndLogin();

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);

    assert.equal(response.body.data.id, userId);
    assert.equal(response.body.data.name, validUser.name);
    assert.equal(response.body.data.email, validUser.email);
    assert.equal(response.body.data.role, "RECEPTIONIST");
    assert.equal(response.body.data.isActive, true);

    assert.equal(response.body.data.password, undefined);
    assert.equal(response.body.data.passwordHash, undefined);

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );
  });

  it("GET /api/auth/me rechaza peticiones sin token", async () => {
    const response = await request(app)
      .get("/api/auth/me");

    assert.equal(response.status, 401);

    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });

  it("GET /api/auth/me rechaza usuarios desactivados", async () => {
    const { userId, token } = await createAndLogin();

    await User.update(
      { isActive: false },
      {
        where: { id: userId },
      },
    );

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 401);

    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });

  it("GET /api/auth/me rechaza usuarios eliminados", async () => {
    const { userId, token } = await createAndLogin();

    await User.destroy({
      where: { id: userId },
    });

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 401);

    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });
});