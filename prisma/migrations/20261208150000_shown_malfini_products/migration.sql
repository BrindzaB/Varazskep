-- CreateTable
CREATE TABLE "ShownMalfiniProduct" (
    "productCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShownMalfiniProduct_pkey" PRIMARY KEY ("productCode")
);


-- Keep the products the admin already picked for the designer and the popular row on the
-- shop; everything else starts hidden and is switched on in Admin → Malfini katalógus.
INSERT INTO "ShownMalfiniProduct" ("productCode")
SELECT "productCode" FROM "FeaturedMalfiniProduct"
UNION
SELECT substring("key" FROM 9) FROM "PopularProduct" WHERE "key" LIKE 'malfini:%'
ON CONFLICT DO NOTHING;
