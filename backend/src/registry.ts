import * as actionsAdmin from "./actions/admin";
import * as actionsAdminExtra from "./actions/admin-extra";
import * as actionsAppointments from "./actions/appointments";
import * as actionsAuth from "./actions/auth";
import * as actionsGiftcards from "./actions/giftcards";
import * as actionsInventory from "./actions/inventory";
import * as actionsShipping from "./actions/shipping";
import * as actionsStore from "./actions/store";
import * as announce from "./lib/announce";
import * as session from "./lib/session";
import * as delhivery from "./lib/delhivery";
import * as home from "./lib/home";
import * as loyalty from "./lib/loyalty";
import * as menu from "./lib/menu";
import * as razorpay from "./lib/razorpay";
import * as sales from "./lib/sales";
import * as store from "./lib/store";
import * as stores from "./lib/stores";
import * as loadersAdmin from "./loaders/admin";
import * as loadersStore from "./loaders/store";

type Fn = (...a: unknown[]) => unknown;
type Mod = Record<string, unknown>;

/** Every export is callable: these were public server actions before, or are page loaders. */
const WHOLE: Record<string, Mod> = {
  "actions/admin": actionsAdmin,
  "actions/admin-extra": actionsAdminExtra,
  "actions/appointments": actionsAppointments,
  "actions/auth": actionsAuth,
  "actions/giftcards": actionsGiftcards,
  "actions/inventory": actionsInventory,
  "actions/shipping": actionsShipping,
  "actions/store": actionsStore,
  "loaders/admin": loadersAdmin,
  "loaders/store": loadersStore,
};

/** From the libraries, only what the store and admin pages read. */
const PICKED: Record<string, [Mod, string[]]> = {
  "lib/announce": [announce, ["getAnnouncement"]],
  "lib/auth": [session, ["getUser", "requireUser", "requireStaff"]],
  "lib/delhivery": [delhivery, ["delhiveryOn"]],
  "lib/home": [home, ["getHomeConfig", "getHomeData"]],
  "lib/loyalty": [loyalty, ["pointsBalance", "myPoints"]],
  "lib/menu": [menu, ["getMenu"]],
  "lib/razorpay": [razorpay, ["razorpayOn", "razorpayMode", "razorpayKeyId"]],
  "lib/sales": [sales, ["saleFor", "liveSale", "syncSales"]],
  "lib/store": [store, ["getSettings", "listCategories", "listProducts", "wishlistIds", "getProduct", "getFacets"]],
  "lib/stores": [stores, ["storeOptions", "listStores"]],
};

export function resolve(name: string): Fn | null {
  const i = name.lastIndexOf(".");
  if (i < 1) return null;
  const mod = name.slice(0, i);
  const fn = name.slice(i + 1);
  let m: Mod | undefined;
  if (Object.hasOwn(WHOLE, mod)) m = WHOLE[mod];
  else if (Object.hasOwn(PICKED, mod) && PICKED[mod][1].includes(fn)) m = PICKED[mod][0];
  if (!m || !Object.hasOwn(m, fn)) return null;
  const f = m[fn];
  return typeof f === "function" ? (f as Fn) : null;
}

/** For the generator of typed client stubs in the store and admin apps. */
export const API = { whole: Object.keys(WHOLE), picked: Object.fromEntries(Object.entries(PICKED).map(([k, [, names]]) => [k, names])) };
