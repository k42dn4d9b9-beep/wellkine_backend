// server.js — Wellkine Water Full Stack Server
require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const rateLimit  = require('express-rate-limit');
const path       = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Security ──────────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.FRONTEND_URL || '*', methods: ['GET','POST','PATCH','DELETE'], allowedHeaders: ['Content-Type','Authorization'] }));
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: true, limit: '16kb' }));

app.use('/api/', rateLimit({ windowMs: 60000, max: 100, message: { error: 'Too many requests.' } }));
app.use('/api/orders/create', rateLimit({ windowMs: 600000, max: 30, message: { error: 'Too many orders.' } }));
app.use('/api/dealers', rateLimit({ windowMs: 600000, max: 20, message: { error: 'Too many submissions.' } }));

// ── Static files ──────────────────────────────────────────────────────────────
app.use('/admin', express.static(path.join(__dirname, 'public/admin')));
app.use(express.static(path.join(__dirname, 'public')));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/dealers', require('./routes/dealers'));
app.use('/api/orders',  require('./routes/orders'));

// ── Health ────────────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  service: 'Wellkine API',
  razorpay: !!process.env.RAZORPAY_KEY_ID && !process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_XXXX'),
  timestamp: new Date().toISOString()
}));

// ── Razorpay Key (public) ─────────────────────────────────────────────────────
app.get('/api/razorpay-key', (req, res) => {
  res.json({ key: process.env.RAZORPAY_KEY_ID || null });
});

// ── SPA Fallback ──────────────────────────────────────────────────────────────
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found.' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`\n🌊 Wellkine Server — port ${PORT}`);
  console.log(`   Web:    http://localhost:${PORT}`);
  console.log(`   Admin:  http://localhost:${PORT}/admin`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});
