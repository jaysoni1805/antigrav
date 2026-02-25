// ============================================
//  BHOPAL FITNESS CENTRE — BACKEND SERVER
//  Node.js + Express + LowDB + Razorpay
// ============================================

require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const Razorpay = require('razorpay');
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ────────────────────────────────
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// ── JSON Database (lowdb) ─────────────────────
const db = low(new FileSync(path.join(__dirname, 'members.json')));
db.defaults({ members: [], contacts: [] }).write();
console.log('✅ Database ready — members.json');

// ── Razorpay ──────────────────────────────────
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// ============================================
//  API ROUTES
// ============================================

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Bhopal Fitness Centre server is running 💪' });
});

// ─────────────────────────────────────────────
//  1. CREATE RAZORPAY ORDER
// ─────────────────────────────────────────────
app.post('/api/create-order', async (req, res) => {
    try {
        const { plan, price, name, email, phone } = req.body;
        if (!plan || !price || !name || !email || !phone) {
            return res.status(400).json({ success: false, message: 'All fields are required.' });
        }

        const numericPrice = parseInt(price.replace(/[^0-9]/g, ''), 10);
        const amountInPaise = numericPrice * 100;

        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: 'INR',
            receipt: `bfc_${Date.now()}`,
            notes: { plan, name, email, phone },
        });

        res.json({
            success: true,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: process.env.RAZORPAY_KEY_ID,
        });
    } catch (err) {
        console.error('Create order error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to create payment order.' });
    }
});

// ─────────────────────────────────────────────
//  2. VERIFY PAYMENT & SAVE MEMBER
// ─────────────────────────────────────────────
app.post('/api/verify-payment', async (req, res) => {
    try {
        const {
            razorpay_order_id, razorpay_payment_id, razorpay_signature,
            name, email, phone, plan, price
        } = req.body;

        // Verify Razorpay signature
        const expectedSig = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (expectedSig !== razorpay_signature) {
            return res.status(400).json({ success: false, message: 'Payment verification failed.' });
        }

        // Save member to JSON database
        const newMember = {
            id: Date.now(),
            name, email, phone, plan, price,
            payment_id: razorpay_payment_id,
            payment_status: 'paid',
            joined_date: new Date().toLocaleString('en-IN'),
        };
        db.get('members').push(newMember).write();

        res.json({ success: true, message: `Welcome to Bhopal Fitness Centre, ${name}! 🎉` });
    } catch (err) {
        console.error('Verify payment error:', err.message);
        res.status(500).json({ success: false, message: 'Server error during verification.' });
    }
});

// ─────────────────────────────────────────────
//  3. CONTACT FORM (Save to DB only)
// ─────────────────────────────────────────────
app.post('/api/contact', async (req, res) => {
    try {
        const { name, email, phone, plan, message } = req.body;
        if (!name || !email) {
            return res.status(400).json({ success: false, message: 'Name and email are required.' });
        }

        // Save enquiry to JSON database
        const newContact = {
            id: Date.now(),
            name, email,
            phone: phone || '',
            plan: plan || '',
            message: message || '',
            received_at: new Date().toLocaleString('en-IN'),
            status: 'new',
        };
        db.get('contacts').push(newContact).write();

        // The actual email sending is now handled securely by the frontend via FormSubmit.co
        res.json({ success: true, message: "Message saved to DB!" });
    } catch (err) {
        console.error('Contact form error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to save message. Try again.' });
    }
});

// ─────────────────────────────────────────────
//  4. ADMIN API — View all data
// ─────────────────────────────────────────────
app.get('/api/admin/members', (req, res) => {
    const { password } = req.query;
    if (password !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const members = db.get('members').value().reverse();
    const contacts = db.get('contacts').value().reverse();

    const stats = {
        total_members: members.length,
        paid_members: members.filter(m => m.payment_status === 'paid').length,
        basic_count: members.filter(m => m.plan === 'Basic').length,
        pro_count: members.filter(m => m.plan === 'Pro').length,
        elite_count: members.filter(m => m.plan === 'Elite').length,
        total_contacts: contacts.length,
    };

    res.json({ success: true, stats, members, contacts });
});

// ─────────────────────────────────────────────
//  5. ADMIN DASHBOARD PAGE
// ─────────────────────────────────────────────
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

// Fallback
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ── Start Server ──────────────────────────────
app.listen(PORT, () => {
    console.log(`\n🏋️  Bhopal Fitness Centre Server Running!`);
    console.log(`🌐  Website: http://localhost:${PORT}`);
    console.log(`👑  Admin:   http://localhost:${PORT}/admin\n`);
});
