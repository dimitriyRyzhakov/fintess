import { z } from 'zod'

export const createPlanSchema = z.object({
  title: z.string().min(2),
  description: z.string().max(1000).optional()
})

export const assignPlanSchema = z.object({
  userId: z.number().int().positive()
})

export type CreatePlanInput = z.infer<typeof createPlanSchema>
export type AssignPlanInput = z.infer<typeof assignPlanSchema>
