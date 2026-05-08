// middleware/mailer.js
const nodemailer = require('nodemailer');
let transport = null;

function getTransport() {
  if (!process.env.SMTP_USER) return null;
  if (!transport) transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: +process.env.SMTP_PORT || 587,
    secure: false,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  return transport;
}

async function sendDealerAlert(d) {
  const t = getTransport(); if (!t) return;
  await t.sendMail({
    from: `"Wellkine" <${process.env.SMTP_USER}>`,
    to: process.env.NOTIFY_EMAIL,
    subject: `New Dealer Application — ${d.business} (${d.city})`,
    html: `<h2>New Dealer</h2><p><b>Ref:</b> ${d.ref_id}<br><b>Name:</b> ${d.full_name}<br><b>Business:</b> ${d.business}<br><b>Phone:</b> ${d.phone}<br><b>Location:</b> ${d.city}, ${d.state} ${d.pin}<br><b>Volume:</b> ${d.volume || '—'}</p>`
  }).catch(e => console.error('Mail:', e.message));
}

async function sendOrderAlert(o, items) {
  const t = getTransport(); if (!t) return;
  const rows = items.map(i => `<tr><td>${i.product}</td><td>${i.cases} cases</td><td>₹${i.subtotal}</td></tr>`).join('');
  await t.sendMail({
    from: `"Wellkine" <${process.env.SMTP_USER}>`,
    to: process.env.NOTIFY_EMAIL,
    subject: `💰 Payment Received — Order ${o.order_id} — ₹${o.total_amount}`,
    html: `<h2>Order Paid</h2><p><b>ID:</b> ${o.order_id}<br><b>Dealer:</b> ${o.dealer_name}<br><b>Phone:</b> ${o.phone}<br><b>Address:</b> ${o.address}, ${o.city}<br><b>Total:</b> ₹${o.total_amount}</p><table border="1" cellpadding="6">${rows}</table>`
  }).catch(e => console.error('Mail:', e.message));
}

module.exports = { sendDealerAlert, sendOrderAlert };
