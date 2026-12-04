-- Automatic linking becomes on by default for new accounts. Accounts that
-- already exist keep what they get today: anyone without a saved choice is
-- saved as off first, so flipping the default changes nothing for them.
INSERT INTO "user_settings" ("user_id", "auto_link")
SELECT "owner_id", false FROM "workspaces" WHERE "personal"
ON CONFLICT ("user_id") DO NOTHING;--> statement-breakpoint
ALTER TABLE "user_settings" ALTER COLUMN "auto_link" SET DEFAULT true;
