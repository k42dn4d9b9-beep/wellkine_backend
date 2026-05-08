// routes/orders.js — Bulk orders + Razorpay payment integration
const express   = require('express');
const router    = express.Router();
const crypto    = require('crypto');
const { v4: uuidv4 } = require('uuid');
const Razorpay  = require('razorpay');
const db        = require('../models/db');
const adminAuth = require('../middleware/auth');
const { sendOrderAlert } = require('../middleware/mailer');

// Lazily initialise Razorpay so server starts even without keys configured
function getRazorpay() {
  if (!process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_XXXX')) {
    return null; // keys not set yet
  }
  return new Razorpay({
    key_id:     process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

const PRODUCTS = {
  '1L Alkaline':    { price: 20, bpc: 24 },
  '750ml Alkaline': { price: 15, bpc: 24 },
  '500ml Alkaline': { price: 10, bpc: 24 },
};

// ── POST /api/orders/create — create Razorpay order ──────────────────────────
router.post('/create', async (req, res) => {
  const { dealer_name, phone, address, city, pin, notes, items } = req.body;
  if (!dealer_name || !phone || !address)
    return res.status(400).json({ error: 'Name, phone and address are required.' });
  if (!Array.isArray(items) || !items.length)
    return res.status(400).json({ error: 'Add at least one product.' });

  let total = 0;
  const validated = [];
  for (const item of items) {
    const p = PRODUCTS[item.product];
    if (!p) return res.status(400).json({ error: `Unknown product: ${item.product}` });
    if (!Number.isInteger(item.cases) || item.cases < 1)
      return res.status(400).json({ error: `Invalid cases for ${item.product}` });
    const bottles  = item.cases * p.bpc;
    const subtotal = bottles * p.price;
    total += subtotal;
    validated.push({ product: item.product, cases: item.cases, bottles, price_each: p.price, subtotal });
  }

  const order_id = 'WKO-' + uuidv4().slice(0,8).toUpperCase();

  // Save to DB first (payment_status = pending)
  const saveTx = db.transaction(() => {
    db.prepare(`INSERT INTO bulk_orders
      (order_id,dealer_name,phone,address,city,pin,notes,items,total_amount)
      VALUES (@order_id,@dealer_name,@phone,@address,@city,@pin,@notes,@items,@total_amount)`)
      .run({ order_id, dealer_name, phone, address, city:city||'', pin:pin||'', notes:notes||'', items:JSON.stringify(validated), total_amount:total });
    const si = db.prepare('INSERT INTO order_items (order_id,product,cases,bottles,price_each,subtotal) VALUES (?,?,?,?,?,?)');
    for (const i of validated) si.run(order_id, i.product, i.cases, i.bottles, i.price_each, i.subtotal);
  });
  saveTx();

  const rzp = getRazorpay();
  if (!rzp) {
    // Razorpay not configured — return order without payment (useful for testing)
    return res.status(201).json({
      success: true, order_id, total_amount: total,
      razorpay_configured: false,
      message: 'Order saved. Razorpay keys not set — payment skipped in test mode.',
    });
  }

  try {
    const rzpOrder = await rzp.orders.create({
      amount:   total * 100,           // paise
      currency: 'INR',
      receipt:  order_id,
      notes:    { dealer_name, phone },
    });
    db.prepare('UPDATE bulk_orders SET razorpay_order=? WHERE order_id=?').run(rzpOrder.id, order_id);
    res.status(201).json({
      success: true, order_id, total_amount: total,
      razorpay_configured: true,
      razorpay_order_id:   rzpOrder.id,
      razorpay_key_id:     process.env.RAZORPAY_KEY_ID,
    });
  } catch(e) {
    console.error('Razorpay create order error:', e);
    res.status(500).json({ error: 'Payment gateway error. Try again.' });
  }
});

// ── POST /api/orders/verify — verify Razorpay payment signature ──────────────
router.post('/verify', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, order_id } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature)
    return res.status(400).json({ error: 'Missing payment verification fields.' });

  const secret = process.env.RAZORPAY_KEY_SECRET;
  const body   = razorpay_order_id + '|' + razorpay_payment_id;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');

  if (expected !== razorpay_signature)
    return res.status(400).json({ error: 'Payment verification failed. Contact support.' });

  // Mark as paid
  db.prepare(`UPDATE bulk_orders SET
    payment_status='paid', razorpay_payment=?, order_status='confirmed', updated_at=CURRENT_TIMESTAMP
    WHERE order_id=?`).run(razorpay_payment_id, order_id);

  const order = db.prepare('SELECT * FROM bulk_orders WHERE order_id=?').get(order_id);
  const items = JSON.parse(order?.items || '[]');
  sendOrderAlert(order, items).catch(()=>{});

  res.json({ success: true, message: 'Payment verified! Your order is confirmed.', order_id });
});

// ── GET /api/orders — list all (admin) ──────────────────────────────────────
router.get('/', adminAuth, (req, res) => {
  const { status, page=1, limit=20 } = req.query;
  const where = status ? `WHERE order_status='${status}'` : '';
  const rows  = db.prepare(`SELECT * FROM bulk_orders ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(+limit, (+page-1)*+limit);
  const total = db.prepare(`SELECT COUNT(*) as c FROM bulk_orders ${where}`).get().c;
  res.json({ data: rows.map(o => ({ ...o, items: JSON.parse(o.items||'[]') })), total, page:+page, pages:Math.ceil(total/+limit) });
});

// ── GET /api/orders/export.csv — admin ───────────────────────────────────────
router.get('/export.csv', adminAuth, (req, res) => {
  const orders = db.prepare('SELECT * FROM bulk_orders ORDER BY created_at DESC').all();
  const esc = v => `"${String(v||'').replace(/"/g,'""')}"`;
  const header = ['Order ID','Dealer','Phone','Address','City','PIN','Product','Cases','Bottles','Subtotal','Order Total','Payment','Order Status','Date'];
  const lines = [header];
  orders.forEach(o => {
    const items = JSON.parse(o.items||'[]');
    items.forEach((item,i) => lines.push([
      o.order_id, i===0?o.dealer_name:'', i===0?o.phone:'', i===0?o.address:'', i===0?o.city:'', i===0?o.pin:'',
      item.product, item.cases, item.bottles, item.subtotal,
      i===0?o.total_amount:'', i===0?o.payment_status:'', i===0?o.order_status:'', i===0?o.created_at:''
    ]));
  });
  res.setHeader('Content-Type','text/csv;charset=utf-8');
  res.setHeader('Content-Disposition','attachment;filename="orders.csv"');
  res.send('\uFEFF'+lines.map(r=>r.map(esc).join(',')).join('\n'));
});

// ── PATCH /api/orders/:id/status — admin ─────────────────────────────────────
router.patch('/:id/status', adminAuth, (req, res) => {
  const { status } = req.body;
  const valid = ['pending','confirmed','processing','dispatched','delivered','cancelled'];
  if (!valid.includes(status)) return res.status(400).json({ error:'Invalid status.' });
  const r = db.prepare('UPDATE bulk_orders SET order_status=?,updated_at=CURRENT_TIMESTAMP WHERE order_id=?').run(status, req.params.id);
  if (!r.changes) return res.status(404).json({ error:'Not found.' });
  res.json({ success:true });
});

module.exports = router;
