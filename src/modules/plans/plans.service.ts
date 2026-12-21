import { eq, and } from 'drizzle-orm'
import { trainingPlans, planAssignments, users } from '../../db/schema/index'
import type { CreatePlanInput, AssignPlanInput } from './plans.schema'

export class PlansService {
  constructor(private db: any) {}

  // Тільки trainer може створювати плани
  async createPlan(trainerId: number, role: string, input: CreatePlanInput) {
    if (role !== 'trainer') throw new Error('Only trainers can create plans')

    const [plan] = await this.db
      .insert(trainingPlans)
      .values({ trainerId, ...input })
      .returning()
    return plan
  }

  // Trainer бачить свої плани
  async getMyPlans(trainerId: number, role: string) {
    if (role !== 'trainer') throw new Error('Only trainers can view their plans')

    return this.db
      .select()
      .from(trainingPlans)
      .where(eq(trainingPlans.trainerId, trainerId))
  }

  async getPlanById(planId: number, trainerId: number) {
    const [plan] = await this.db
      .select()
      .from(trainingPlans)
      .where(and(eq(trainingPlans.id, planId), eq(trainingPlans.trainerId, trainerId)))

    if (!plan) throw new Error('Plan not found')

    const assignments = await this.db
      .select({
        assignmentId: planAssignments.id,
        assignedAt: planAssignments.assignedAt,
        user: {
          id: users.id,
          name: users.name,
          email: users.email
        }
      })
      .from(planAssignments)
      .leftJoin(users, eq(planAssignments.userId, users.id))
      .where(eq(planAssignments.planId, planId))

    return { ...plan, assignments }
  }

  async deletePlan(planId: number, trainerId: number) {
    const [plan] = await this.db
      .select()
      .from(trainingPlans)
      .where(and(eq(trainingPlans.id, planId), eq(trainingPlans.trainerId, trainerId)))

    if (!plan) throw new Error('Plan not found')

    await this.db.delete(planAssignments).where(eq(planAssignments.planId, planId))
    await this.db.delete(trainingPlans).where(eq(trainingPlans.id, planId))
  }

  // Призначити план юзеру
  async assignPlan(planId: number, trainerId: number, input: AssignPlanInput) {
    const [plan] = await this.db
      .select()
      .from(trainingPlans)
      .where(and(eq(trainingPlans.id, planId), eq(trainingPlans.trainerId, trainerId)))

    if (!plan) throw new Error('Plan not found')

    // Перевірка що такий юзер існує
    const [targetUser] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, input.userId))

    if (!targetUser) throw new Error('User not found')

    // Не призначати двічі
    const [existing] = await this.db
      .select()
      .from(planAssignments)
      .where(and(eq(planAssignments.planId, planId), eq(planAssignments.userId, input.userId)))

    if (existing) throw new Error('Plan already assigned to this user')

    const [assignment] = await this.db
      .insert(planAssignments)
      .values({ planId, userId: input.userId })
      .returning()
    return assignment
  }

  // Юзер бачить свої призначені плани
  async getAssignedPlans(userId: number) {
    return this.db
      .select({
        assignmentId: planAssignments.id,
        assignedAt: planAssignments.assignedAt,
        plan: {
          id: trainingPlans.id,
          title: trainingPlans.title,
          description: trainingPlans.description,
          createdAt: trainingPlans.createdAt
        }
      })
      .from(planAssignments)
      .leftJoin(trainingPlans, eq(planAssignments.planId, trainingPlans.id))
      .where(eq(planAssignments.userId, userId))
  }
}
