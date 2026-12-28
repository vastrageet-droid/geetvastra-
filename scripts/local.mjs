// Light local run for a laptop short on memory: the built store and admin, with the API on the local database.
// Build first (npm run build -w @gv/frontend, npm run build -w @gv/admin). To edit code live, use npm run dev instead.
//   store  http://localhost:3001   admin  http://localhost:3001/admin
import { randomBytes } from "node:crypto";
import { run } from "./run.mjs";

delete process.env.PORT;
// a throwaway key shared by the three apps for this run only
process.env.BACKEND_SECRET = randomBytes(32).toString("hex");
process.env.DEV_OTP = "1";

run({ api: "dev", store: "start", admin: "start" });
