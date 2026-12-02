
import {
  Op,
  ForeignKeyConstraintError,
} from "sequelize";

import {
  Patient,
  Appointment,
} from "../models/index.js";

import { AppError } from "../errors/app-error.js";
import { toPatientResponse } from "../dtos/patient.dto.js";

import {
  getDoctorScope,
} from "../utils/doctor-scope.js";

import {
  getPagination,
  toPaginationResponse,
} from "../utils/pagination.js";

// ==========================================
// CONTROL DE ACCESO - BOLA
// ==========================================

async function getPatientScope(req) {
  const doctorId = await getDoctorScope(req.auth);

  // ADMIN y RECEPTIONIST tienen acceso general.
  if (doctorId === null) {
    return {};
  }

  // DOCTOR solamente puede consultar pacientes
  // vinculados a sus propios turnos.
  return {
    include: [
      {
        model: Appointment,
        as: "appointments",
        attributes: [],
        required: true,
        where: {
          doctorId,
        },
      },
    ],
  };
}

// ==========================================
// CONSULTAS
// ==========================================

// GET /api/patients
export const listPatients = async (req, res) => {
  const pagination = getPagination(req.query);
  const scope = await getPatientScope(req);

  const { count, rows } = await Patient.findAndCountAll({
    ...scope,
    order: [["id", "ASC"]],
    limit: pagination.limit,
    offset: pagination.offset,
    distinct: true,
  });

  res.json({
    data: rows.map(toPatientResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/patients/search
export const searchPatients = async (req, res) => {
  const pagination = getPagination(req.query);

  const keywords = String(
    req.query.keywords ?? "",
  ).trim();

  const scope = await getPatientScope(req);

  const { count, rows } = await Patient.findAndCountAll({
    ...scope,
    where: {
      [Op.or]: [
        {
          firstName: {
            [Op.iLike]: `%${keywords}%`,
          },
        },
        {
          lastName: {
            [Op.iLike]: `%${keywords}%`,
          },
        },
      ],
    },
    order: [["id", "ASC"]],
    limit: pagination.limit,
    offset: pagination.offset,
    distinct: true,
  });

  res.json({
    data: rows.map(toPatientResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/patients/:id
export const getPatientById = async (req, res) => {
  const scope = await getPatientScope(req);

  const patient = await Patient.findOne({
    ...scope,
    where: {
      id: req.resourceId,
    },
    subQuery: false,
  });

  if (!patient) {
    throw new AppError("Patient not found", {
      status: 404,
      code: "PATIENT_NOT_FOUND",
    });
  }

  res.json({
    data: toPatientResponse(patient),
  });
};

// ==========================================
// CREACION
// ==========================================

// POST /api/patients
export const createPatient = async (req, res) => {
  const patient = await Patient.create(req.dto);

  res
    .status(201)
    .location(`/api/patients/${patient.id}`)
    .json({
      data: toPatientResponse(patient),
    });
};

// ==========================================
// ACTUALIZACION
// ==========================================

// PATCH /api/patients/:id
export const updatePatient = async (req, res) => {
  const patient = await Patient.findByPk(
    req.resourceId,
  );

  if (!patient) {
    throw new AppError("Patient not found", {
      status: 404,
      code: "PATIENT_NOT_FOUND",
    });
  }

  await patient.update(req.dto);

  res.json({
    data: toPatientResponse(patient),
  });
};

// ==========================================
// ELIMINACION
// ==========================================

// DELETE /api/patients/:id
export const deletePatient = async (req, res) => {
  const patient = await Patient.findByPk(
    req.resourceId,
  );

  if (!patient) {
    throw new AppError("Patient not found", {
      status: 404,
      code: "PATIENT_NOT_FOUND",
    });
  }

  try {
    await patient.destroy();
  } catch (error) {
    if (error instanceof ForeignKeyConstraintError) {
      throw new AppError(
        "Patient has appointments and cannot be deleted",
        {
          status: 409,
          code: "PATIENT_HAS_APPOINTMENTS",
        },
      );
    }

    throw error;
  }

  res.status(204).end();
};
