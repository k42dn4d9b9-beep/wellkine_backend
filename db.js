// models/db.js
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(process.env.DB_PATH || './wellkine.db');
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS dealer_registrations (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ref_id      TEXT UNIQUE NOT NULL,
    full_name   TEXT NOT NULL,
    business    TEXT NOT NULL,
    phone       TEXT NOT NULL,
    email       TEXT,
    address     TEXT NOT NULL,
    city        TEXT NOT NULL,
    state       TEXT NOT NULL,
    pin         TEXT NOT NULL,
    gst         TEXT,
    volume      TEXT,
    message     TEXT,
    status      TEXT DEFAULT 'pending',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS bulk_orders (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id        TEXT UNIQUE NOT NULL,
    razorpay_order  TEXT,
    razorpay_payment TEXT,
    dealer_name     TEXT NOT NULL,
    phone           TEXT NOT NULL,
    address         TEXT NOT NULL,
    city            TEXT,
    pin             TEXT,
    notes           TEXT,
    items           TEXT NOT NULL,
    total_amount    INTEGER NOT NULL,
    payment_status  TEXT DEFAULT 'pending',
    order_status    TEXT DEFAULT 'pending',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id    TEXT NOT NULL,
    product     TEXT NOT NULL,
    cases       INTEGER NOT NULL,
    bottles     INTEGER NOT NULL,
    price_each  INTEGER NOT NULL,
    subtotal    INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES bulk_orders(order_id)
  );
`);

console.log('✅ Database initialised');
module.exports = db;
