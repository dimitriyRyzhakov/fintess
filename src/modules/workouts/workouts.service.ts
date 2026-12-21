import { eq, desc, and, inArray } from 'drizzle-orm'
import { workoutSessions, workoutSets, exercises, setMedia } from '../../db/schema/index'
import type { CreateSessionInput, UpdateSessionInput, AddSetInput, UpdateSetInput, CreateExerciseInput } from './workouts.schema'

export class WorkoutsService {
  constructor(private db: any, private redis?: any) {}

  private async invalidateProgressCache(userId: number) {
    if (!this.redis) return
    const keys = await this.redis.keys(`*:user:${userId}*`)
    if (keys.length > 0) await this.redis.del(...keys)
  }

  async createExercise(input: CreateExerciseInput) {
    const [exercise] = await this.db.insert(exercises).values(input).returning()
    return exercise
  }

  async getExercises() {
    return this.db.select().from(exercises)
  }

  async createSession(userId: number, input: CreateSessionInput) {
    const [session] = await this.db
      .insert(workoutSessions)
      .values({ userId, ...input })
      .returning()
    return session
  }

  async getSessions(userId: number) {
    return this.db
      .select()
      .from(workoutSessions)
      .where(eq(workoutSessions.userId, userId))
      .orderBy(desc(workoutSessions.date))
  }

  async getSessionById(userId: number, sessionId: number) {
    const [session] = await this.db
      .select()
      .from(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))

    if (!session) throw new Error('Session not found')

    const rawSets = await this.db
      .select({
        id: workoutSets.id,
        setNumber: workoutSets.setNumber,
        reps: workoutSets.reps,
        weight: workoutSets.weight,
        exercise: {
          id: exercises.id,
          name: exercises.name,
          muscleGroup: exercises.muscleGroup
        }
      })
      .from(workoutSets)
      .leftJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
      .where(eq(workoutSets.sessionId, sessionId))
      .orderBy(workoutSets.exerciseId, workoutSets.setNumber)

    const setIds: number[] = rawSets.map((s: { id: number }) => s.id)
    const allMedia = setIds.length
      ? await this.db.select().from(setMedia).where(inArray(setMedia.setId, setIds))
      : []

    // Group media by setId
    const mediaBySetId: Record<number, typeof allMedia> = {}
    for (const m of allMedia) {
      if (!mediaBySetId[m.setId]) mediaBySetId[m.setId] = []
      mediaBySetId[m.setId].push(m)
    }

    const sets = rawSets.map((s: any) => ({
      ...s,
      media: mediaBySetId[s.id] ?? []
    }))

    return { ...session, sets }
  }

  async updateSession(userId: number, sessionId: number, input: UpdateSessionInput) {
    const [session] = await this.db
      .select()
      .from(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))

    if (!session) throw new Error('Session not found')

    const values: Record<string, unknown> = {}
    if (input.date) values.date = new Date(input.date)
    if (input.notes !== undefined) values.notes = input.notes

    const [updated] = await this.db
      .update(workoutSessions)
      .set(values)
      .where(eq(workoutSessions.id, sessionId))
      .returning()

    return updated
  }

  async deleteSession(userId: number, sessionId: number) {
    const [session] = await this.db
      .select()
      .from(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))

    if (!session) throw new Error('Session not found')

    await this.db.delete(workoutSets).where(eq(workoutSets.sessionId, sessionId))
    await this.db.delete(workoutSessions).where(eq(workoutSessions.id, sessionId))
  }

  async addSet(sessionId: number, userId: number, input: AddSetInput) {
    const [session] = await this.db
      .select()
      .from(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))

    if (!session) throw new Error('Session not found')

    const existing = await this.db
      .select({ id: workoutSets.id })
      .from(workoutSets)
      .where(and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseId, input.exerciseId)))

    const setNumber = existing.length + 1

    const [set] = await this.db
      .insert(workoutSets)
      .values({ sessionId, setNumber, ...input })
      .returning()

    await this.invalidateProgressCache(userId)
    return set
  }

  async updateSet(userId: number, setId: number, input: UpdateSetInput) {
    const [set] = await this.db
      .select({ id: workoutSets.id, sessionId: workoutSets.sessionId })
      .from(workoutSets)
      .leftJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
      .where(and(eq(workoutSets.id, setId), eq(workoutSessions.userId, userId)))

    if (!set) throw new Error('Set not found')

    const [updated] = await this.db
      .update(workoutSets)
      .set(input)
      .where(eq(workoutSets.id, setId))
      .returning()

    await this.invalidateProgressCache(userId)
    return updated
  }

  async addSetMedia(userId: number, setId: number, type: 'audio' | 'video', path: string) {
    const [set] = await this.db
      .select({ id: workoutSets.id })
      .from(workoutSets)
      .leftJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
      .where(and(eq(workoutSets.id, setId), eq(workoutSessions.userId, userId)))

    if (!set) throw new Error('Set not found')

    const existing = await this.db
      .select({ id: setMedia.id })
      .from(setMedia)
      .where(and(eq(setMedia.setId, setId), eq(setMedia.type, type)))

    if (existing.length >= 10) throw new Error(`Max 10 ${type} files per set`)

    const [media] = await this.db
      .insert(setMedia)
      .values({ setId, type, path })
      .returning()

    return media
  }

  async deleteSetMedia(userId: number, mediaId: number) {
    const [media] = await this.db
      .select({ id: setMedia.id, path: setMedia.path })
      .from(setMedia)
      .leftJoin(workoutSets, eq(setMedia.setId, workoutSets.id))
      .leftJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
      .where(and(eq(setMedia.id, mediaId), eq(workoutSessions.userId, userId)))

    if (!media) throw new Error('Media not found')

    await this.db.delete(setMedia).where(eq(setMedia.id, mediaId))
    return media.path
  }

  async deleteSet(userId: number, setId: number) {
    const [set] = await this.db
      .select({ id: workoutSets.id })
      .from(workoutSets)
      .leftJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
      .where(and(eq(workoutSets.id, setId), eq(workoutSessions.userId, userId)))

    if (!set) throw new Error('Set not found')

    await this.db.delete(setMedia).where(eq(setMedia.setId, setId))
    await this.db.delete(workoutSets).where(eq(workoutSets.id, setId))
  }
}
