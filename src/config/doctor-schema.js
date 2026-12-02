
export async function prepareDoctorSchema(sequelize) {
  await sequelize.transaction(async (transaction) => {
    await sequelize.query(`
      ALTER TABLE IF EXISTS doctors
      ADD COLUMN IF NOT EXISTS user_id INTEGER;
    `, { transaction });

    await sequelize.query(`
      DO $$
      BEGIN
        IF to_regclass('doctors') IS NOT NULL THEN

          IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conname = 'doctors_user_id_key'
            AND conrelid = 'doctors'::regclass
          ) THEN
            ALTER TABLE doctors
            ADD CONSTRAINT doctors_user_id_key
            UNIQUE (user_id);
          END IF;

          IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conname = 'doctors_user_id_fkey'
            AND conrelid = 'doctors'::regclass
          ) THEN
            ALTER TABLE doctors
            ADD CONSTRAINT doctors_user_id_fkey
            FOREIGN KEY (user_id)
            REFERENCES users(id)
            ON DELETE SET NULL
            ON UPDATE CASCADE;
          END IF;

        END IF;
      END
      $$;
    `, { transaction });
  });
}
