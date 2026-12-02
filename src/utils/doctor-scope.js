
import { Doctor } from "../models/index.js";
import { AppError } from "../errors/app-error.js";

export async function getDoctorScope(auth) {
  // Rechazar solicitudes sin identidad autenticada.
  if (!auth) {
    throw new AppError("Authentication is required", {
      status: 401,
      code: "UNAUTHENTICATED",
    });
  }

  // ADMIN y RECEPTIONIST no tienen
  // restricciones de pertenencia.
  if (
    auth.role === "ADMIN" ||
    auth.role === "RECEPTIONIST"
  ) {
    return null;
  }

  // Rechazar roles no contemplados.
  if (auth.role !== "DOCTOR") {
    throw new AppError(
      "Insufficient permissions for this resource",
      {
        status: 403,
        code: "FORBIDDEN",
      },
    );
  }

  // Obtener el medico asociado al usuario autenticado.
  const doctor = await Doctor.findOne({
    where: {
      userId: Number(auth.sub),
    },
    attributes: ["id"],
  });

  // Un usuario DOCTOR sin medico asociado
  // no puede acceder a recursos clinicos.
  if (!doctor) {
    throw new AppError(
      "Authenticated user has no associated doctor",
      {
        status: 403,
        code: "DOCTOR_NOT_LINKED",
      },
    );
  }

  return doctor.id;
}
