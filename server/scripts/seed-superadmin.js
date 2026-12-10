// Creates (or resets the password of) the platform Super Admin.
// Usage: npm run seed:admin   (reads SUPERADMIN_* from server/.env)
import mongoose from 'mongoose';
import User from '../src/models/User.js';

const { MONGO_URI, SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD } = process.env;

if (!MONGO_URI || !SUPERADMIN_EMAIL || !SUPERADMIN_PASSWORD) {
  console.error('Set MONGO_URI, SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD in server/.env');
  process.exit(1);
}

await mongoose.connect(MONGO_URI);

const email = SUPERADMIN_EMAIL.toLowerCase();
let user = await User.findOne({ email });
if (user && user.role !== 'superadmin') {
  console.error(`${email} already exists with role "${user.role}"`);
  process.exit(1);
}
if (!user) {
  user = new User({ email, role: 'superadmin', firstName: 'Domia', lastName: 'Admin', tenantId: null });
}
await user.setPassword(SUPERADMIN_PASSWORD);
user.tokenVersion += user.isNew ? 0 : 1;
await user.save();

console.log(`Super Admin ready: ${email}`);
await mongoose.disconnect();
