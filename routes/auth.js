const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { auth } = require('../middleware/auth');
const { log } = require('../utils/logger');
require('dotenv').config();

// One-time OEM seed
router.get('/seed', async (req, res) => {
  try {
    const [ex] = await pool.query("SELECT id FROM users WHERE role='oem'");
    if (ex.length) return res.json({ msg: 'OEM already exists' });
    const hash = await bcrypt.hash(process.env.OEM_PASS, 10);
    await pool.query(
      `INSERT INTO users (role,username,password_hash,must_change_password,permissions)
       VALUES ('oem',?,?,0,'{"view_orders":true,"add_orders":true,"cancel_orders":true}')`,
      [process.env.OEM_USER, hash]);
    res.json({ msg: 'OEM created', user: process.env.OEM_USER });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE username=?', [username]);
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const u = rows[0];
    if (u.is_blocked) return res.status(403).json({ error: 'Account blocked by OEM' });
    if (!await bcrypt.compare(password, u.password_hash))
      return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign(
      { id: u.id, username: u.username, role: u.role, dealer_id: u.dealer_id, permissions: u.permissions },
      process.env.JWT_SECRET, { expiresIn: '8h' });
    await log(u, 'LOGIN', 'user', u.username, 'Logged in', req.ip);
    res.json({ token, role: u.role, dealer_id: u.dealer_id,
      must_change_password: !!u.must_change_password, permissions: u.permissions });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/change-password', auth, async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6)
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash=?, must_change_password=0 WHERE id=?',
      [hash, req.user.id]);
    await log(req.user, 'CHANGE_PASSWORD', 'user', req.user.username, 'Password changed');
    res.json({ msg: 'Password updated' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
