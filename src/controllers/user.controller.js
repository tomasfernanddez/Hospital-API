
import bcrypt from "bcrypt";
import { Op } from "sequelize";

import { User } from "../models/user.model.js";
import { toUserResponse } from "../dtos/user.dto.js";
import { AppError } from "../errors/app-error.js";

import {
  getPagination,
  toPaginationResponse,
} from "../utils/pagination.js";

const SALT_ROUNDS = 12;

const PUBLIC_ATTRIBUTES = [
  "id",
  "name",
  "email",
  "role",
  "isActive",
];

const userNotFound = () =>
  new AppError("User not found", {
    status: 404,
    code: "USER_NOT_FOUND",
  });

// ==========================================
// CONSULTAS
// ==========================================

// GET /api/users
export const list = async (req, res) => {
  const pagination = getPagination(req.query);

  const { count, rows } = await User.findAndCountAll({
    attributes: PUBLIC_ATTRIBUTES,
    order: [["id", "ASC"]],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  res.json({
    data: rows.map(toUserResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/users/search
export const search = async (req, res) => {
  const pagination = getPagination(req.query);

  const keywords = String(
    req.query.keywords ?? "",
  ).trim();

  if (!keywords) {
    return res.json({
      data: [],
      pagination: toPaginationResponse(0, pagination),
    });
  }

  const pattern = `%${keywords}%`;

  const { count, rows } = await User.findAndCountAll({
    attributes: PUBLIC_ATTRIBUTES,
    where: {
      [Op.or]: [
        {
          name: {
            [Op.iLike]: pattern,
          },
        },
        {
          email: {
            [Op.iLike]: pattern,
          },
        },
      ],
    },
    order: [["id", "ASC"]],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  res.json({
    data: rows.map(toUserResponse),
    pagination: toPaginationResponse(count, pagination),
  });
};

// GET /api/users/:id
export const getById = async (req, res) => {
  const user = await User.findByPk(req.userId, {
    attributes: PUBLIC_ATTRIBUTES,
  });

  if (!user) {
    throw userNotFound();
  }

  res.json({
    data: toUserResponse(user),
  });
};

// ==========================================
// CREACION
// ==========================================

// POST /api/users
export const create = async (req, res) => {
  const {
    name,
    email,
    password,
  } = req.dto;

  const passwordHash = await bcrypt.hash(
    password,
    SALT_ROUNDS,
  );

  const user = await User.create({
    name,
    email,
    passwordHash,
    role: "RECEPTIONIST",
    isActive: true,
  });

  res
    .status(201)
    .location(`/api/users/${user.id}`)
    .json({
      data: toUserResponse(user),
    });
};

// ==========================================
// ACTUALIZACION
// ==========================================

// PATCH /api/users/:id
export const update = async (req, res) => {
  const user = await User.findByPk(req.userId, {
    attributes: PUBLIC_ATTRIBUTES,
  });

  if (!user) {
    throw userNotFound();
  }

  const {
    name,
    email,
    password,
  } = req.dto;

  const data = {};

  if (name !== undefined) {
    data.name = name;
  }

  if (email !== undefined) {
    data.email = email;
  }

  if (password !== undefined) {
    data.passwordHash = await bcrypt.hash(
      password,
      SALT_ROUNDS,
    );
  }

  await user.update(data);

  res.json({
    data: toUserResponse(user),
  });
};

// ==========================================
// ELIMINACION
// ==========================================

// DELETE /api/users/:id
export const remove = async (req, res) => {
  const user = await User.findByPk(req.userId, {
    attributes: PUBLIC_ATTRIBUTES,
  });

  if (!user) {
    throw userNotFound();
  }

  if (Number(user.id) === Number(req.auth.sub)) {
    throw new AppError(
      "You cannot delete your own account",
      {
        status: 403,
        code: "SELF_DELETE_FORBIDDEN",
      },
    );
  }

  await user.destroy();

  res.status(204).send();
};

// ==========================================
// ASIGNACION DE ROLES
// ==========================================

// PATCH /api/users/:id/role
export const assignRole = async (req, res) => {
  const user = await User.findByPk(req.userId, {
    attributes: PUBLIC_ATTRIBUTES,
  });

  if (!user) {
    throw userNotFound();
  }

  if (
    Number(user.id) === Number(req.auth.sub) &&
    user.role !== req.dto.role
  ) {
    throw new AppError(
      "You cannot change your own role",
      {
        status: 403,
        code: "SELF_ROLE_CHANGE_FORBIDDEN",
      },
    );
  }

  await user.update({
    role: req.dto.role,
  });

  res.json({
    data: toUserResponse(user),
  });
};
