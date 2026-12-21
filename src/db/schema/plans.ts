import { pgTable, serial, varchar, integer, timestamp } from 'drizzle-orm/pg-core'
import { users } from './users'

export const trainingPlans = pgTable('training_plans', {
  id: serial('id').primaryKey(),
  trainerId: integer('trainer_id').references(() => users.id).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: varchar('description', { length: 1000 }),
  createdAt: timestamp('created_at').defaultNow()
})

export const planAssignments = pgTable('plan_assignments', {
  id: serial('id').primaryKey(),
  planId: integer('plan_id').references(() => trainingPlans.id).notNull(),
  userId: integer('user_id').references(() => users.id).notNull(),
  assignedAt: timestamp('assigned_at').defaultNow()
})
