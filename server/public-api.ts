import { Router } from "express";
import { toCard } from "@/lib/cards";
import { ENQUIRY_FIELDS, SERVICE_OPTIONS, type EnquiryField, type EnquiryState } from "@/lib/enquiry-schema";
import type { ProjectPayload } from "@/lib/payloads";
import { isAdmin } from "./auth";
import { createEnquiry, enquiryRef, getEnquiry, setEnquiryEmailStatus } from "./enquiries";
import { mailProvider, sendEnquiryNotification } from "./mail";
import { getProjectBySlug, neighbours } from "./projects";
import { checkFormToken, clientInfo, ipHash, issueFormToken, rateLimit } from "./security";
import { waitUntil } from "@vercel/functions";
import { buildSitePayload } from "./site";

export const publicApi = Router();

publicApi.get("/site", async (_req, res) => {
  res.set("Cache-Control", "no-store").json(await buildSitePayload());
});

publicApi.get("/projects/:slug", async (req, res) => {
  const project = await getProjectBySlug(String(req.params.slug));
  if (!project || (!project.published && !(await isAdmin(req)))) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const { prev, next } = await neighbours(project);
  const payload: ProjectPayload = {
    project,
    prev: prev ? toCard(prev) : null,
    next: next && next.id !== prev?.id ? toCard(next) : null,
    draft: !project.published,
  };
  res.set("Cache-Control", "no-store").json(payload);
});

/* A fresh signed timestamp for the enquiry form (rejects instant bot submissions). */
publicApi.get("/form-token", async (_req, res) => {
  res.set("Cache-Control", "no-store").json({ token: await issueFormToken() });
});

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const LIMITS: Record<EnquiryField, number> = {
  name: 100,
  email: 200,
  phone: 40,
  company: 120,
  service: 40,
  budget: 80,
  deadline: 60,
  description: 5000,
  reference: 500,
};

publicApi.post("/enquiries", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const field = (k: string) => (typeof body[k] === "string" ? (body[k] as string).trim() : "");
  const values = Object.fromEntries(ENQUIRY_FIELDS.map((f) => [f, field(f)])) as Record<EnquiryField, string>;
  const send = (state: EnquiryState, status = 200) => res.status(status).json(state);
  const fail = (message: string, errors: Partial<Record<EnquiryField, string>> = {}) =>
    send({ status: "error", message, errors, values }, 400);

  // Honeypot: real visitors never see this field. Bots get a fake success.
  if (field("website")) return send({ status: "success", ref: "", name: values.name.split(" ")[0] });

  const token = await checkFormToken(field("_t"));
  if (token === "invalid") return fail("This form has expired. Please reload the page and try again.");
  if (token === "too-fast") return fail("That was very quick — please check your details and send again.");

  const errors: Partial<Record<EnquiryField, string>> = {};
  for (const f of ENQUIRY_FIELDS) {
    if (values[f].length > LIMITS[f]) errors[f] = `Please keep this under ${LIMITS[f]} characters.`;
  }
  if (values.name.length < 2) errors.name = "Please enter your full name.";
  if (!EMAIL_RE.test(values.email)) errors.email = "Please enter a valid email address.";
  if (values.phone && !/^[\d\s+().-]{6,40}$/.test(values.phone)) errors.phone = "Use digits, spaces and + only.";
  if (!SERVICE_OPTIONS.some((o) => o.value === values.service)) errors.service = "Choose the service you need.";
  if (values.description.length < 20) errors.description = "Tell me a little more — at least a couple of sentences.";
  else if ((values.description.match(/https?:\/\//gi) ?? []).length > 4 || /\[url=|<a\s/i.test(values.description)) {
    errors.description = "Please remove the extra links — use the reference field for one link.";
  }
  if (values.reference) {
    try {
      const u = new URL(values.reference);
      if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
    } catch {
      errors.reference = "Use a full link starting with https://";
    }
  }
  if (values.deadline && /^\d{4}-\d{2}-\d{2}$/.test(values.deadline)) {
    if (Number.isNaN(new Date(`${values.deadline}T23:59:59`).getTime())) errors.deadline = "Please choose a valid date.";
  }
  if (Object.keys(errors).length) return fail("Please check the highlighted fields.", errors);

  const { ip, userAgent } = clientInfo(req);
  const hourly = await rateLimit(`enquiry:${ip}`, 5, 3600_000);
  const daily = await rateLimit(`enquiry-day:${ip}`, 12, 24 * 3600_000);
  if (!hourly.ok || !daily.ok) {
    return send(
      { status: "error", message: "You've sent several enquiries already. Please try again later or reach out by email.", errors: {}, values },
      429
    );
  }

  const id = await createEnquiry(values, await ipHash(ip), userAgent);

  // Email after responding, so the visitor never waits on SMTP. On Vercel, waitUntil
  // keeps the function alive until it's sent; elsewhere it simply runs in the background.
  if (await mailProvider()) {
    waitUntil(
      (async () => {
        const enquiry = await getEnquiry(id);
        if (!enquiry) return;
        try {
          await sendEnquiryNotification(enquiry);
          await setEnquiryEmailStatus(id, "sent");
        } catch (err) {
          await setEnquiryEmailStatus(id, `failed: ${err instanceof Error ? err.message : "unknown error"}`);
        }
      })().catch((err) => console.error("Enquiry email:", err))
    );
  } else {
    await setEnquiryEmailStatus(id, "not configured");
  }
  return send({ status: "success", ref: enquiryRef(id), name: values.name.split(/\s+/)[0] });
});
