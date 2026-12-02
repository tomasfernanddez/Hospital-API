export async function prepareUserSchema(sequelize) {
  await sequelize.transaction(async (transaction) => {
    // Crear el nuevo ENUM.
    await sequelize.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_type
          WHERE typname = 'hospital_user_role'
        ) THEN
          CREATE TYPE hospital_user_role AS ENUM (
            'ADMIN',
            'DOCTOR',
            'RECEPTIONIST'
          );
        END IF;
      END
      $$;
    `, { transaction });

    // Migrar la tabla users si ya existe.
    await sequelize.query(`
      DO $$
      BEGIN
        IF to_regclass('public.users') IS NOT NULL THEN

          -- Renombrar la columna sin perder los hashes.
          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'users'
              AND column_name = 'password'
          ) THEN
            ALTER TABLE public.users
              RENAME COLUMN password TO password_hash;
          END IF;

          -- Agregar el estado activo.
          ALTER TABLE public.users
            ADD COLUMN IF NOT EXISTS
            is_active BOOLEAN NOT NULL DEFAULT true;

          -- Migrar los roles anteriores.
          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'users'
              AND column_name = 'role'
              AND udt_name = 'user_role'
          ) THEN

            -- Desactivar cuentas ordinarias antiguas
            -- hasta revisar sus nuevos permisos.
            UPDATE public.users
              SET is_active = false
              WHERE role::text = 'ROLE_USER';

            ALTER TABLE public.users
              ALTER COLUMN role DROP DEFAULT;

            ALTER TABLE public.users
              ALTER COLUMN role
              TYPE hospital_user_role
              USING (
                CASE role::text
                  WHEN 'ROLE_ADMIN' THEN 'ADMIN'
                  WHEN 'ROLE_USER' THEN 'RECEPTIONIST'
                END
              )::hospital_user_role;

            ALTER TABLE public.users
              ALTER COLUMN role
              SET DEFAULT 'RECEPTIONIST';

          END IF;
        END IF;
      END
      $$;
    `, { transaction });
  });
}
