import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: ['./src/db/schema/users.ts', './src/db/schema/workouts.ts', './src/db/schema/plans.ts'],
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!
  }
})
