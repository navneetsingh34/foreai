-- Lets a customer switch off "a property you saved has sold" emails. Everyone starts with them on.
ALTER TABLE "User" ADD COLUMN "emailAlerts" BOOLEAN NOT NULL DEFAULT true;
