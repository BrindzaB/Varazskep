// Sentinel value written to string PII fields after GDPR erasure (see eraseOrderPii in
// lib/services/order.ts). Kept in its own DB-free module so pure code can recognise
// erased orders without importing Prisma.
export const PII_ERASED_SENTINEL = "[törölve]";
