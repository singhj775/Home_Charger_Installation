const pool = require('../config/db');

async function log(actor, action, entity, entityId, details, ip = '') {
  try {
    await pool.query(
      `INSERT INTO logs (actor_username, actor_role, action, entity, entity_id, details, ip)
       VALUES (?,?,?,?,?,?,?)`,
      [actor?.username || 'system', actor?.role || 'system', action, entity,
       String(entityId || ''), details, ip]
    );
  } catch (e) { console.error('log error', e.message); }
}
module.exports = { log };
