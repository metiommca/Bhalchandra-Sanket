import type { ClientSession } from 'mongoose';
import type { AuditEvent } from '../../src/shared/types.ts';
import { AuditEventModel } from '../models/AuditEvent.model.ts';
import { shortId } from '../utils/crypto.ts';

export type AppendAuditInput = Omit<AuditEvent, 'id' | 'createdAt' | 'requestId'> & {
  requestId?: string;
};

export const auditRepository = {
  async append(input: AppendAuditInput, session?: ClientSession): Promise<AuditEvent> {
    const doc: AuditEvent = {
      id: shortId('AUD'),
      requestId: input.requestId ?? shortId('req'),
      createdAt: new Date().toISOString(),
      ...input,
    };
    await AuditEventModel.create([doc], session ? { session } : undefined);
    return doc;
  },

  async searchLogs(q?: string, limit = 200): Promise<AuditEvent[]> {
    const filter = q?.trim()
      ? {
          $or: [
            { actorName: { $regex: escapeRegex(q.trim()), $options: 'i' } },
            { action: { $regex: escapeRegex(q.trim()), $options: 'i' } },
            { entity: { $regex: escapeRegex(q.trim()), $options: 'i' } },
            { details: { $regex: escapeRegex(q.trim()), $options: 'i' } },
          ],
        }
      : {};

    return AuditEventModel.find(filter)
      .select({ _id: 0 })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  },
};

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
