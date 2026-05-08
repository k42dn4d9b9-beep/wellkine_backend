// routes/dealers.js
const express = require('express');
const router  = express.Router();
const { v4: uuidv4 } = require('uuid');
const db        = require('../models/db');
const adminAuth = require('../middleware/auth');
const { sendDealerAlert } = require('../middleware/mailer');

// POST /api/dealers — public
router.post('/', async (req, res) => {
  const { full_name, business, phone, email, address, city, state, pin, gst, volume, message } = req.body;
  if (!full_name || !business || !phone || !address || !city || !state || !pin)
    return res.status(400).json({ error: 'Please fill all required fields.' });
  if (!/^\d{6}$/.test(pin))
    return res.status(400).json({ error: 'PIN code must be 6 digits.' });
  if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, '')))
    return res.status(400).json({ error: 'Enter a valid Indian mobile number.' });

  const ref_id = 'WKD-' + uuidv4().slice(0,8).toUpperCase();
  try {
    db.prepare(`INSERT INTO dealer_registrations
      (ref_id,full_name,business,phone,email,address,city,state,pin,gst,volume,message)
      VALUES (@ref_id,@full_name,@business,@phone,@email,@address,@city,@state,@pin,@gst,@volume,@message)`)
      .run({ ref_id, full_name, business, phone, email:email||null, address, city, state, pin, gst:gst||null, volume:volume||null, message:message||null });
    sendDealerAlert({ ref_id, full_name, business, phone, city, state, pin, volume }).catch(()=>{});
    res.status(201).json({ success:true, ref_id, message:'Application submitted! We\'ll contact you within 24 hours.' });
  } catch(e) { console.error(e); res.status(500).json({ error:'Server error.' }); }
});

// GET /api/dealers — admin
router.get('/', adminAuth, (req, res) => {
  const { status, page=1, limit=20 } = req.query;
  const where = status ? `WHERE status='${status}'` : '';
  const rows  = db.prepare(`SELECT * FROM dealer_registrations ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(+limit, (+page-1)*+limit);
  const total = db.prepare(`SELECT COUNT(*) as c FROM dealer_registrations ${where}`).get().c;
  res.json({ data:rows, total, page:+page, pages:Math.ceil(total/+limit) });
});

// GET /api/dealers/export.csv — admin
router.get('/export.csv', adminAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM dealer_registrations ORDER BY created_at DESC').all();
  const esc = v => `"${String(v||'').replace(/"/g,'""')}"`;
  const header = ['Ref ID','Name','Business','Phone','Email','Address','City','State','PIN','GST','Volume','Status','Date'];
  const lines  = [header, ...rows.map(d => [d.ref_id,d.full_name,d.business,d.phone,d.email||'',d.address,d.city,d.state,d.pin,d.gst||'',d.volume||'',d.status,d.created_at])].map(r=>r.map(esc).join(','));
  res.setHeader('Content-Type','text/csv;charset=utf-8');
  res.setHeader('Content-Disposition','attachment;filename="dealers.csv"');
  res.send('\uFEFF'+lines.join('\n'));
});

// PATCH /api/dealers/:id/status — admin
router.patch('/:id/status', adminAuth, (req, res) => {
  const { status } = req.body;
  if (!['pending','approved','rejected'].includes(status)) return res.status(400).json({ error:'Invalid status.' });
  const r = db.prepare('UPDATE dealer_registrations SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(status, req.params.id);
  if (!r.changes) return res.status(404).json({ error:'Not found.' });
  res.json({ success:true });
});

// DELETE /api/dealers/:id — admin
router.delete('/:id', adminAuth, (req, res) => {
  const r = db.prepare('DELETE FROM dealer_registrations WHERE id=?').run(req.params.id);
  if (!r.changes) return res.status(404).json({ error:'Not found.' });
  res.json({ success:true });
});

module.exports = router;
