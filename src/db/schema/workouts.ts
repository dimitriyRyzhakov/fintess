import { pgTable, serial, varchar, integer, numeric, timestamp } from 'drizzle-orm/pg-core'
import { users } from './users'

export const exercises = pgTable('exercises', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  muscleGroup: varchar('muscle_group', { length: 255 })
})

export const workoutSessions = pgTable('workout_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id).notNull(),
  date: timestamp('date').defaultNow(),
  notes: varchar('notes', { length: 1000 })
})

export const workoutSets = pgTable('workout_sets', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id').references(() => workoutSessions.id).notNull(),
  exerciseId: integer('exercise_id').references(() => exercises.id).notNull(),
  setNumber: integer('set_number').notNull(),
  reps: integer('reps').notNull(),
  weight: numeric('weight', { precision: 5, scale: 2 })
})

export const setMedia = pgTable('set_media', {
  id: serial('id').primaryKey(),
  setId: integer('set_id').references(() => workoutSets.id).notNull(),
  type: varchar('type', { length: 10 }).notNull(), // 'audio' | 'video'
  path: varchar('path', { length: 500 }).notNull(),
  createdAt: timestamp('created_at').defaultNow()
})
