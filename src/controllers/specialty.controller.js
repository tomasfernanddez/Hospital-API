
import { Specialty } from "../models/index.js";
import { AppError } from "../errors/app-error.js";
import { toSpecialtyResponse } from "../dtos/specialty.dto.js";

import {
  getPagination,
  toPaginationResponse,
} from "../utils/pagination.js";

// GET /api/specialties
export const listSpecialties = async (req, res) => {
  const pagination = getPagination(req.query);

  const { count, rows } = await Specialty.findAndCountAll({
    order: [["id", "ASC"]],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  res.json({
    data: rows.map(toSpecialtyResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/specialties/:id
export const getSpecialtyById = async (req, res) => {
  const specialty = await Specialty.findByPk(req.resourceId);

  if (!specialty) {
    throw new AppError("Specialty not found", {
      status: 404,
      code: "SPECIALTY_NOT_FOUND",
    });
  }

  res.json({
    data: toSpecialtyResponse(specialty),
  });
};
