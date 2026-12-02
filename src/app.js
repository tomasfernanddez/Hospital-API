
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";

import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerUiDist from "swagger-ui-dist";

import { apiRouter } from "./routes/index.js";
import { authRouter } from "./routes/auth.routes.js";

import { notFoundHandler } from "./middlewares/not-found.middleware.js";
import { errorHandler } from "./middlewares/error.middleware.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");

  // --------------------------------------------------
  // 1. HELMET - CABECERAS DE SEGURIDAD
  // --------------------------------------------------

  const helmetOptions =
    process.env.NODE_ENV === "production"
      ? {}
      : {
          strictTransportSecurity: false,

          contentSecurityPolicy: {
            directives: {
              "upgrade-insecure-requests": null,
            },
          },
        };

  app.use(helmet(helmetOptions));

  // --------------------------------------------------
  // 2. CONFIGURACION DE CORS
  // --------------------------------------------------

  const corsOrigins = (
    process.env.CORS_ORIGIN ??
    "http://localhost:5173"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (corsOrigins.includes("*")) {
    throw new Error(
      "CORS_ORIGIN must contain explicit allowed origins",
    );
  }

  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
    }),
  );

  // --------------------------------------------------
  // 3. BODY JSON Y COOKIES
  // --------------------------------------------------

  app.use(
    express.json({
      limit: "100kb",
    }),
  );

  app.use(cookieParser());

  // --------------------------------------------------
  // 4. RATE LIMITING - AUTENTICACION
  // --------------------------------------------------

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,

    message: {
      error: {
        code: "TOO_MANY_REQUESTS",
        message:
          "Too many login attempts, please try again later",
      },
    },
  });

  const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,

    message: {
      error: {
        code: "TOO_MANY_REQUESTS",
        message:
          "Too many refresh attempts, please try again later",
      },
    },
  });

  const logoutLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,

    message: {
      error: {
        code: "TOO_MANY_REQUESTS",
        message:
          "Too many logout attempts, please try again later",
      },
    },
  });

  app.use("/api/auth/login", loginLimiter);
  app.use("/api/auth/refresh", refreshLimiter);
  app.use("/api/auth/logout", logoutLimiter);

  // --------------------------------------------------
  // 5. PROTECCION DE ORIGEN - COOKIES
  // --------------------------------------------------

  const allowedCookieOrigins = new Set(
    corsOrigins,
  );

  const apiOrigin = process.env.API_ORIGIN;

  if (apiOrigin) {
    allowedCookieOrigins.add(apiOrigin);
  }

  function validateAuthOrigin(req, res, next) {
    const origin = req.get("Origin");

    // Permitir clientes no navegador.
    if (!origin) {
      return next();
    }

    if (!allowedCookieOrigins.has(origin)) {
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "Request origin is not allowed",
        },
      });
    }

    return next();
  }

  app.use(
    [
      "/api/auth/login",
      "/api/auth/refresh",
      "/api/auth/logout",
    ],
    validateAuthOrigin,
  );

  // --------------------------------------------------
  // 6. HEALTH CHECK
  // --------------------------------------------------

  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
    });
  });

  // --------------------------------------------------
  // 7. SWAGGER UI - DOCUMENTACION DE LA API
  // --------------------------------------------------

  const projectRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
  );

  // Archivos estaticos de Swagger UI.
  app.use(
    "/docs/assets",
    express.static(swaggerUiDist.absolutePath(), {
      index: false,
    }),
  );

  // Mantener compatibilidad con las clases anteriores
  // y con la ruta solicitada en el README de Clase 9.
  app.get(
    ["/docs", "/api/docs"],
    (req, res) => {
      res.type("html").send(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1"
    />
    <title>Hospital API - Swagger UI</title>

    <link
      rel="stylesheet"
      href="/docs/assets/swagger-ui.css"
    />
  </head>

  <body>
    <div id="swagger-ui"></div>

    <script src="/docs/assets/swagger-ui-bundle.js"></script>
    <script src="/docs/swagger-init.js"></script>
  </body>
</html>`);
    },
  );

  // Configuracion externa para respetar CSP.
  app.get("/docs/swagger-init.js", (req, res) => {
    res.type("application/javascript").send(`
      SwaggerUIBundle({
        url: "/openapi.yaml",
        dom_id: "#swagger-ui",

        deepLinking: true,
        displayRequestDuration: true,

        persistAuthorization: false,
        withCredentials: true,

        docExpansion: "list",
        filter: true,

        validatorUrl: null
      });
    `);
  });

  // Servir el contrato OpenAPI.
  app.get("/openapi.yaml", (req, res) => {
    res.type("application/yaml").sendFile(
      path.join(
        projectRoot,
        "docs",
        "openapi.yaml",
      ),
    );
  });

  // --------------------------------------------------
  // 8. RUTAS DE LA API
  // --------------------------------------------------

  app.use("/api", apiRouter);
  app.use("/api/auth", authRouter);

  // --------------------------------------------------
  // 9. MANEJO DE ERRORES
  // --------------------------------------------------

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
