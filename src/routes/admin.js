const router = require('express').Router();
const mongoose = require('mongoose');
const sanitizeHtml = require('sanitize-html');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const { requireAdmin } = require('../middleware/auth');

router.use(requireAdmin);

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 120);
const cleanHtml = (h) => sanitizeHtml(h || '', { allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2']) });
const validId = (req, res, next) => (mongoose.isValidObjectId(req.params.id) ? next() : res.status(404).json({ error: 'Not found' }));

function productFields(body) {
  const out = {};
  const str = (k) => { if (typeof body[k] === 'string') out[k] = body[k].trim(); };
  ['title', 'group', 'category'].forEach(str);
  if ('productType' in body) out.productType = body.productType ? String(body.productType).trim() : null;
  if ('description' in body) out.description = cleanHtml(String(body.description));
  if ('price' in body) out.price = Number(body.price);
  if ('compareAtPrice' in body) out.compareAtPrice = body.compareAtPrice === '' || body.compareAtPrice == null ? null : Number(body.compareAtPrice);
  if ('stock' in body) out.stock = Math.max(0, Math.floor(Number(body.stock)));
  if ('active' in body) out.active = Boolean(body.active);
  const list = (v) => (Array.isArray(v) ? v : String(v || '').split(/[\n,]/)).map((s) => String(s).trim()).filter(Boolean);
  if ('images' in body) out.images = list(body.images).filter((u) => /^https?:\/\//i.test(u) || u.startsWith('/'));
  if ('tags' in body) out.tags = list(body.tags);
  if (body.slug) out.slug = slugify(String(body.slug));
  for (const k of ['price', 'compareAtPrice', 'stock']) if (Number.isNaN(out[k])) throw new Error(`${k} must be a number`);
  return out;
}

const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'That slug is already used by another product' });
    res.status(400).json({ error: e.message });
  }
};

router.get('/stats', async (_req, res) => {
  const [products, outOfStock, users, orders, revenue] = await Promise.all([
    Product.countDocuments(), Product.countDocuments({ stock: 0 }), User.countDocuments(),
    Order.countDocuments({ status: { $ne: 'pending' } }),
    Order.aggregate([{ $match: { status: { $in: ['paid', 'shipped', 'delivered'] } } }, { $group: { _id: null, sum: { $sum: '$total' } } }]),
  ]);
  res.json({ products, outOfStock, users, orders, revenue: revenue[0]?.sum || 0 });
});

// ---- Products ----
router.get('/products', async (req, res) => {
  const { q, category, status } = req.query;
  const filter = {};
  if (q) filter.title = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (category) filter.category = String(category);
  if (status === 'active') filter.active = true;
  if (status === 'hidden') filter.active = false;
  if (status === 'out') filter.stock = 0;
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

router.get('/products/:id', validId, async (req, res) => {
  const p = await Product.findById(req.params.id).lean();
  p ? res.json({ product: p }) : res.status(404).json({ error: 'Not found' });
});

router.post('/products', handle(async (req, res) => {
  const data = productFields(req.body || {});
  if (!data.title) throw new Error('Title is required');
  if (data.price == null) throw new Error('Price is required');
  data.slug = data.slug || slugify(data.title);
  res.status(201).json({ product: await Product.create(data) });
}));

router.put('/products/:id', validId, handle(async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, productFields(req.body || {}), { returnDocument: 'after', runValidators: true });
  p ? res.json({ product: p }) : res.status(404).json({ error: 'Not found' });
}));

router.delete('/products/:id', validId, async (req, res) => {
  const p = await Product.findByIdAndDelete(req.params.id);
  p ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' });
});

// Bulk actions: show/hide/delete/set-stock/discount many products at once.
router.post('/products/bulk', handle(async (req, res) => {
  const { ids, action, value } = req.body || {};
  if (!Array.isArray(ids) || !ids.length || !ids.every(mongoose.isValidObjectId)) throw new Error('Select at least one product');
  const sel = { _id: { $in: ids } };
  let r;
  if (action === 'show') r = await Product.updateMany(sel, { active: true });
  else if (action === 'hide') r = await Product.updateMany(sel, { active: false });
  else if (action === 'delete') r = await Product.deleteMany(sel);
  else if (action === 'stock') r = await Product.updateMany(sel, { stock: Math.max(0, Math.floor(Number(value) || 0)) });
  else if (action === 'category') r = await Product.updateMany(sel, { category: String(value || 'Other') });
  else if (action === 'discount') {
    const pct = Number(value);
    if (!(pct > 0 && pct < 100)) throw new Error('Discount must be between 1 and 99');
    r = await Product.updateMany({ ...sel, price: { $gt: 0 } }, [{ $set: {
      compareAtPrice: { $ifNull: ['$compareAtPrice', '$price'] },
      price: { $round: [{ $multiply: [{ $ifNull: ['$compareAtPrice', '$price'] }, 1 - pct / 100] }, 2] },
    } }], { updatePipeline: true });
  } else if (action === 'clear-discount') {
    r = await Product.updateMany({ ...sel, compareAtPrice: { $ne: null } }, [{ $set: { price: '$compareAtPrice', compareAtPrice: null } }], { updatePipeline: true });
  } else throw new Error('Unknown action');
  res.json({ ok: true, count: r.modifiedCount ?? r.deletedCount });
}));

// ---- Orders ----
router.get('/orders', async (req, res) => {
  const filter = req.query.status ? { status: String(req.query.status) } : { status: { $ne: 'pending' } };
  res.json({ orders: await Order.find(filter).sort({ createdAt: -1 }).limit(200).populate('user', 'name email').lean() });
});

router.patch('/orders/:id', validId, async (req, res) => {
  const allowed = ['paid', 'shipped', 'delivered', 'cancelled'];
  if (!allowed.includes(req.body?.status)) return res.status(400).json({ error: 'Invalid status' });
  const o = await Order.findByIdAndUpdate(req.params.id, { status: req.body.status }, { returnDocument: 'after' });
  o ? res.json({ order: o }) : res.status(404).json({ error: 'Not found' });
});

// ---- Users ----
router.get('/users', async (_req, res) => {
  res.json({ users: await User.find().sort({ createdAt: -1 }).lean() });
});

router.patch('/users/:id', validId, async (req, res) => {
  if (!['customer', 'admin'].includes(req.body?.role)) return res.status(400).json({ error: 'Invalid role' });
  if (req.params.id === req.user.id) return res.status(400).json({ error: "You can't change your own role" });
  const u = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { returnDocument: 'after' });
  u ? res.json({ user: u }) : res.status(404).json({ error: 'Not found' });
});

module.exports = router;
