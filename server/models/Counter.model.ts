import mongoose, { Schema } from 'mongoose';

export interface CounterDoc {
  _id: string;
  seq: number;
}

const CounterSchema = new Schema<CounterDoc>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { timestamps: false, versionKey: false }
);

export const CounterModel =
  (mongoose.models.Counter as mongoose.Model<CounterDoc>) ||
  mongoose.model<CounterDoc>('Counter', CounterSchema);

export async function getNextSequence(name: string, initialBase = 0): Promise<number> {
  // Ensure baseline exists before incrementing if collection was seeded externally
  await CounterModel.updateOne(
    { _id: name },
    { $setOnInsert: { seq: initialBase } },
    { upsert: true }
  );

  const doc = await CounterModel.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { returnDocument: 'after' }
  ).lean();

  return doc!.seq;
}
