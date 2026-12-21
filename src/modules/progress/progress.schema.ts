import { z } from 'zod'

export const progressQuerySchema = z.object({
  exerciseId: z.coerce.number().int().positive().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional()
})

export type ProgressQuery = z.infer<typeof progressQuerySchema>
