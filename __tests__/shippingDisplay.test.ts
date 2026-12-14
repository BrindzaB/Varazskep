import { describe, it, expect } from "vitest";
import { describeShipping, formatShippingCost } from "@/lib/shipping/display";
import { STORE_ADDRESS } from "@/lib/shop/storeInfo";
import { formatHuf } from "@/lib/utils/format";

const base = {
  shippingCourier: null,
  pickupPointName: null,
  pickupPointAddress: null,
  shippingMethod: "MPL_HOME_DELIVERY" as const,
};

describe("describeShipping", () => {
  it("describes a personal pickup with the shop as the location", () => {
    const d = describeShipping({ ...base, deliveryType: "PERSONAL_PICKUP" });
    expect(d.methodLabel).toBe("Személyes átvétel");
    expect(d.isPersonalPickup).toBe(true);
    expect(d.isDeliveryPoint).toBe(false);
    expect(d.pointAddress).toBe(STORE_ADDRESS);
  });

  it("leaves courier orders unchanged", () => {
    const home = describeShipping({
      ...base,
      shippingCourier: "gls",
      deliveryType: "HOME_DELIVERY",
    });
    expect(home).toMatchObject({
      methodLabel: "GLS házhozszállítás",
      isDeliveryPoint: false,
      isPersonalPickup: false,
    });

    const point = describeShipping({
      ...base,
      shippingCourier: "foxpost",
      deliveryType: "DELIVERY_POINT",
      pickupPointName: "Foxpost automata",
      pickupPointAddress: "1011 Budapest, Fő utca 1",
    });
    expect(point).toMatchObject({
      methodLabel: "Foxpost átvételi pont",
      isDeliveryPoint: true,
      isPersonalPickup: false,
      pointName: "Foxpost automata",
    });
  });
});

describe("formatShippingCost", () => {
  it("shows a free shipping as Ingyenes", () => {
    expect(formatShippingCost(0)).toBe("Ingyenes");
  });

  it("formats a paid shipping as HUF", () => {
    expect(formatShippingCost(1490)).toBe(formatHuf(1490));
  });
});
