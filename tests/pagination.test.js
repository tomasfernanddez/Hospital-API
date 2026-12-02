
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
  Patient,
  Doctor,
  Specialty,
  Appointment,
} from "../src/models/index.js";

import { issueAccessToken } from "../src/utils/jwt.js";
import { withAdmin } from "./helpers/auth.js";

import {
  setupTestDatabase,
  cleanTestDatabase,
  closeTestDatabase,
} from "./setup.js";

const app = createApp();

const TEST_PASSWORD_HASH =
  "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.";

// ==========================================
// HELPERS
// ==========================================

async function createPatients(quantity) {
  const patients = [];

  for (let index = 1; index <= quantity; index++) {
    const patient = await Patient.create({
      firstName: "Paciente",
      lastName: `Prueba ${index}`,
      documentNumber: String(30000000 + index),
      birthDate: "1990-05-15",
    });

    patients.push(patient);
  }

  return patients;
}

function assertPagination(
  response,
  { page, limit, total, totalPages },
) {
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body.data));

  assert.deepEqual(response.body.pagination, {
    page,
    limit,
    total,
    totalPages,
  });

  assert.ok(response.body.data.length <= limit);
}

function assertValidationError(response) {
  assert.equal(response.status, 400);

  assert.equal(
    response.body.error.code,
    "VALIDATION_ERROR",
  );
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
// DATOS DE PRUEBA PARA BOLA
// ==========================================

async function createBolaFixtures() {
  const specialty = await Specialty.create({
    name: "Cardiología",
  });

  const doctorUserA = await User.create({
    name: "Doctor A",
    email: "pagination.doctor.a@example.com",
    passwordHash: TEST_PASSWORD_HASH,
    role: "DOCTOR",
    isActive: true,
  });

  const doctorUserB = await User.create({
    name: "Doctor B",
    email: "pagination.doctor.b@example.com",
    passwordHash: TEST_PASSWORD_HASH,
    role: "DOCTOR",
    isActive: true,
  });

  const doctorA = await Doctor.create({
    firstName: "Juan",
    lastName: "Garcia",
    licenseNumber: "PAGE-001",
    specialtyId: specialty.id,
    userId: doctorUserA.id,
  });

  const doctorB = await Doctor.create({
    firstName: "Pedro",
    lastName: "Lopez",
    licenseNumber: "PAGE-002",
    specialtyId: specialty.id,
    userId: doctorUserB.id,
  });

  const [
    patientA,
    patientB,
    patientC,
  ] = await createPatients(3);

  const baseTime =
    Date.now() + 24 * 60 * 60 * 1000;

  async function createAppointment(
    doctor,
    patient,
    hourOffset,
  ) {
    return Appointment.create({
      doctorId: doctor.id,
      patientId: patient.id,
      scheduledAt: new Date(
        baseTime + hourOffset * 60 * 60 * 1000,
      ),
      durationMinutes: 30,
      reason: "Control general",
      status: "SCHEDULED",
    });
  }

  // Doctor A: tres turnos, dos pacientes.
  // El paciente A tiene dos turnos.
  const appointmentA1 = await createAppointment(
    doctorA,
    patientA,
    0,
  );

  const appointmentA2 = await createAppointment(
    doctorA,
    patientA,
    1,
  );

  const appointmentA3 = await createAppointment(
    doctorA,
    patientB,
    2,
  );

  // Doctor B: un turno, un paciente.
  const appointmentB1 = await createAppointment(
    doctorB,
    patientC,
    3,
  );

  return {
    doctorUserA,
    doctorUserB,
    doctorA,
    doctorB,
    patientA,
    patientB,
    patientC,
    appointmentA1,
    appointmentA2,
    appointmentA3,
    appointmentB1,
  };
}

// ==========================================
// TESTS DE PAGINACION
// ==========================================

describe("Pagination - Resource Consumption", () => {
  before(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await cleanTestDatabase();
  });

  after(async () => {
    await closeTestDatabase();
  });

  it("Aplica una paginacion predeterminada de 20 registros", async () => {
    await createPatients(25);

    const response = await withAdmin(
      request(app).get("/api/patients"),
    );

    assertPagination(response, {
      page: 1,
      limit: 20,
      total: 25,
      totalPages: 2,
    });

    assert.equal(response.body.data.length, 20);
  });

  it("Permite establecer un limite personalizado", async () => {
    await createPatients(12);

    const response = await withAdmin(
      request(app).get("/api/patients"),
    ).query({
      limit: 5,
    });

    assertPagination(response, {
      page: 1,
      limit: 5,
      total: 12,
      totalPages: 3,
    });

    assert.equal(response.body.data.length, 5);
  });

  it("Devuelve los registros correctos de la segunda pagina", async () => {
    const patients = await createPatients(12);

    const response = await withAdmin(
      request(app).get("/api/patients"),
    ).query({
      page: 2,
      limit: 5,
    });

    assertPagination(response, {
      page: 2,
      limit: 5,
      total: 12,
      totalPages: 3,
    });

    assert.deepEqual(
      response.body.data.map((item) => item.id),
      patients.slice(5, 10).map((item) => item.id),
    );
  });

  it("Devuelve un array vacio cuando la pagina supera los resultados", async () => {
    await createPatients(3);

    const response = await withAdmin(
      request(app).get("/api/patients"),
    ).query({
      page: 5,
      limit: 2,
    });

    assertPagination(response, {
      page: 5,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    assert.deepEqual(response.body.data, []);
  });

  it("Rechaza un limite superior a 100", async () => {
    const response = await withAdmin(
      request(app).get("/api/patients"),
    ).query({
      limit: 101,
    });

    assertValidationError(response);
  });

  it("Rechaza numeros de pagina invalidos", async () => {
    const invalidPages = [
      "0",
      "-1",
      "1.5",
      "abc",
      "",
      "9007199254740992",
    ];

    for (const page of invalidPages) {
      const response = await withAdmin(
        request(app).get("/api/patients"),
      ).query({ page });

      assertValidationError(response);
    }
  });

  it("Rechaza limites invalidos", async () => {
    const invalidLimits = [
      "0",
      "-5",
      "2.5",
      "abc",
      "",
    ];

    for (const limit of invalidLimits) {
      const response = await withAdmin(
        request(app).get("/api/patients"),
      ).query({ limit });

      assertValidationError(response);
    }
  });

  it("Rechaza un offset excesivo", async () => {
    const response = await withAdmin(
      request(app).get("/api/patients"),
    ).query({
      page: 100002,
      limit: 1,
    });

    assertValidationError(response);
  });

  it("Rechaza parametros de paginacion repetidos", async () => {
    const response = await withAdmin(
      request(app).get(
        "/api/patients?page=1&page=2",
      ),
    );

    assertValidationError(response);
  });

  it("Aplica la paginacion despues de filtrar una busqueda", async () => {
    await createPatients(10);

    await Patient.create({
      firstName: "Carlos",
      lastName: "Garcia",
      documentNumber: "40111222",
      birthDate: "1985-01-10",
    });

    const response = await withAdmin(
      request(app).get("/api/patients/search"),
    ).query({
      keywords: "Paciente",
      page: 2,
      limit: 3,
    });

    assertPagination(response, {
      page: 2,
      limit: 3,
      total: 10,
      totalPages: 4,
    });

    assert.equal(response.body.data.length, 3);

    for (const patient of response.body.data) {
      assert.equal(patient.firstName, "Paciente");
    }
  });

  it("Todos los recursos incluyen metadatos de paginacion", async () => {
    const paths = [
      "/api/patients",
      "/api/doctors",
      "/api/nurses",
      "/api/specialties",
      "/api/appointments",
      "/api/users",
    ];

    for (const path of paths) {
      const response = await withAdmin(
        request(app).get(path),
      ).query({
        page: 1,
        limit: 10,
      });

      // Solo Users tiene un registro inicial:
      // el administrador de testing.
      const total = path === "/api/users" ? 1 : 0;

      assertPagination(response, {
        page: 1,
        limit: 10,
        total,
        totalPages: total === 0 ? 0 : 1,
      });
    }
  });

  // ========================================
  // PAGINACION Y BOLA
  // ========================================

  it("La paginacion de turnos respeta el alcance del medico", async () => {
    const fixtures = await createBolaFixtures();

    const response = await withUser(
      request(app).get("/api/appointments"),
      fixtures.doctorUserA,
    ).query({
      page: 1,
      limit: 2,
    });

    assertPagination(response, {
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    assert.deepEqual(
      response.body.data.map((item) => item.id),
      [
        fixtures.appointmentA1.id,
        fixtures.appointmentA2.id,
      ],
    );

    const adminResponse = await withAdmin(
      request(app).get("/api/appointments"),
    ).query({
      limit: 10,
    });

    assertPagination(adminResponse, {
      page: 1,
      limit: 10,
      total: 4,
      totalPages: 1,
    });
  });

  it("La paginacion de pacientes respeta el alcance del medico", async () => {
    const fixtures = await createBolaFixtures();

    const response = await withUser(
      request(app).get("/api/patients"),
      fixtures.doctorUserA,
    ).query({
      limit: 10,
    });

    assertPagination(response, {
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
    });

    assert.deepEqual(
      response.body.data.map((item) => item.id),
      [
        fixtures.patientA.id,
        fixtures.patientB.id,
      ],
    );
  });

  it("No duplica pacientes con multiples turnos entre paginas", async () => {
    const fixtures = await createBolaFixtures();

    for (const [page, expectedId] of [
      [1, fixtures.patientA.id],
      [2, fixtures.patientB.id],
    ]) {
      const response = await withUser(
        request(app).get("/api/patients"),
        fixtures.doctorUserA,
      ).query({
        page,
        limit: 1,
      });

      assertPagination(response, {
        page,
        limit: 1,
        total: 2,
        totalPages: 2,
      });

      assert.deepEqual(
        response.body.data.map((item) => item.id),
        [expectedId],
      );
    }
  });

  it("La busqueda paginada de turnos conserva los filtros y BOLA", async () => {
    const fixtures = await createBolaFixtures();

    const response = await withUser(
      request(app).get("/api/appointments/search"),
      fixtures.doctorUserA,
    ).query({
      doctorId: fixtures.doctorA.id,
      patientName: "Paciente",
      page: 2,
      limit: 2,
    });

    assertPagination(response, {
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    assert.deepEqual(
      response.body.data.map((item) => item.id),
      [fixtures.appointmentA3.id],
    );
  });
});
