import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const ROLES = ['superadmin', 'owner', 'guest'];

const userSchema = new mongoose.Schema(
  {
    // null for superadmin and guests (guests are platform-wide travellers)
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', default: null, index: true },
    role: { type: String, enum: ROLES, required: true },
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true }, // E.164, e.g. +393331234567 (unique when set)
    phoneCountry: { type: String, uppercase: true, minlength: 2, maxlength: 2 },
    passwordHash: { type: String, required: true, select: false },
    language: { type: String, enum: ['it', 'en'], default: 'it' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    // Incremented to invalidate all refresh tokens (password change/reset)
    tokenVersion: { type: Number, default: 0 },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    lastLoginAt: Date,
    // Consent captured at signup (Terms of Service + Privacy Policy)
    legal: {
      termsVersion: String,
      termsAcceptedAt: Date,
      privacyVersion: String,
      privacyAcceptedAt: Date,
      ip: String,
      userAgent: String,
    },
  },
  { timestamps: true },
);

// One account per phone number; legacy docs without a phone are ignored
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });

userSchema.methods.setPassword = async function setPassword(password) {
  this.passwordHash = await bcrypt.hash(password, 12);
};

userSchema.methods.checkPassword = function checkPassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    role: this.role,
    tenantId: this.tenantId,
    firstName: this.firstName,
    lastName: this.lastName,
    email: this.email,
    phone: this.phone,
    phoneCountry: this.phoneCountry,
    language: this.language,
  };
};

export default mongoose.model('User', userSchema);
