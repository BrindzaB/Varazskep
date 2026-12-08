-- CreateTable
CREATE TABLE "MalfiniProduct" (
    "code" TEXT NOT NULL,
    "categoryCode" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "card" JSONB NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MalfiniProduct_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "MalfiniSku" (
    "productSizeCode" TEXT NOT NULL,
    "productCode" TEXT NOT NULL,
    "costPrice" DOUBLE PRECISION,
    "costCurrency" TEXT,
    "stockQty" INTEGER,
    "syncedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MalfiniSku_pkey" PRIMARY KEY ("productSizeCode")
);

-- CreateTable
CREATE TABLE "MalfiniSyncRun" (
    "id" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "ok" BOOLEAN,
    "products" INTEGER,
    "skus" INTEGER,
    "message" TEXT,

    CONSTRAINT "MalfiniSyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimitWindow" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimitWindow_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "MalfiniProduct_categoryCode_idx" ON "MalfiniProduct"("categoryCode");

-- CreateIndex
CREATE INDEX "MalfiniSku_productCode_idx" ON "MalfiniSku"("productCode");

-- CreateIndex
CREATE INDEX "MalfiniSyncRun_startedAt_idx" ON "MalfiniSyncRun"("startedAt");

