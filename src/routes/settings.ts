import { Router } from "express";
import { z } from "zod";
import { Setting } from "../models";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";
import { parse, badRequest } from "../utils/http";
import { getSmtpConfig, sendMail, testEmail, SmtpConfig } from "../utils/mail";

const r = Router();
r.use(requireAuth, requireSuperAdmin);

const smtpBody = z.object({
  host: z.string().trim().max(200),
  port: z.number().int().min(1).max(65535),
  secure: z.boolean(),
  user: z.string().trim().max(200),
  pass: z.string().max(500).optional(), // empty / missing = keep current
  from: z.string().trim().min(3).max(200),
});

r.get("/smtp", async (_req, res) => {
  const c = await getSmtpConfig();
  const { pass, ...rest } = c;
  res.json({ ...rest, hasPassword: !!pass });
});

r.put("/smtp", async (req, res) => {
  const b = parse(smtpBody, req.body);
  const cur = await getSmtpConfig();
  const value: SmtpConfig = { ...b, pass: b.pass ? b.pass : cur.pass };
  await Setting.findOneAndUpdate({ key: "smtp" }, { value }, { upsert: true });
  const { pass, ...rest } = value;
  res.json({ ...rest, hasPassword: !!pass });
});

r.post("/smtp/test", async (req, res) => {
  const b = parse(z.object({ to: z.string().email(), smtp: smtpBody.optional() }), req.body);
  let cfg: SmtpConfig | undefined;
  if (b.smtp) {
    const cur = await getSmtpConfig();
    cfg = { ...b.smtp, pass: b.smtp.pass || cur.pass };
  }
  const c = cfg || (await getSmtpConfig());
  if (!c.host) throw badRequest("SMTP host is not set");
  const m = testEmail();
  try {
    await sendMail(b.to, m.subject, m.html, c);
  } catch (e: any) {
    throw badRequest(`Sending failed: ${e?.message || e}`);
  }
  res.json({ message: "Test e-mail sent" });
});

export default r;
