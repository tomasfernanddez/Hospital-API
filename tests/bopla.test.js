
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

import {
  User,
  Specialty,
  Patient,
  Doctor,
  Appointment,
} from "../src/models/index.js";

import {
  issueAccessToken,
} from "../src/utils/jwt.js";

import { withAdmin } from "./helpers/auth.js";

import {
  setupTestDatabase,
  cleanTestDatabase,
  closeTestDatabase,
} from "./setup.js";

const app = createApp();

const TEST_PASSWORD_HASH =
  "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.";

const validUser = {
  name: "Usuario de prueba",
  email: "bopla@example.com",
  password: "Password123!",
};

const validPatient = {
  firstName: "Ana",
  lastName: "Garcia",
  documentNumber: "30111222",
  birthDate: "1990-05-15",
};

let specialty;
let receptionist;

// ==========================================
// HELPERS
// ==========================================

function assertValidationError(response) {
  assert.equal(response.status, 400);

  assert.equal(
    response.body.error.code,
    "VALIDATION_ERROR",
  );
}

function assertNoCredentials(user) {
  assert.equal(user.password, undefined);
  assert.equal(user.passwordHash, undefined);
  assert.equal(user.password_hash, undefined);
}

function withUser(requestBuilder, user) {
  const token = issueAccessToken({
    id: user.id,
    role: user.role,
  });

  return requestBuilder.set(
    "Authorization",
    `Bearer ${token}`,
  );
}

// ==========================================
// TESTS
// ==========================================

describe("BOPLA - Property Level Authorization", () => {
  before(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await cleanTestDatabase();

    specialty = await Specialty.create({
      name: "Cardiología",
    });

    receptionist = await User.create({
      name: "Test Receptionist",
      email: "bopla.receptionist@example.com",
      passwordHash: TEST_PASSWORD_HASH,
      role: "RECEPTIONIST",
      isActive: true,
    });
  });

  after(async () => {
    await closeTestDatabase();
  });

  // ========================================
  // MASS ASSIGNMENT - USERS
  // ========================================

  it("POST /api/users rechaza la asignacion directa de ADMIN", async () => {
    const response = await withAdmin(
      request(app).post("/api/users"),
    ).send({
      ...validUser,
      role: "ADMIN",
    });

    assertValidationError(response);

    const user = await User.findOne({
      where: {
        email: validUser.email,
      },
    });

    assert.equal(user, null);
  });

  it("POST /api/users rechaza passwordHash enviado por el cliente", async () => {
    const response = await withAdmin(
      request(app).post("/api/users"),
    ).send({
      ...validUser,
      passwordHash: TEST_PASSWORD_HASH,
    });

    assertValidationError(response);

    const user = await User.findOne({
      where: {
        email: validUser.email,
      },
    });

    assert.equal(user, null);
  });

  it("POST /api/users rechaza isActive enviado por el cliente", async () => {
    const response = await withAdmin(
      request(app).post("/api/users"),
    ).send({
      ...validUser,
      isActive: false,
    });

    assertValidationError(response);

    const user = await User.findOne({
      where: {
        email: validUser.email,
      },
    });

    assert.equal(user, null);
  });

  it("PATCH /api/users/:id no permite modificar el rol", async () => {
    const response = await withAdmin(
      request(app).patch(
        `/api/users/${receptionist.id}`,
      ),
    ).send({
      name: "Nombre modificado",
      role: "ADMIN",
    });

    assertValidationError(response);

    await receptionist.reload();

    assert.equal(receptionist.role, "RECEPTIONIST");
    assert.equal(receptionist.name, "Test Receptionist");
  });

  it("PATCH /api/users/:id no permite modificar isActive", async () => {
    const response = await withAdmin(
      request(app).patch(
        `/api/users/${receptionist.id}`,
      ),
    ).send({
      name: "Nombre modificado",
      isActive: false,
    });

    assertValidationError(response);

    await receptionist.reload();

    assert.equal(receptionist.isActive, true);
    assert.equal(receptionist.name, "Test Receptionist");
  });

  // ========================================
  // ASIGNACION CONTROLADA DE ROLES
  // ========================================

  it("ADMIN puede asignar un rol mediante el endpoint especifico", async () => {
    const response = await withAdmin(
      request(app).patch(
        `/api/users/${receptionist.id}/role`,
      ),
    ).send({
      role: "DOCTOR",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.role, "DOCTOR");

    assertNoCredentials(response.body.data);

    await receptionist.reload();

    assert.equal(receptionist.role, "DOCTOR");
  });

  it("RECEPTIONIST no puede asignarse el rol ADMIN", async () => {
    const response = await withUser(
      request(app).patch(
        `/api/users/${receptionist.id}/role`,
      ),
      receptionist,
    ).send({
      role: "ADMIN",
    });

    assert.equal(response.status, 403);
    assert.equal(response.body.error.code, "FORBIDDEN");

    await receptionist.reload();

    assert.equal(receptionist.role, "RECEPTIONIST");
  });

  it("ADMIN no puede modificar su propio rol", async () => {
    const response = await withAdmin(
      request(app).patch("/api/users/1/role"),
    ).send({
      role: "RECEPTIONIST",
    });

    assert.equal(response.status, 403);

    assert.equal(
      response.body.error.code,
      "SELF_ROLE_CHANGE_FORBIDDEN",
    );

    const admin = await User.findByPk(1);

    assert.equal(admin.role, "ADMIN");
  });

  it("ADMIN no puede eliminar su propia cuenta", async () => {
    const response = await withAdmin(
      request(app).delete("/api/users/1"),
    );

    assert.equal(response.status, 403);

    assert.equal(
      response.body.error.code,
      "SELF_DELETE_FORBIDDEN",
    );

    const admin = await User.findByPk(1);

    assert.ok(admin);
  });

  // ========================================
  // MASS ASSIGNMENT - PATIENTS
  // ========================================

  it("POST /api/patients rechaza un ID enviado por el cliente", async () => {
    const response = await withAdmin(
      request(app).post("/api/patients"),
    ).send({
      ...validPatient,
      id: 999,
    });

    assertValidationError(response);

    assert.equal(await Patient.count(), 0);
  });

  // ========================================
  // MASS ASSIGNMENT - DOCTORS
  // ========================================

  it("POST /api/doctors rechaza la asignacion directa de userId", async () => {
    const response = await withAdmin(
      request(app).post("/api/doctors"),
    ).send({
      firstName: "Juan",
      lastName: "Garcia",
      licenseNumber: "BOPLA-001",
      specialtyId: specialty.id,
      userId: receptionist.id,
    });

    assertValidationError(response);

    assert.equal(await Doctor.count(), 0);
  });

  // ========================================
  // MASS ASSIGNMENT - NURSES
  // ========================================

  it("POST /api/nurses rechaza un ID enviado por el cliente", async () => {
    const response = await withAdmin(
      request(app).post("/api/nurses"),
    ).send({
      id: 999,
      firstName: "Maria",
      lastName: "Lopez",
      licenseNumber: "BOPLA-002",
    });

    assertValidationError(response);
  });

  // ========================================
  // MASS ASSIGNMENT - APPOINTMENTS
  // ========================================

  it("PATCH /api/appointments/:id rechaza cancelledAt enviado por el cliente", async () => {
    const patient = await Patient.create(
      validPatient,
    );

    const doctor = await Doctor.create({
      firstName: "Pedro",
      lastName: "Garcia",
      licenseNumber: "BOPLA-003",
      specialtyId: specialty.id,
    });

    const appointment = await Appointment.create({
      patientId: patient.id,
      doctorId: doctor.id,
      scheduledAt: new Date(
        Date.now() + 24 * 60 * 60 * 1000,
      ),
      durationMinutes: 30,
      reason: "Control general",
      status: "SCHEDULED",
    });

    const response = await withAdmin(
      request(app).patch(
        `/api/appointments/${appointment.id}`,
      ),
    ).send({
      status: "CANCELLED",
      cancelledAt: new Date().toISOString(),
    });

    assertValidationError(response);

    await appointment.reload();

    assert.equal(appointment.status, "SCHEDULED");
    assert.equal(appointment.cancelledAt, null);
  });

  // ========================================
  // PROTECCION DE DATOS SENSIBLES
  // ========================================

  it("Las consultas de usuarios no exponen credenciales", async () => {
    const listResponse = await withAdmin(
      request(app).get("/api/users"),
    );

    assert.equal(listResponse.status, 200);
    assert.equal(listResponse.body.data.length, 2);

    for (const user of listResponse.body.data) {
      assertNoCredentials(user);
    }

    const detailResponse = await withAdmin(
      request(app).get(
        `/api/users/${receptionist.id}`,
      ),
    );

    assert.equal(detailResponse.status, 200);

    assertNoCredentials(detailResponse.body.data);

    const searchResponse = await withAdmin(
      request(app).get("/api/users/search"),
    ).query({
      keywords: receptionist.email,
    });

    assert.equal(searchResponse.status, 200);
    assert.equal(searchResponse.body.data.length, 1);

    assertNoCredentials(searchResponse.body.data[0]);

    const profileResponse = await withUser(
      request(app).get("/api/auth/me"),
      receptionist,
    );

    assert.equal(profileResponse.status, 200);

    assertNoCredentials(profileResponse.body.data);
  });
});
