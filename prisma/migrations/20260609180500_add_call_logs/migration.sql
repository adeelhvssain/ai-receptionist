-- CreateTable
CREATE TABLE "CallLog" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "twilioCallSid" TEXT NOT NULL,
    "accountSid" TEXT,
    "fromNumber" TEXT,
    "toNumber" TEXT,
    "callStatus" TEXT NOT NULL,
    "direction" TEXT,
    "callbackSource" TEXT,
    "sequenceNumber" INTEGER,
    "callDurationSeconds" INTEGER,
    "durationMinutes" INTEGER,
    "rawPayload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CallLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CallLog_twilioCallSid_key" ON "CallLog"("twilioCallSid");

-- CreateIndex
CREATE INDEX "CallLog_businessId_idx" ON "CallLog"("businessId");

-- CreateIndex
CREATE INDEX "CallLog_callStatus_idx" ON "CallLog"("callStatus");

-- CreateIndex
CREATE INDEX "CallLog_fromNumber_idx" ON "CallLog"("fromNumber");

-- CreateIndex
CREATE INDEX "CallLog_toNumber_idx" ON "CallLog"("toNumber");

-- AddForeignKey
ALTER TABLE "CallLog" ADD CONSTRAINT "CallLog_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
