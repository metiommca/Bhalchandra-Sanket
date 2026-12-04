import type {
  Medicine,
  PatientMedicineMatch,
  PatientStoreAvailabilityItem,
} from '../../src/shared/types.ts';
import type { PatientAlertSubscriptionDoc } from '../models/PatientAlertSubscription.model.ts';
import { discoveryRepository } from '../repositories/discovery.repository.ts';
import { AppError } from '../utils/appError.ts';
import { formatISTTimeLabel, getReferenceToday } from '../utils/date.ts';

export const discoveryService = {
  async searchMedicines(input: { q?: string; city?: string }): Promise<{
    query: string;
    city: string;
    results: PatientMedicineMatch[];
    disclaimer: string;
  }> {
    const q = (input.q ?? '').trim().toLowerCase();
    const cityLabel = (input.city ?? 'Bengaluru').trim() || 'Bengaluru';
    const refToday = getReferenceToday();

    const [verifiedStores, activeMeds] = await Promise.all([
      discoveryRepository.findVerifiedActiveStores(cityLabel),
      discoveryRepository.findActiveMedicines(),
    ]);

    const verifiedStoreIds = verifiedStores.map((s) => s.id);
    const eligibleBatches = await discoveryRepository.findEligibleBatchesForStores(
      verifiedStoreIds,
      refToday
    );

    const storeCountsByMed = new Map<string, Set<string>>();
    for (const batch of eligibleBatches) {
      let set = storeCountsByMed.get(batch.medicineId);
      if (!set) {
        set = new Set<string>();
        storeCountsByMed.set(batch.medicineId, set);
      }
      set.add(batch.storeId);
    }

    const matches = activeMeds.filter((m) => {
      if (!q) return true;
      const fullLabel = `${m.name} ${m.strength} ${m.form}`.toLowerCase();
      const tokens = q.split(/\s+/).filter(Boolean);
      return tokens.every((t) => fullLabel.includes(t));
    });

    const results: PatientMedicineMatch[] = matches.map((medicine) => ({
      medicine,
      verifiedStoreCount: storeCountsByMed.get(medicine.id)?.size ?? 0,
    }));

    return {
      query: q,
      city: cityLabel,
      results,
      disclaimer: 'Exact catalogue matches only. No clinical substitutes recommended.',
    };
  },

  async getMedicineAvailability(input: {
    medicineId: string;
    city?: string;
  }): Promise<{ medicine: Medicine; stores: PatientStoreAvailabilityItem[] }> {
    const cityLabel = (input.city ?? 'Bengaluru').trim() || 'Bengaluru';
    const refToday = getReferenceToday();

    const medicine = await discoveryRepository.findActiveMedicineById(input.medicineId);
    if (!medicine) {
      throw AppError.notFound('Medicine not found in active catalogue.');
    }

    const verifiedStores = await discoveryRepository.findVerifiedActiveStores(cityLabel);
    const eligibleBatches = await discoveryRepository.findEligibleBatchesForStores(
      verifiedStores.map((s) => s.id),
      refToday,
      medicine.id
    );

    const unitsByStore = new Map<string, number>();
    for (const batch of eligibleBatches) {
      unitsByStore.set(batch.storeId, (unitsByStore.get(batch.storeId) ?? 0) + batch.quantity);
    }

    const availability: PatientStoreAvailabilityItem[] = [];
    for (const store of verifiedStores) {
      const totalUnits = unitsByStore.get(store.id) ?? 0;
      if (totalUnits <= 0) continue;
      availability.push({
        store: {
          id: store.id,
          name: store.name,
          city: store.city,
          address: store.address,
          distanceKm: store.distanceKm,
          phone: store.phone,
          lastStockUpdatedAt: store.lastStockUpdatedAt,
        },
        availableUnits: totalUnits,
        availabilityStatus: totalUnits <= medicine.reorderThreshold ? 'low_stock' : 'in_stock',
        updatedLabel: formatISTTimeLabel(store.lastStockUpdatedAt),
      });
    }

    availability.sort((a, b) => (a.store.distanceKm ?? 99) - (b.store.distanceKm ?? 99));
    return { medicine, stores: availability };
  },

  async subscribeAlert(input: {
    medicineId: string;
    email: string;
    city?: string;
  }): Promise<PatientAlertSubscriptionDoc> {
    const medicine = await discoveryRepository.findActiveMedicineById(input.medicineId);
    if (!medicine) {
      throw AppError.notFound('Medicine not found.');
    }
    return discoveryRepository.upsertSubscription({
      medicineId: medicine.id,
      medicineName: medicine.name,
      city: input.city?.trim() || 'Bengaluru',
      email: input.email,
    });
  },

  async unsubscribeAlert(input: { medicineId: string; email: string }): Promise<void> {
    await discoveryRepository.deactivateSubscription(input.medicineId, input.email);
  },
};
