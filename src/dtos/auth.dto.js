
import * as yup from "yup";

export const loginDto = yup
  .object({
    email: yup
      .string()
      .trim()
      .lowercase()
      .email()
      .max(255)
      .required(),

    password: yup
      .string()
      .required()
      .max(72)
      .test(
        "bcrypt-byte-limit",
        "Password must not exceed 72 bytes",
        (value) =>
          typeof value === "string" &&
          Buffer.byteLength(value, "utf8") <= 72,
      ),
  })
  .noUnknown(
    true,
    "Unknown fields are not allowed",
  );
