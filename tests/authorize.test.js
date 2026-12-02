
import {
  describe,
  it,
  before,
  beforeEach,
  after,
} from "node:test";

import assert from "node:assert/strict";

import express from "express";
import request from "supertest";

import { User } from "../src/models/index.js";

import {
  authenticate,
  authorize,
} from "../src/middlewares/auth.middleware.js";

import {
  issueAccessToken,
} from "../src/utils/jwt.js";

import {
  setupTestDatabase,
  cleanTestDatabase,
  closeTestDatabase,
} from "./setup.js";

const app = express();

const TEST_PASSWORD_HASH =
  "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.";

// ==========================================
// RUTAS DE PRUEBA
// ==========================================

// Ruta exclusiva de administradores.
app.get(
  "/admin",
  authenticate,
  authorize("ADMIN"),
  (req, res) => {
    res.json({
      data: {
        role: req.auth.role,
      },
    });
  },
);

// Ruta para administradores y recepcionistas.
app.get(
  "/management",
  authenticate,
  authorize("ADMIN", "RECEPTIONIST"),
  (req, res) => {
    res.json({
      data: {
        role: req.auth.role,
      },
    });
  },
);

// Ruta disponible para los tres roles.
app.get(
  "/shared",
  authenticate,
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  (req, res) => {
    res.json({
      data: {
        role: req.auth.role,
      },
    });
  },
);

// Comprobar authorize sin authenticate.
app.get(
  "/authorization-only",
  authorize("ADMIN"),
  (req, res) => {
    res.status(200).json({ data: {} });
  },
);

// Adaptador de errores.
app.use((error, req, res, next) => {
  res.status(error.status ?? 500).json({
    error: {
      code: error.code ?? "INTERNAL_ERROR",
      message: error.message,
    },
  });
});

// ==========================================
// USUARIOS DE PRUEBA
// ==========================================

let testUsers = {};

async function createTestUsers() {
  const admin = await User.findByPk(1);

  assert.ok(admin);
  assert.equal(admin.role, "ADMIN");

  const doctor = await User.create({
    name: "Test Doctor",
    email: "test.doctor@example.com",
    passwordHash: TEST_PASSWORD_HASH,
    role: "DOCTOR",
    isActive: true,
  });

  const receptionist = await User.create({
    name: "Test Receptionist",
    email: "test.receptionist@example.com",
    passwordHash: TEST_PASSWORD_HASH,
    role: "RECEPTIONIST",
    isActive: true,
  });

  testUsers = {
    ADMIN: admin,
    DOCTOR: doctor,
    RECEPTIONIST: receptionist,
  };
}

function tokenFor(role) {
  const user = testUsers[role];

  assert.ok(user);

  return issueAccessToken({
    id: user.id,
    role: user.role,
  });
}

// ==========================================
// TESTS
// ==========================================

describe("Authorize Middleware", () => {
  before(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await cleanTestDatabase();
    await createTestUsers();
  });

  after(async () => {
    await closeTestDatabase();
  });

  it("Permite acceder a ADMIN en una ruta administrativa", async () => {
    const response = await request(app)
      .get("/admin")
      .set(
        "Authorization",
        `Bearer ${tokenFor("ADMIN")}`,
      );

    assert.equal(response.status, 200);
    assert.equal(response.body.data.role, "ADMIN");
  });

  it("Rechaza a DOCTOR en una ruta administrativa", async () => {
    const response = await request(app)
      .get("/admin")
      .set(
        "Authorization",
        `Bearer ${tokenFor("DOCTOR")}`,
      );

    assert.equal(response.status, 403);
    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );
  });

  it("Rechaza a RECEPTIONIST en una ruta administrativa", async () => {
    const response = await request(app)
      .get("/admin")
      .set(
        "Authorization",
        `Bearer ${tokenFor("RECEPTIONIST")}`,
      );

    assert.equal(response.status, 403);
    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );
  });

  it("Permite acceder a RECEPTIONIST en una ruta compartida con ADMIN", async () => {
    const response = await request(app)
      .get("/management")
      .set(
        "Authorization",
        `Bearer ${tokenFor("RECEPTIONIST")}`,
      );

    assert.equal(response.status, 200);
    assert.equal(
      response.body.data.role,
      "RECEPTIONIST",
    );
  });

  it("Rechaza a DOCTOR en una ruta para ADMIN y RECEPTIONIST", async () => {
    const response = await request(app)
      .get("/management")
      .set(
        "Authorization",
        `Bearer ${tokenFor("DOCTOR")}`,
      );

    assert.equal(response.status, 403);
    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );
  });

  it("Permite acceder a los tres roles en una ruta compartida", async () => {
    const roles = [
      "ADMIN",
      "DOCTOR",
      "RECEPTIONIST",
    ];

    for (const role of roles) {
      const response = await request(app)
        .get("/shared")
        .set(
          "Authorization",
          `Bearer ${tokenFor(role)}`,
        );

      assert.equal(response.status, 200);
      assert.equal(response.body.data.role, role);
    }
  });

  it("Devuelve 401 si no existe un usuario autenticado", async () => {
    const response = await request(app)
      .get("/admin");

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });

  it("Impide obtener permisos mediante x-user-role", async () => {
    const response = await request(app)
      .get("/admin")
      .set(
        "Authorization",
        `Bearer ${tokenFor("RECEPTIONIST")}`,
      )
      .set("x-user-role", "ADMIN");

    assert.equal(response.status, 403);
    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );
  });

  it("Rechaza una solicitud si authorize no recibe identidad autenticada", async () => {
    const response = await request(app)
      .get("/authorization-only")
      .set(
        "Authorization",
        `Bearer ${tokenFor("ADMIN")}`,
      );

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });

  it("Rechaza configuraciones de roles invalidas", () => {
    assert.throws(
      () => authorize(),
      /authorize requires at least one valid role/,
    );

    assert.throws(
      () => authorize("SUPER_ADMIN"),
      /authorize requires at least one valid role/,
    );
  });
});
