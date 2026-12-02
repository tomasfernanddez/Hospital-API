import { Router } from "express";

import * as controller from "../controllers/patient.controller.js";

import { authenticate, authorize } from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate-body.middleware.js";
import { validateId } from "../middlewares/validate-id.middleware.js";

import {
  createPatientDto,
  updatePatientDto,
} from "../dtos/patient.dto.js";

export const patientRouter = Router();

// ==========================================
// AUTENTICACION
// ==========================================

// Todas las rutas de pacientes requieren JWT válido.
patientRouter.use(authenticate);

// ==========================================
// CONSULTAS
// ==========================================

// Buscar pacientes: todos los roles.
patientRouter.get(
  "/search",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  controller.searchPatients,
);

// Listar pacientes: todos los roles.
patientRouter.get(
  "/",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  controller.listPatients,
);

// Obtener paciente por ID: todos los roles.
patientRouter.get(
  "/:id",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  validateId("Patient"),
  controller.getPatientById,
);

// ==========================================
// CREACION Y MODIFICACION
// ==========================================

// Crear paciente: ADMIN y RECEPTIONIST.
patientRouter.post(
  "/",
  authorize("ADMIN", "RECEPTIONIST"),
  validateBody(createPatientDto),
  controller.createPatient,
);

// Actualizar paciente: ADMIN y RECEPTIONIST.
patientRouter.patch(
  "/:id",
  authorize("ADMIN", "RECEPTIONIST"),
  validateId("Patient"),
  validateBody(updatePatientDto),
  controller.updatePatient,
);

// ==========================================
// ELIMINACION
// ==========================================

// Eliminar paciente: solamente ADMIN.
patientRouter.delete(
  "/:id",
  authorize("ADMIN"),
  validateId("Patient"),
  controller.deletePatient,
);