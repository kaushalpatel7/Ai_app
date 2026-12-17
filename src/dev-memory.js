// Runs the store with a temporary in-memory MongoDB: no install needed. Data resets on restart.
require('dotenv').config();
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri('heloushobby');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me') {
    process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex');
  }
  process.env.ADMIN_EMAIL ||= 'admin@example.com';
  process.env.ADMIN_PASSWORD ||= 'ChangeMe123!';
  const mongoose = require('mongoose');
  await mongoose.connect(process.env.MONGODB_URI);
  await require('./seed')();
  const port = process.env.PORT || 3000;
  require('./app').listen(port, () => {
    console.log(`Store running at http://localhost:${port} (in-memory DB)`);
    console.log(`Admin login: ${process.env.ADMIN_EMAIL} / ${process.env.ADMIN_PASSWORD}`);
  });
})();
