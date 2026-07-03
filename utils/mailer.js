const nodemailer = require('nodemailer');

const { log } = require('./logger');

require('dotenv').config();


const transporter = nodemailer.createTransport({

  host: process.env.SMTP_HOST,

  port: Number(process.env.SMTP_PORT),

  secure: false,

  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }

});


const APP = 'HOME CHARGER INSTALLATION PORTAL';


// short IST timestamp for the email

const istNow = () => new Intl.DateTimeFormat('en-GB', {

  day: '2-digit', month: 'short', year: 'numeric',

  hour: '2-digit', minute: '2-digit', hour12: true,

  timeZone: 'Asia/Kolkata'

}).format(new Date());


// build a labelled table row

const row = (label, value) => `

  <tr>

    <td style="padding:9px 14px;background:#f8fafc;border:1px solid #e5e7eb;

        font-weight:600;color:#475569;width:210px;font-size:13px;">${label}</td>

    <td style="padding:9px 14px;border:1px solid #e5e7eb;color:#111827;font-size:13px;">

        ${value ?? '—'}</td>

  </tr>`;


function buildHtml(o) {

  return `

  <div style="margin:0;padding:24px;background:#eef2f7;font-family:Segoe UI,Arial,sans-serif;">

    <div style="max-width:640px;margin:0 auto;background:#fff;border-radius:14px;

         overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.08);">


      <!-- Header -->

      <div style="background:linear-gradient(135deg,#22c55e,#0891b2,#4f46e5);

           padding:26px 28px;color:#fff;">

        <h1 style="margin:0;font-size:20px;letter-spacing:.3px;">⚡ ${APP}</h1>

        <p style="margin:6px 0 0;font-size:13px;opacity:.9;">New Order Notification</p>

      </div>


      <!-- Status banner -->

      <div style="padding:16px 28px;background:#ecfdf5;border-bottom:1px solid #d1fae5;">

        <span style="display:inline-block;background:#16a34a;color:#fff;font-size:12px;

              font-weight:600;padding:5px 12px;border-radius:20px;">● NEW ORDER</span>

        <span style="float:right;color:#64748b;font-size:12px;">${istNow()} (IST)</span>

      </div>


      <div style="padding:24px 28px;">

        <p style="margin:0 0 16px;color:#334155;font-size:14px;">

          A new order has been placed on the portal. Details below:</p>


        <!-- Order details -->

        <h3 style="margin:18px 0 8px;font-size:14px;color:#4f46e5;">🧾 Order Information</h3>

        <table style="border-collapse:collapse;width:100%;">

          ${row('Order ID', `<b>${o.order_id}</b>`)}

          ${row('Order Date/Time', istNow() + ' IST')}

          ${row('Dealer', `${o.dealer_name} (${o.dealer_id})`)}

          ${row('Dealer Mobile', o.dealer_mobile)}

          ${row('Placed By', `${o.created_by} (${o.created_role})`)}

        </table>


        <!-- Customer details -->

        <h3 style="margin:20px 0 8px;font-size:14px;color:#4f46e5;">👤 Customer Details</h3>

        <table style="border-collapse:collapse;width:100%;">

          ${row('Customer Name', o.customer_name)}

          ${row('Mobile Number', o.customer_mobile)}

          ${row('Alt. Mobile', o.alt_mobile)}

          ${row('City', o.city)}

          ${row('Pin Code', o.pincode)}

          ${row('Address', o.customer_address)}

        </table>


        <!-- Vehicle details -->

        <h3 style="margin:20px 0 8px;font-size:14px;color:#4f46e5;">🚗 Vehicle & Charger</h3>

        <table style="border-collapse:collapse;width:100%;">

          ${row('Vehicle Model', o.model_name)}

          ${row('Chassis Number', o.chassis_number)}

          ${row('Charger Number', o.charger_number)}

        </table>


        <p style="margin:22px 0 0;padding:12px 14px;background:#fef9c3;border-radius:8px;

           color:#854d0e;font-size:12px;">

          🔒 This is an automated backend notification. Please do not reply to this email.</p>

      </div>


      <!-- Footer -->

      <div style="background:#0f172a;color:#94a3b8;padding:16px 28px;font-size:11px;text-align:center;">

        © ${new Date().getFullYear()} ${APP}. All rights reserved.<br>

        Automated message generated on order creation.

      </div>

    </div>

  </div>`;

}


async function sendOrderEmail(order, actor) {

  try {

    await transporter.sendMail({

      from: `"${APP}" <${process.env.NOTIFY_FROM}>`,

      to: process.env.NOTIFY_TO,

      subject: `🧾 New Order ${order.order_id} — ${order.customer_name} (${order.dealer_name})`,

      html: buildHtml(order)

    });

    await log(actor, 'EMAIL_SENT', 'order', order.order_id,

      `Notification sent to ${process.env.NOTIFY_TO}`);

  } catch (e) {

    await log(actor, 'EMAIL_FAILED', 'order', order.order_id, e.message);

  }

}

module.exports = { sendOrderEmail };
 


// const nodemailer = require('nodemailer');
// const { log } = require('./logger');
// require('dotenv').config();

// const transporter = nodemailer.createTransport({
//   host: process.env.SMTP_HOST,
//   port: Number(process.env.SMTP_PORT),
//   secure: false,
//   auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
// });

// async function sendOrderEmail(order, actor) {
//   const html = `<h2>HOME CHARGER INSTALLATION PORTAL</h2>
//     <h3>New Order Placed</h3>
//     <p><b>Order ID:</b> ${order.order_id}</p>
//     <p><b>Dealer:</b> ${order.dealer_id}</p>
//     <p><b>Customer:</b> ${order.customer_name} (${order.customer_mobile})</p>
//     <p><b>Chassis:</b> ${order.chassis_number} | <b>Charger:</b> ${order.charger_number}</p>
//     <hr><small>HOME CHARGER INSTALLATION PORTAL - automated notification</small>`;
//   try {
//     await transporter.sendMail({
//       from: process.env.NOTIFY_FROM,
//       to: process.env.NOTIFY_TO,
//       subject: `[HOME CHARGER INSTALLATION PORTAL] New Order ${order.order_id}`,
//       html
//     });
//     await log(actor, 'EMAIL_SENT', 'order', order.order_id, `Notification sent to ${process.env.NOTIFY_TO}`);
//   } catch (e) {
//     await log(actor, 'EMAIL_FAILED', 'order', order.order_id, e.message);
//   }
// }
// module.exports = { sendOrderEmail };


