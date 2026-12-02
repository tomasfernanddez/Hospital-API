
import {
  describe,
  it,
  before,
  beforeEach,
  after,
} from "node:test";

import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";

import { createApp } from "../src/app.js";

import {
  User,
  RefreshToken,
} from "../src/models/index.js";

import {
  generateRefreshToken,
  hashRefreshToken,
} from "../src/utils/refresh-token.js";

import {
  verifyAccessToken,
} from "../src/utils/jwt.js";

import {
  refreshTokenConfig,
} from "../src/config/refresh-token.config.js";

import {
  setupTestDatabase,
  cleanTestDatabase,
  closeTestDatabase,
} from "./setup.js";

const credentials = {
  email: "refresh.test@example.com",
  password: "Password123!",
};

const passwordHash = await bcrypt.hash(
  credentials.password,
  12,
);

let app;
let user;

// ==========================================
// HELPERS
// ==========================================

async function login() {
  const response = await request(app)
    .post("/api/auth/login")
    .send(credentials);

  assert.equal(response.status, 200);

  return response;
}

function getRefreshCookie(response) {
  const cookies =
    response.headers["set-cookie"] ?? [];

  const cookie = cookies.find((value) =>
    value.startsWith(
      `${refreshTokenConfig.cookieName}=`,
    ),
  );

  assert.ok(
    cookie,
    "Refresh token cookie was not found",
  );

  return cookie;
}

function extractRefreshToken(response) {
  const cookie = getRefreshCookie(response);

  const cookiePair = cookie.split(";")[0];

  return decodeURIComponent(
    cookiePair.slice(
      refreshTokenConfig.cookieName.length + 1,
    ),
  );
}

function withRefreshCookie(requestBuilder, token) {
  return requestBuilder.set(
    "Cookie",
    `${refreshTokenConfig.cookieName}=${token}`,
  );
}

async function findStoredToken(token) {
  return RefreshToken.findOne({
    where: {
      tokenHash: hashRefreshToken(token),
    },
  });
}

function assertInvalidRefreshToken(response) {
  assert.equal(response.status, 401);

  assert.equal(
    response.body.error.code,
    "INVALID_REFRESH_TOKEN",
  );
}

// ==========================================
// TESTS DE INTEGRACION
// ==========================================

describe("Refresh Token Authentication", () => {
  before(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await cleanTestDatabase();

    // Reiniciar los rate limiters entre pruebas.
    app = createApp();

    user = await User.create({
      name: "Refresh Test User",
      email: credentials.email,
      passwordHash,
      role: "RECEPTIONIST",
      isActive: true,
    });
  });

  after(async () => {
    await closeTestDatabase();
  });

  // ========================================
  // LOGIN
  // ========================================

  it("Login genera un access token y una cookie HttpOnly", async () => {
    const response = await login();

    assert.equal(
      typeof response.body.accessToken,
      "string",
    );

    assert.equal(
      response.body.tokenType,
      "Bearer",
    );

    assert.ok(response.body.expiresIn > 0);

    const cookie = getRefreshCookie(response);

    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    assert.match(cookie, /Path=\/api\/auth;/i);
    assert.match(cookie, /Expires=/i);

    assert.equal(
      /;\s*Secure(?:;|$)/i.test(cookie),
      refreshTokenConfig.cookieOptions.secure,
    );

    assert.equal(
      response.body.refreshToken,
      undefined,
    );

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );
  });

  it("Login persiste solamente el hash del refresh token", async () => {
    const response = await login();

    const token = extractRefreshToken(response);

    const storedToken = await findStoredToken(
      token,
    );

    assert.ok(storedToken);

    assert.equal(
      storedToken.userId,
      user.id,
    );

    assert.equal(
      storedToken.tokenHash,
      hashRefreshToken(token),
    );

    assert.notEqual(
      storedToken.tokenHash,
      token,
    );

    assert.equal(
      storedToken.revokedAt,
      null,
    );

    assert.ok(
      storedToken.expiresAt.getTime() >
        Date.now(),
    );

    assert.equal(
      await RefreshToken.count(),
      1,
    );
  });

  it("Login incorrecto no crea una sesion", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: credentials.email,
        password: "IncorrectPassword!",
      });

    assert.equal(response.status, 401);

    assert.equal(
      response.body.error.code,
      "INVALID_CREDENTIALS",
    );

    assert.equal(
      await RefreshToken.count(),
      0,
    );

    assert.equal(
      response.headers["set-cookie"],
      undefined,
    );
  });

  // ========================================
  // REFRESH Y ROTACION
  // ========================================

  it("Refresh genera nuevos tokens", async () => {
    const loginResponse = await login();

    const oldToken = extractRefreshToken(
      loginResponse,
    );

    const response = await withRefreshCookie(
      request(app).post("/api/auth/refresh"),
      oldToken,
    );

    assert.equal(response.status, 200);

    assert.equal(
      typeof response.body.accessToken,
      "string",
    );

    const newToken = extractRefreshToken(
      response,
    );

    assert.notEqual(newToken, oldToken);

    const payload = verifyAccessToken(
      response.body.accessToken,
    );

    assert.equal(
      Number(payload.sub),
      user.id,
    );

    assert.equal(
      payload.role,
      user.role,
    );

    assert.equal(
      response.body.refreshToken,
      undefined,
    );
  });

  it("Refresh revoca el token anterior y persiste uno nuevo", async () => {
    const loginResponse = await login();

    const oldToken = extractRefreshToken(
      loginResponse,
    );

    const response = await withRefreshCookie(
      request(app).post("/api/auth/refresh"),
      oldToken,
    );

    assert.equal(response.status, 200);

    const newToken = extractRefreshToken(
      response,
    );

    const oldRecord = await findStoredToken(
      oldToken,
    );

    const newRecord = await findStoredToken(
      newToken,
    );

    assert.ok(oldRecord.revokedAt instanceof Date);

    assert.equal(
      newRecord.revokedAt,
      null,
    );

    assert.equal(
      newRecord.userId,
      user.id,
    );

    assert.equal(
      await RefreshToken.count(),
      2,
    );

    assert.equal(
      await RefreshToken.count({
        where: {
          userId: user.id,
          revokedAt: null,
        },
      }),
      1,
    );
  });

  it("Refresh rechaza peticiones sin cookie", async () => {
    const response = await request(app)
      .post("/api/auth/refresh");

    assertInvalidRefreshToken(response);
  });

  it("Refresh rechaza tokens malformados", async () => {
    const response = await withRefreshCookie(
      request(app).post("/api/auth/refresh"),
      "invalid-token",
    );

    assertInvalidRefreshToken(response);
  });

  it("Refresh rechaza tokens inexistentes", async () => {
    const token = generateRefreshToken();

    const response = await withRefreshCookie(
      request(app).post("/api/auth/refresh"),
      token,
    );

    assertInvalidRefreshToken(response);
  });

  it("Refresh rechaza tokens expirados", async () => {
    const loginResponse = await login();

    const token = extractRefreshToken(
      loginResponse,
    );

    const storedToken = await findStoredToken(
      token,
    );

    await storedToken.update({
      expiresAt: new Date(Date.now() - 1000),
    });

    const response = await withRefreshCookie(
      request(app).post("/api/auth/refresh"),
      token,
    );

    assertInvalidRefreshToken(response);

    assert.equal(
      await RefreshToken.count(),
      1,
    );
  });

  // ========================================
  // DETECCION DE REUTILIZACION
  // ========================================

  it("Refresh rechaza la reutilizacion de un token revocado", async () => {
    const loginResponse = await login();

    const oldToken = extractRefreshToken(
      loginResponse,
    );

    const rotationResponse =
      await withRefreshCookie(
        request(app).post("/api/auth/refresh"),
        oldToken,
      );

    assert.equal(
      rotationResponse.status,
      200,
    );

    const reuseResponse =
      await withRefreshCookie(
        request(app).post("/api/auth/refresh"),
        oldToken,
      );

    assertInvalidRefreshToken(reuseResponse);
  });

  it("La reutilizacion revoca todas las sesiones del usuario sin afectar a otros usuarios", async () => {
    const firstLogin = await login();
    const secondLogin = await login();

    const firstToken = extractRefreshToken(
      firstLogin,
    );

    const secondToken = extractRefreshToken(
      secondLogin,
    );

    const otherUser = await User.create({
      name: "Other Refresh User",
      email: "other.refresh@example.com",
      passwordHash,
      role: "RECEPTIONIST",
      isActive: true,
    });

    const otherLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: otherUser.email,
        password: credentials.password,
      });

    assert.equal(otherLogin.status, 200);

    const otherToken = extractRefreshToken(
      otherLogin,
    );

    const rotationResponse =
      await withRefreshCookie(
        request(app).post("/api/auth/refresh"),
        firstToken,
      );

    assert.equal(
      rotationResponse.status,
      200,
    );

    const rotatedToken = extractRefreshToken(
      rotationResponse,
    );

    const reuseResponse =
      await withRefreshCookie(
        request(app).post("/api/auth/refresh"),
        firstToken,
      );

    assertInvalidRefreshToken(reuseResponse);

    for (const token of [
      firstToken,
      secondToken,
      rotatedToken,
    ]) {
      const storedToken = await findStoredToken(
        token,
      );

      assert.ok(
        storedToken.revokedAt instanceof Date,
      );
    }

    assert.equal(
      await RefreshToken.count({
        where: {
          userId: user.id,
          revokedAt: null,
        },
      }),
      0,
    );

    const otherRecord = await findStoredToken(
      otherToken,
    );

    assert.equal(otherRecord.revokedAt, null);
  });

  // ========================================
  // ESTADO DEL USUARIO
  // ========================================

  it("Refresh rechaza usuarios desactivados", async () => {
    const loginResponse = await login();

    const token = extractRefreshToken(
      loginResponse,
    );

    await user.update({
      isActive: false,
    });

    const response = await withRefreshCookie(
      request(app).post("/api/auth/refresh"),
      token,
    );

    assertInvalidRefreshToken(response);

    const storedToken = await findStoredToken(
      token,
    );

    assert.ok(
      storedToken.revokedAt instanceof Date,
    );
  });

  it("Refresh rechaza usuarios eliminados", async () => {
    const loginResponse = await login();

    const token = extractRefreshToken(
      loginResponse,
    );

    await user.destroy();

    const response = await withRefreshCookie(
      request(app).post("/api/auth/refresh"),
      token,
    );

    assertInvalidRefreshToken(response);

    assert.equal(
      await findStoredToken(token),
      null,
    );
  });

  it("Refresh emite un JWT con el rol actualizado", async () => {
    const loginResponse = await login();

    const token = extractRefreshToken(
      loginResponse,
    );

    await user.update({
      role: "DOCTOR",
    });

    const response = await withRefreshCookie(
      request(app).post("/api/auth/refresh"),
      token,
    );

    assert.equal(response.status, 200);

    const payload = verifyAccessToken(
      response.body.accessToken,
    );

    assert.equal(payload.role, "DOCTOR");

    assert.equal(
      Number(payload.sub),
      user.id,
    );
  });

  // ========================================
  // LOGOUT
  // ========================================

  it("Logout revoca el refresh token", async () => {
    const loginResponse = await login();

    const token = extractRefreshToken(
      loginResponse,
    );

    const response = await withRefreshCookie(
      request(app).post("/api/auth/logout"),
      token,
    );

    assert.equal(response.status, 204);

    const storedToken = await findStoredToken(
      token,
    );

    assert.ok(
      storedToken.revokedAt instanceof Date,
    );
  });

  it("Logout elimina la cookie del cliente", async () => {
    const loginResponse = await login();

    const token = extractRefreshToken(
      loginResponse,
    );

    const response = await withRefreshCookie(
      request(app).post("/api/auth/logout"),
      token,
    );

    assert.equal(response.status, 204);

    const cookie = getRefreshCookie(response);

    assert.ok(
      cookie.startsWith(
        `${refreshTokenConfig.cookieName}=;`,
      ),
    );

    assert.match(cookie, /Expires=/i);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /Path=\/api\/auth;/i);

    const expiresMatch = cookie.match(
      /Expires=([^;]+)/i,
    );

    assert.ok(expiresMatch);

    assert.ok(
      Date.parse(expiresMatch[1]) <= Date.now(),
    );
  });

  it("No permite renovar una sesion despues del logout", async () => {
    const loginResponse = await login();

    const token = extractRefreshToken(
      loginResponse,
    );

    const logoutResponse =
      await withRefreshCookie(
        request(app).post("/api/auth/logout"),
        token,
      );

    assert.equal(logoutResponse.status, 204);

    const refreshResponse =
      await withRefreshCookie(
        request(app).post("/api/auth/refresh"),
        token,
      );

    assertInvalidRefreshToken(refreshResponse);
  });

  it("Logout sin una sesion devuelve 204", async () => {
    const response = await request(app)
      .post("/api/auth/logout");

    assert.equal(response.status, 204);
  });

  it("El access token vigente conserva su validez despues del logout", async () => {
    const loginResponse = await login();

    const accessToken =
      loginResponse.body.accessToken;

    const refreshToken = extractRefreshToken(
      loginResponse,
    );

    const logoutResponse =
      await withRefreshCookie(
        request(app).post("/api/auth/logout"),
        refreshToken,
      );

    assert.equal(logoutResponse.status, 204);

    const response = await request(app)
      .get("/api/auth/me")
      .set(
        "Authorization",
        `Bearer ${accessToken}`,
      );

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.id,
      user.id,
    );
  });

  // ========================================
  // PROTECCIONES ADICIONALES
  // ========================================

  it("Rechaza operaciones desde origenes no autorizados", async () => {
    const endpoints = [
      "/api/auth/login",
      "/api/auth/refresh",
      "/api/auth/logout",
    ];

    for (const endpoint of endpoints) {
      const response = await request(app)
        .post(endpoint)
        .set(
          "Origin",
          "https://unauthorized.example.com",
        );

      assert.equal(response.status, 403);

      assert.equal(
        response.body.error.code,
        "FORBIDDEN",
      );
    }
  });

  it("Solo una renovacion simultanea del mismo token puede ser exitosa", async () => {
    const loginResponse = await login();

    const token = extractRefreshToken(
      loginResponse,
    );

    const responses = await Promise.all([
      withRefreshCookie(
        request(app).post("/api/auth/refresh"),
        token,
      ),

      withRefreshCookie(
        request(app).post("/api/auth/refresh"),
        token,
      ),
    ]);

    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    assert.deepEqual(statuses, [200, 401]);

    // La reutilizacion detectada debe revocar
    // tambien el token recien generado.
    assert.equal(
      await RefreshToken.count({
        where: {
          userId: user.id,
          revokedAt: null,
        },
      }),
      0,
    );

    assert.equal(
      await RefreshToken.count({
        where: {
          userId: user.id,
        },
      }),
      2,
    );
  });

  it("Refresh aplica rate limiting", async () => {
    for (let index = 0; index < 30; index++) {
      const response = await request(app)
        .post("/api/auth/refresh");

      assertInvalidRefreshToken(response);
    }

    const response = await request(app)
      .post("/api/auth/refresh");

    assert.equal(response.status, 429);

    assert.equal(
      response.body.error.code,
      "TOO_MANY_REQUESTS",
    );

    assert.ok(response.headers["retry-after"]);
  });

  it("Logout aplica rate limiting", async () => {
    for (let index = 0; index < 30; index++) {
      const response = await request(app)
        .post("/api/auth/logout");

      assert.equal(response.status, 204);
    }

    const response = await request(app)
      .post("/api/auth/logout");

    assert.equal(response.status, 429);

    assert.equal(
      response.body.error.code,
      "TOO_MANY_REQUESTS",
    );

    assert.ok(response.headers["retry-after"]);
  });
});
