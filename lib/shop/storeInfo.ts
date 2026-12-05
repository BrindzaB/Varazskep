// The shop's physical address and opening hours, shown on the Kapcsolat page and the home
// page's "Látogass el hozzánk" strip.

export const STORE_NAME = "Varázs-kép Kft.";
export const STORE_ADDRESS = "2400 Dunaújváros, Dózsa György út 4/c";
export const STORE_ADDRESS_NOTE = "Tojásház Alagsor";
export const STORE_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(STORE_ADDRESS)}`;

export const STORE_HOURS = [
  { days: "Hétfő – Csütörtök", time: "8:00–12:00, 13:00–18:00" },
  { days: "Péntek – Vasárnap", time: "Zárva" },
];
