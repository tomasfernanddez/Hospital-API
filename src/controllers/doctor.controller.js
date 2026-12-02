
import {
  Op,
  ForeignKeyConstraintError,
} from "sequelize";

import { Doctor, Specialty } from "../models/index.js";
import { AppError } from "../errors/app-error.js";
import { toDoctorResponse } from "../dtos/doctor.dto.js";

import {
  getPagination,
  toPaginationResponse,
} from "../utils/pagination.js";

// Configuracion para incluir la especialidad.
const withSpecialty = {
  model: Specialty,
  as: "specialty",
};

// GET /api/doctors
export const listDoctors = async (req, res) => {
  const pagination = getPagination(req.query);

  const { count, rows } = await Doctor.findAndCountAll({
    include: withSpecialty,
    order: [["id", "ASC"]],
    limit: pagination.limit,
    offset: pagination.offset,
    distinct: true,
  });

  res.json({
    data: rows.map(toDoctorResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/doctors/search
export const searchDoctors = async (req, res) => {
  const pagination = getPagination(req.query);

  const keywords = String(
    req.query.keywords ?? "",
  ).trim();

  const { count, rows } = await Doctor.findAndCountAll({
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
    include: withSpecialty,
    order: [["id", "ASC"]],
    limit: pagination.limit,
    offset: pagination.offset,
    distinct: true,
  });

  res.json({
    data: rows.map(toDoctorResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/doctors/:id
export const getDoctorById = async (req, res) => {
  const doctor = await Doctor.findByPk(req.resourceId, {
    include: withSpecialty,
  });

  if (!doctor) {
    throw new AppError("Doctor not found", {
      status: 404,
      code: "DOCTOR_NOT_FOUND",
    });
  }

  res.json({
    data: toDoctorResponse(doctor),
  });
};

// POST /api/doctors
export const createDoctor = async (req, res) => {
  const doctor = await Doctor.create(req.dto);

  await doctor.reload({
    include: withSpecialty,
  });

  res
    .status(201)
    .location(`/api/doctors/${doctor.id}`)
    .json({
      data: toDoctorResponse(doctor),
    });
};

// PATCH /api/doctors/:id
export const updateDoctor = async (req, res) => {
  const doctor = await Doctor.findByPk(req.resourceId);

  if (!doctor) {
    throw new AppError("Doctor not found", {
      status: 404,
      code: "DOCTOR_NOT_FOUND",
    });
  }

  await doctor.update(req.dto);

  await doctor.reload({
    include: withSpecialty,
  });

  res.json({
    data: toDoctorResponse(doctor),
  });
};

// DELETE /api/doctors/:id
export const deleteDoctor = async (req, res) => {
  const doctor = await Doctor.findByPk(req.resourceId);

  if (!doctor) {
    throw new AppError("Doctor not found", {
      status: 404,
      code: "DOCTOR_NOT_FOUND",
    });
  }

  try {
    await doctor.destroy();
  } catch (error) {
    if (error instanceof ForeignKeyConstraintError) {
      throw new AppError(
        "Doctor has appointments and cannot be deleted",
        {
          status: 409,
          code: "DOCTOR_HAS_APPOINTMENTS",
        },
      );
    }

    throw error;
  }

  res.status(204).end();
};
