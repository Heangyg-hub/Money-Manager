/**
 * Clones all collections from the production MongoDB database (MongoDB_URI_Money)
 * into the development database (MONGODB_URI_DEV or derived *_dev) while preserving
 * exact ObjectIds and password hashes. Never modifies production.
 *
 * Usage: node backend/scripts/syncProdToDev.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env'), quiet: true });
const mongoose = require('mongoose');

function deriveDevUri(baseUri) {
  if (!baseUri) return 'mongodb://127.0.0.1:27017/manage_money_dev';
  const parsed = new URL(baseUri);
  const dbName = parsed.pathname.replace(/^\/+/, '');
  if (!dbName) {
    parsed.pathname = '/manage_money_dev';
  } else if (/_prod$/i.test(dbName)) {
    parsed.pathname = `/${dbName.replace(/_prod$/i, '_dev')}`;
  } else {
    parsed.pathname = `/${dbName.replace(/_dev$/i, '')}_dev`;
  }
  return parsed.toString();
}

async function run() {
  const prodUri = process.env.MongoDB_URI_Money || process.env.MONGODB_URI;
  if (!prodUri) {
    console.error('Missing MongoDB_URI_Money or MONGODB_URI in .env');
    process.exit(1);
  }
  const devUri =
    process.env.MONGODB_URI_DEV ||
    process.env.MongoDB_URI_Money_Dev ||
    deriveDevUri(prodUri);

  if (prodUri === devUri) {
    console.error('Refusing to sync: dev URI is identical to prod URI.');
    process.exit(1);
  }

  const prodConn = await mongoose.createConnection(prodUri).asPromise();
  const devConn = await mongoose.createConnection(devUri).asPromise();

  console.log(`Source (prod): ${prodConn.name}`);
  console.log(`Target (dev):  ${devConn.name}`);

  const collections = await prodConn.db.listCollections().toArray();
  for (const { name } of collections) {
    if (name.startsWith('system.')) continue;
    const docs = await prodConn.db.collection(name).find({}).toArray();
    const targetCol = devConn.db.collection(name);
    await targetCol.deleteMany({});
    if (docs.length > 0) {
      await targetCol.insertMany(docs, { ordered: false });
    }
    console.log(`  ✓ ${name}: copied ${docs.length} documents`);
  }

  await prodConn.close();
  await devConn.close();
  console.log('Done! You can now log in to dev with your production accounts.');
}

run().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
