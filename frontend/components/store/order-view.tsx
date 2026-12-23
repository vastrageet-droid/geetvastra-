import { OrderView as View, type Order, type Shipment } from "@gv/shared/ui/order-view";
import { PayNow } from "./pay-now";

export { StatusBadge } from "@gv/shared/ui/order-view";

/** The customer's order page: the shared view, plus "Pay now" for the owner of an unpaid online order. */
export function OrderView({ o, shipment, owner = false, canPay = false }: { o: Order; shipment: Shipment | null; owner?: boolean; canPay?: boolean }) {
  return <View o={o} shipment={shipment} payNow={owner && canPay ? <PayNow number={o.number} amount={o.total} /> : null} />;
}
