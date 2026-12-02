
import { DataTypes } from "sequelize";
import { sequelize } from "../config/database.js";

export const RefreshToken = sequelize.define(
  "RefreshToken",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "user_id",

      references: {
        model: "users",
        key: "id",
      },

      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },

    tokenHash: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
      field: "token_hash",

      validate: {
        is: /^[a-f0-9]{64}$/,
      },
    },

    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "expires_at",
    },

    revokedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
      field: "revoked_at",
    },
  },
  {
    tableName: "refresh_tokens",
    timestamps: true,
    underscored: true,

    indexes: [
      {
        fields: ["user_id"],
      },
      {
        fields: ["expires_at"],
      },
    ],
  },
);
