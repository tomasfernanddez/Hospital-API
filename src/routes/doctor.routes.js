import { Router } from "express";

import {
  listDoctors,
  searchDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from "../controllers/doctor.controller.js";

import {
  authenticate,
  authorize,
} from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate-body.middleware.js";
import { validateId } from "../middlewares/validate-id.middleware.js";

import {
  createDoctorDto,
  updateDoctorDto,
} from "../dtos/doctor.dto.js";

export const doctorRouter = Router();

// ==========================================
// AUTENTICACION
// ==========================================

// Todas las rutas requieren un JWT valido.
doctorRouter.use(authenticate);

// ==========================================
// CONSULTAS
// ==========================================

// Buscar medicos: todos los roles.
doctorRouter.get(
  "/search",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  searchDoctors,
);

// Listar medicos: todos los roles.
doctorRouter.get(
  "/",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  listDoctors,
);

// Obtener medico por ID: todos los roles.
doctorRouter.get(
  "/:id",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  validateId("Doctor"),
  getDoctorById,
);

// ==========================================
// ADMINISTRACION
// ==========================================

// Crear medico: solamente ADMIN.
doctorRouter.post(
  "/",
  authorize("ADMIN"),
  validateBody(createDoctorDto),
  createDoctor,
);

// Actualizar medico: solamente ADMIN.
doctorRouter.patch(
  "/:id",
  authorize("ADMIN"),
  validateId("Doctor"),
  validateBody(updateDoctorDto),
  updateDoctor,
);

// Eliminar medico: solamente ADMIN.
doctorRouter.delete(
  "/:id",
  authorize("ADMIN"),
  validateId("Doctor"),
  deleteDoctor,
);