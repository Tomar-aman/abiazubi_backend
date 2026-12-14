import { Schema, model } from "mongoose";
import { softDelete, NOT_DELETED } from "./softDelete";
import type { Status } from "./user";

export interface IMasterData { name: string; status: Status; deletedAt?: Date | null; createdAt: Date; updatedAt: Date }

function makeModel(name: string) {
  const s = new Schema<IMasterData>(
    {
      name: { type: String, required: true, trim: true },
      status: { type: String, enum: ["active", "inactive"], default: "active" },
    },
    { timestamps: true }
  );
  softDelete(s);
  s.index({ name: 1 }, { unique: true, partialFilterExpression: NOT_DELETED, collation: { locale: "de", strength: 2 } });
  return model<IMasterData>(name, s);
}

export const JobType = makeModel("JobType");
export const Industry = makeModel("Industry");
export const City = makeModel("City");
