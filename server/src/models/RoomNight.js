import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// Inventory ledger: how many units of a room type are taken on one night.
// Bookings increment it atomically (conditional on booked < room.quantity), which is what makes
// double bookings impossible even when two guests confirm at the same moment.
const roomNightSchema = new mongoose.Schema(
  {
    roomId: { type: ObjectId, ref: 'Room', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // the night starting on this date
    booked: { type: Number, default: 0, min: 0 },
    tenantId: { type: ObjectId, ref: 'Tenant', index: true },
    propertyId: { type: ObjectId, ref: 'Property', index: true },
  },
  { timestamps: false, versionKey: false },
);

roomNightSchema.index({ roomId: 1, date: 1 }, { unique: true });

export default mongoose.model('RoomNight', roomNightSchema);
