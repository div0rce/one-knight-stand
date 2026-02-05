import nodemailer from "nodemailer";

let cachedTransporter: nodemailer.Transporter | null = null;

function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    console.warn("Gmail credentials are not configured.");
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass },
    });
  }
  return cachedTransporter;
}

export async function sendOtpEmail(to: string, code: string) {
  const transporter = getTransporter();
  if (!transporter) return;
  const user = process.env.GMAIL_USER as string;
  const text = [
    "Your One Knight Stand verification code is:",
    "",
    code,
    "",
    "Thank you for supporting this project - I really appreciate you being here.",
    "",
    "If you didn't request this, you can safely ignore this email.",
    "",
    "Code expires in 10 minutes.",
  ].join("\n");

  await transporter.sendMail({
    from: user,
    to,
    subject: "Your OneKnightStand sign-in code",
    text,
  });
}
