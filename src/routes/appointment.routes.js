import { Router } from "express";

import {
  listAppointments,
  searchAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  deleteAppointment,
} from "../controllers/appointment.controller.js";

import {
  authenticate,
  authorize,
} from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate-body.middleware.js";
import { validateId } from "../middlewares/validate-id.middleware.js";
import { validateQuery } from "../middlewares/validate-query.middleware.js";

import {
  createAppointmentDto,
  updateAppointmentDto,
  searchAppointmentDto,
} from "../dtos/appointment.dto.js";

export const appointmentRouter = Router();

// ==========================================
// AUTENTICACION
// ==========================================

// Todas las rutas requieren JWT valido.
appointmentRouter.use(authenticate);

// ==========================================
// CONSULTAS
// ==========================================

// Buscar turnos: todos los roles.
appointmentRouter.get(
  "/search",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  validateQuery(searchAppointmentDto),
  searchAppointments,
);

// Listar turnos: todos los roles.
appointmentRouter.get(
  "/",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  listAppointments,
);

// Obtener turno por ID: todos los roles.
appointmentRouter.get(
  "/:id",
  authorize("ADMIN", "DOCTOR", "RECEPTIONIST"),
  validateId("Appointment"),
  getAppointmentById,
);

// ==========================================
// CREACION Y MODIFICACION
// ==========================================

// Crear turno: ADMIN y RECEPTIONIST.
appointmentRouter.post(
  "/",
  authorize("ADMIN", "RECEPTIONIST"),
  validateBody(createAppointmentDto),
  createAppointment,
);

// Actualizar o cancelar turno: ADMIN y RECEPTIONIST.
appointmentRouter.patch(
  "/:id",
  authorize("ADMIN", "RECEPTIONIST"),
  validateId("Appointment"),
  validateBody(updateAppointmentDto),
  updateAppointment,
);

// ==========================================
// ELIMINACION
// ==========================================

// Eliminar turno: solamente ADMIN.
appointmentRouter.delete(
  "/:id",
  authorize("ADMIN"),
  validateId("Appointment"),
  deleteAppointment,
);