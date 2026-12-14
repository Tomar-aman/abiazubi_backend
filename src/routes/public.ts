import { Router } from "express";
import { Company, Job, City, JobType } from "../models";
import { idParam, listQuery, searchRegex, notFound, objectId } from "../utils/http";
import { env } from "../config/env";

/** Read-only API for the mobile app. Only active, not deleted data. */
const r = Router();

const abs = (f: any) => (f && f.url ? { ...f, url: env.apiUrl + f.url } : f);
const activeOnly = { match: { status: "active", deletedAt: null }, select: "name zip" };

function companyOut(c: any) {
  const { createdBy, industry, deletedAt, __v, ...rest } = c;
  return { ...rest, logo: abs(c.logo), images: (c.images || []).map(abs), documents: (c.documents || []).map(abs) };
}
function jobOut(j: any) {
  const { createdBy, deletedAt, __v, ...rest } = j;
  return {
    ...rest,
    images: (j.images || []).map(abs),
    documents: (j.documents || []).map(abs),
    company: j.company && typeof j.company === "object" ? { ...j.company, logo: abs(j.company.logo) } : j.company,
  };
}
const activeCompanyIds = async (extra: any = {}) => (await Company.find({ status: "active", ...extra }).select("_id").lean()).map(c => c._id);

r.get("/cities", async (_req, res) => {
  res.json({ items: await City.find({ status: "active" }).select("name zip").sort({ name: 1 }).collation({ locale: "de" }).lean() });
});

r.get("/job-types", async (_req, res) => {
  res.json({ items: await JobType.find({ status: "active" }).select("name").sort({ name: 1 }).collation({ locale: "de" }).lean() });
});

// ?city=&search=&page=&limit=
r.get("/companies", async (req, res) => {
  const q = listQuery(req.query, ["createdAt", "name"]);
  const filter: any = { status: "active" };
  if (q.search) filter.name = searchRegex(q.search);
  if (objectId.safeParse(req.query.city).success) filter.cities = req.query.city;
  const [items, total] = await Promise.all([
    Company.find(filter).populate({ path: "cities", ...activeOnly }).sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    Company.countDocuments(filter),
  ]);
  res.json({ items: items.map(companyOut), total, page: q.page, limit: q.limit });
});

// also used by the QR code (it contains the company id)
r.get("/companies/:id", async (req, res) => {
  const c = await Company.findOne({ _id: idParam(req), status: "active" }).populate({ path: "cities", ...activeOnly }).lean();
  if (!c) throw notFound("Company");
  const jobs = await Job.find({ company: c._id, status: "active" }).populate({ path: "jobTypes", ...activeOnly }).select("title jobTypes createdAt").sort({ createdAt: -1 }).lean();
  res.json({ ...companyOut(c), jobs });
});

// ?city=&jobType=&company=&search=&page=&limit=
r.get("/jobs", async (req, res) => {
  const q = listQuery(req.query, ["createdAt", "title"]);
  const cf: any = {};
  if (objectId.safeParse(req.query.city).success) cf.cities = req.query.city;
  if (objectId.safeParse(req.query.company).success) cf._id = req.query.company;
  const filter: any = { status: "active", company: { $in: await activeCompanyIds(cf) } };
  if (q.search) filter.title = searchRegex(q.search);
  if (objectId.safeParse(req.query.jobType).success) filter.jobTypes = req.query.jobType;
  const [items, total] = await Promise.all([
    Job.find(filter)
      .populate({ path: "jobTypes", ...activeOnly })
      .populate({ path: "company", select: "name logo phone email address cities", populate: { path: "cities", ...activeOnly } })
      .select("-description")
      .sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    Job.countDocuments(filter),
  ]);
  res.json({ items: items.map(jobOut), total, page: q.page, limit: q.limit });
});

r.get("/jobs/:id", async (req, res) => {
  const j = await Job.findOne({ _id: idParam(req), status: "active", company: { $in: await activeCompanyIds() } })
    .populate({ path: "jobTypes", ...activeOnly })
    .populate({ path: "company", select: "name logo email phone mobile website address cities", populate: { path: "cities", ...activeOnly } })
    .lean();
  if (!j) throw notFound("Job");
  res.json(jobOut(j));
});

export default r;
