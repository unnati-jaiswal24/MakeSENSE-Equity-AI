-- Keep all previously issued refresh-token hashes so reused tokens can revoke
-- their session after rotation. Existing active hashes become the first token row.
CREATE TABLE "SessionRefreshToken" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "SessionRefreshToken_pkey" PRIMARY KEY ("id")
);

INSERT INTO "SessionRefreshToken" ("id", "sessionId", "tokenHash", "createdAt", "expiresAt")
SELECT md5("Session"."id" || clock_timestamp()::text), "Session"."id",
       "Session"."refreshTokenHash", "Session"."createdAt", "Session"."expiresAt"
FROM "Session";

DROP INDEX "Session_refreshTokenHash_key";
ALTER TABLE "Session" DROP COLUMN "refreshTokenHash";
ALTER TABLE "SessionRefreshToken"
    ADD CONSTRAINT "SessionRefreshToken_sessionId_fkey"
    FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "SessionRefreshToken_tokenHash_key" ON "SessionRefreshToken"("tokenHash");
CREATE INDEX "SessionRefreshToken_sessionId_createdAt_idx" ON "SessionRefreshToken"("sessionId", "createdAt");

ALTER TABLE "User" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Report" ADD COLUMN "savedAt" TIMESTAMP(3);
