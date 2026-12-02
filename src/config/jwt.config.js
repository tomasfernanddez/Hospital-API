import "dotenv/config";

const required = (name) => {
  const value = process.env[name];

  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}`,
    );
  }

  return value;
};

const secret = required("JWT_SECRET");

if (!/^[a-fA-F0-9]{64}$/.test(secret)) {
  throw new Error(
    "JWT_SECRET must contain 64 hexadecimal characters",
  );
}

const expiresIn = required("JWT_EXPIRES_IN");

if (!/^[1-9]\d*[smhd]$/.test(expiresIn)) {
  throw new Error(
    "JWT_EXPIRES_IN must be a valid duration",
  );
}

export const jwtConfig = Object.freeze({
  secret,
  expiresIn,
  issuer: required("JWT_ISSUER"),
  audience: required("JWT_AUDIENCE"),
  algorithm: "HS256",
});
