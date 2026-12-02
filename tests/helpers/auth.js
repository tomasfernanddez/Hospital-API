
import { issueAccessToken } from "../../src/utils/jwt.js";

// Agregar un token ADMIN a una solicitud de Supertest.
//
// El usuario con ID 1 se crea en hospital_test
// mediante cleanTestDatabase().
export const withAdmin = (requestBuilder) => {
  const adminToken = issueAccessToken({
    id: 1,
    role: "ADMIN",
  });

  return requestBuilder.set(
    "Authorization",
    `Bearer ${adminToken}`,
  );
};
