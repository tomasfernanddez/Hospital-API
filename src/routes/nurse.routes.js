import { Router } from "express";

import {
  listNurses,
  searchNurses,
  getNurseById,
  createNurse,
  updateNurse,
  deleteNurse,
} from "../controllers/nurse.controller.js";

import {
  authenticate,
  authorize,
} from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate-body.middleware.js";
import { validateId } from "../middlewares/validate-id.middleware.js";

import {
  createNurseDto,
  updateNurseDto,
} from "../dtos/nurse.dto.js";

export const nurseRouter = Router();

// ==========================================
// AUTENTICACION
// ==========================================

// Todas las rutas requieren un JWT valido.
nurseRouter.use(authenticate);

// ==========================================
// CONSULTAS
// ==========================================

// Buscar enfermeros: todos los roles.
nurseRouter.get(
  "/search",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  searchNurses,
);

// Listar enfermeros: todos los roles.
nurseRouter.get(
  "/",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  listNurses,
);

// Obtener enfermero por ID: todos los roles.
nurseRouter.get(
  "/:id",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  validateId("Nurse"),
  getNurseById,
);

// ==========================================
// ADMINISTRACION
// ==========================================

// Crear enfermero: solamente ADMIN.
nurseRouter.post(
  "/",
  authorize("ADMIN"),
  validateBody(createNurseDto),
  createNurse,
);

// Actualizar enfermero: solamente ADMIN.
nurseRouter.patch(
  "/:id",
  authorize("ADMIN"),
  validateId("Nurse"),
  validateBody(updateNurseDto),
  updateNurse,
);

// Eliminar enfermero: solamente ADMIN.
nurseRouter.delete(
  "/:id",
  authorize("ADMIN"),
  validateId("Nurse"),
  deleteNurse,
);