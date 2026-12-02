
import { Router } from "express";

import * as controller from "../controllers/user.controller.js";

import {
  authenticate,
  authorize,
} from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate-body.middleware.js";
import { validateUserId } from "../middlewares/validate-id.middleware.js";

import {
  createUserDto,
  updateUserDto,
  assignRoleDto,
} from "../dtos/user.dto.js";

export const userRouter = Router();

// ==========================================
// AUTENTICACION Y AUTORIZACION
// ==========================================

userRouter.use(
  authenticate,
  authorize("ADMIN"),
);

// ==========================================
// CONSULTAS
// ==========================================

userRouter.get(
  "/search",
  controller.search,
);

userRouter.get(
  "/",
  controller.list,
);

userRouter.get(
  "/:id",
  validateUserId,
  controller.getById,
);

// ==========================================
// ADMINISTRACION
// ==========================================

userRouter.post(
  "/",
  validateBody(createUserDto),
  controller.create,
);

// Asignacion administrativa de roles.
userRouter.patch(
  "/:id/role",
  validateUserId,
  validateBody(assignRoleDto),
  controller.assignRole,
);

userRouter.patch(
  "/:id",
  validateUserId,
  validateBody(updateUserDto),
  controller.update,
);

userRouter.delete(
  "/:id",
  validateUserId,
  controller.remove,
);
