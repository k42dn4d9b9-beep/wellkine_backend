# 🌊 Wellkine Water — Full Stack Deployment Guide
## Node.js + Express + SQLite + Razorpay → Render.com

---

## 📁 Project Structure
```
wellkine/
├── server.js              ← Entry point
├── package.json
├── .env.example           ← Copy to .env
├── .gitignore
├── models/db.js           ← SQLite database
├── routes/
│   ├── dealers.js         ← Dealer registration API
│   └── orders.js          ← Orders + Razorpay API
├── middleware/
│   ├── auth.js            ← Admin Basic Auth
│   └── mailer.js          ← Email notifications
└── public/
    ├── index.html         ← Main website
    └── admin/index.html   ← Admin dashboard
```

---

## 🔑 STEP 1 — Get Razorpay API Keys

1. Go to https://dashboard.razorpay.com/app/keys
2. Sign up / log in
3. Click **"Generate Test Key"** (for testing first)
4. You'll get:
   - **Key ID** → starts with `rzp_test_...`
   - **Key Secret** → copy and save securely
5. When ready to go live, switch to **Live keys** (`rzp_live_...`)

---

## 🚀 STEP 2 — Push to GitHub

```bash
git init
git add .
git commit -m "Wellkine full stack with Razorpay"
git remote add origin https://github.com/YOUR_USERNAME/wellkine.git
git push -u origin main
```

---

## ☁️ STEP 3 — Deploy on Render.com

1. Go to https://render.com → **New + → Web Service**
2. Connect your GitHub repo
3. Settings:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Root Directory:** *(leave blank — files are at root)*
   - **Instance Type:** Free

---

## ⚙️ STEP 4 — Environment Variables on Render

Go to your service → **Environment** tab → Add:

| Key | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `ADMIN_USERNAME` | `wellkine_admin` |
| `ADMIN_PASSWORD` | `YourStrongPassword!` |
| `RAZORPAY_KEY_ID` | `rzp_test_xxxxxxxxxxxx` |
| `RAZORPAY_KEY_SECRET` | `your_secret_here` |
| `DB_PATH` | `./wellkine.db` |

Optional email alerts:
| Key | Value |
|-----|-------|
| `SMTP_USER` | `yourgmail@gmail.com` |
| `SMTP_PASS` | `gmail_app_password` |
| `NOTIFY_EMAIL` | `dealers@wellkine.in` |

---

## 🌐 Your Live URLs

| Page | URL |
|------|-----|
| Website | `https://your-app.onrender.com` |
| Admin Panel | `https://your-app.onrender.com/admin` |
| API Health | `https://your-app.onrender.com/api/health` |

---

## 💳 How Razorpay Payment Works

```
Dealer selects products
       ↓
POST /api/orders/create   ← Server creates Razorpay order
       ↓
Razorpay checkout popup   ← Dealer pays (UPI/Card/NetBanking)
       ↓
POST /api/orders/verify   ← Server verifies payment signature
       ↓
Order confirmed in DB     ← Email sent to you
       ↓
Admin marks: confirmed → dispatched → delivered
```

---

## 📡 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/dealers` | Public | Submit dealer application |
| GET | `/api/dealers` | Admin | List all dealers |
| GET | `/api/dealers/export.csv` | Admin | Download dealers CSV |
| PATCH | `/api/dealers/:id/status` | Admin | Approve / Reject |
| POST | `/api/orders/create` | Public | Create order + Razorpay order |
| POST | `/api/orders/verify` | Public | Verify Razorpay payment |
| GET | `/api/orders` | Admin | List all orders |
| GET | `/api/orders/export.csv` | Admin | Download orders CSV |
| PATCH | `/api/orders/:id/status` | Admin | Update order status |
| GET | `/api/health` | Public | Health check |

---

## 🛠 Run Locally

```bash
# Install
npm install

# Setup env
cp .env.example .env
# Edit .env — add your Razorpay test keys

# Start dev server
npm run dev

# Visit
# http://localhost:3000        ← Website
# http://localhost:3000/admin  ← Admin panel
```

---

## ⚠️ Render Free Tier Notes

- **Spins down** after 15 min inactivity (first request is slow ~30s)
- **SQLite resets** on redeploy → upgrade to paid + persistent disk, or use Supabase (free PostgreSQL)
- **Custom domain**: Render → Settings → Custom Domains → add `www.wellkine.in`

---

*Wellkine Beverages Pvt. Ltd. — v2.0 with Razorpay*
