const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    title: String,
    image: String,
    price: Number,
    qty: Number,
  }],
  subtotal: Number,
  shipping: Number,
  total: Number,
  currency: { type: String, default: 'cad' },
  status: { type: String, enum: ['pending', 'paid', 'shipped', 'delivered', 'cancelled'], default: 'pending' },
  paymentProvider: { type: String, enum: ['stripe', 'demo'] },
  stripeSessionId: String,
  shippingAddress: Object,
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
