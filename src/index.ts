import { env } from "./config/env";
import { connectDb } from "./db";
import { createApp } from "./app";

(async () => {
  await connectDb(env.mongoUri);
  createApp().listen(env.port, () => console.log(`[api] http://localhost:${env.port}`));
})().catch(e => {
  console.error(`\n[api] could not start: ${e instanceof Error ? e.message : e}\n`);
  process.exit(1);
});
