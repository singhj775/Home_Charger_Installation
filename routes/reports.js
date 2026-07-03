const router = require('express').Router();
const pool = require('../config/db');
const { auth, requireOEM } = require('../middleware/auth');
const { log } = require('../utils/logger');
const { syncOrdersToSheet } = require('../utils/gsheets');

const toCSV = (rows) => {
  if (!rows.length) return '';
  const head = Object.keys(rows[0]).join(',');
  const body = rows.map(r => Object.values(r)
    .map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  return head + '\n' + body;
};
const send = (res, name, rows) => {
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename=${name}.csv`);
  res.send(toCSV(rows));
};

router.get('/logs', auth, async (req, res) => {
  let sql = 'SELECT * FROM logs', params = [];
  if (req.user.role !== 'oem') { sql += ' WHERE actor_username=?'; params.push(req.user.username); }
  sql += ' ORDER BY created_at DESC LIMIT 1000';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

router.get('/export/logs', auth, requireOEM, async (req, res) => { const [r] = await pool.query('SELECT * FROM logs ORDER BY created_at DESC'); send(res, 'logs', r); });
router.get('/export/dealers', auth, requireOEM, async (req, res) => { const [r] = await pool.query('SELECT * FROM dealers'); send(res, 'dealers', r); });
router.get('/export/vehicles', auth, requireOEM, async (req, res) => { const [r] = await pool.query('SELECT * FROM vehicle_models'); send(res, 'vehicle_models', r); });
router.get('/export/chassis', auth, requireOEM, async (req, res) => { const [r] = await pool.query('SELECT order_id,dealer_id,chassis_number,charger_number FROM orders'); send(res, 'chassis_list', r); });
router.get('/export/customers', auth, requireOEM, async (req, res) => { const [r] = await pool.query('SELECT customer_name,customer_mobile,alt_mobile,city,pincode FROM orders'); send(res, 'customers', r); });
router.get('/export/orders', auth, requireOEM, async (req, res) => { const [r] = await pool.query('SELECT * FROM orders'); send(res, 'orders_report', r); });

router.get('/stats', auth, requireOEM, async (req, res) => {
  const [[{ total_orders }]] = await pool.query('SELECT COUNT(*) total_orders FROM orders');
  const [[{ total_dealers }]] = await pool.query('SELECT COUNT(*) total_dealers FROM dealers');
  const [[{ total_models }]] = await pool.query('SELECT COUNT(*) total_models FROM vehicle_models');
  const [[{ cancelled }]] = await pool.query('SELECT COUNT(*) cancelled FROM orders WHERE is_cancelled=1');
  const [byDealer] = await pool.query(
    `SELECT d.name, COUNT(o.order_id) cnt FROM dealers d
     LEFT JOIN orders o ON o.dealer_id=d.dealer_id
     GROUP BY d.dealer_id ORDER BY cnt DESC LIMIT 10`);
  const [byModel] = await pool.query(
    `SELECT COALESCE(vm.model_name,'Unassigned') name, COUNT(o.order_id) cnt
     FROM orders o LEFT JOIN vehicle_models vm ON o.vehicle_model_id=vm.id
     GROUP BY vm.id ORDER BY cnt DESC`);
  const [byDay] = await pool.query(
    `SELECT DATE(created_at) d, COUNT(*) cnt FROM orders
     GROUP BY DATE(created_at) ORDER BY d DESC LIMIT 14`);
  const [byStatus] = await pool.query('SELECT status, COUNT(*) cnt FROM orders GROUP BY status');
  res.json({
    kpis: { total_orders, total_dealers, total_models, cancelled },
    byDealer, byModel, byDay: byDay.reverse(), byStatus
  });
});

router.post('/sync-sheets', auth, requireOEM, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT o.order_id,o.dealer_id,d.name dealer_name,o.order_date,o.customer_name,
              o.customer_mobile,o.city,o.chassis_number,o.charger_number,vm.model_name,o.status
       FROM orders o JOIN dealers d ON o.dealer_id=d.dealer_id
       LEFT JOIN vehicle_models vm ON o.vehicle_model_id=vm.id ORDER BY o.created_at DESC`);
    await syncOrdersToSheet(rows);
    await log(req.user, 'SYNC_SHEETS', 'order', '-', `Synced ${rows.length} rows`, req.ip);
    res.json({ synced: rows.length });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
