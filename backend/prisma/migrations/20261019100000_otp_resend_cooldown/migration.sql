-- Track the last "resend code" request so resends can be limited to one per minute.
ALTER TABLE "Staff" ADD COLUMN "otpResentAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "otpResentAt" TIMESTAMP(3);
