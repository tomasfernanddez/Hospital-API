
import { Router } from "express";

import {
  login,
  getAuthenticatedUser,
  refresh,
  logout,
} from "../controllers/auth.controller.js";

import {
  validateBody,
} from "../middlewares/validate-body.middleware.js";

import {
  authenticate,
} from "../middlewares/auth.middleware.js";

import { loginDto } from "../dtos/auth.dto.js";

export const authRouter = Router();

// ==========================================
// LOGIN
// ==========================================

authRouter.post(
  "/login",
  validateBody(loginDto),
  login,
);

// ==========================================
// PERFIL AUTENTICADO
// ==========================================

authRouter.get(
  "/me",
  authenticate,
  getAuthenticatedUser,
);

// ==========================================
// REFRESH TOKEN
// ==========================================

authRouter.post(
  "/refresh",
  refresh,
);

// ==========================================
// LOGOUT
// ==========================================

authRouter.post(
  "/logout",
  logout,
);
