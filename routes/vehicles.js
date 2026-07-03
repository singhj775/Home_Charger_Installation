const router = require('express').Router();
const pool = require('../config/db');
const { auth, requireOEM } = require('../middleware/auth');
const { log } = require('../utils/logger');

router.post('/', auth, requireOEM, async (req, res) => {
  try {
    const [r] = await pool.query('INSERT INTO vehicle_models (model_name) VALUES (?)', [req.body.model_name]);
    await log(req.user, 'ADD_VEHICLE', 'vehicle', r.insertId, req.body.model_name, req.ip);
    res.json({ msg: 'Model added', id: r.insertId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', auth, async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM vehicle_models ORDER BY model_name');
  res.json(rows);
});

module.exports = router;
