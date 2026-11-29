import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";

/** The payment window every parent payment uses. */
export interface Order { order_id: string; amount: number; currency: string; key_id: string; name: string; parent: string }
type Checkout = new (o: Record<string, unknown>) => { open: () => void; on: (e: string, f: () => void) => void };
const rzp = () => (window as unknown as { Razorpay?: Checkout }).Razorpay;
const loadCheckout = () => new Promise<boolean>((ok) => {
  if (rzp()) return ok(true);
  const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => ok(true); s.onerror = () => ok(false); document.body.appendChild(s);
});
/** Opens the gateway for an order the server made, then has the server check the gateway's answer. */
export async function checkout<T>(o: Order, verify: string, title: string, description: string, email: string, method?: string): Promise<T> {
  const Rz = (await loadCheckout()) ? rzp() : undefined;
  if (!Rz) throw new Error("Could not open the payment window. Check your connection and try again.");
  return new Promise<T>((resolve, reject) => {
    const rz = new Rz({ key: o.key_id, order_id: o.order_id, amount: o.amount, currency: o.currency, name: title, description, prefill: { name: o.parent, email, ...(method ? { method } : {}) },
      handler: (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => { schoolFetch<T>(verify, json("POST", resp)).then(resolve, reject); },
      modal: { ondismiss: () => reject(new Error("The payment was not completed.")) } });
    rz.on("payment.failed", () => reject(new Error("The payment failed. You were not charged, or the bank will refund it.")));
    rz.open();
  });
}
