const jwt = require('jsonwebtoken');
const User = require('../models/User');

const COOKIE = 'token';
const cookieOpts = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setAuthCookie(res, user) {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, cookieOpts);
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE, { ...cookieOpts, maxAge: undefined });
}

// Loads req.user if a valid cookie is present (role is read fresh from the DB).
async function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return next();
  try {
    const { sub } = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(sub);
  } catch { /* invalid or expired token: treat as signed out */ }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
  next();
}

module.exports = { setAuthCookie, clearAuthCookie, loadUser, requireAuth, requireAdmin };
