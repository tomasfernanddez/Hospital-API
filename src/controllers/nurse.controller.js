
import { Op } from "sequelize";

import { Nurse } from "../models/index.js";
import { AppError } from "../errors/app-error.js";
import { toNurseResponse } from "../dtos/nurse.dto.js";

import {
  getPagination,
  toPaginationResponse,
} from "../utils/pagination.js";

// GET /api/nurses
export const listNurses = async (req, res) => {
  const pagination = getPagination(req.query);

  const { count, rows } = await Nurse.findAndCountAll({
    order: [["id", "ASC"]],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  res.json({
    data: rows.map(toNurseResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/nurses/search
export const searchNurses = async (req, res) => {
  const pagination = getPagination(req.query);

  const keywords = String(
    req.query.keywords ?? "",
  ).trim();

  const { count, rows } = await Nurse.findAndCountAll({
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
  });

  res.json({
    data: rows.map(toNurseResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/nurses/:id
export const getNurseById = async (req, res) => {
  const nurse = await Nurse.findByPk(req.resourceId);

  if (!nurse) {
    throw new AppError("Nurse not found", {
      status: 404,
      code: "NURSE_NOT_FOUND",
    });
  }

  res.json({
    data: toNurseResponse(nurse),
  });
};

// POST /api/nurses
export const createNurse = async (req, res) => {
  const nurse = await Nurse.create(req.dto);

  res
    .status(201)
    .location(`/api/nurses/${nurse.id}`)
    .json({
      data: toNurseResponse(nurse),
    });
};

// PATCH /api/nurses/:id
export const updateNurse = async (req, res) => {
  const nurse = await Nurse.findByPk(req.resourceId);

  if (!nurse) {
    throw new AppError("Nurse not found", {
      status: 404,
      code: "NURSE_NOT_FOUND",
    });
  }

  await nurse.update(req.dto);

  res.json({
    data: toNurseResponse(nurse),
  });
};

// DELETE /api/nurses/:id
export const deleteNurse = async (req, res) => {
  const nurse = await Nurse.findByPk(req.resourceId);

  if (!nurse) {
    throw new AppError("Nurse not found", {
      status: 404,
      code: "NURSE_NOT_FOUND",
    });
  }

  await nurse.destroy();

  res.status(204).end();
};
