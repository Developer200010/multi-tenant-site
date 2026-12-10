import mongoose from 'mongoose';

// Two taxonomies, managed by the super admin:
//  - group "type":  property types with sub-categories (Hotels → Boutique hotel, Resort…)
//  - group "theme": experience tags shown as chips on the landing page (Seaside, Countryside…)
const categorySchema = new mongoose.Schema(
  {
    group: { type: String, enum: ['type', 'theme'], required: true, index: true },
    parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: {
      it: { type: String, required: true, trim: true, maxlength: 60 },
      en: { type: String, required: true, trim: true, maxlength: 60 },
    },
    icon: { type: String, default: 'Home', maxlength: 40 }, // lucide icon name (client keeps an allow-list)
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model('Category', categorySchema);
