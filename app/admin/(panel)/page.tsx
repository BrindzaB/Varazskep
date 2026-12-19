import { redirect } from "next/navigation";

// /admin has no page of its own yet; land on the daily work. An overview
// dashboard can replace this redirect later.
export default function AdminIndexPage() {
  redirect("/admin/orders");
}
