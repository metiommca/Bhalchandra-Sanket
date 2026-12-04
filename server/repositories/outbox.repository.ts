import type { ClientSession } from 'mongoose';
import { OutboxEventModel, type OutboxEventDoc } from '../models/OutboxEvent.model.ts';
import { shortId } from '../utils/crypto.ts';

export const outboxRepository = {
  async enqueue(
    input: {
      storeId: string | null;
      eventType: string;
      payload: Record<string, unknown>;
    },
    session?: ClientSession
  ): Promise<OutboxEventDoc> {
    const doc: OutboxEventDoc = {
      id: shortId('OBX'),
      storeId: input.storeId,
      eventType: input.eventType,
      payload: input.payload,
      status: 'pending',
      attempts: 0,
      maxAttempts: 5,
      nextRunAt: new Date(),
      lockedUntil: null,
      createdAt: new Date(),
      processedAt: null,
    };
    await OutboxEventModel.create([doc], session ? { session } : undefined);
    return doc;
  },

  async claimNext(leaseMs = 30_000): Promise<OutboxEventDoc | null> {
    const now = new Date();
    const lockUntil = new Date(now.getTime() + leaseMs);
    return OutboxEventModel.findOneAndUpdate(
      {
        $or: [
          { status: 'pending', nextRunAt: { $lte: now } },
          { status: 'processing', lockedUntil: { $lte: now } },
        ],
      },
      {
        $set: { status: 'processing', lockedUntil: lockUntil },
        $inc: { attempts: 1 },
      },
      { sort: { nextRunAt: 1, createdAt: 1 }, returnDocument: 'after' }
    ).lean();
  },

  async markCompleted(id: string): Promise<void> {
    await OutboxEventModel.updateOne(
      { id },
      { $set: { status: 'completed', lockedUntil: null, processedAt: new Date() } }
    );
  },

  async markRetryOrFailed(event: OutboxEventDoc, errorMsg: string): Promise<void> {
    const exhausted = event.attempts >= event.maxAttempts;
    const backoffMs = Math.min(60_000, Math.pow(2, event.attempts) * 1000);
    await OutboxEventModel.updateOne(
      { id: event.id },
      {
        $set: {
          status: exhausted ? 'failed' : 'pending',
          lockedUntil: null,
          lastError: errorMsg.slice(0, 500),
          nextRunAt: exhausted ? event.nextRunAt : new Date(Date.now() + backoffMs),
        },
      }
    );
  },
};
