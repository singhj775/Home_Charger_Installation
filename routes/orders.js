const router = require('express').Router();
const pool = require('../config/db');
const { auth, requireAdmin } = require('../middleware/auth');
const { log } = require('../utils/logger');
const { sendOrderEmail } = require('../utils/mailer');

const genOrderId = () => 'ORD' + Date.now().toString().slice(-8) + Math.floor(Math.random() * 90 + 10);

router.post('/', auth, async (req, res) => {
  const perm = typeof req.user.permissions === 'string'
    ? JSON.parse(req.user.permissions) : (req.user.permissions || {});
  if (req.user.role === 'dealer' && !perm.add_orders)
    return res.status(403).json({ error: 'Not allowed to add orders' });

  const b = req.body;
  if (!/^[0-9]{5}$/.test(b.chassis_number || ''))
    return res.status(400).json({ error: 'Chassis must be exactly 5 digits (numeric).' });

  try {
    const [dupC] = await pool.query('SELECT 1 FROM orders WHERE chassis_number=?', [b.chassis_number]);
    if (dupC.length)
      return res.status(409).json({ error: 'CHASSIS_EXISTS', message: 'Chassis number already exists. Contact the administrator.' });

    if (b.charger_number) {
      const [dupCh] = await pool.query('SELECT 1 FROM orders WHERE charger_number=?', [b.charger_number]);
      if (dupCh.length)
        return res.status(409).json({ error: 'CHARGER_EXISTS', message: 'Charger number already exists. Contact the administrator.' });
    }

    const dealer_id = req.user.role === 'dealer' ? req.user.dealer_id : b.dealer_id;
    const order_id = genOrderId();
    await pool.query(
      `INSERT INTO orders
       (order_id,dealer_id,customer_name,customer_mobile,alt_mobile,pincode,city,
        customer_address,chassis_number,charger_number,vehicle_model_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [order_id, dealer_id, b.customer_name, b.customer_mobile, b.alt_mobile,
       b.pincode, b.city, b.customer_address, b.chassis_number,
       b.charger_number || null, b.vehicle_model_id || null]);

    // const order = { order_id, dealer_id, ...b };


    const [[dealerRow]] = await pool.query(

  'SELECT name, mobile FROM dealers WHERE dealer_id=?', [dealer_id]);

const [[modelRow]] = await pool.query(

  'SELECT model_name FROM vehicle_models WHERE id=?', [b.vehicle_model_id]);

  const order = {

  order_id, dealer_id,

  dealer_name: dealerRow?.name || dealer_id,

  dealer_mobile: dealerRow?.mobile || '',

  model_name: modelRow?.model_name || '—',

  order_date: new Date(),

  created_by: req.user.username,

  created_role: req.user.role,

  ...b

};
    await log(req.user, 'CREATE_ORDER', 'order', order_id, `Chassis ${b.chassis_number}`, req.ip);
    sendOrderEmail(order, req.user);
    res.json({ msg: 'Order created', order_id });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      const msg = String(e.message || '');
      if (msg.includes('charger'))
        return res.status(409).json({ error: 'CHARGER_EXISTS', message: 'Charger number already exists. Contact the administrator.' });
      return res.status(409).json({ error: 'CHASSIS_EXISTS', message: 'Chassis number already exists. Contact the administrator.' });
    }
    res.status(500).json({ error: e.message });
  }
});

router.get('/', auth, async (req, res) => {
  let sql = `SELECT o.*, d.name dealer_name, vm.model_name
             FROM orders o JOIN dealers d ON o.dealer_id=d.dealer_id
             LEFT JOIN vehicle_models vm ON o.vehicle_model_id=vm.id`;
  const params = [];
  if (req.user.role === 'dealer') { sql += ' WHERE o.dealer_id=?'; params.push(req.user.dealer_id); }
  sql += ' ORDER BY o.created_at DESC';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

router.patch('/:id/cancel', auth, requireAdmin, async (req, res) => {
  await pool.query('UPDATE orders SET is_cancelled=1, status="Cancelled" WHERE order_id=?', [req.params.id]);
  await log(req.user, 'CANCEL_ORDER', 'order', req.params.id, 'Cancelled', req.ip);
  res.json({ msg: 'Order cancelled' });
});

router.put('/:id', auth, requireAdmin, async (req, res) => {
  const b = req.body;
  await pool.query(
    `UPDATE orders SET customer_name=?,customer_mobile=?,alt_mobile=?,pincode=?,
     city=?,customer_address=? WHERE order_id=?`,
    [b.customer_name, b.customer_mobile, b.alt_mobile, b.pincode, b.city, b.customer_address, req.params.id]);
  await log(req.user, 'MODIFY_CUSTOMER', 'order', req.params.id, 'Customer updated', req.ip);
  res.json({ msg: 'Updated' });
});

module.exports = router;
