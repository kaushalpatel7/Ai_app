// Loads all products from data/products.json and creates the admin account.
// Usage: npm run seed            (adds missing products, keeps your edits)
//        npm run seed -- --reset (deletes all products first)
require('dotenv').config();
const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const sanitizeHtml = require('sanitize-html');
const Product = require('./models/Product');
const User = require('./models/User');

async function seed({ reset = false } = {}) {
  const data = require(path.join(__dirname, '..', 'data', 'products.json'));
  if (reset) await Product.deleteMany({});
  const ops = data.map((p) => ({
    updateOne: {
      filter: { slug: p.slug },
      update: { $setOnInsert: { ...p, description: sanitizeHtml(p.description, { allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img']) }), createdAt: new Date(p.createdAt) } },
      upsert: true,
    },
  }));
  const r = await Product.bulkWrite(ops);
  console.log(`Products: ${r.upsertedCount} added, ${data.length - r.upsertedCount} already existed`);

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const email = ADMIN_EMAIL.toLowerCase();
    if (!(await User.exists({ email }))) {
      await User.create({ name: 'Admin', email, role: 'admin', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) });
      console.log(`Admin created: ${email}`);
    } else {
      await User.updateOne({ email }, { role: 'admin' });
    }
  }
}

if (require.main === module) {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => seed({ reset: process.argv.includes('--reset') }))
    .then(() => mongoose.disconnect())
    .catch((e) => { console.error(e); process.exit(1); });
}

module.exports = seed;
