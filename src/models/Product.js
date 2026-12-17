const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, default: null, min: 0 },
  group: { type: String, default: 'Trading Cards' },        // Sports Cards / Trading Cards
  category: { type: String, default: 'Other', index: true }, // Hockey, Pokemon, ...
  productType: { type: String, default: null },             // Hobby Box, Booster Box, ...
  tags: { type: [String], default: [] },                    // e.g. banner-hockey, featured
  images: { type: [String], default: [] },
  stock: { type: Number, default: 0, min: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });

productSchema.index({ title: 'text' });

module.exports = mongoose.model('Product', productSchema);
