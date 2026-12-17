const router = require('express').Router();
const Product = require('../models/Product');

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = { newest: { createdAt: -1 }, 'price-asc': { price: 1 }, 'price-desc': { price: -1 }, title: { title: 1 } };

router.get('/', async (req, res) => {
  const { q, category, group, type, tag, sort = 'newest', inStock } = req.query;
  const filter = { active: true };
  if (q) filter.title = { $regex: escapeRe(String(q)), $options: 'i' };
  if (category) filter.category = String(category);
  if (group) filter.group = String(group);
  if (type) filter.productType = String(type);
  if (tag) filter.tags = String(tag);
  if (inStock === '1') { filter.stock = { $gt: 0 }; filter.price = { $gt: 0 }; }
  const limit = Math.min(Number(req.query.limit) || 24, 100);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const [items, total] = await Promise.all([
    Product.find(filter).sort(SORTS[sort] || SORTS.newest).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

router.get('/meta', async (_req, res) => {
  const cats = await Product.aggregate([
    { $match: { active: true } },
    { $group: { _id: { group: '$group', category: '$category' }, count: { $sum: 1 }, image: { $first: { $arrayElemAt: ['$images', 0] } } } },
    { $sort: { count: -1 } },
  ]);
  const types = await Product.distinct('productType', { active: true, productType: { $ne: null } });
  res.json({ categories: cats.map((c) => ({ ...c._id, count: c.count, image: c.image })), types });
});

router.get('/:slug', async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, active: true }).lean();
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json({ product });
});

module.exports = router;
