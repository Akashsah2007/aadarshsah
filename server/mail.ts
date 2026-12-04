import nodemailer from "nodemailer";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getContent } from "./content";
import { appSecret, getMeta, run, setMeta } from "./db";
import { getCategory } from "@/lib/categories";
import { enquiryRef, type Enquiry } from "./enquiries";

/*
 * Enquiry notifications through one of two providers:
 *   Resend HTTP API, or any SMTP server (Gmail: smtp.gmail.com + an App Password).
 * Settings come from the environment (RESEND_API_KEY / SMTP_*), or — when none
 * are set — from Admin → Settings, stored encrypted in the database.
 * Without either, enquiries are still saved and shown in the admin.
 */

export type MailProvider = "resend" | "smtp" | null;

export interface MailConfig {
  provider: "smtp" | "resend";
  host: string;
  port: number;
  user: string;
  pass: string;
  resendKey: string;
  from: string;
  to: string;
}

interface ResolvedMail extends MailConfig {
  source: "env" | "admin";
  secure: boolean;
}

/* ---------- Settings saved from the admin (AES-256-GCM, key derived from the app secret) ---------- */

const configKey = async () => createHash("sha256").update(`mail-config:${await appSecret()}`).digest();

export async function storedMailConfig(): Promise<MailConfig | null> {
  const raw = await getMeta("mail_config");
  if (!raw) return null;
  try {
    const [iv, tag, data] = raw.split(".").map((p) => Buffer.from(p, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", await configKey(), iv);
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")) as MailConfig;
  } catch {
    return null; // e.g. SESSION_SECRET changed — the form simply asks again
  }
}

export async function saveMailConfig(config: MailConfig | null) {
  if (!config) {
    await run("DELETE FROM meta WHERE key = 'mail_config'");
    return;
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await configKey(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(config), "utf8"), cipher.final()]);
  await setMeta("mail_config", [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join("."));
}

async function resolveMail(): Promise<ResolvedMail | null> {
  const env = process.env;
  if (env.RESEND_API_KEY || (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS)) {
    const port = Number(env.SMTP_PORT || 465);
    return {
      source: "env",
      provider: env.RESEND_API_KEY ? "resend" : "smtp",
      host: env.SMTP_HOST ?? "",
      port,
      secure: env.SMTP_SECURE ? env.SMTP_SECURE === "true" : port === 465,
      user: env.SMTP_USER ?? "",
      pass: env.SMTP_PASS ?? "",
      resendKey: env.RESEND_API_KEY ?? "",
      from: env.MAIL_FROM ?? "",
      to: env.MAIL_TO ?? "",
    };
  }
  const saved = await storedMailConfig();
  if (!saved) return null;
  if (saved.provider === "resend" ? !saved.resendKey : !(saved.host && saved.user && saved.pass)) return null;
  return { ...saved, source: "admin", secure: saved.port === 465 };
}

export async function mailProvider(): Promise<MailProvider> {
  return (await resolveMail())?.provider ?? null;
}

export async function mailSource(): Promise<"env" | "admin" | null> {
  return (await resolveMail())?.source ?? null;
}

export async function mailRecipient(): Promise<string> {
  return ((await resolveMail())?.to || (await getContent()).contact.email || "").trim();
}

function mailFrom(m: ResolvedMail): string {
  if (m.from) return m.from;
  if (m.provider === "smtp") return `Visuals by Addy <${m.user}>`;
  return "Visuals by Addy <onboarding@resend.dev>";
}

interface Message {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

async function send(msg: Message): Promise<void> {
  const m = await resolveMail();
  if (!m) throw new Error("Email is not configured");
  if (!msg.to) throw new Error("No recipient: add one in Admin → Settings or the contact email in Site content");

  if (m.provider === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${m.resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: mailFrom(m),
        to: [msg.to],
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
        reply_to: msg.replyTo,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return;
  }

  const transport = nodemailer.createTransport({
    host: m.host,
    port: m.port,
    secure: m.secure,
    auth: { user: m.user, pass: m.pass },
    connectionTimeout: 15000,
  });
  await transport.sendMail({ from: mailFrom(m), ...msg });
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendEnquiryNotification(e: Enquiry): Promise<void> {
  const service = getCategory(e.service)?.label ?? (e.service || "Not specified");
  const rows: [string, string][] = [
    ["Name", e.name],
    ["Email", e.email],
    ["Phone / WhatsApp", e.phone],
    ["Brand / company", e.company],
    ["Service", service],
    ["Budget", e.budget],
    ["Deadline", e.deadline],
    ["Reference", e.reference],
  ].filter((r): r is [string, string] => !!r[1]);

  const text = [
    `New project enquiry ${enquiryRef(e.id)}`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    "Project description:",
    e.description,
  ].join("\n");

  const html = `
  <div style="font-family:Arial,sans-serif;background:#F6F1E7;padding:24px;color:#10201F">
    <div style="max-width:560px;margin:0 auto;background:#F7F5F0;border:1px solid #d9d4c7">
      <div style="background:#00655f;color:#F6F1E7;padding:18px 24px;font-weight:bold;letter-spacing:.08em">
        VISUALS BY ADDY &middot; NEW ENQUIRY ${enquiryRef(e.id)}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${rows
          .map(
            ([k, v]) =>
              `<tr><td style="padding:10px 24px;color:#4A5B59;width:150px;border-bottom:1px solid #e6e1d6">${esc(k)}</td><td style="padding:10px 24px;border-bottom:1px solid #e6e1d6">${esc(v)}</td></tr>`
          )
          .join("")}
      </table>
      <div style="padding:20px 24px;font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(e.description)}</div>
    </div>
  </div>`;

  await send({
    to: await mailRecipient(),
    subject: `New enquiry from ${e.name} — ${service}`,
    text,
    html,
    replyTo: e.email,
  });
}

export async function sendTestEmail(): Promise<void> {
  await send({
    to: await mailRecipient(),
    subject: "Visuals by Addy — test email",
    text: "Email delivery is working. Enquiries from your website will arrive at this address.",
    html: "<p>Email delivery is working. Enquiries from your website will arrive at this address.</p>",
  });
}
