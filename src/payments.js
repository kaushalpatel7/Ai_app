// Payment helpers. Uses Stripe Checkout (test mode is free) when STRIPE_SECRET_KEY
// is set; otherwise falls back to a clearly-labelled demo mode for local testing.
const Order = require('./models/Order');
const Product = require('./models/Product');

let stripe = null;
if (process.env.STRIPE_SECRET_KEY) stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const FREE_SHIPPING_OVER = 199;
const FLAT_SHIPPING = 15;
const shippingFor = (subtotal) => (subtotal >= FREE_SHIPPING_OVER ? 0 : FLAT_SHIPPING);
const cents = (n) => Math.round(n * 100);

// Idempotent: only the first call for a pending order marks it paid and reduces stock.
async function markPaid(orderId, extra = {}) {
  const order = await Order.findOneAndUpdate({ _id: orderId, status: 'pending' }, { status: 'paid', ...extra }, { returnDocument: 'after' });
  if (!order) return Order.findById(orderId);
  await Promise.all(order.items.map((i) => Product.updateOne(
    { _id: i.product },
    [{ $set: { stock: { $max: [0, { $subtract: ['$stock', i.qty] }] } } }],
    { updatePipeline: true },
  )));
  return order;
}

async function createCheckout(order, user, origin) {
  const base = process.env.PUBLIC_URL || origin;
  if (!stripe) {
    order.paymentProvider = 'demo';
    await order.save();
    return `${base}/success.html?order=${order.id}&demo=1`;
  }
  const lineItems = order.items.map((i) => ({
    quantity: i.qty,
    price_data: {
      currency: 'cad',
      unit_amount: cents(i.price),
      product_data: { name: i.title, ...(i.image?.startsWith('http') ? { images: [i.image] } : {}) },
    },
  }));
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: user.email,
    line_items: lineItems,
    shipping_address_collection: { allowed_countries: ['CA', 'US'] },
    shipping_options: [{
      shipping_rate_data: {
        display_name: order.shipping === 0 ? 'Free shipping ($199+)' : 'Standard shipping',
        type: 'fixed_amount',
        fixed_amount: { amount: cents(order.shipping), currency: 'cad' },
      },
    }],
    metadata: { orderId: order.id },
    success_url: `${base}/success.html?order=${order.id}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/cart.html?cancelled=1`,
  });
  order.paymentProvider = 'stripe';
  order.stripeSessionId = session.id;
  await order.save();
  return session.url;
}

// Confirms payment for an order (called from the success page and the webhook).
async function confirmOrder(order) {
  if (order.status !== 'pending') return order;
  if (order.paymentProvider === 'demo' && !stripe) return markPaid(order.id);
  if (order.paymentProvider === 'stripe' && stripe && order.stripeSessionId) {
    const s = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
    if (s.payment_status === 'paid') {
      return markPaid(order.id, { shippingAddress: s.collected_information?.shipping_details || s.shipping_details || null });
    }
  }
  return order;
}

function webhookHandler() {
  return async (req, res) => {
    if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(400).send('Webhook not configured');
    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
    } catch (e) {
      return res.status(400).send(`Webhook error: ${e.message}`);
    }
    if (event.type === 'checkout.session.completed') {
      const orderId = event.data.object.metadata?.orderId;
      const order = orderId && (await Order.findById(orderId));
      if (order) await confirmOrder(order);
    }
    res.json({ received: true });
  };
}

module.exports = { shippingFor, createCheckout, confirmOrder, webhookHandler, isDemo: () => !stripe };
