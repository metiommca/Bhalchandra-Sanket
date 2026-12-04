import { logger } from '../config/logger.ts';
import type { OutboxEventDoc } from '../models/OutboxEvent.model.ts';
import { PatientAlertSubscriptionModel } from '../models/PatientAlertSubscription.model.ts';
import { StoreModel } from '../models/Store.model.ts';
import { outboxRepository } from '../repositories/outbox.repository.ts';

export class OutboxWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly intervalMs = 5000) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.drainOnce();
    }, this.intervalMs);
    this.timer.unref();
    logger.info('OutboxWorker started', { intervalMs: this.intervalMs });
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async drainOnce(maxBatch = 10): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let processed = 0;

    try {
      while (processed < maxBatch) {
        const event = await outboxRepository.claimNext();
        if (!event) break;

        try {
          await this.handleEvent(event);
          await outboxRepository.markCompleted(event.id);
          processed += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          logger.error('outbox_event_failed', {
            eventId: event.id,
            eventType: event.eventType,
            attempts: event.attempts,
            error: msg,
          });
          await outboxRepository.markRetryOrFailed(event, msg);
        }
      }
    } finally {
      this.running = false;
    }

    return processed;
  }

  private async handleEvent(event: OutboxEventDoc): Promise<void> {
    switch (event.eventType) {
      case 'BATCH_RECEIVED':
      case 'PO_RECEIVED': {
        const medicineId = String(event.payload.medicineId ?? '');
        if (medicineId && event.storeId) {
          const store = await StoreModel.findOne({ id: event.storeId, status: 'active' }).lean();
          if (store) {
            const escapedCity = store.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const subs = await PatientAlertSubscriptionModel.find({
              medicineId,
              city: { $regex: `^${escapedCity}$`, $options: 'i' },
              active: true,
            }).lean();
            if (subs.length > 0) {
              logger.info('patient_availability_alert_ready', {
                eventId: event.id,
                medicineId,
                storeId: store.id,
                subscriberCount: subs.length,
              });
            }
          }
        }
        break;
      }
      default:
        logger.debug('outbox_event_processed', {
          eventId: event.id,
          eventType: event.eventType,
          storeId: event.storeId,
        });
        break;
    }
  }
}
