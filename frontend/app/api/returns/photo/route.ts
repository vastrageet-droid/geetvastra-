// Handled by the GeetVastra API; this only passes the request through.
import { forward } from "@gv/shared/forward";

export const POST = (req: Request) => forward(req);
