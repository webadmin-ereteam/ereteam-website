-- Public marketing content only. No changes to Spark or Presales records.
CREATE TABLE "WebsiteArticle" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "publishedAt" TIMESTAMPTZ,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WebsiteArticle_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WebsiteArticle_slug_key" ON "WebsiteArticle"("slug");
