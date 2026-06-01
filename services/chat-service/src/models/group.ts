import { Schema, model } from 'mongoose';

export interface IGroup {
  _id: string; // Store Group UUID as _id
  name: string;
  description?: string;
  avatarUrl?: string;
  creatorId: string;
  adminIds: string[];
  memberIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const groupSchema = new Schema<IGroup>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    avatarUrl: { type: String },
    creatorId: { type: String, required: true },
    adminIds: { type: [String], required: true, index: true },
    memberIds: { type: [String], required: true, index: true },
  },
  {
    timestamps: true,
    _id: false,
  }
);

// Virtual for ID mapping to gRPC
groupSchema.virtual('id').get(function () {
  return this._id;
});

groupSchema.set('toJSON', { virtuals: true });
groupSchema.set('toObject', { virtuals: true });

export const GroupModel = model<IGroup>('Group', groupSchema);
