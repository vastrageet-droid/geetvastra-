// Runs the API, the store and the admin together for local development.
//   API    http://localhost:4000
//   store  http://localhost:3001   (open this one: /admin is forwarded to the admin app)
//   admin  http://localhost:3002
import { run } from "./run.mjs";

// the ports above are fixed: a PORT set by whatever launched this (an editor preview) must not move the API
delete process.env.PORT;

run("dev");
