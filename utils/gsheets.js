const { google } = require('googleapis');
require('dotenv').config();

let sheetsClient = null;

async function getSheets() {
  if (sheetsClient) return sheetsClient;
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const sheetId = process.env.GOOGLE_SHEET_ID;
  if (!keyFile || !sheetId || sheetId === 'your_google_sheet_id')
    throw new Error('Google Sheets not configured');
  const auth = new google.auth.GoogleAuth({
    keyFile,
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });
  const authClient = await auth.getClient();
  sheetsClient = google.sheets({ version: 'v4', auth: authClient });
  return sheetsClient;
}

async function syncOrdersToSheet(rows) {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  const sheets = await getSheets();
  const header = ['Order ID', 'Dealer ID', 'Dealer', 'Order Date', 'Customer',
    'Mobile', 'City', 'Chassis', 'Charger', 'Model', 'Status'];
  const values = [header, ...rows.map(o => [
    o.order_id, o.dealer_id, o.dealer_name, o.order_date, o.customer_name,
    o.customer_mobile, o.city, o.chassis_number, o.charger_number, o.model_name, o.status
  ])];
  try {
    await sheets.spreadsheets.values.clear({ spreadsheetId: sheetId, range: 'Orders!A:Z' });
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: 'Orders!A1',
      valueInputOption: 'RAW',
      requestBody: { values }
    });
  } catch (e) {
    throw new Error('Google Sheets sync failed: ' + e.message);
  }
  return values.length - 1;
}
module.exports = { syncOrdersToSheet };
