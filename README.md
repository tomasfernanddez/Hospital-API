
# 🏥 Hospital API

![Node.js](https://img.shields.io/badge/Node.js-26.x-339933)
![Express](https://img.shields.io/badge/Express-5-black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)
![Sequelize](https://img.shields.io/badge/Sequelize-6-52B0E7)
![Version](https://img.shields.io/badge/version-1.1.0-blue)
![Tests](https://img.shields.io/badge/Tests-160%20passed-brightgreen)
![Postman](https://img.shields.io/badge/Postman-333%20passed-brightgreen)
![License](https://img.shields.io/badge/License-ISC-blue)

API REST para la gestión de recursos hospitalarios, desarrollada con **Node.js, Express, Sequelize y PostgreSQL**.

El proyecto permite administrar usuarios, pacientes, médicos, enfermeros, especialidades y turnos médicos, incorporando autenticación mediante JWT, autorización basada en roles, protección de recursos, validaciones de entrada y manejo centralizado de errores.

Incluye un sistema de Refresh Tokens con rotación transaccional, detección de reutilización y revocación de sesiones.

La API fue verificada mediante **160 tests automatizados** y **333 assertions de Postman**, además de contar con documentación interactiva mediante Swagger UI y OpenAPI.

## 1. Objetivos del proyecto

- Desarrollar una API REST modular y mantenible.
- Administrar recursos hospitalarios y sus relaciones.
- Garantizar la integridad de los datos.
- Implementar autenticación y autorización.
- Proteger recursos y propiedades sensibles.
- Aplicar buenas prácticas de OWASP API Security.
- Administrar sesiones mediante Refresh Tokens.
- Documentar los contratos HTTP mediante OpenAPI.
- Verificar el comportamiento mediante pruebas reproducibles.

## 2. Tecnologías utilizadas

| Tecnología | Descripción |
|---|---|
| Node.js 26.x | Entorno de ejecución de JavaScript |
| Express 5 | Framework para desarrollar la API REST |
| PostgreSQL 16 | Base de datos relacional |
| Sequelize 6 | ORM y gestión de asociaciones |
| Yup 1 | Validación de datos de entrada |
| bcrypt 6 | Hash de contraseñas |
| jsonwebtoken 9 | Generación y verificación de JWT |
| node:crypto | Generación y hashing de Refresh Tokens |
| Helmet 8 | Cabeceras HTTP de seguridad |
| express-rate-limit 8 | Limitación de peticiones |
| cookie-parser | Procesamiento de cookies |
| CORS | Control de orígenes permitidos |
| dotenv | Administración de variables de entorno |
| Docker Compose | Administración de PostgreSQL |
| Swagger UI 5 | Documentación interactiva |
| OpenAPI 3.1 | Especificación de contratos HTTP |
| node:test | Framework nativo de testing |
| Supertest 7 | Pruebas HTTP automatizadas |
| Postman | Pruebas funcionales de integración |

El proyecto utiliza JavaScript con ES Modules.

## 3. Arquitectura

La aplicación sigue una arquitectura por capas, separando las responsabilidades de configuración, acceso a datos, validación, seguridad y lógica de negocio.

```text
HTTP Request
     |
     v
Security Middlewares
     |
     v
   Router
     |
     v
Authentication / Authorization
     |
     v
Validation Middlewares / DTOs
     |
     v
 Controller
     |
     +------> Services / Utils
     |               |
     v               v
      Sequelize Models
             |
             v
         PostgreSQL
```

### Responsabilidades

| Capa | Responsabilidad |
|---|---|
| Config | Configuración de PostgreSQL, JWT y Refresh Tokens |
| Routes | Definición de rutas y métodos HTTP |
| Middlewares | Autenticación, autorización, validación y errores |
| Controllers | Coordinación de operaciones y respuestas HTTP |
| DTOs | Validación de entradas y control de propiedades expuestas |
| Services | Lógica de negocio y administración de sesiones |
| Models | Entidades, restricciones y asociaciones |
| Utils | Funciones reutilizables de seguridad y paginación |
| Errors | Representación centralizada de errores de aplicación |

### Formato de respuestas

Las respuestas exitosas de recursos individuales utilizan:

```json
{
  "data": {
    "id": 1
  }
}
```

Las respuestas de colecciones paginadas utilizan:

```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

Las eliminaciones exitosas y el logout devuelven HTTP 204 No Content.

El login y la renovación de tokens poseen un contrato de respuesta específico.

Los errores utilizan una estructura consistente:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Descripción del error"
  }
}
```

Los errores de validación pueden incluir un arreglo `details`.

## 4. Funcionalidades

### Usuarios

- Crear, listar, consultar, actualizar y eliminar usuarios.
- Buscar usuarios por nombre o email.
- Validar emails únicos.
- Almacenar contraseñas mediante bcrypt.
- Iniciar sesión con email y contraseña.
- Consultar el perfil autenticado.
- Gestionar los roles ADMIN, DOCTOR y RECEPTIONIST.
- Asignar roles mediante un endpoint específico.
- Controlar el estado activo o inactivo de las cuentas.
- Evitar la exposición de contraseñas y hashes.
- Impedir la asignación arbitraria de propiedades sensibles.
- Impedir que un administrador modifique su propio rol o elimine su propia cuenta.

### Pacientes

- Registrar, consultar, listar, buscar y actualizar pacientes.
- Validar documentos de identidad únicos.
- Validar fechas de nacimiento.
- Eliminar pacientes sin turnos asociados.
- Impedir eliminaciones que violen la integridad referencial.
- Restringir el acceso de médicos a pacientes vinculados mediante sus turnos.
- Paginar resultados.

### Especialidades

- Consultar el catálogo de especialidades.
- Consultar especialidades por identificador.
- Asociar médicos con especialidades existentes.
- Cargar especialidades iniciales mediante el seed.
- Mantener la integridad referencial.

### Médicos

- Registrar, consultar, listar, buscar, actualizar y eliminar médicos.
- Asociar médicos con especialidades existentes.
- Validar matrículas profesionales únicas.
- Devolver información anidada de la especialidad.
- Vincular una cuenta de usuario con un médico.
- Proteger la modificación directa de la propiedad `userId`.
- Paginar resultados.

### Enfermeros

- Registrar, consultar, listar, buscar, actualizar y eliminar enfermeros.
- Validar matrículas profesionales únicas.
- Rechazar datos incompletos o inválidos.
- Paginar resultados.

### Turnos médicos

- Crear turnos vinculados con pacientes y médicos.
- Consultar, listar, actualizar y eliminar turnos.
- Mostrar información anidada de pacientes y médicos.
- Filtrar por médico, fecha, documento y nombre del paciente.
- Combinar criterios de búsqueda.
- Ordenar turnos cronológicamente.
- Evitar turnos duplicados para un médico a la misma hora.
- Cancelar turnos sin eliminarlos.
- Registrar automáticamente la fecha de cancelación.
- Impedir cancelar dos veces el mismo turno.
- Restringir el acceso de médicos a sus propios turnos.
- Paginar listados y búsquedas.

### Autenticación y sesiones

- Login mediante email y contraseña.
- Access Tokens JWT de corta duración.
- Refresh Tokens opacos de alta entropía.
- Persistencia de hashes SHA-256 de Refresh Tokens.
- Cookies HttpOnly.
- Rotación transaccional.
- Detección de reutilización de tokens revocados.
- Revocación preventiva de sesiones comprometidas.
- Logout y eliminación de cookies.

## 5. Modelo de datos

El sistema está compuesto por siete entidades.

| Entidad | Tabla | Descripción |
|---|---|---|
| User | users | Usuarios del sistema |
| Patient | patients | Pacientes del hospital |
| Specialty | specialties | Especialidades médicas |
| Doctor | doctors | Médicos registrados |
| Nurse | nurses | Enfermeros registrados |
| Appointment | appointments | Turnos médicos |
| RefreshToken | refresh_tokens | Sesiones renovables |

### Relaciones

```mermaid
erDiagram
    USER ||--o| DOCTOR : "puede vincularse"
    USER ||--o{ REFRESH_TOKEN : "posee"
    SPECIALTY ||--o{ DOCTOR : "agrupa"
    PATIENT ||--o{ APPOINTMENT : "solicita"
    DOCTOR ||--o{ APPOINTMENT : "atiende"
```

- Specialty - Doctor (1:N): una especialidad puede tener múltiples médicos.
- Patient - Appointment (1:N): un paciente puede tener múltiples turnos.
- Doctor - Appointment (1:N): un médico puede atender múltiples turnos.
- Patient - Doctor (N:M): la relación se resuelve mediante Appointment.
- User - Doctor (1:0..1): un usuario puede estar asociado a un médico y un médico puede tener una cuenta de usuario. La asociación es opcional.
- User - RefreshToken (1:N): un usuario puede tener múltiples sesiones renovables.

Nurse es una entidad independiente en el alcance actual del proyecto.

### RefreshToken

| Campo | Descripción |
|---|---|
| id | Identificador de la sesión |
| userId | Usuario propietario |
| tokenHash | Hash SHA-256 del token original |
| expiresAt | Fecha de expiración |
| revokedAt | Fecha de revocación o null |
| createdAt | Fecha de creación |
| updatedAt | Última actualización |

El Refresh Token original nunca se persiste en PostgreSQL.

### Restricciones de integridad

PostgreSQL garantiza:

- Emails únicos para usuarios.
- Documentos únicos para pacientes.
- Matrículas únicas para médicos y enfermeros.
- Especialidades válidas para médicos.
- Pacientes y médicos existentes para cada turno.
- Horario único por médico mediante doctor_id y scheduled_at.
- Unicidad de la asociación entre User y Doctor.
- Unicidad del hash de Refresh Tokens.
- Restricciones de eliminación para entidades relacionadas.
- Eliminación en cascada de Refresh Tokens al eliminar su usuario.
- Desvinculación del médico cuando se elimina su cuenta de usuario.

La restricción de horarios impide dos turnos exactamente a la misma hora, pero no detecta por sí sola todos los solapamientos entre intervalos.

### Tipos ENUM

Roles de usuario:

```sql
CREATE TYPE hospital_user_role AS ENUM (
  'ADMIN',
  'DOCTOR',
  'RECEPTIONIST'
);
```

Estados de turnos:

```sql
CREATE TYPE appointment_status AS ENUM (
  'SCHEDULED',
  'CANCELLED',
  'COMPLETED',
  'NO_SHOW'
);
```

Los scripts de configuración preparan los tipos necesarios y contemplan la actualización del esquema de usuarios anterior.

## 6. Requisitos previos

- Node.js 26.x.
- npm.
- Git.
- Docker Desktop o Docker Engine con Docker Compose.

Herramientas opcionales:

- Postman.
- DBeaver.
- pgAdmin.
- TablePlus.

Verificar las herramientas instaladas:

```bash
node --version
npm --version
docker --version
docker compose version
```

## 7. Instalación y configuración

### Paso 1. Clonar el repositorio

```bash
git clone https://github.com/tomasfernanddez/Hospital-API.git
cd Hospital-API
```

### Paso 2. Instalar dependencias

```bash
npm ci
```

Este comando instala las dependencias respetando las versiones registradas en package-lock.json.

También puede utilizarse:

```bash
npm install
```

### Paso 3. Configurar las variables de entorno

Crear un archivo `.env` a partir de `.env.example`.

PowerShell:

```powershell
Copy-Item .env.example .env
```

Bash:

```bash
cp .env.example .env
```

Configuración de referencia:

```dotenv
NODE_ENV=development
PORT=3000

CORS_ORIGIN=http://localhost:5173
API_ORIGIN=http://localhost:3000

DB_HOST=127.0.0.1
DB_PORT=5433
DB_NAME=nodepgdb
DB_USER=postgres
DB_PASSWORD=change_me
DB_LOGGING=false

JWT_SECRET=REPLACE_WITH_A_RANDOM_SECRET
JWT_EXPIRES_IN=15m
JWT_ISSUER=hospital-api
JWT_AUDIENCE=hospital-clients

SEED_ADMIN_PASSWORD=REPLACE_ME
SEED_DOCTOR_PASSWORD=REPLACE_ME
SEED_RECEPTIONIST_PASSWORD=REPLACE_ME

REFRESH_TOKEN_EXPIRES_IN_DAYS=7
REFRESH_TOKEN_COOKIE_NAME=refreshToken
```

Reemplazar los valores ficticios antes de iniciar la aplicación.

Generar un secreto JWT aleatorio:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Variables de entorno

| Variable | Descripción |
|---|---|
| NODE_ENV | Entorno de ejecución |
| PORT | Puerto de la API |
| CORS_ORIGIN | Orígenes permitidos, separados por comas |
| API_ORIGIN | Origen público de la API |
| DB_HOST | Host de PostgreSQL |
| DB_PORT | Puerto de PostgreSQL |
| DB_NAME | Nombre de la base de datos |
| DB_USER | Usuario de PostgreSQL |
| DB_PASSWORD | Contraseña de PostgreSQL |
| DB_LOGGING | Habilitación de logs SQL |
| JWT_SECRET | Secreto de firma de JWT |
| JWT_EXPIRES_IN | Duración del Access Token |
| JWT_ISSUER | Emisor esperado del JWT |
| JWT_AUDIENCE | Audiencia esperada del JWT |
| SEED_ADMIN_PASSWORD | Contraseña del administrador de demostración |
| SEED_DOCTOR_PASSWORD | Contraseña del médico de demostración |
| SEED_RECEPTIONIST_PASSWORD | Contraseña del recepcionista de demostración |
| REFRESH_TOKEN_EXPIRES_IN_DAYS | Duración del Refresh Token, entre 1 y 30 días |
| REFRESH_TOKEN_COOKIE_NAME | Nombre de la cookie de renovación |

El puerto 5433 corresponde al entorno de desarrollo documentado. Debe coincidir con el puerto publicado por Docker Compose.

Los archivos `.env` y `.env.test` contienen información sensible y no deben subirse al repositorio.

### Paso 4. Levantar PostgreSQL

```bash
docker compose up -d --wait
```

Verificar el estado:

```bash
docker compose ps
```

Los datos persistidos en `./postgres/` sobreviven a la detención normal del contenedor.

No eliminar el directorio de persistencia ni los volúmenes de PostgreSQL si se desea conservar los datos.

### Paso 5. Sincronizar el esquema

```bash
npm run db:sync
```

El script:

1. Prepara el esquema de usuarios.
2. Prepara el ENUM de estados de turnos.
3. Registra los modelos y sus asociaciones.
4. Sincroniza las tablas mediante Sequelize.
5. Actualiza la relación entre User y Doctor.
6. Cierra la conexión a PostgreSQL.

La sincronización normal no utiliza `--force`.

### Paso 6. Cargar los datos iniciales

```bash
npm run db:seed
```

El seed prepara el catálogo de especialidades, usuarios de demostración y un médico vinculado a una cuenta de usuario.

Especialidades iniciales:

- Cardiología.
- Pediatría.
- Clínica médica.
- Diagnóstico clínico.
- Traumatología.

Usuarios de demostración:

| Email | Rol | Variable de contraseña |
|---|---|---|
| admin@hospital.local | ADMIN | SEED_ADMIN_PASSWORD |
| doctor@hospital.local | DOCTOR | SEED_DOCTOR_PASSWORD |
| receptionist@hospital.local | RECEPTIONIST | SEED_RECEPTIONIST_PASSWORD |

El médico de demostración utiliza la matrícula `DEMO-001`.

Las cuentas de demostración deben utilizarse exclusivamente en entornos de desarrollo.

### Reinicialización opcional

```bash
npm run db:reset
```

ADVERTENCIA: este comando ejecuta la sincronización con `--force` y vuelve a cargar los datos iniciales.

Elimina los datos de las tablas sincronizadas.

Utilizar únicamente en una base descartable de desarrollo. El script rechaza `--force` cuando NODE_ENV es production.

### Paso 7. Iniciar la aplicación

Modo desarrollo:

```bash
npm run dev
```

Modo normal:

```bash
npm start
```

URL predeterminada:

http://localhost:3000

Verificar el funcionamiento:

```http
GET /api/health
```

Respuesta esperada:

```json
{
  "status": "ok"
}
```

## 8. Autenticación mediante JWT

La API utiliza autenticación Bearer mediante JSON Web Tokens.

### Access Token

Características:

- Formato JWT.
- Firma HS256.
- Duración predeterminada de 15 minutos.
- Secreto almacenado en variables de entorno.
- Validación de firma, expiración, emisor y audiencia.

Claims principales:

| Claim | Descripción |
|---|---|
| sub | Identificador del usuario |
| role | Rol del usuario |
| iss | Emisor del token |
| aud | Audiencia del token |
| iat | Fecha de emisión |
| exp | Fecha de expiración |

### Login

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{
  "email": "admin@hospital.local",
  "password": "TU_PASSWORD_DE_DEMO"
}
```

Respuesta HTTP 200:

```json
{
  "accessToken": "eyJ...",
  "tokenType": "Bearer",
  "expiresIn": 900
}
```

La respuesta también incluye una cookie HttpOnly con el Refresh Token.

El servidor verifica las contraseñas mediante bcrypt.

Los usuarios inexistentes, inactivos o con credenciales incorrectas reciben una respuesta uniforme de autenticación fallida durante la validación inicial.

### Solicitudes autenticadas

```http
GET /api/patients
Authorization: Bearer ACCESS_TOKEN
```

El middleware de autenticación:

1. Extrae el token de la cabecera Authorization.
2. Verifica su firma y sus claims.
3. Consulta el usuario en PostgreSQL.
4. Comprueba que el usuario exista y esté activo.
5. Verifica que el rol del token coincida con el rol vigente.
6. Incorpora los datos de autenticación a la solicitud.

### Perfil autenticado

```http
GET /api/auth/me
Authorization: Bearer ACCESS_TOKEN
```

Respuesta de ejemplo:

```json
{
  "data": {
    "id": 1,
    "name": "Administrador",
    "email": "admin@hospital.local",
    "role": "ADMIN",
    "isActive": true
  }
}
```

No se exponen contraseñas ni hashes.

### Diferencia entre 401 y 403

- 401 Unauthorized: autenticación ausente o inválida.
- 403 Forbidden: usuario autenticado sin permisos suficientes.

## 9. Autorización basada en roles (RBAC)

La API utiliza tres roles.

### ADMIN

Administrador del sistema.

Puede administrar usuarios, asignar roles y gestionar los recursos hospitalarios.

### DOCTOR

Médico del sistema.

Puede consultar recursos de referencia, sus propios turnos y los pacientes asociados a esos turnos.

No puede administrar usuarios ni modificar recursos hospitalarios.

### RECEPTIONIST

Personal de recepción.

Puede consultar los recursos hospitalarios y gestionar pacientes y turnos mediante las operaciones autorizadas.

No puede administrar usuarios, médicos ni enfermeros.

### Matriz de permisos

| Operación | ADMIN | DOCTOR | RECEPTIONIST |
|---|---|---|---|
| Consultar usuarios | Sí | No | No |
| Administrar usuarios | Sí | No | No |
| Asignar roles | Sí | No | No |
| Consultar pacientes | Todos | Vinculados | Todos |
| Crear pacientes | Sí | No | Sí |
| Actualizar pacientes | Sí | No | Sí |
| Eliminar pacientes | Sí | No | No |
| Consultar médicos | Sí | Sí | Sí |
| Administrar médicos | Sí | No | No |
| Consultar enfermeros | Sí | Sí | Sí |
| Administrar enfermeros | Sí | No | No |
| Consultar especialidades | Sí | Sí | Sí |
| Consultar turnos | Todos | Propios | Todos |
| Crear turnos | Sí | No | Sí |
| Actualizar turnos | Sí | No | Sí |
| Eliminar turnos | Sí | No | No |
| Consultar perfil propio | Sí | Sí | Sí |

### Asignación de roles

```http
PATCH /api/users/2/role
Authorization: Bearer ADMIN_ACCESS_TOKEN
Content-Type: application/json
```

```json
{
  "role": "DOCTOR"
}
```

Los usuarios nuevos reciben el rol RECEPTIONIST por defecto.

Los campos role, isActive y passwordHash no pueden asignarse arbitrariamente mediante los endpoints generales de creación y actualización.

La vinculación entre una cuenta de usuario y un médico se prepara mediante el seed o mediante una operación administrativa controlada sobre la base de datos. No existe un endpoint público general para establecer esa asociación.

## 10. Refresh Tokens y administración de sesiones

La API implementa Refresh Tokens opacos para renovar sesiones sin solicitar nuevamente las credenciales en cada expiración del Access Token.

### Generación

Los Refresh Tokens se generan mediante:

```javascript
randomBytes(48).toString("base64url");
```

Características:

- 48 bytes de aleatoriedad criptográfica.
- 384 bits de entropía.
- 64 caracteres en Base64URL.
- No contienen información del usuario.
- No son JWT.

El servidor calcula un hash SHA-256 y persiste únicamente dicho hash en PostgreSQL.

### Configuración de la cookie

| Propiedad | Configuración |
|---|---|
| Nombre | refreshToken |
| HttpOnly | true |
| Secure | true en producción |
| SameSite | Strict |
| Path | /api/auth |
| Duración predeterminada | 7 días |

El Refresh Token original se entrega exclusivamente mediante la cookie.

En desarrollo se permite HTTP local. En producción se requiere HTTPS para el transporte de la cookie Secure.

La ruta de la cookie limita su envío a /api/auth y sus subrutas.

### Flujo de autenticación

```mermaid
sequenceDiagram
    participant C as Cliente
    participant A as Hospital API
    participant DB as PostgreSQL

    C->>A: POST /api/auth/login
    A->>DB: Validar usuario y guardar hash A
    A-->>C: Access Token + Cookie A

    C->>A: Solicitud con Bearer JWT
    A-->>C: Recurso autorizado

    C->>A: POST /api/auth/refresh
    A->>DB: Revocar A y persistir hash B
    A-->>C: Nuevo Access Token + Cookie B

    C->>A: POST /api/auth/logout
    A->>DB: Revocar token B
    A-->>C: 204 + eliminación de cookie
```

### Renovar una sesión

```http
POST /api/auth/refresh
Cookie: refreshToken=REFRESH_TOKEN
```

El endpoint no requiere un Access Token vigente.

Durante la renovación:

1. Se valida el formato del Refresh Token.
2. Se calcula su hash SHA-256.
3. Se identifica la sesión y su propietario.
4. Se bloquean los registros correspondientes mediante una transacción.
5. Se comprueba el estado y vencimiento del token.
6. Se comprueba que el usuario siga activo.
7. Se revoca el Refresh Token anterior.
8. Se genera y persiste un nuevo Refresh Token.
9. Se emite un Access Token con el rol vigente.
10. Se reemplaza la cookie del cliente.

La revocación y la creación de la nueva sesión se realizan dentro de una transacción.

La duración del nuevo Refresh Token se calcula nuevamente a partir del momento de su emisión.

### Detección de reutilización

Si un Refresh Token revocado vuelve a utilizarse:

- La solicitud devuelve HTTP 401.
- Se considera un posible compromiso de la sesión.
- Se revocan preventivamente todas las sesiones renovables del usuario afectado.
- Las sesiones de otros usuarios no se modifican.
- El cliente debe volver a iniciar sesión para obtener una nueva sesión renovable.

Los tokens revocados se conservan para permitir la detección de reutilización.

La revocación preventiva se confirma antes de devolver el error de autenticación, evitando que un rollback deshaga esa medida.

### Concurrencia

Las operaciones sobre sesiones de un mismo usuario utilizan bloqueos transaccionales.

Dos solicitudes simultáneas con el mismo Refresh Token no pueden renovar exitosamente ambas sesiones.

El cliente debe evitar renovaciones concurrentes, ya que la reutilización puede provocar la revocación preventiva de todas sus sesiones.

### Logout

```http
POST /api/auth/logout
Cookie: refreshToken=REFRESH_TOKEN
```

Respuesta:

```http
204 No Content
```

El servidor revoca el Refresh Token recibido y elimina la cookie.

El logout es idempotente.

Los Access Tokens emitidos previamente pueden conservar su validez hasta su expiración, sujetos a los controles de autenticación existentes.

### Estados de renovación

| Situación | Resultado |
|---|---|
| Token válido | HTTP 200 y rotación |
| Token inexistente | HTTP 401 |
| Token malformado | HTTP 401 |
| Token expirado | HTTP 401 |
| Token revocado | HTTP 401 y revocación preventiva |
| Usuario inexistente | HTTP 401 |
| Usuario inactivo | HTTP 401 |
| Rol actualizado | Nuevo JWT con el rol vigente |

## 11. Seguridad OWASP

El proyecto incorpora medidas relacionadas con OWASP API Security Top 10.

### API1: Broken Object Level Authorization (BOLA)

El rol DOCTOR solamente puede acceder a:

- Sus propios turnos.
- Pacientes relacionados con sus turnos.

Las restricciones se aplican en consultas individuales, listados y búsquedas.

Consultar un recurso ajeno puede devolver HTTP 404 para evitar revelar su existencia.

Intentar filtrar explícitamente por otro médico devuelve HTTP 403.

La paginación y sus totales respetan el alcance autorizado.

### API2: Broken Authentication

Medidas implementadas:

- Contraseñas hasheadas mediante bcrypt.
- Validación criptográfica de JWT.
- Validación de expiración, issuer y audience.
- Verificación del estado del usuario.
- Verificación del rol vigente.
- Respuestas uniformes de credenciales inválidas.
- Rate limiting en autenticación.
- Refresh Tokens de alta entropía.
- Rotación y detección de reutilización.
- Cookies HttpOnly.
- Revocación de sesiones.

### API3: Broken Object Property Level Authorization (BOPLA)

Medidas implementadas:

- DTOs con propiedades permitidas.
- Rechazo de campos desconocidos.
- Prevención de Mass Assignment.
- Control explícito de propiedades de actualización.
- Protección de role, isActive y passwordHash.
- Protección de userId en médicos.
- Protección de cancelledAt en turnos.
- Exclusión de contraseñas y hashes en respuestas.

### API4: Unrestricted Resource Consumption

Medidas implementadas:

- Límite de 100 KB para cuerpos JSON.
- Paginación obligatoria de colecciones.
- Límite máximo de 100 registros por página.
- Validación de parámetros de paginación.
- Restricción del desplazamiento máximo.
- Rate limiting en endpoints de autenticación.

| Endpoint | Límite por IP |
|---|---|
| Login | 10 solicitudes cada 15 minutos |
| Refresh | 30 solicitudes cada 15 minutos |
| Logout | 30 solicitudes cada 15 minutos |

### API5: Broken Function Level Authorization

Medidas implementadas:

- Autorización basada en roles.
- Protección de rutas administrativas.
- Asignación de roles mediante endpoint específico.
- Separación entre autenticación y autorización.
- Restricciones sobre modificación y eliminación de la propia cuenta administrativa.

### API8: Security Misconfiguration

Medidas implementadas:

- Cabeceras de seguridad mediante Helmet.
- Content Security Policy.
- Deshabilitación de X-Powered-By.
- CORS con orígenes explícitos.
- Prohibición de wildcard en CORS.
- Validación de origen para endpoints de autenticación.
- Configuración de cookies según el entorno.
- Variables sensibles fuera del repositorio.
- Manejo centralizado de errores.
- Deshabilitación de validadores externos en Swagger.

Estas medidas cubren riesgos relevantes para el alcance académico del proyecto. No constituyen una certificación de cumplimiento completo de OWASP ni una auditoría de seguridad de producción.

## 12. Paginación

Los listados de recursos y las búsquedas existentes utilizan paginación.

### Parámetros

| Parámetro | Predeterminado | Restricción |
|---|---:|---|
| page | 1 | Entero positivo |
| limit | 20 | Entre 1 y 100 |
| offset | Calculado internamente | Máximo 100000 |

El desplazamiento se calcula mediante:

```text
offset = (page - 1) * limit
```

### Ejemplo

```http
GET /api/patients?page=1&limit=2
Authorization: Bearer ACCESS_TOKEN
```

```json
{
  "data": [
    {
      "id": 1,
      "firstName": "Ada",
      "lastName": "Lovelace"
    },
    {
      "id": 2,
      "firstName": "Ana",
      "lastName": "García"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 2,
    "total": 10,
    "totalPages": 5
  }
}
```

El contenido de data se muestra abreviado a efectos ilustrativos.

### Recursos paginados

- Users.
- Patients.
- Doctors.
- Nurses.
- Appointments.
- Specialties.

Los filtros y las restricciones de autorización se aplican antes de calcular los totales.

Las páginas sin resultados devuelven un arreglo vacío.

Los parámetros inválidos devuelven HTTP 400.

## 13. Endpoints de la API

URL base:

http://localhost:3000/api

Los recursos hospitalarios requieren autenticación mediante Bearer JWT y los permisos correspondientes.

### Health

| Método | Endpoint | Descripción |
|---|---|---|
| GET | /health | Verificar funcionamiento |

### Authentication

| Método | Endpoint | Descripción |
|---|---|---|
| POST | /auth/login | Iniciar sesión |
| GET | /auth/me | Consultar perfil autenticado |
| POST | /auth/refresh | Renovar sesión |
| POST | /auth/logout | Cerrar sesión |

### Users

| Método | Endpoint | Descripción |
|---|---|---|
| GET | /users | Listar usuarios |
| GET | /users/search | Buscar usuarios |
| GET | /users/:id | Consultar usuario |
| POST | /users | Crear usuario |
| PATCH | /users/:id | Actualizar usuario |
| PATCH | /users/:id/role | Asignar rol |
| DELETE | /users/:id | Eliminar usuario |

### Patients

| Método | Endpoint | Descripción |
|---|---|---|
| GET | /patients | Listar pacientes |
| GET | /patients/search | Buscar pacientes |
| GET | /patients/:id | Consultar paciente |
| POST | /patients | Crear paciente |
| PATCH | /patients/:id | Actualizar paciente |
| DELETE | /patients/:id | Eliminar paciente |

### Doctors

| Método | Endpoint | Descripción |
|---|---|---|
| GET | /doctors | Listar médicos |
| GET | /doctors/search | Buscar médicos |
| GET | /doctors/:id | Consultar médico |
| POST | /doctors | Crear médico |
| PATCH | /doctors/:id | Actualizar médico |
| DELETE | /doctors/:id | Eliminar médico |

### Nurses

| Método | Endpoint | Descripción |
|---|---|---|
| GET | /nurses | Listar enfermeros |
| GET | /nurses/search | Buscar enfermeros |
| GET | /nurses/:id | Consultar enfermero |
| POST | /nurses | Crear enfermero |
| PATCH | /nurses/:id | Actualizar enfermero |
| DELETE | /nurses/:id | Eliminar enfermero |

### Specialties

| Método | Endpoint | Descripción |
|---|---|---|
| GET | /specialties | Listar especialidades |
| GET | /specialties/:id | Consultar especialidad |

### Appointments

| Método | Endpoint | Descripción |
|---|---|---|
| GET | /appointments | Listar turnos |
| GET | /appointments/search | Buscar y filtrar turnos |
| GET | /appointments/:id | Consultar turno |
| POST | /appointments | Crear turno |
| PATCH | /appointments/:id | Actualizar turno |
| DELETE | /appointments/:id | Eliminar turno |

Para consultar esquemas, parámetros y respuestas detalladas, utilizar Swagger UI.

## 14. Ejemplos de solicitudes

### Crear un paciente

```http
POST /api/patients
Authorization: Bearer ACCESS_TOKEN
Content-Type: application/json
```

```json
{
  "firstName": "Ada",
  "lastName": "Lovelace",
  "documentNumber": "12345678",
  "birthDate": "1985-12-10"
}
```

Respuesta esperada: HTTP 201 Created.

### Registrar un médico

```http
POST /api/doctors
Authorization: Bearer ADMIN_ACCESS_TOKEN
Content-Type: application/json
```

```json
{
  "firstName": "Gregory",
  "lastName": "House",
  "licenseNumber": "MN-12345678",
  "specialtyId": 1
}
```

La especialidad debe existir previamente.

### Crear un turno

```http
POST /api/appointments
Authorization: Bearer ACCESS_TOKEN
Content-Type: application/json
```

```json
{
  "patientId": 1,
  "doctorId": 1,
  "scheduledAt": "2027-01-15T14:30:00-03:00",
  "durationMinutes": 30,
  "reason": "Control general"
}
```

El paciente y el médico deben existir. Adaptar la fecha al momento de ejecución.

### Buscar recursos

```http
GET /api/patients/search?keywords=Lovelace&page=1&limit=10
```

```http
GET /api/doctors/search?keywords=House
```

```http
GET /api/users/search?keywords=admin
```

Incluir la cabecera Authorization correspondiente.

### Buscar turnos

Por médico:

```http
GET /api/appointments/search?doctorId=1
```

Por fecha:

```http
GET /api/appointments/search?date=2027-01-15
```

Por documento:

```http
GET /api/appointments/search?documentNumber=12345678
```

Por nombre del paciente:

```http
GET /api/appointments/search?patientName=Ada
```

Filtros combinados:

```http
GET /api/appointments/search?doctorId=1&date=2027-01-15&page=1&limit=20
```

Los filtros se combinan mediante condiciones AND.

El filtro de fecha utiliza el día correspondiente en UTC.

### Cancelar un turno

```http
PATCH /api/appointments/1
Authorization: Bearer ACCESS_TOKEN
Content-Type: application/json
```

```json
{
  "status": "CANCELLED"
}
```

La API conserva el turno y registra automáticamente la fecha de cancelación en cancelledAt.

Si el turno ya está cancelado, devuelve HTTP 409 Conflict.

## 15. Manejo de errores

La aplicación utiliza un middleware centralizado para traducir errores de validación, autenticación, autorización, negocio y base de datos en respuestas HTTP.

Ejemplo:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request body",
    "details": []
  }
}
```

### Principales códigos

| HTTP | Código | Descripción |
|---|---|---|
| 400 | VALIDATION_ERROR | Datos inválidos |
| 400 | INVALID_ID | Identificador inválido |
| 400 | INVALID_JSON | JSON mal formado |
| 400 | INVALID_REFERENCE | Referencia inexistente |
| 401 | INVALID_CREDENTIALS | Credenciales incorrectas |
| 401 | UNAUTHENTICATED | Autenticación requerida o usuario inválido |
| 401 | INVALID_TOKEN | Access Token inválido |
| 401 | INVALID_REFRESH_TOKEN | Refresh Token inválido, expirado o revocado |
| 403 | FORBIDDEN | Permisos insuficientes u origen no autorizado |
| 403 | DOCTOR_NOT_LINKED | Usuario médico sin asociación |
| 403 | SELF_ROLE_CHANGE_FORBIDDEN | Modificación del propio rol |
| 403 | SELF_DELETE_FORBIDDEN | Eliminación de la propia cuenta |
| 404 | USER_NOT_FOUND | Usuario inexistente |
| 404 | PATIENT_NOT_FOUND | Paciente inexistente o fuera del alcance |
| 404 | DOCTOR_NOT_FOUND | Médico inexistente |
| 404 | NURSE_NOT_FOUND | Enfermero inexistente |
| 404 | APPOINTMENT_NOT_FOUND | Turno inexistente o fuera del alcance |
| 404 | SPECIALTY_NOT_FOUND | Especialidad inexistente |
| 404 | ROUTE_NOT_FOUND | Ruta inexistente |
| 409 | EMAIL_TAKEN | Email duplicado |
| 409 | DOCUMENT_NUMBER_TAKEN | Documento duplicado |
| 409 | LICENSE_NUMBER_TAKEN | Matrícula duplicada |
| 409 | DOCTOR_SLOT_TAKEN | Horario médico ocupado |
| 409 | APPOINTMENT_ALREADY_CANCELLED | Turno ya cancelado |
| 409 | PATIENT_HAS_APPOINTMENTS | Paciente con turnos asociados |
| 429 | TOO_MANY_REQUESTS | Límite de peticiones excedido |
| 500 | INTERNAL_ERROR | Error interno inesperado |

Las solicitudes con un cuerpo superior al límite permitido devuelven HTTP 413.

## 16. Swagger UI y OpenAPI

La documentación interactiva está disponible en:

- http://localhost:3000/api/docs
- http://localhost:3000/docs

Contrato OpenAPI:

http://localhost:3000/openapi.yaml

Archivo fuente:

```text
docs/openapi.yaml
```

### Utilizar Swagger

1. Iniciar la API.
2. Abrir Swagger UI.
3. Ejecutar POST /api/auth/login.
4. Copiar el Access Token recibido.
5. Presionar Authorize.
6. Pegar el token en bearerAuth, sin escribir el prefijo Bearer.
7. Ejecutar los endpoints protegidos.

El navegador administra la cookie HttpOnly del Refresh Token.

Después de una renovación, se debe actualizar manualmente el Access Token utilizado por Authorize.

El logout elimina la cookie de renovación. Para quitar el JWT de Swagger también debe eliminarse la autorización almacenada en la interfaz.

Swagger permite consultar:

- Endpoints.
- Parámetros.
- Esquemas de entrada y salida.
- Códigos de respuesta.
- Autenticación Bearer.
- Cookies de renovación.
- Permisos por rol.
- Restricciones BOLA.
- Paginación.

La autorización no se persiste automáticamente al recargar Swagger.

## 17. Tests automatizados

El proyecto cuenta con 160 tests automatizados desarrollados mediante node:test y Supertest.

Las pruebas verifican el comportamiento de Express y su integración con PostgreSQL.

### Base de testing

Se utiliza una base independiente:

```text
hospital_test
```

La base de desarrollo es:

```text
nodepgdb
```

### Crear la base de testing

Con PostgreSQL iniciado:

```bash
docker exec -it nodepgdb psql -U postgres -d postgres
```

Dentro de PostgreSQL:

```sql
CREATE DATABASE hospital_test;
```

Si ya existe, no es necesario crearla nuevamente.

Para salir:

```text
\q
```

Adaptar el nombre del contenedor si la configuración local es diferente.

### Configurar .env.test

Crear `.env.test` a partir de la configuración de referencia y adaptar:

```dotenv
NODE_ENV=test
PORT=3000

CORS_ORIGIN=http://localhost:5173
API_ORIGIN=http://localhost:3000

DB_HOST=127.0.0.1
DB_PORT=5433
DB_NAME=hospital_test
DB_USER=postgres
DB_PASSWORD=TU_PASSWORD
DB_LOGGING=false

JWT_SECRET=REPLACE_WITH_A_DIFFERENT_RANDOM_SECRET
JWT_EXPIRES_IN=15m
JWT_ISSUER=hospital-api
JWT_AUDIENCE=hospital-clients

REFRESH_TOKEN_EXPIRES_IN_DAYS=7
REFRESH_TOKEN_COOKIE_NAME=refreshToken
```

El secreto JWT de testing debe ser diferente al utilizado en desarrollo.

Este archivo no debe versionarse.

### Protección de la base de testing

Antes de modificar tablas, el setup comprueba:

1. NODE_ENV debe ser test.
2. DB_NAME debe ser hospital_test.
3. Sequelize debe apuntar a hospital_test.
4. PostgreSQL debe confirmar que la base activa es hospital_test.

La inicialización utiliza:

```javascript
sequelize.sync({ force: true });
```

Entre pruebas se limpian las tablas y se restauran los datos necesarios.

Nunca ejecutar estas operaciones contra una base de desarrollo o producción.

### Ejecutar la suite

```bash
npm test
```

El comando ejecutado es:

```bash
node --env-file=.env.test --test --test-concurrency=1
```

La concurrencia entre archivos se limita para evitar que diferentes suites modifiquen simultáneamente la misma base.

### Ejecutar pruebas específicas

Refresh Token - utilidades:

```bash
node --env-file=.env.test --test tests/refresh-token.test.js
```

Refresh Token - integración:

```bash
node --env-file=.env.test --test tests/refresh-auth.test.js
```

### Escenarios verificados

- Operaciones CRUD.
- Validaciones de entrada.
- Restricciones de unicidad.
- Integridad referencial.
- Filtros y búsquedas.
- Cancelaciones de turnos.
- Generación y validación de JWT.
- Credenciales inválidas.
- Tokens ausentes, alterados y expirados.
- Autenticación y autorización por roles.
- BOLA.
- BOPLA y Mass Assignment.
- Paginación.
- Cabeceras HTTP de seguridad.
- CORS.
- Límites de solicitudes.
- Generación y hashing de Refresh Tokens.
- Persistencia de sesiones.
- Rotación transaccional.
- Detección de reutilización.
- Revocación de sesiones.
- Logout.
- Aislamiento entre usuarios.
- Renovaciones concurrentes.

### Resultado final verificado

```text
tests 160
pass 160
fail 0
```

### Repetibilidad

```bash
npm test
npm test
```

Las ejecuciones deben finalizar correctamente con la base de testing aislada.

## 18. Pruebas con Postman

La API fue validada mediante Postman Collection Runner.

### Configuración

1. Importar la colección Hospital API - Clase 9 definitiva.
2. Importar el environment correspondiente.
3. Configurar baseUrl con la dirección de la API.
4. Configurar localmente las credenciales de demostración.
5. Ejecutar el seed.
6. Iniciar el backend.
7. Habilitar el manejo de cookies.
8. Ejecutar la colección completa, en orden, con una iteración.

Las contraseñas, Access Tokens y Refresh Tokens no deben publicarse como valores reales de un environment compartido.

### Organización de Appointments

La carpeta Appointments debe conservar el siguiente orden:

```text
Appointments/
├── 01 - Preparación/
│   └── 01 - Crear turno (201)
├── 02 - Seguridad BOLA y roles/
└── 03 - CRUD y validaciones/
```

La creación del turno debe ejecutarse antes de las pruebas BOLA.

La eliminación del turno debe ejecutarse después de las pruebas que necesitan consultarlo.

Esta separación evita que Postman reorganice carpetas y peticiones de manera incompatible con sus dependencias.

### Escenarios verificados

- Health check.
- CRUD de recursos hospitalarios.
- Validaciones y conflictos.
- Login y perfil autenticado.
- Autenticación Bearer automática.
- Autorización por roles.
- Restricciones BOLA.
- Protección BOPLA.
- Paginación.
- Refresh Token.
- Rotación de tokens.
- Detección de reutilización.
- Logout.
- Limpieza de registros de prueba.

### Resultado final

| Métrica | Resultado |
|---|---:|
| Requests ejecutadas | 130 |
| Assertions aprobadas | 333 |
| Assertions fallidas | 0 |
| Errors | 0 |

La colección genera datos de prueba dinámicos para reducir conflictos entre ejecuciones.

Ejecutar exclusivamente contra un entorno de desarrollo o testing destinado a estas pruebas.

### Evolución del testing

| Métrica | Clase 8 | Clase 9 |
|---|---:|---:|
| Tests automatizados | 41 | 160 |
| Requests de Postman | 75 | 130 |
| Assertions de Postman | 208 | 333 |

## 19. Scripts del proyecto

| Comando | Descripción |
|---|---|
| npm run dev | Iniciar el servidor con recarga automática |
| npm start | Iniciar el servidor |
| npm run db:sync | Sincronizar modelos y esquema |
| npm run db:seed | Cargar datos iniciales |
| npm run db:reset | Recrear tablas y cargar datos iniciales |
| npm test | Ejecutar la suite automatizada |

### Desarrollo

```bash
npm run dev
```

### Sincronización

```bash
npm run db:sync
```

### Seed

```bash
npm run db:seed
```

### Testing

```bash
npm test
```

### Reinicialización destructiva

```bash
npm run db:reset
```

Este último comando elimina los datos de las tablas sincronizadas.

## 20. Estructura del proyecto

```text
Hospital-API/
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config/
│   │   ├── database.js
│   │   ├── doctor-schema.js
│   │   ├── jwt.config.js
│   │   ├── refresh-token.config.js
│   │   └── user-schema.js
│   ├── controllers/
│   │   ├── appointment.controller.js
│   │   ├── auth.controller.js
│   │   ├── doctor.controller.js
│   │   ├── nurse.controller.js
│   │   ├── patient.controller.js
│   │   ├── specialty.controller.js
│   │   └── user.controller.js
│   ├── dtos/
│   │   ├── appointment.dto.js
│   │   ├── auth.dto.js
│   │   ├── doctor.dto.js
│   │   ├── nurse.dto.js
│   │   ├── patient.dto.js
│   │   ├── specialty.dto.js
│   │   └── user.dto.js
│   ├── errors/
│   │   └── app-error.js
│   ├── middlewares/
│   │   ├── auth.middleware.js
│   │   ├── error.middleware.js
│   │   ├── not-found.middleware.js
│   │   ├── require-role.middleware.js
│   │   ├── validate-body.middleware.js
│   │   ├── validate-id.middleware.js
│   │   └── validate-query.middleware.js
│   ├── models/
│   │   ├── appointment.model.js
│   │   ├── doctor.model.js
│   │   ├── index.js
│   │   ├── nurse.model.js
│   │   ├── patient.model.js
│   │   ├── refresh-token.model.js
│   │   ├── specialty.model.js
│   │   └── user.model.js
│   ├── routes/
│   │   ├── appointment.routes.js
│   │   ├── auth.routes.js
│   │   ├── doctor.routes.js
│   │   ├── index.js
│   │   ├── nurse.routes.js
│   │   ├── patient.routes.js
│   │   ├── specialty.routes.js
│   │   └── user.routes.js
│   ├── services/
│   │   └── refresh-token.service.js
│   └── utils/
│       ├── doctor-scope.js
│       ├── jwt.js
│       ├── pagination.js
│       └── refresh-token.js
├── docs/
│   └── openapi.yaml
├── scripts/
│   ├── db-sync.js
│   └── db-seed.js
├── tests/
│   └── ...
├── .env.example
├── .gitignore
├── docker-compose.yml
├── package.json
├── package-lock.json
└── README.md
```

Los archivos locales `.env`, `.env.test`, node_modules y los datos persistidos de PostgreSQL no forman parte del repositorio.

## 21. Seguridad y limitaciones conocidas

El proyecto implementa las medidas de seguridad necesarias para su alcance académico.

Antes de utilizarlo en un entorno hospitalario real, se deben considerar las siguientes mejoras.

### Access Tokens y logout

El logout revoca los Refresh Tokens, pero los Access Tokens previamente emitidos pueden continuar siendo válidos hasta su vencimiento.

Una invalidación inmediata requeriría mecanismos adicionales de revocación o administración de sesiones.

### Administración de Refresh Tokens

Los tokens revocados se conservan para detectar reutilizaciones.

Una implementación de producción debería definir una política de retención y limpieza de tokens expirados, considerando el impacto sobre la detección de reutilización.

### Duración de las sesiones

La renovación extiende la duración de la sesión mediante un nuevo Refresh Token.

No existe un límite absoluto de duración de una sesión renovada continuamente.

### Rate limiting

Los limitadores utilizan almacenamiento en memoria.

Un despliegue distribuido requeriría almacenamiento compartido, configuración apropiada de proxies y límites adaptados a la infraestructura.

### HTTPS y cookies

En producción se requiere HTTPS.

La configuración SameSite Strict está orientada a clientes del mismo sitio.

Un frontend desplegado en un sitio diferente requeriría revisar la configuración de cookies, CORS y protección CSRF.

### Asociación entre médicos y pacientes

Actualmente, la relación de acceso se determina mediante los turnos asociados, incluyendo registros históricos o cancelados.

En un sistema real, las reglas de acceso a información clínica deberían definirse con mayor precisión.

### Horarios médicos

La restricción de unicidad impide dos turnos exactamente a la misma hora para un médico.

No detecta todos los solapamientos entre intervalos.

### Evolución del esquema

La sincronización mediante Sequelize y los scripts de preparación son adecuados para el entorno académico.

En producción se recomienda utilizar migraciones versionadas, backups y procedimientos controlados de despliegue.

### Información hospitalaria

El proyecto no constituye un sistema clínico certificado ni garantiza por sí solo el cumplimiento de requisitos legales de protección de datos personales o sanitarios.

Un entorno real requeriría auditoría, monitoreo, gestión de incidentes, cifrado, controles de privacidad y políticas de acceso específicas.

## 22. Problemas frecuentes

### PostgreSQL no responde

```bash
docker compose ps
docker compose up -d --wait
```

### Password authentication failed

Verificar que las credenciales de `.env` coincidan con PostgreSQL.

Modificar DB_PASSWORD no cambia automáticamente las credenciales de una instancia previamente inicializada.

### Puerto ocupado

Comprobar si otro servicio está utilizando el puerto configurado.

### Base hospital_test inexistente

Crear la base antes de ejecutar npm test.

### ENUM o tabla inexistente

```bash
npm run db:sync
```

No utilizar db:reset como primera alternativa.

### JWT inválido

Verificar:

- Firma del token.
- Expiración.
- JWT_SECRET.
- JWT_ISSUER.
- JWT_AUDIENCE.
- Estado actual del usuario.
- Rol vigente.
- Formato de la cabecera Authorization.

### Refresh Token inválido

Comprobar:

- Existencia de la cookie.
- Expiración de la sesión.
- Revocación previa.
- Configuración de SameSite y Secure.
- Ausencia de solicitudes de renovación simultáneas.

Si la sesión fue revocada, iniciar sesión nuevamente.

### HTTP 429 Too Many Requests

Se excedió el límite de solicitudes del endpoint.

Respetar el tiempo indicado en Retry-After.

En desarrollo, reiniciar el servidor también reinicia los limitadores almacenados en memoria.

### Swagger no carga

Comprobar primero:

http://localhost:3000/api/health

Después acceder a:

http://localhost:3000/api/docs

Verificar que API_ORIGIN coincida con el origen utilizado.

### OpenAPI se descarga

Es normal que el navegador descargue el YAML en lugar de visualizarlo directamente.

### Tests cancelados

Revisar el error original de los hooks before o beforeEach.

Una falla al preparar la base puede cancelar las pruebas dependientes.

### Variables de Postman sin resolver

Ejecutar la colección completa y verificar el orden de las solicitudes.

Las peticiones que utilizan appointmentId deben ejecutarse después de la creación del turno y antes de su eliminación.

La carpeta Appointments debe mantener los bloques Preparación, Seguridad BOLA y roles, y CRUD y validaciones.

## 23. Verificación final

| Funcionalidad | Estado |
|---|---|
| PostgreSQL mediante Docker Compose | Implementado |
| Modelos y asociaciones | Implementado |
| CRUD de recursos hospitalarios | Implementado |
| Validaciones mediante DTOs | Implementado |
| Manejo centralizado de errores | Implementado |
| Autenticación JWT | Implementado |
| Autorización RBAC | Implementado |
| Protección BOLA | Implementado |
| Protección BOPLA | Implementado |
| Paginación | Implementado |
| Helmet y CORS | Implementado |
| Rate limiting | Implementado |
| Refresh Tokens | Implementado |
| Rotación transaccional | Implementado |
| Detección de reutilización | Implementado |
| Logout | Implementado |
| Swagger UI | Verificado |
| Tests automatizados | 160/160 aprobados |
| Postman | 333/333 assertions aprobadas |

## 24. Objetivo académico

Proyecto desarrollado como parte de Full Stack Mentoring, integrando los conocimientos adquiridos durante las Clases 7, 8 y 9.

Se aplicaron conceptos de:

- Desarrollo de APIs REST.
- Arquitectura por capas.
- Persistencia con PostgreSQL.
- Modelado de entidades y relaciones.
- Sequelize como ORM.
- Validación mediante DTOs.
- Manejo de errores HTTP.
- Integridad referencial.
- Autenticación JWT.
- Autorización basada en roles.
- Seguridad OWASP.
- Administración de sesiones.
- Refresh Tokens y rotación transaccional.
- Documentación OpenAPI.
- Pruebas con Postman.
- Testing automatizado con Node.js y Supertest.
- Configuración de entornos reproducibles.
- Control de versiones con Git.

El resultado es una API hospitalaria modular, documentada y probada, con autenticación, autorización y administración segura de sesiones dentro de su alcance académico.

## 25. Licencia

ISC.