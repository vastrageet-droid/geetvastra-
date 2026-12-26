import { app } from "./app";

/** Runs the API as a normal server: local development and VPS (PM2). */
const PORT = Number(process.env.BACKEND_PORT ?? process.env.PORT ?? 4000);

app.listen(PORT, () => {
  console.log(`GeetVastra API on http://localhost:${PORT}`);
  // open the database (migrations + seed) now instead of on the first request
  import("@gv/db").then(({ getDb }) => getDb()).catch((e) => console.error("[db]", e));
});
