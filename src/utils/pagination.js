
import { AppError } from "../errors/app-error.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_OFFSET = 100000;

// Validar que el parametro sea un entero positivo.
function parsePositiveInteger(value, fallback, field) {
  if (value === undefined) {
    return fallback;
  }

  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    throw new AppError(
      `${field} must be a positive integer`,
      {
        status: 400,
        code: "VALIDATION_ERROR",
      },
    );
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed)) {
    throw new AppError(
      `${field} is outside the allowed range`,
      {
        status: 400,
        code: "VALIDATION_ERROR",
      },
    );
  }

  return parsed;
}

// Obtener y validar los parametros de paginacion.
export function getPagination(query = {}) {
  const page = parsePositiveInteger(
    query.page,
    DEFAULT_PAGE,
    "page",
  );

  const limit = parsePositiveInteger(
    query.limit,
    DEFAULT_LIMIT,
    "limit",
  );

  if (limit > MAX_LIMIT) {
    throw new AppError(
      `limit must not exceed ${MAX_LIMIT}`,
      {
        status: 400,
        code: "VALIDATION_ERROR",
      },
    );
  }

  const offset = (page - 1) * limit;

  if (
    !Number.isSafeInteger(offset) ||
    offset > MAX_OFFSET
  ) {
    throw new AppError(
      "Pagination offset exceeds the allowed range",
      {
        status: 400,
        code: "VALIDATION_ERROR",
      },
    );
  }

  return {
    page,
    limit,
    offset,
  };
}

// Construir los metadatos de la respuesta.
export function toPaginationResponse(total, pagination) {
  return {
    page: pagination.page,
    limit: pagination.limit,
    total,
    totalPages: Math.ceil(
      total / pagination.limit,
    ),
  };
}
