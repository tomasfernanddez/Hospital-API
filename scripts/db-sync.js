
import { sequelize } from "../src/models/index.js";

import {
  prepareUserSchema,
} from "../src/config/user-schema.js";

import {
  prepareDoctorSchema,
} from "../src/config/doctor-schema.js";

const force = process.argv.includes("--force");

if (force) {
  if (process.env.NODE_ENV === "production") {
    console.error(
      "ERROR: --force is not allowed in production",
    );

    process.exit(1);
  }

  console.warn(
    "WARNING: --force will delete all tables and their data",
  );
}

try {
  // Preparar el esquema de usuarios.
  await prepareUserSchema(sequelize);

  // Preparar el ENUM de estados de turnos.
  await sequelize.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_type
        WHERE typname = 'appointment_status'
      ) THEN
        CREATE TYPE appointment_status AS ENUM (
          'SCHEDULED',
          'CANCELLED',
          'COMPLETED',
          'NO_SHOW'
        );
      END IF;
    END
    $$;
  `);

  // Crear las tablas que todavia no existen.
  await sequelize.sync({ force });

  // Actualizar la relacion User - Doctor.
  await prepareDoctorSchema(sequelize);

  console.log("Schema synchronized");
} catch (error) {
  console.error("Unable to synchronize the schema");
  console.error(error);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
