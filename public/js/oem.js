

// ---- OEM Panel logic (self-contained) ----
requireLogin();
if (localStorage.getItem('role') !== 'oem') location.href = 'index.html';

let charts = {};

function show(id) {
  document.querySelectorAll('.panel').forEach(p => p.classList.add('hidden'));
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
  if (id === 'dashboard') loadDashboard();
  if (id === 'addOrder') { loadDealers('o_dealer'); loadModels('o_model'); }
  if (id === 'viewOrder') loadOrders();
  if (id === 'settings') loadDealersTable();
  if (id === 'reports') loadLogs();
}

/* ---------- 5-block chassis ---------- */
function setupChassis(prefix = 'ch') {
  for (let i = 0; i < 5; i++) {
    const box = document.getElementById(prefix + i);
    if (!box) continue;
    box.addEventListener('input', () => {
      box.value = box.value.replace(/\D/g, '').slice(0, 1);
      if (box.value && i < 4) document.getElementById(prefix + (i + 1)).focus();
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && i > 0)
        document.getElementById(prefix + (i - 1)).focus();
    });
  }
}
function getChassis(prefix = 'ch') {
  let s = '';
  for (let i = 0; i < 5; i++) s += (document.getElementById(prefix + i)?.value || '');
  return s;
}
function clearChassis(prefix = 'ch') {
  for (let i = 0; i < 5; i++) { const b = document.getElementById(prefix + i); if (b) b.value = ''; }
}

/* ---------- Add Dealer ---------- */
async function addDealer() {
  try {
    const body = {
      name: d_name.value.trim(), mobile: d_mobile.value.trim(),
      alt_mobile: d_alt.value.trim(), city: d_city.value.trim(),
      address: d_addr.value.trim(), pincode: d_pin.value.trim(),
      password: d_pass.value.trim() || null,
      permissions: { view_orders: p_view.checked, add_orders: p_add.checked, cancel_orders: p_cancel.checked }
    };
    if (!body.name || !body.mobile) return toast('Name and Mobile are required');
    const r = await api('/dealers', 'POST', body);
    toast(`Dealer created: ${r.dealer_id} | Default password: ${r.default_password}`, true);
    ['d_name','d_mobile','d_alt','d_city','d_addr','d_pin','d_pass'].forEach(id => document.getElementById(id).value = '');
    p_view.checked = true; p_add.checked = true; p_cancel.checked = false;
  } catch (e) { toast(e.error || 'Error'); }
}

/* ---------- Dropdown loaders ---------- */
async function loadDealers(sel) {
  const d = await api('/dealers');
  document.getElementById(sel).innerHTML =
    '<option value="">Select dealer</option>' +
    d.map(x => `<option value="${x.dealer_id}">${x.name} (${x.dealer_id})</option>`).join('');
}
async function fillDealerMobile() {
  const id = o_dealer.value; if (!id) return;
  const r = await api(`/dealers/${id}/mobile`);
  o_dealer_mobile.value = r.mobile || '';
}
async function loadModels(sel) {
  const m = await api('/vehicles');
  document.getElementById(sel).innerHTML =
    '<option value="">Select model</option>' +
    m.map(x => `<option value="${x.id}">${x.model_name}</option>`).join('');
}

/* ---------- Orders ---------- */
function clearOrderForm() {
  ['o_city','o_dealer_mobile','o_cust','o_cmob','o_alt','o_pin','o_ccity','o_addr','o_charger']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  clearChassis();
  if (document.getElementById('o_dealer')) o_dealer.selectedIndex = 0;
  if (document.getElementById('o_model')) o_model.selectedIndex = 0;
}
async function createOrder() {
  const chassis = getChassis();
  if (!/^[0-9]{5}$/.test(chassis)) return toast('Chassis must be exactly 5 digits!');
  try {
    const body = {
      dealer_id: o_dealer.value,
      customer_name: o_cust.value.trim(), customer_mobile: o_cmob.value.trim(),
      alt_mobile: o_alt.value.trim(), pincode: o_pin.value.trim(),
      city: (o_ccity.value || o_city.value).trim(), customer_address: o_addr.value.trim(),
      chassis_number: chassis, charger_number: o_charger.value.trim(),
      vehicle_model_id: o_model.value
    };
    const r = await api('/orders', 'POST', body);
    toast('Order created: ' + r.order_id, true);
    clearOrderForm();
  } catch (e) {
    if (e.error === 'CHASSIS_EXISTS' || e.error === 'CHARGER_EXISTS') toast(e.message);
    else toast(e.error || 'Error');
  }
}

/* ---------- Vehicle ---------- */
async function addVehicle() {
  if (!v_name.value.trim()) return toast('Enter a model name');
  await api('/vehicles', 'POST', { model_name: v_name.value.trim() });
  toast('Model added', true); v_name.value = '';
}

/* ---------- Import Dealers (Excel) ---------- */
async function importDealers() {
  const f = document.getElementById('importFile').files[0];
  if (!f) return toast('Choose an .xlsx/.xls file first');
  try {
    const buf = await f.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
    const r = await api('/dealers/import', 'POST', { rows });
    let html = `<p><b>Inserted:</b> ${r.inserted} &nbsp; <b>Skipped:</b> ${r.skipped}</p>`;
    if (r.dealers?.length) {
      html += '<table><tr><th>Dealer ID</th><th>Name</th><th>Default Password</th></tr>' +
        r.dealers.map(x => `<tr><td>${x.dealer_id}</td><td>${x.name}</td><td>${x.default_password}</td></tr>`).join('') +
        '</table>';
    }
    document.getElementById('importResult').innerHTML = html;
    toast(`Imported ${r.inserted} dealers`, true);
  } catch (e) { toast(e.error || 'Import failed'); }
}

/* ---------- Google Sheets ---------- */
async function syncSheets() {
  try {
    const r = await api('/reports/sync-sheets', 'POST', {});
    toast(`Synced ${r.synced} orders to Google Sheet`, true);
    const g = document.getElementById('gsResult'); if (g) g.textContent = `Synced ${r.synced} orders.`;
  } catch (e) {
    toast(e.error || 'Sheets sync failed');
    const g = document.getElementById('gsResult'); if (g) g.textContent = e.error || 'Not configured';
  }
}

/* ---------- View / render orders ---------- */
async function loadOrders() {
  const o = await api('/orders');
  document.getElementById('ordersTable').innerHTML = renderOrders(o, true);
}
function renderOrders(o, admin) {
  return `<table><tr>
    <th>Order ID</th><th>Dealer ID</th><th>Order Date</th><th>Dealer</th><th>Pin</th><th>City</th>
    <th>Customer</th><th>Chassis</th><th>Charger</th><th>Model</th>
    <th>Txn Status</th><th>Svc Engineer</th><th>Svc Contact</th><th>Status</th><th>Completion</th>
    ${admin ? '<th>Action</th>' : ''}</tr>` +
    o.map(x => `<tr>
      <td>${x.order_id}</td><td>${x.dealer_id}</td>
      <td>${fmtIST(x.created_at || x.order_date)}</td>
      <td>${x.dealer_name || ''}</td><td>${x.pincode || ''}</td><td>${x.city || ''}</td>
      <td>${x.customer_name || ''}</td><td>${x.chassis_number}</td><td>${x.charger_number || ''}</td>
      <td>${x.model_name || ''}</td>
      <td><input value="${x.transaction_status || ''}" disabled></td>
      <td><input value="${x.service_engineer_name || ''}" disabled></td>
      <td><input value="${x.service_engineer_contact || ''}" disabled></td>
      <td><input value="${x.status || ''}" disabled></td>
      <td><input value="${x.completion_date || ''}" disabled></td>
      ${admin ? `<td><button class="danger" onclick="cancelOrder('${x.order_id}')">Cancel</button></td>` : ''}
    </tr>`).join('') + `</table>`;
}
const cancelOrder = id => api(`/orders/${id}/cancel`, 'PATCH').then(() => { toast('Cancelled', true); loadOrders(); });

/* ---------- Settings / dealers ---------- */
async function loadDealersTable() {
  const d = await api('/dealers');
  document.getElementById('dealersTable').innerHTML = d.map(x => `
    <div class="card" style="text-align:left;max-width:100%;margin-bottom:10px">
      <b>${x.name}</b> — ${x.dealer_id} | ${x.mobile} | ${x.city || ''}
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="danger" onclick="delDealer('${x.dealer_id}')">Delete</button>
        <button class="danger" onclick="blockDealer('${x.dealer_id}',true)">Block</button>
        <button class="danger" onclick="blockDealer('${x.dealer_id}',false)">Unblock</button>
        <button class="danger" onclick="makeAdmin('${x.dealer_id}')">Grant Admin</button>
        <button class="danger" onclick="resetDealerPassword('${x.dealer_id}')">Change Password</button>

      </div>
    </div>`).join('');
}
const delDealer = id => api(`/dealers/${id}`, 'DELETE').then(() => { toast('Deleted', true); loadDealersTable(); });
const blockDealer = (id, b) => api(`/dealers/${id}/block`, 'PATCH', { blocked: b }).then(() => toast('Done', true));
const makeAdmin = id => api(`/dealers/${id}/rights`, 'PATCH',
  { role: 'admin', permissions: { view_orders: true, add_orders: true, cancel_orders: true } })
  .then(() => toast('Admin granted', true));

/* ---------- Logs ---------- */
async function loadLogs() {
  const l = await api('/reports/logs');
  document.getElementById('logsTable').innerHTML =
    `<table><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Entity</th><th>Details</th></tr>` +
    l.map(x => `<tr><td>${fmtIST(x.created_at)}</td><td>${x.actor_username}</td><td>${x.actor_role}</td>
      <td>${x.action}</td><td>${x.entity}</td><td>${x.details || ''}</td></tr>`).join('') + `</table>`;
}

/* ---------- Dashboard ---------- */
function countUp(el, target) {
  if (!el) return;
  const start = 0, dur = 800, t0 = performance.now();
  function step(t) {
    const p = Math.min((t - t0) / dur, 1);
    el.textContent = Math.round(start + (target - start) * p);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
async function loadDashboard() {
  try {
    const s = await api('/reports/stats');
    countUp(document.getElementById('kpiOrders'), s.kpis.total_orders);
    countUp(document.getElementById('kpiDealers'), s.kpis.total_dealers);
    countUp(document.getElementById('kpiModels'), s.kpis.total_models);
    countUp(document.getElementById('kpiCancelled'), s.kpis.cancelled);
    const lu = document.getElementById('lastUpdated');
    if (lu) lu.textContent = 'Last updated: ' + fmtIST(new Date());
    const palette = ['#22c55e','#0891b2','#4f46e5','#f59e0b','#dc2626','#7c3aed','#db2777','#0d9488','#ca8a04','#2563eb'];
    const legendColor = { color: '#e5e7eb' };
    const mk = (id, cfg) => { if (charts[id]) charts[id].destroy(); const c = document.getElementById(id); if (c) charts[id] = new Chart(c, cfg); };
    mk('chartDay', { type: 'line', data: { labels: s.byDay.map(x => x.d), datasets: [{ label: 'Orders', data: s.byDay.map(x => x.cnt), borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,.18)', fill: true, tension: .35 }] }, options: { responsive: true, plugins: { legend: { display: false } }, scales: { x: { ticks: legendColor }, y: { ticks: legendColor } } } });
    mk('chartDealer', { type: 'bar', data: { labels: s.byDealer.map(x => x.name), datasets: [{ label: 'Orders', data: s.byDealer.map(x => x.cnt), backgroundColor: '#0891b2' }] }, options: { responsive: true, plugins: { legend: { display: false } }, scales: { x: { ticks: legendColor }, y: { ticks: legendColor } } } });
    mk('chartModel', { type: 'doughnut', data: { labels: s.byModel.map(x => x.name), datasets: [{ data: s.byModel.map(x => x.cnt), backgroundColor: palette }] }, options: { responsive: true, plugins: { legend: { labels: legendColor } } } });
    mk('chartStatus', { type: 'pie', data: { labels: s.byStatus.map(x => x.status), datasets: [{ data: s.byStatus.map(x => x.cnt), backgroundColor: palette }] }, options: { responsive: true, plugins: { legend: { labels: legendColor } } } });
  } catch (e) { toast(e.error || 'Failed to load dashboard'); }
}
async function exportDashboardPDF() {
  try {
    const node = document.getElementById('dashboard');
    const canvas = await html2canvas(node, { backgroundColor: '#0f172a', scale: 2 });
    const img = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('l', 'pt', [canvas.width, canvas.height]);
    pdf.addImage(img, 'PNG', 0, 0, canvas.width, canvas.height);
    pdf.save('dashboard.pdf');
  } catch (e) { toast('PDF export failed'); }
}
setInterval(() => {
  const d = document.getElementById('dashboard');
  if (d && !d.classList.contains('hidden')) loadDashboard();
}, 30000);

/* ---------- init ---------- */
setupChassis();
show('dashboard');
