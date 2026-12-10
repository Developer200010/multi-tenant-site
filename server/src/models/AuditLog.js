import mongoose from 'mongoose';

// Who did what, to what. Written for every super admin mutation and key owner events.
const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorRole: String,
    actorEmail: String,
    action: { type: String, required: true }, // e.g. owner.approve, owner.delete, category.create
    targetType: String, // tenant | user | property | category
    targetId: { type: mongoose.Schema.Types.ObjectId, index: true },
    targetLabel: String,
    meta: mongoose.Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
