const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { loadUser } = require('./middleware/auth');
const { webhookHandler, isDemo } = require('./payments');

const app = express();
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      'img-src': ["'self'", 'data:', 'https:'],
      'script-src': ["'self'"],
      'form-action': ["'self'", 'https://checkout.stripe.com'],
    },
  },
}));

// Stripe needs the raw body to verify webhook signatures.
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), webhookHandler());

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(loadUser);

// Basic CSRF guard: state-changing API calls must be JSON (forms can't send that cross-site).
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')) {
    return res.status(415).json({ error: 'Expected JSON' });
  }
  next();
});

app.get('/api/config', (_req, res) => res.json({ demoPayments: isDemo(), freeShippingOver: 199 }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong' });
});

module.exports = app;
