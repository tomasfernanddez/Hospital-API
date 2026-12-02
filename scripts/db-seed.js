
import bcrypt from "bcrypt";

import {
  sequelize,
  Specialty,
  User,
  Doctor,
} from "../src/models/index.js";

const SALT_ROUNDS = 12;

const SPECIALTIES = [
  { name: "Cardiología" },
  { name: "Pediatría" },
  { name: "Clínica médica" },
  { name: "Diagnóstico clínico" },
  { name: "Traumatología" },
];

const USERS = [
  {
    name: "Administrador",
    email: "admin@hospital.local",
    password: process.env.SEED_ADMIN_PASSWORD,
    role: "ADMIN",
  },
  {
    name: "Médico",
    email: "doctor@hospital.local",
    password: process.env.SEED_DOCTOR_PASSWORD,
    role: "DOCTOR",
  },
  {
    name: "Recepcionista",
    email: "receptionist@hospital.local",
    password: process.env.SEED_RECEPTIONIST_PASSWORD,
    role: "RECEPTIONIST",
  },
];

// ==========================================
// ESPECIALIDADES
// ==========================================

async function seedSpecialties(transaction) {
  await Specialty.bulkCreate(SPECIALTIES, {
    ignoreDuplicates: true,
    transaction,
  });

  console.log("Specialties seeded");
}

// ==========================================
// USUARIOS
// ==========================================

async function seedUsers(transaction) {
  for (const seedUser of USERS) {
    const existingUser = await User.findOne({
      where: {
        email: seedUser.email,
      },
      transaction,
    });

    if (existingUser) {
      console.log(
        `User already exists: ${seedUser.email}`,
      );

      continue;
    }

    const passwordHash = await bcrypt.hash(
      seedUser.password,
      SALT_ROUNDS,
    );

    await User.create({
      name: seedUser.name,
      email: seedUser.email,
      passwordHash,
      role: seedUser.role,
      isActive: true,
    }, {
      transaction,
    });

    console.log(
      `User seeded: ${seedUser.email} (${seedUser.role})`,
    );
  }
}

// ==========================================
// MEDICO DE DEMOSTRACION
// ==========================================

async function seedDoctor(transaction) {
  const user = await User.findOne({
    where: {
      email: "doctor@hospital.local",
    },
    transaction,
  });

  if (!user || user.role !== "DOCTOR" || !user.isActive) {
    throw new Error(
      "An active DOCTOR user is required",
    );
  }

  // Comprobar si el usuario ya tiene un medico asociado.
  const linkedDoctor = await Doctor.findOne({
    where: {
      userId: user.id,
    },
    transaction,
  });

  if (linkedDoctor) {
    console.log(
      `Doctor already linked: ${user.email}`,
    );

    return;
  }

  const specialty = await Specialty.findOne({
    where: {
      name: "Cardiología",
    },
    transaction,
  });

  if (!specialty) {
    throw new Error(
      "Cardiology specialty was not found",
    );
  }

  // Evitar sobrescribir medicos existentes.
  const existingDoctor = await Doctor.findOne({
    where: {
      licenseNumber: "DEMO-001",
    },
    transaction,
  });

  if (existingDoctor) {
    throw new Error(
      "Demo license number already exists without the expected user association",
    );
  }

  await Doctor.create({
    firstName: "Juan",
    lastName: "García",
    licenseNumber: "DEMO-001",
    specialtyId: specialty.id,
    userId: user.id,
  }, {
    transaction,
  });

  console.log(
    `Demo doctor seeded and linked: ${user.email}`,
  );
}

// ==========================================
// EJECUCION DEL SEED
// ==========================================

try {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Demo seed is not allowed in production",
    );
  }

  // Validar las contrasenas antes de insertar datos.
  for (const user of USERS) {
    if (
      !user.password ||
      user.password === "REPLACE_ME" ||
      user.password.length < 8 ||
      Buffer.byteLength(user.password, "utf8") > 72
    ) {
      throw new Error(
        `Missing or invalid seed password for ${user.email}`,
      );
    }
  }

  await sequelize.transaction(async (transaction) => {
    await seedSpecialties(transaction);
    await seedUsers(transaction);
    await seedDoctor(transaction);
  });

  console.log("Database seeded successfully");
} catch (error) {
  console.error("Unable to seed database");
  console.error(error.name);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
