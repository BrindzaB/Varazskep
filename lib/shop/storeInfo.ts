// The shop's physical address and opening hours, shown on the Kapcsolat page and the home
// page's "Látogass el hozzánk" strip, and used as the personal-pickup location.

export const STORE_NAME = "Varázs-kép Kft.";
export const STORE_ADDRESS = "2400 Dunaújváros, Dózsa György út 4/c";
export const STORE_ADDRESS_NOTE = "Tojásház Alagsor";
// STORE_ADDRESS in the order-address shape — stored as the shipping address of
// PERSONAL_PICKUP orders. Keep in step with STORE_ADDRESS.
export const STORE_ORDER_ADDRESS = {
  address: "Dózsa György út 4/c",
  city: "Dunaújváros",
  postalCode: "2400",
  country: "HU",
};
export const STORE_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(STORE_ADDRESS)}`;

export const STORE_HOURS = [
  { days: "Hétfő – Csütörtök", time: "8:00–12:00, 13:00–18:00" },
  { days: "Péntek – Vasárnap", time: "Zárva" },
];

// STORE_HOURS as plain text lines, e.g. "Hétfő – Csütörtök: 8:00–12:00, 13:00–18:00" —
// for emails and the order page's personal-pickup details.
export const STORE_HOURS_LINES = STORE_HOURS.map((h) => `${h.days}: ${h.time}`);
