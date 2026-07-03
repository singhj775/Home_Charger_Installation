const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { auth, requireOEM } = require('../middleware/auth');
const { log } = require('../utils/logger');

const genDealerId = () => 'DLR' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10);
// Default password = first 2 chars of name + last 2 digits of mobile
const defaultPassword = (name, mobile) => (String(name).slice(0, 2) + String(mobile).slice(-2));

async function createDealerRow(conn, d) {
  const dealer_id = genDealerId();
  await conn.query(
    `INSERT INTO dealers (dealer_id,name,mobile,alt_mobile,city,address,pincode)
     VALUES (?,?,?,?,?,?,?)`,
    [dealer_id, d.name, d.mobile, d.alt_mobile || null, d.city || null, d.address || null, d.pincode || null]);
  const pwd = d.password || defaultPassword(d.name, d.mobile);
  const hash = await bcrypt.hash(pwd, 10);
  const perms = d.permissions || { view_orders: true, add_orders: true, cancel_orders: false };
  await conn.query(
    `INSERT INTO users (role,dealer_id,username,password_hash,permissions,must_change_password)
     VALUES ('dealer',?,?,?,?,1)`,
    [dealer_id, dealer_id, hash, JSON.stringify(perms)]);
  return { dealer_id, default_password: pwd };
}

// ADD DEALER
router.post('/', auth, requireOEM, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const r = await createDealerRow(conn, req.body);
    await conn.commit();
    await log(req.user, 'ADD_DEALER', 'dealer', r.dealer_id, `Created ${req.body.name}`, req.ip);
    res.json({ msg: 'Dealer created', dealer_id: r.dealer_id, default_password: r.default_password });
  } catch (e) { await conn.rollback(); res.status(500).json({ error: e.message }); }
  finally { conn.release(); }
});

// IMPORT DEALERS FROM EXCEL
router.post('/import', auth, requireOEM, async (req, res) => {
  const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
  const inserted = [];
  let skipped = 0;
  const conn = await pool.getConnection();
  try {
    for (const row of rows) {
      const name = row.name || row.Name;
      const mobile = row.mobile || row.Mobile;
      if (!name || !mobile) { skipped++; continue; }
      try {
        await conn.beginTransaction();
        const r = await createDealerRow(conn, {
          name, mobile,
          alt_mobile: row.alt_mobile || row['Alt Mobile'] || row.alt || null,
          city: row.city || row.City || null,
          address: row.address || row.Address || null,
          pincode: row.pincode || row.Pincode || row.pin || null
        });
        await conn.commit();
        inserted.push({ dealer_id: r.dealer_id, name, default_password: r.default_password });
      } catch (e) { await conn.rollback(); skipped++; }
    }
    await log(req.user, 'IMPORT_DEALERS', 'dealer', '-', `Imported ${inserted.length}, skipped ${skipped}`, req.ip);
    res.json({ inserted: inserted.length, skipped, dealers: inserted });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { conn.release(); }
});

router.get('/', auth, async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM dealers ORDER BY created_at DESC');
  res.json(rows);
});

router.get('/:id/mobile', auth, async (req, res) => {
  const [r] = await pool.query('SELECT mobile FROM dealers WHERE dealer_id=?', [req.params.id]);
  res.json({ mobile: r[0]?.mobile || '' });
});

router.put('/:id', auth, requireOEM, async (req, res) => {
  const { name, mobile, alt_mobile, city, address, pincode } = req.body;
  await pool.query(
    `UPDATE dealers SET name=?,mobile=?,alt_mobile=?,city=?,address=?,pincode=? WHERE dealer_id=?`,
    [name, mobile, alt_mobile, city, address, pincode, req.params.id]);
  await log(req.user, 'MODIFY_DEALER', 'dealer', req.params.id, 'Details updated', req.ip);
  res.json({ msg: 'Updated' });
});

router.delete('/:id', auth, requireOEM, async (req, res) => {
  await pool.query('DELETE FROM users WHERE dealer_id=?', [req.params.id]);
  await pool.query('DELETE FROM dealers WHERE dealer_id=?', [req.params.id]);
  await log(req.user, 'DELETE_DEALER', 'dealer', req.params.id, 'Deleted', req.ip);
  res.json({ msg: 'Deleted' });
});

router.patch('/:id/block', auth, requireOEM, async (req, res) => {
  await pool.query('UPDATE users SET is_blocked=? WHERE dealer_id=?',
    [req.body.blocked ? 1 : 0, req.params.id]);
  await log(req.user, 'BLOCK_DEALER', 'dealer', req.params.id, `blocked=${req.body.blocked}`, req.ip);
  res.json({ msg: 'Done' });
});

router.patch('/:id/rights', auth, requireOEM, async (req, res) => {
  const { role, permissions } = req.body;
  await pool.query('UPDATE users SET role=?, permissions=? WHERE dealer_id=?',
    [role, JSON.stringify(permissions), req.params.id]);
  await log(req.user, 'SET_RIGHTS', 'user', req.params.id, `role=${role}`, req.ip);
  res.json({ msg: 'Rights updated' });
});

// OEM resets/changes a dealer's password

router.patch('/:id/password', auth, requireOEM, async (req, res) => {

  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 4)

    return res.status(400).json({ error: 'Password must be at least 4 characters' });

  try {

    const hash = await bcrypt.hash(newPassword, 10);

    // force dealer to change it on next login (optional — remove if not wanted)

    const [r] = await pool.query(

      'UPDATE users SET password_hash=?, must_change_password=1 WHERE dealer_id=?',

      [hash, req.params.id]);

    if (!r.affectedRows) return res.status(404).json({ error: 'Dealer not found' });

    await log(req.user, 'RESET_DEALER_PASSWORD', 'user', req.params.id,

      'Password changed by OEM', req.ip);

    res.json({ msg: 'Password updated' });

  } catch (e) { res.status(500).json({ error: e.message }); }

});
 

module.exports = router;
