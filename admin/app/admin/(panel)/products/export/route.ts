// CSV export, built by the GeetVastra API; this only passes the request through.
import { forward } from "@gv/shared/forward";

export const GET = (req: Request) => forward(req);
