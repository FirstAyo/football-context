ALTER TABLE "staff_invitation" ADD COLUMN "revoked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "staff_role" ADD COLUMN "description" text DEFAULT '' NOT NULL;
--> statement-breakpoint
UPDATE staff_role SET description = CASE id
WHEN 'owner' THEN 'Platform stewardship and full administrative authority.'
WHEN 'administrator' THEN 'Team administration and workspace operations, excluding ownership.'
WHEN 'editor-in-chief' THEN 'Editorial direction, review, publication and search presentation.'
WHEN 'editor' THEN 'Draft preparation and editorial review across the team.'
WHEN 'writer' THEN 'Original drafts and ownership of assigned writing.'
WHEN 'seo-specialist' THEN 'Search presentation and editorial metadata.'
WHEN 'moderator' THEN 'Community and content moderation responsibilities.'
WHEN 'analyst' THEN 'Original analysis and assigned draft preparation.'
ELSE description END WHERE system;
