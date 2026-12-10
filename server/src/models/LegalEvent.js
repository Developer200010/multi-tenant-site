import mongoose from 'mongoose';

// One row per legal-document interaction: a page view (anonymous or signed-in) or an acceptance at signup.
// Anonymous views carry a visitorId and are linked to the user when they sign up with the same browser.
const legalEventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['view', 'accept'], required: true },
    doc: { type: String, enum: ['terms', 'privacy'], required: true },
    version: { type: String, required: true },
    visitorId: { type: String, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    role: { type: String },
    source: { type: String }, // e.g. signup-owner, signup-guest, footer, direct
    ip: String,
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
legalEventSchema.index({ createdAt: -1 });

export default mongoose.model('LegalEvent', legalEventSchema);
