// ---- Dealer Panel logic (self-contained) ----
requireLogin();
if (localStorage.getItem('role') === 'oem') location.href = 'index.html';
const perm = JSON.parse(localStorage.getItem('perm') || '{}');

function show(id) {
  document.querySelectorAll('.panel').forEach(p => p.classList.add('hidden'));
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
  if (id === 'myOrders') loadMyOrders();
  if (id === 'addOrder') loadModels('o_model');
}

/* 5-block chassis */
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
  let s = ''; for (let i = 0; i < 5; i++) s += (document.getElementById(prefix + i)?.value || ''); return s;
}
function clearChassis(prefix = 'ch') {
  for (let i = 0; i < 5; i++) { const b = document.getElementById(prefix + i); if (b) b.value = ''; }
}

async function loadModels(sel) {
  const m = await api('/vehicles');
  document.getElementById(sel).innerHTML =
    '<option value="">Select model</option>' +
    m.map(x => `<option value="${x.id}">${x.model_name}</option>`).join('');
}

function clearOrderForm() {
  ['o_cust','o_cmob','o_alt','o_pin','o_ccity','o_addr','o_charger']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  clearChassis();
  if (document.getElementById('o_model')) o_model.selectedIndex = 0;
}

async function createOrder() {
  const chassis = getChassis();
  if (!/^[0-9]{5}$/.test(chassis)) return toast('Chassis must be exactly 5 digits!');
  try {
    const body = {
      customer_name: o_cust.value.trim(), customer_mobile: o_cmob.value.trim(),
      alt_mobile: o_alt.value.trim(), pincode: o_pin.value.trim(),
      city: o_ccity.value.trim(), customer_address: o_addr.value.trim(),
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

async function loadMyOrders() {
  const o = await api('/orders');
  document.getElementById('myOrders').innerHTML = renderOrders(o, !!perm.cancel_orders);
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
const cancelOrder = id => api(`/orders/${id}/cancel`, 'PATCH').then(() => { toast('Cancelled', true); loadMyOrders(); });

async function changePassword() {
  const np = prompt('Enter your new password (min 6 chars):');
  if (!np) return;
  try { await api('/auth/change-password', 'POST', { newPassword: np }); toast('Password updated', true); }
  catch (e) { toast(e.error || 'Error'); }
}

setupChassis();
show('addOrder');
