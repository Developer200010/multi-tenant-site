import mongoose from 'mongoose';
import Property from '../models/Property.js';
import Storefront from '../models/Storefront.js';
import Tenant from '../models/Tenant.js';
import Plan from '../models/Plan.js';
import Booking from '../models/Booking.js';
import RoomNight from '../models/RoomNight.js';
import SubscriptionPayment from '../models/SubscriptionPayment.js';
import { DEFAULT_PLANS } from './plans.js';
import { uniqueSlug } from '../utils/slugify.js';
import { copyFile } from '../utils/storage.js';
import logger from '../utils/logger.js';

// One-off data migrations. Each runs once; completed ids are stored in the "migrations" collection.
const MIGRATIONS = [
  {
    id: '2026-12-multi-property',
    // Owners can now have several properties: drop the old unique (one per tenant) index and
    // mark properties created before the "add property" wizard as fully set up.
    async up(db) {
      const props = db.collection('properties');
      const indexes = await props.indexes().catch(() => []);
      if (indexes.some((i) => i.name === 'tenantId_1' && i.unique)) await props.dropIndex('tenantId_1');
      await Property.syncIndexes();
      await props.updateMany({ setupCompletedAt: { $exists: false } }, [{ $set: { setupCompletedAt: '$createdAt' } }]);
    },
  },
  {
    id: '2026-12-storefronts',
    // Every property now lives in a storefront. Owners who already had properties get a draft
    // storefront pre-filled from their first property (carousel = copies of its photos) to review & publish.
    async up() {
      const tenantIds = await Property.find({ storefrontId: null }).distinct('tenantId');
      for (const tenantId of tenantIds) {
        let sf = await Storefront.findOne({ tenantId }).sort({ createdAt: 1 });
        if (!sf) {
          const tenant = await Tenant.findById(tenantId).lean();
          const first = await Property.findOne({ tenantId }).sort({ createdAt: 1 }).lean();
          const name = tenant?.name || first?.name || 'My storefront';
          sf = new Storefront({
            tenantId,
            name,
            slug: await uniqueSlug(Storefront, name),
            tagline: first?.tagline,
            about: first?.description,
            languages: first?.languages,
            location: {
              address: first?.address?.line1, city: first?.address?.city, region: first?.address?.region,
              postalCode: first?.address?.postalCode, country: first?.address?.country || 'IT',
            },
            contact: { phone: first?.contact?.phone, email: first?.contact?.email, website: first?.contact?.website },
          });
          for (const photo of (first?.photos || []).slice(0, 5)) {
            const url = await copyFile(photo.url, `tenants/${tenantId}/storefronts/${sf._id}/slides`);
            if (url) sf.slides.push({ url });
          }
          await sf.save();
        }
        await Property.updateMany({ tenantId, storefrontId: null }, { storefrontId: sf._id });
      }
    },
  },
  {
    id: '2026-12-dynamic-plans',
    // Plans move from code to the database (Super Admin → Subscriptions). The former hardcoded plans are
    // seeded with the same codes, so every existing tenant keeps its plan and limits.
    async up() {
      for (const p of DEFAULT_PLANS) {
        if (!(await Plan.exists({ code: p.code }))) await Plan.create(p);
      }
      const plans = await Plan.find().lean();
      for (const p of plans) {
        await Tenant.updateMany({ 'subscription.plan': p.code }, { $set: { 'subscription.planName': p.name } });
        await SubscriptionPayment.updateMany({ plan: p.code, planName: { $exists: false } }, { $set: { planName: p.name } });
      }
      // Complimentary plans granted before had an arbitrary 1-period end date; they now run until the admin sets one.
      await Tenant.updateMany(
        { 'subscription.complimentary': true, 'subscription.status': 'active' },
        { $set: { 'subscription.currentPeriodEnd': null } },
      );
    },
  },
  {
    id: '2026-12-bookings',
    // Create the booking collections up front: inventory holds run inside transactions.
    async up() {
      for (const Model of [Booking, RoomNight]) {
        await Model.createCollection().catch(() => {});
        await Model.syncIndexes();
      }
    },
  },
];

export async function runMigrations() {
  const db = mongoose.connection.db;
  const done = db.collection('migrations');
  for (const m of MIGRATIONS) {
    if (await done.findOne({ _id: m.id })) continue;
    await m.up(db);
    await done.insertOne({ _id: m.id, ranAt: new Date() });
    logger.info(`Migration applied: ${m.id}`);
  }
}
