// One-off: copies photos saved on local disk (server/uploads) to Cloudinary and
// rewrites the "/uploads/..." URLs stored in MongoDB to the new Cloudinary URLs.
// Usage: npm run migrate:uploads   (needs MONGO_URI and CLOUDINARY_URL in server/.env)
// Safe to re-run: only URLs that still start with "/uploads/" are touched.
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { UPLOAD_ROOT, uploadBuffer, useCloudinary } from '../src/utils/storage.js';

const { MONGO_URI } = process.env;
if (!MONGO_URI || !useCloudinary) {
  console.error('Set MONGO_URI and CLOUDINARY_URL in server/.env');
  process.exit(1);
}

await mongoose.connect(MONGO_URI);
const db = mongoose.connection.db;
const done = new Map(); // local url -> cloudinary url
let moved = 0;
let missing = 0;

async function migrateUrl(url) {
  if (!url?.startsWith('/uploads/')) return url;
  if (done.has(url)) return done.get(url);
  const rel = url.slice('/uploads/'.length);
  const file = path.resolve(UPLOAD_ROOT, rel);
  try {
    const buffer = await fs.readFile(file);
    const newUrl = await uploadBuffer(buffer, path.posix.dirname(rel));
    done.set(url, newUrl);
    moved += 1;
    console.log(`  ${url} -> ${newUrl}`);
    return newUrl;
  } catch (err) {
    missing += 1;
    console.warn(`  ! could not migrate ${url}: ${err.message}`);
    return url;
  }
}

async function migrateArray(collection, field) {
  const docs = await db.collection(collection).find({ [`${field}.url`]: /^\/uploads\// }).toArray();
  for (const doc of docs) {
    const items = [];
    for (const item of doc[field]) items.push({ ...item, url: await migrateUrl(item.url) });
    await db.collection(collection).updateOne({ _id: doc._id }, { $set: { [field]: items } });
  }
  console.log(`${collection}.${field}: ${docs.length} document(s) checked`);
}

await migrateArray('properties', 'photos');
await migrateArray('rooms', 'photos');
await migrateArray('storefronts', 'slides');

const logos = await db.collection('storefronts').find({ logo: /^\/uploads\// }).toArray();
for (const sf of logos) {
  await db.collection('storefronts').updateOne({ _id: sf._id }, { $set: { logo: await migrateUrl(sf.logo) } });
}
console.log(`storefronts.logo: ${logos.length} document(s) checked`);

console.log(`\nDone. ${moved} file(s) uploaded, ${missing} could not be migrated.`);
await mongoose.disconnect();
