// server/utils/email.js
import nodemailer from 'nodemailer';

export function mailer() {
  if (!process.env.SMTP_HOST) {
    // Dev fallback: log the email
    return {
      sendMail: async (opts) => {
        console.log('---- EMAIL (dev) ----');
        console.log('To:', opts.to);
        console.log('Subject:', opts.subject);
        console.log('HTML:', opts.html);
        console.log('---------------------');
        return { messageId: 'dev-logged' };
      }
    };
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

export async function sendDownloadEmail({ to, orderId, links }) {
  const transporter = mailer();
  const linkList = links.map(l => `<li><a href="${l}" target="_blank" rel="noopener">Download ${l.split('=')[1]?.slice(0,8) || ''}...</a></li>`).join('');
  const html = `
    <h2>Thanks for your purchase!</h2>
    <p>Your order #${orderId} is complete. Download your files below:</p>
    <ul>${linkList}</ul>
    <p><em>Links expire in 24 hours and are one-time use.</em></p>
  `;
  await transporter.sendMail({
    from: process.env.MAIL_FROM || 'no-reply@digitalstore.example',
    to,
    subject: \`Your Downloads for Order #\${orderId}\`,
    html
  });
}
