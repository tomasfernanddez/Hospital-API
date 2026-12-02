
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
import jwt from "jsonwebtoken";

import { User } from "../src/models/index.js";

import {
  authenticate,
} from "../src/middlewares/auth.middleware.js";

import {
  issueAccessToken,
} from "../src/utils/jwt.js";

import {
  jwtConfig,
} from "../src/config/jwt.config.js";

import {
  setupTestDatabase,
  cleanTestDatabase,
  closeTestDatabase,
} from "./setup.js";

const app = express();

const TEST_PASSWORD_HASH =
  "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.";

// ==========================================
// RUTA DE PRUEBA
// ==========================================

app.get("/protected", authenticate, (req, res) => {
  res.status(200).json({
    data: {
      userId: Number(req.auth.sub),
      role: req.auth.role,
    },
  });
});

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

let validUser;
let receptionistUser;

async function createTestUsers() {
  const admin = await User.findByPk(1);

  assert.ok(admin);
  assert.equal(admin.role, "ADMIN");

  validUser = {
    id: admin.id,
    role: admin.role,
  };

  const receptionist = await User.create({
    name: "Test Receptionist",
    email: "test.receptionist@example.com",
    passwordHash: TEST_PASSWORD_HASH,
    role: "RECEPTIONIST",
    isActive: true,
  });

  receptionistUser = {
    id: receptionist.id,
    role: receptionist.role,
  };
}

// ==========================================
// TESTS
// ==========================================

describe("Authenticate Middleware", () => {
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

  it("Permite acceder con un token valido", async () => {
    const token = issueAccessToken(validUser);

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);

    assert.deepEqual(response.body.data, {
      userId: Number(validUser.id),
      role: "ADMIN",
    });
  });

  it("Rechaza peticiones sin Authorization", async () => {
    const response = await request(app)
      .get("/protected");

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );

    assert.equal(
      response.headers["www-authenticate"],
      "Bearer",
    );
  });

  it("Rechaza un Authorization sin token", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer");

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });

  it("Rechaza un esquema de autenticacion incorrecto", async () => {
    const token = issueAccessToken(validUser);

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Basic ${token}`);

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });

  it("Rechaza un token invalido", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer invalid-token");

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "INVALID_TOKEN",
    );
  });

  it("Rechaza un token expirado", async () => {
    const token = jwt.sign(
      {
        sub: String(validUser.id),
        role: validUser.role,
      },
      jwtConfig.secret,
      {
        algorithm: jwtConfig.algorithm,
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
        expiresIn: -1,
      },
    );

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "INVALID_TOKEN",
    );
  });

  it("Rechaza un token con el rol alterado", async () => {
    const token = issueAccessToken(receptionistUser);

    const [header, payload, signature] =
      token.split(".");

    const decoded = JSON.parse(
      Buffer.from(payload, "base64url")
        .toString("utf8"),
    );

    decoded.role = "ADMIN";

    const modifiedPayload = Buffer.from(
      JSON.stringify(decoded),
    ).toString("base64url");

    const modifiedToken =
      `${header}.${modifiedPayload}.${signature}`;

    const response = await request(app)
      .get("/protected")
      .set(
        "Authorization",
        `Bearer ${modifiedToken}`,
      );

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "INVALID_TOKEN",
    );
  });

  it("Ignora el rol simulado enviado por el cliente", async () => {
    const token = issueAccessToken(receptionistUser);

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`)
      .set("x-user-role", "ADMIN");

    assert.equal(response.status, 200);

    assert.deepEqual(response.body.data, {
      userId: Number(receptionistUser.id),
      role: "RECEPTIONIST",
    });
  });

  // ==========================================
  // NUEVOS TESTS DE SEGURIDAD
  // ==========================================

  it("Rechaza un token de un usuario desactivado", async () => {
    const token = issueAccessToken(receptionistUser);

    // Comprobar que el token funciona inicialmente.
    const initialResponse = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(initialResponse.status, 200);

    // Desactivar la cuenta.
    await User.update(
      { isActive: false },
      {
        where: {
          id: receptionistUser.id,
        },
      },
    );

    // El mismo token ya no debe permitir acceso.
    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });

  it("Rechaza un token de un usuario eliminado", async () => {
    const token = issueAccessToken(receptionistUser);

    // Comprobar que el token funciona inicialmente.
    const initialResponse = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(initialResponse.status, 200);

    // Eliminar la cuenta.
    await User.destroy({
      where: {
        id: receptionistUser.id,
      },
    });

    // El mismo token ya no debe permitir acceso.
    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "UNAUTHENTICATED",
    );
  });

  it("Rechaza un token cuando cambia el rol del usuario", async () => {
    const oldToken = issueAccessToken(validUser);

    // El administrador puede acceder inicialmente.
    const initialResponse = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${oldToken}`);

    assert.equal(initialResponse.status, 200);

    // Cambiar el rol del administrador.
    await User.update(
      { role: "RECEPTIONIST" },
      {
        where: {
          id: validUser.id,
        },
      },
    );

    // El token anterior ya no debe funcionar.
    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${oldToken}`);

    assert.equal(response.status, 401);
    assert.equal(
      response.body.error.code,
      "INVALID_TOKEN",
    );

    // Un nuevo token con el rol vigente debe funcionar.
    const newToken = issueAccessToken({
      id: validUser.id,
      role: "RECEPTIONIST",
    });

    const newResponse = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${newToken}`);

    assert.equal(newResponse.status, 200);
    assert.equal(
      newResponse.body.data.role,
      "RECEPTIONIST",
    );
  });
});
