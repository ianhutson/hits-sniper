import nodemailer from "nodemailer";

export async function sendReport(html, recipients, dateStr) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  transporter.verify((error) => {
    if (error) {
      console.error("🚨 Email transporter error:", error);
    } else {
      console.log("✅ Email transporter is ready!");
    }
  });

  const info = await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: recipients.join(", "),
    subject: `⚾ Baseball Matchup Report — ${dateStr}`,
    html,
    encoding: "utf-8",
  });

  console.log(`✅ Email sent successfully! Response: ${info.response}`);
  return info;
}
