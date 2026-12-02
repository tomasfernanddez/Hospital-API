
import * as yup from "yup";

const name = yup
  .string()
  .trim()
  .min(2)
  .max(120);

const email = yup
  .string()
  .trim()
  .lowercase()
  .email()
  .max(255);

const password = yup
  .string()
  .min(8)
  .max(72)
  .test(
    "bcrypt-byte-limit",
    "Password must not exceed 72 bytes",
    (value) =>
      value === undefined ||
      Buffer.byteLength(value, "utf8") <= 72,
  );

const role = yup.string().oneOf(
  ["ADMIN", "DOCTOR", "RECEPTIONIST"],
  "Role must be ADMIN, DOCTOR or RECEPTIONIST",
);

// ==========================================
// ASIGNACION DE ROLES
// ==========================================

export const assignRoleDto = yup
  .object({
    role: role.required(),
  })
  .noUnknown(
    true,
    "Unknown fields are not allowed",
  );

// ==========================================
// CREACION DE USUARIOS
// ==========================================

export const createUserDto = yup
  .object({
    name: name.required(),
    email: email.required(),
    password: password.required(),
  })
  .noUnknown(
    true,
    "Unknown fields are not allowed",
  );

// ==========================================
// ACTUALIZACION DE USUARIOS
// ==========================================

export const updateUserDto = yup
  .object({
    name,
    email,
    password,
  })
  .noUnknown(
    true,
    "Unknown fields are not allowed",
  )
  .test(
    "at-least-one",
    "At least one field is required",
    (value) =>
      Object.keys(value ?? {}).length > 0,
  );

// ==========================================
// DTO DE SALIDA
// ==========================================

export function toUserResponse(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  };
}
