const router = require('express').Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { requireAuth } = require('../middleware/auth');
const { shippingFor, createCheckout, confirmOrder } = require('../payments');

// Prices and stock always come from the database, never from the browser.
router.post('/checkout', requireAuth, async (req, res) => {
  const raw = Array.isArray(req.body?.items) ? req.body.items : [];
  const wanted = raw
    .filter((i) => mongoose.isValidObjectId(i.productId))
    .map((i) => ({ id: String(i.productId), qty: Math.floor(Number(i.qty)) }))
    .filter((i) => i.qty > 0 && i.qty <= 20);
  if (!wanted.length) return res.status(400).json({ error: 'Your cart is empty' });

  const products = await Product.find({ _id: { $in: wanted.map((w) => w.id) }, active: true });
  const byId = new Map(products.map((p) => [p.id, p]));
  const items = [];
  for (const w of wanted) {
    const p = byId.get(w.id);
    if (!p) return res.status(400).json({ error: 'A product in your cart is no longer available' });
    if (p.price <= 0) return res.status(400).json({ error: `"${p.title}" is not available for purchase yet` });
    if (p.stock < w.qty) return res.status(400).json({ error: `Only ${p.stock} left of "${p.title}"` });
    items.push({ product: p._id, title: p.title, image: p.images[0], price: p.price, qty: w.qty });
  }
  const subtotal = +items.reduce((s, i) => s + i.price * i.qty, 0).toFixed(2);
  const shipping = shippingFor(subtotal);
  const order = await Order.create({ user: req.user._id, items, subtotal, shipping, total: +(subtotal + shipping).toFixed(2) });
  try {
    res.json({ url: await createCheckout(order, req.user, `${req.protocol}://${req.get('host')}`), orderId: order.id });
  } catch (e) {
    console.error('Checkout error:', e.message);
    order.status = 'cancelled';
    await order.save();
    res.status(502).json({ error: 'Payment provider error, please try again' });
  }
});

router.post('/:id/confirm', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Order not found' });
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json({ order: await confirmOrder(order) });
});

router.get('/mine', requireAuth, async (req, res) => {
  res.json({ orders: await Order.find({ user: req.user._id, status: { $ne: 'pending' } }).sort({ createdAt: -1 }).lean() });
});

module.exports = router;
