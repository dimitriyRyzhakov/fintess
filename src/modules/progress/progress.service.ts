import { eq, and, gte, lte, desc, sql } from 'drizzle-orm'
import { workoutSets, workoutSessions, exercises } from '../../db/schema/index'
import type { ProgressQuery } from './progress.schema'

export class ProgressService {
  constructor(private db: any, private redis: any) {}

  // Особисті рекорди по кожній вправі (максимальна вага)
  async getPersonalRecords(userId: number) {
    const cacheKey = `pr:user:${userId}`
    const cached = await this.redis.get(cacheKey)
    if (cached) return JSON.parse(cached)

    const records = await this.db
      .select({
        exerciseId: exercises.id,
        exerciseName: exercises.name,
        muscleGroup: exercises.muscleGroup,
        maxWeight: sql<number>`MAX(${workoutSets.weight}::numeric)`,
        maxReps: sql<number>`MAX(${workoutSets.reps})`,
        totalSessions: sql<number>`COUNT(DISTINCT ${workoutSessions.id})`
      })
      .from(workoutSets)
      .leftJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
      .leftJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
      .where(eq(workoutSessions.userId, userId))
      .groupBy(exercises.id, exercises.name, exercises.muscleGroup)

    await this.redis.set(cacheKey, JSON.stringify(records), 'EX', 300)
    return records
  }

  // Динаміка ваги по конкретній вправі (для графіка)
  async getExerciseHistory(userId: number, query: ProgressQuery) {
    const cacheKey = `history:user:${userId}:ex:${query.exerciseId}:${query.from}:${query.to}`
    const cached = await this.redis.get(cacheKey)
    if (cached) return JSON.parse(cached)

    const conditions = [eq(workoutSessions.userId, userId)]

    if (query.exerciseId) {
      conditions.push(eq(workoutSets.exerciseId, query.exerciseId))
    }
    if (query.from) {
      conditions.push(gte(workoutSessions.date, new Date(query.from)))
    }
    if (query.to) {
      conditions.push(lte(workoutSessions.date, new Date(query.to)))
    }

    const history = await this.db
      .select({
        date: workoutSessions.date,
        exerciseId: exercises.id,
        exerciseName: exercises.name,
        maxWeight: sql<number>`MAX(${workoutSets.weight}::numeric)`,
        totalVolume: sql<number>`SUM(${workoutSets.reps} * COALESCE(${workoutSets.weight}::numeric, 0))`,
        totalSets: sql<number>`COUNT(${workoutSets.id})`
      })
      .from(workoutSets)
      .leftJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
      .leftJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
      .where(and(...conditions))
      .groupBy(workoutSessions.date, exercises.id, exercises.name)
      .orderBy(desc(workoutSessions.date))

    await this.redis.set(cacheKey, JSON.stringify(history), 'EX', 120)
    return history
  }

  // Загальна статистика юзера
  async getSummary(userId: number) {
    const cacheKey = `summary:user:${userId}`
    const cached = await this.redis.get(cacheKey)
    if (cached) return JSON.parse(cached)

    const [summary] = await this.db
      .select({
        totalSessions: sql<number>`COUNT(DISTINCT ${workoutSessions.id})`,
        totalSets: sql<number>`COUNT(${workoutSets.id})`,
        totalVolume: sql<number>`SUM(${workoutSets.reps} * COALESCE(${workoutSets.weight}::numeric, 0))`,
        uniqueExercises: sql<number>`COUNT(DISTINCT ${workoutSets.exerciseId})`
      })
      .from(workoutSessions)
      .leftJoin(workoutSets, eq(workoutSets.sessionId, workoutSessions.id))
      .where(eq(workoutSessions.userId, userId))

    await this.redis.set(cacheKey, JSON.stringify(summary), 'EX', 300)
    return summary
  }

}
