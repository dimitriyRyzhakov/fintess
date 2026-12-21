import { z } from 'zod'

export const createSessionSchema = z.object({
  date: z.string().datetime().optional(),
  notes: z.string().max(1000).optional()
})

export const addSetSchema = z.object({
  exerciseId: z.number().int().positive(),
  reps: z.number().int().positive(),
  weight: z.number().positive().optional()
})

export const updateSetSchema = z.object({
  reps: z.number().int().positive().optional(),
  weight: z.number().positive().optional()
})

export const createExerciseSchema = z.object({
  name: z.string().min(2),
  muscleGroup: z.string().optional()
})

export const updateSessionSchema = z.object({
  date: z.string().datetime().optional(),
  notes: z.string().max(1000).optional()
})

export type UpdateSessionInput = z.infer<typeof updateSessionSchema>
export type CreateSessionInput = z.infer<typeof createSessionSchema>
export type AddSetInput = z.infer<typeof addSetSchema>
export type UpdateSetInput = z.infer<typeof updateSetSchema>
export type CreateExerciseInput = z.infer<typeof createExerciseSchema>
