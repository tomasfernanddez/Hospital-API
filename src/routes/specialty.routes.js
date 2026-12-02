import { Router } from "express";

import {
  listSpecialties,
  getSpecialtyById,
} from "../controllers/specialty.controller.js";

import {
  authenticate,
  authorize,
} from "../middlewares/auth.middleware.js";

import { validateId } from "../middlewares/validate-id.middleware.js";

export const specialtyRouter = Router();

// ==========================================
// AUTENTICACION
// ==========================================

// Todas las rutas requieren JWT valido.
specialtyRouter.use(authenticate);

// ==========================================
// CONSULTAS
// ==========================================

// Listar especialidades: todos los roles.
specialtyRouter.get(
  "/",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  listSpecialties,
);

// Obtener especialidad por ID: todos los roles.
specialtyRouter.get(
  "/:id",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  validateId("Specialty"),
  getSpecialtyById,
);