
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
  Doctor,
  Patient,
  Specialty,
  Appointment,
} from "../src/models/index.js";

import {
  issueAccessToken,
} from "../src/utils/jwt.js";

import {
  withAdmin,
} from "./helpers/auth.js";

import {
  setupTestDatabase,
  cleanTestDatabase,
  closeTestDatabase,
} from "./setup.js";

const app = createApp();

const TEST_PASSWORD_HASH =
  "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.";

let doctorUserA;
let doctorUserB;
let unlinkedUser;
let receptionistUser;

let doctorA;
let doctorB;

let patientA;
let patientB;

let appointmentA;
let appointmentB;

// ==========================================
// HELPERS
// ==========================================

async function createTestUser(name, email, role) {
  return User.create({
    name,
    email,
    passwordHash: TEST_PASSWORD_HASH,
    role,
    isActive: true,
  });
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

function assertResourceIds(response, expectedIds) {
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body.data));

  const actualIds = response.body.data
    .map((item) => Number(item.id))
    .sort((a, b) => a - b);

  const sortedExpectedIds = expectedIds
    .map(Number)
    .sort((a, b) => a - b);

  assert.deepEqual(actualIds, sortedExpectedIds);
}

// ==========================================
// DATOS DE PRUEBA
// ==========================================

async function createFixtures() {
  const specialty = await Specialty.create({
    name: "Cardiología",
  });

  doctorUserA = await createTestUser(
    "Doctor A",
    "doctor.a@example.com",
    "DOCTOR",
  );

  doctorUserB = await createTestUser(
    "Doctor B",
    "doctor.b@example.com",
    "DOCTOR",
  );

  unlinkedUser = await createTestUser(
    "Doctor sin vincular",
    "doctor.unlinked@example.com",
    "DOCTOR",
  );

  receptionistUser = await createTestUser(
    "Recepcionista",
    "receptionist@example.com",
    "RECEPTIONIST",
  );

  doctorA = await Doctor.create({
    firstName: "Juan",
    lastName: "Garcia",
    licenseNumber: "BOLA-001",
    specialtyId: specialty.id,
    userId: doctorUserA.id,
  });

  doctorB = await Doctor.create({
    firstName: "Pedro",
    lastName: "Lopez",
    licenseNumber: "BOLA-002",
    specialtyId: specialty.id,
    userId: doctorUserB.id,
  });

  patientA = await Patient.create({
    firstName: "Ana",
    lastName: "Martinez",
    documentNumber: "30111222",
    birthDate: "1990-05-15",
  });

  patientB = await Patient.create({
    firstName: "Ana",
    lastName: "Fernandez",
    documentNumber: "30222333",
    birthDate: "1988-08-20",
  });

  const scheduledAt = new Date(
    Date.now() + 24 * 60 * 60 * 1000,
  );

  appointmentA = await Appointment.create({
    patientId: patientA.id,
    doctorId: doctorA.id,
    scheduledAt,
    durationMinutes: 30,
    reason: "Control general",
    status: "SCHEDULED",
  });

  appointmentB = await Appointment.create({
    patientId: patientB.id,
    doctorId: doctorB.id,
    scheduledAt,
    durationMinutes: 30,
    reason: "Control general",
    status: "SCHEDULED",
  });
}

// ==========================================
// TESTS BOLA
// ==========================================

describe("BOLA - Object Level Authorization", () => {
  before(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await cleanTestDatabase();
    await createFixtures();
  });

  after(async () => {
    await closeTestDatabase();
  });

  // ========================================
  // APPOINTMENTS
  // ========================================

  it("DOCTOR solamente puede listar sus propios turnos", async () => {
    const responseA = await withUser(
      request(app).get("/api/appointments"),
      doctorUserA,
    );

    assertResourceIds(responseA, [appointmentA.id]);

    const responseB = await withUser(
      request(app).get("/api/appointments"),
      doctorUserB,
    );

    assertResourceIds(responseB, [appointmentB.id]);
  });

  it("DOCTOR puede consultar un turno propio", async () => {
    const response = await withUser(
      request(app).get(
        `/api/appointments/${appointmentA.id}`,
      ),
      doctorUserA,
    );

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.id,
      appointmentA.id,
    );
  });

  it("DOCTOR no puede consultar un turno ajeno", async () => {
    const response = await withUser(
      request(app).get(
        `/api/appointments/${appointmentB.id}`,
      ),
      doctorUserA,
    );

    assert.equal(response.status, 404);

    assert.equal(
      response.body.error.code,
      "APPOINTMENT_NOT_FOUND",
    );
  });

  it("DOCTOR solamente encuentra sus propios turnos", async () => {
    const response = await withUser(
      request(app).get("/api/appointments/search"),
      doctorUserA,
    ).query({
      patientName: "Ana",
    });

    assertResourceIds(response, [appointmentA.id]);
  });

  it("DOCTOR no puede buscar turnos de otro medico", async () => {
    const response = await withUser(
      request(app).get("/api/appointments/search"),
      doctorUserA,
    ).query({
      doctorId: doctorB.id,
    });

    assert.equal(response.status, 403);

    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );
  });

  // ========================================
  // PATIENTS
  // ========================================

  it("DOCTOR solamente puede listar sus pacientes", async () => {
    const responseA = await withUser(
      request(app).get("/api/patients"),
      doctorUserA,
    );

    assertResourceIds(responseA, [patientA.id]);

    const responseB = await withUser(
      request(app).get("/api/patients"),
      doctorUserB,
    );

    assertResourceIds(responseB, [patientB.id]);
  });

  it("DOCTOR puede consultar un paciente propio", async () => {
    const response = await withUser(
      request(app).get(
        `/api/patients/${patientA.id}`,
      ),
      doctorUserA,
    );

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.id,
      patientA.id,
    );
  });

  it("DOCTOR no puede consultar un paciente ajeno", async () => {
    const response = await withUser(
      request(app).get(
        `/api/patients/${patientB.id}`,
      ),
      doctorUserA,
    );

    assert.equal(response.status, 404);

    assert.equal(
      response.body.error.code,
      "PATIENT_NOT_FOUND",
    );
  });

  it("DOCTOR solamente encuentra pacientes propios", async () => {
    const response = await withUser(
      request(app).get("/api/patients/search"),
      doctorUserA,
    ).query({
      keywords: "Ana",
    });

    assertResourceIds(response, [patientA.id]);
  });

  // ========================================
  // MEDICO SIN VINCULACION
  // ========================================

  it("DOCTOR sin medico asociado no puede consultar recursos clinicos", async () => {
    const paths = [
      "/api/appointments",
      "/api/appointments/search?patientName=Ana",
      `/api/appointments/${appointmentA.id}`,
      "/api/patients",
      "/api/patients/search?keywords=Ana",
      `/api/patients/${patientA.id}`,
    ];

    for (const path of paths) {
      const response = await withUser(
        request(app).get(path),
        unlinkedUser,
      );

      assert.equal(response.status, 403);

      assert.equal(
        response.body.error.code,
        "DOCTOR_NOT_LINKED",
      );
    }
  });

  // ========================================
  // ADMIN Y RECEPTIONIST
  // ========================================

  it("ADMIN puede consultar todos los turnos y pacientes", async () => {
    const appointmentsResponse = await withAdmin(
      request(app).get("/api/appointments"),
    );

    assertResourceIds(appointmentsResponse, [
      appointmentA.id,
      appointmentB.id,
    ]);

    const patientsResponse = await withAdmin(
      request(app).get("/api/patients"),
    );

    assertResourceIds(patientsResponse, [
      patientA.id,
      patientB.id,
    ]);
  });

  it("RECEPTIONIST puede consultar todos los turnos y pacientes", async () => {
    const appointmentsResponse = await withUser(
      request(app).get("/api/appointments"),
      receptionistUser,
    );

    assertResourceIds(appointmentsResponse, [
      appointmentA.id,
      appointmentB.id,
    ]);

    const patientsResponse = await withUser(
      request(app).get("/api/patients"),
      receptionistUser,
    );

    assertResourceIds(patientsResponse, [
      patientA.id,
      patientB.id,
    ]);
  });
});
