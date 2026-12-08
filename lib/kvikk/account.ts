// Cached access to GET /account-details + derived accessors (active couriers, sender id).
// Server-side only. account-details is small (well under the 2 MB data-cache limit) and
// changes rarely (pricing is monthly), so Next's data cache keeps it for an hour, shared
// across serverless instances. A failed call is not cached: the next caller retries.

import { unstable_cache } from "next/cache";
import { getAccountDetails } from "./client";
import type { AccountDetailsData, KvikkCourier } from "./types";

// Returns the account details, served from cache when fresh. Throws (via getAccountDetails)
// if the API call fails and nothing is cached — callers must handle it, never guess prices.
export const getCachedAccountDetails: () => Promise<AccountDetailsData> = unstable_cache(
  () => getAccountDetails(),
  ["kvikk:account-details"],
  { revalidate: 60 * 60 }
);

// Slugs of couriers that are active in the account (only these may create shipments).
export async function getActiveCourierSlugs(): Promise<KvikkCourier[]> {
  const { couriers } = await getCachedAccountDetails();
  return couriers.filter((c) => c.status === "active").map((c) => c.slug);
}

// The account's sender id, used as `senderID` on POST /shipment.
// Throws if the account has no configured sender.
export async function getSenderId(): Promise<string> {
  const { senders } = await getCachedAccountDetails();
  const sender = senders[0];
  if (!sender) {
    throw new Error(
      "Kvikk account has no configured sender (senders[] is empty)."
    );
  }
  return sender._id;
}
