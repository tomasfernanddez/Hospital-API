
import { sequelize } from "../config/database.js";

import { User } from "./user.model.js";
import { Specialty } from "./specialty.model.js";
import { Patient } from "./patient.model.js";
import { Doctor } from "./doctor.model.js";
import { Nurse } from "./nurse.model.js";
import { Appointment } from "./appointment.model.js";
import { RefreshToken } from "./refresh-token.model.js";

// ==========================================
// USERS - REFRESH TOKENS
// ==========================================

// Un usuario puede tener multiples sesiones.
User.hasMany(RefreshToken, {
  foreignKey: {
    name: "userId",
    allowNull: false,
  },
  as: "refreshTokens",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});

// Cada refresh token pertenece a un usuario.
RefreshToken.belongsTo(User, {
  foreignKey: {
    name: "userId",
    allowNull: false,
  },
  as: "user",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});

// ==========================================
// USERS - DOCTORS
// ==========================================

// Un usuario puede estar asociado a un medico.
User.hasOne(Doctor, {
  foreignKey: {
    name: "userId",
    allowNull: true,
  },
  as: "doctor",
  onDelete: "SET NULL",
  onUpdate: "CASCADE",
});

// Un medico puede tener una cuenta de usuario.
Doctor.belongsTo(User, {
  foreignKey: {
    name: "userId",
    allowNull: true,
  },
  as: "user",
  onDelete: "SET NULL",
  onUpdate: "CASCADE",
});

// ==========================================
// SPECIALTIES - DOCTORS
// ==========================================

// Una especialidad tiene muchos medicos.
Specialty.hasMany(Doctor, {
  foreignKey: { name: "specialtyId", allowNull: false },
  as: "doctors",
  onDelete: "RESTRICT",
  onUpdate: "CASCADE",
});

// Un medico pertenece a una especialidad.
Doctor.belongsTo(Specialty, {
  foreignKey: { name: "specialtyId", allowNull: false },
  as: "specialty",
  onDelete: "RESTRICT",
  onUpdate: "CASCADE",
});

// ==========================================
// PATIENTS - APPOINTMENTS
// ==========================================

// Un paciente puede tener muchos turnos.
Patient.hasMany(Appointment, {
  foreignKey: { name: "patientId", allowNull: false },
  as: "appointments",
  onDelete: "RESTRICT",
  onUpdate: "CASCADE",
});

// Cada turno pertenece a un paciente.
Appointment.belongsTo(Patient, {
  foreignKey: { name: "patientId", allowNull: false },
  as: "patient",
  onDelete: "RESTRICT",
  onUpdate: "CASCADE",
});

// ==========================================
// DOCTORS - APPOINTMENTS
// ==========================================

// Un medico puede tener muchos turnos.
Doctor.hasMany(Appointment, {
  foreignKey: { name: "doctorId", allowNull: false },
  as: "appointments",
  onDelete: "RESTRICT",
  onUpdate: "CASCADE",
});

// Cada turno pertenece a un medico.
Appointment.belongsTo(Doctor, {
  foreignKey: { name: "doctorId", allowNull: false },
  as: "doctor",
  onDelete: "RESTRICT",
  onUpdate: "CASCADE",
});

export {
  sequelize,
  User,
  Specialty,
  Patient,
  Doctor,
  Nurse,
  Appointment,
  RefreshToken,
};
