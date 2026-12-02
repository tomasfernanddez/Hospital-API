
import { Op } from "sequelize";

import {
  Appointment,
  Patient,
  Doctor,
} from "../models/index.js";

import { AppError } from "../errors/app-error.js";

import {
  toAppointmentResponse,
} from "../dtos/appointment.dto.js";

import {
  getDoctorScope,
} from "../utils/doctor-scope.js";

import {
  getPagination,
  toPaginationResponse,
} from "../utils/pagination.js";

// Asociaciones incluidas en las respuestas.
const parties = [
  {
    model: Patient,
    as: "patient",
    attributes: ["id", "firstName", "lastName"],
  },
  {
    model: Doctor,
    as: "doctor",
    attributes: ["id", "firstName", "lastName"],
  },
];

// Orden cronologico de los turnos.
const appointmentOrder = [
  ["scheduledAt", "ASC"],
  ["id", "ASC"],
];

// ==========================================
// CONTROL DE ACCESO - BOLA
// ==========================================

async function getAppointmentScope(req) {
  const doctorId = await getDoctorScope(req.auth);

  if (doctorId === null) {
    return {};
  }

  return {
    doctorId,
  };
}

// ==========================================
// CONSULTAS
// ==========================================

// GET /api/appointments
export const listAppointments = async (req, res) => {
  const pagination = getPagination(req.query);
  const where = await getAppointmentScope(req);

  const { count, rows } =
    await Appointment.findAndCountAll({
      where,
      include: parties,
      order: appointmentOrder,
      limit: pagination.limit,
      offset: pagination.offset,
      distinct: true,
    });

  res.json({
    data: rows.map(toAppointmentResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/appointments/search
export const searchAppointments = async (req, res) => {
  const pagination = getPagination(req.query);

  const {
    doctorId,
    date,
    documentNumber,
    patientName,
  } = req.validatedQuery;

  const scope = await getAppointmentScope(req);

  const where = {
    ...scope,
  };

  const patientWhere = {};

  // Filtrar por medico.
  if (doctorId !== undefined) {
    // Impedir consultas de turnos de otro medico.
    if (
      scope.doctorId !== undefined &&
      Number(doctorId) !== Number(scope.doctorId)
    ) {
      throw new AppError(
        "Insufficient permissions for this resource",
        {
          status: 403,
          code: "FORBIDDEN",
        },
      );
    }

    where.doctorId = doctorId;
  }

  // Filtrar por fecha utilizando un rango.
  if (date !== undefined) {
    const start = new Date(`${date}T00:00:00Z`);

    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    where.scheduledAt = {
      [Op.gte]: start,
      [Op.lt]: end,
    };
  }

  // Filtrar por documento del paciente.
  if (documentNumber !== undefined) {
    patientWhere.documentNumber = documentNumber;
  }

  // Filtrar por nombre o apellido.
  if (patientName !== undefined) {
    patientWhere[Op.or] = [
      {
        firstName: {
          [Op.iLike]: `%${patientName}%`,
        },
      },
      {
        lastName: {
          [Op.iLike]: `%${patientName}%`,
        },
      },
    ];
  }

  const hasPatientFilters =
    documentNumber !== undefined ||
    patientName !== undefined;

  const include = [
    {
      ...parties[0],
      ...(hasPatientFilters
        ? {
            where: patientWhere,
            required: true,
          }
        : {}),
    },
    parties[1],
  ];

  const { count, rows } =
    await Appointment.findAndCountAll({
      where,
      include,
      order: appointmentOrder,
      limit: pagination.limit,
      offset: pagination.offset,
      distinct: true,
    });

  res.json({
    data: rows.map(toAppointmentResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/appointments/:id
export const getAppointmentById = async (req, res) => {
  const scope = await getAppointmentScope(req);

  const appointment = await Appointment.findOne({
    where: {
      id: req.resourceId,
      ...scope,
    },
    include: parties,
  });

  if (!appointment) {
    throw new AppError("Appointment not found", {
      status: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  }

  res.json({
    data: toAppointmentResponse(appointment),
  });
};

// ==========================================
// CREACION
// ==========================================

// POST /api/appointments
export const createAppointment = async (req, res) => {
  const appointment = await Appointment.create(req.dto);

  await appointment.reload({
    include: parties,
  });

  res
    .status(201)
    .location(`/api/appointments/${appointment.id}`)
    .json({
      data: toAppointmentResponse(appointment),
    });
};

// ==========================================
// ACTUALIZACION
// ==========================================

// PATCH /api/appointments/:id
export const updateAppointment = async (req, res) => {
  const appointment = await Appointment.findByPk(
    req.resourceId,
    {
      include: parties,
    },
  );

  if (!appointment) {
    throw new AppError("Appointment not found", {
      status: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  }

  const isCancelling = req.dto.status === "CANCELLED";

  if (
    isCancelling &&
    appointment.status === "CANCELLED"
  ) {
    throw new AppError(
      "Appointment is already cancelled",
      {
        status: 409,
        code: "APPOINTMENT_ALREADY_CANCELLED",
      },
    );
  }

  await appointment.update({
    ...req.dto,
    ...(isCancelling
      ? { cancelledAt: new Date() }
      : {}),
  });

  await appointment.reload({
    include: parties,
  });

  res.json({
    data: toAppointmentResponse(appointment),
  });
};

// ==========================================
// ELIMINACION
// ==========================================

// DELETE /api/appointments/:id
export const deleteAppointment = async (req, res) => {
  const appointment = await Appointment.findByPk(
    req.resourceId,
  );

  if (!appointment) {
    throw new AppError("Appointment not found", {
      status: 404,
      code: "APPOINTMENT_NOT_FOUND",
    });
  }

  await appointment.destroy();

  res.status(204).end();
};
