import { MongoMemoryServer } from "mongodb-memory-server";
import { env } from "../config/env";
import { connectDb } from "../db";
import { createApp } from "../app";
import { User, City, Industry, JobType } from "../models";
import { hashPassword } from "../utils/password";

/** Local try-out without MongoDB: in-memory DB + demo admin (admin@uniregional.local / Admin12345!). Data is lost on exit. */
(async () => {
  const mem = await MongoMemoryServer.create();
  await connectDb(mem.getUri("uniregional"));
  await User.create({ name: "Demo Admin", email: "admin@uniregional.local", password: await hashPassword("Admin12345!"), role: "superadmin" });
  await City.insertMany(["Leipzig", "Halle", "Dresden"].map(name => ({ name })));
  await Industry.insertMany(["Logistik", "IT & Software", "Energie"].map(name => ({ name })));
  await JobType.insertMany(["Ausbildung", "Duales Studium", "Praktikum", "Vollzeit"].map(name => ({ name })));
  createApp().listen(env.port, () => console.log(`[api] in-memory http://localhost:${env.port}  login: admin@uniregional.local / Admin12345!`));
})().catch(e => { console.error(e); process.exit(1); });
