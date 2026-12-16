-- Staff identity policy: data seeds are idempotent; no domain/editorial tables.
INSERT INTO staff_permission (id, description) VALUES
('studio.access','Enter the editorial studio'),('staff.invite','Invite staff'),('staff.roles','Assign staff roles'),
('staff.suspend','Suspend staff'),('staff.revoke','Revoke staff sessions'),('roles.manage','Manage custom roles'),
('owners.manage','Manage owners'),('audit.read','Read audit history'),('articles.create','Create drafts'),
('articles.edit-own','Edit own drafts'),('articles.edit-any','Edit editorial drafts'),('articles.review','Review drafts'),
('articles.publish','Publish approved work'),('seo.edit','Edit SEO metadata'),('moderation.manage','Moderate content'),('analysis.create','Create analysis')
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO staff_role (id,name,system,privileged) VALUES
('owner','Owner',true,true),('administrator','Administrator',true,true),('editor-in-chief','Editor-in-Chief',true,true),
('editor','Editor',true,true),('writer','Writer',true,true),('seo-specialist','SEO Specialist',true,true),
('moderator','Moderator',true,true),('analyst','Analyst',true,true) ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO staff_role_permission (role_id,permission_id) SELECT 'owner',id FROM staff_permission ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO staff_role_permission (role_id,permission_id) SELECT 'administrator',id FROM staff_permission WHERE id <> 'owners.manage' ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO staff_role_permission (role_id,permission_id)
SELECT r,p FROM (VALUES
('editor-in-chief','studio.access'),('editor-in-chief','articles.create'),('editor-in-chief','articles.edit-own'),('editor-in-chief','articles.edit-any'),('editor-in-chief','articles.review'),('editor-in-chief','articles.publish'),('editor-in-chief','seo.edit'),
('editor','studio.access'),('editor','articles.create'),('editor','articles.edit-own'),('editor','articles.edit-any'),('editor','articles.review'),
('writer','studio.access'),('writer','articles.create'),('writer','articles.edit-own'),
('seo-specialist','studio.access'),('seo-specialist','seo.edit'),('moderator','studio.access'),('moderator','moderation.manage'),
('analyst','studio.access'),('analyst','articles.create'),('analyst','articles.edit-own'),('analyst','analysis.create')) AS grants(r,p)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
CREATE FUNCTION staff_protect_system_role() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE owned boolean;
BEGIN
  SELECT current_user = tableowner INTO owned FROM pg_tables WHERE schemaname='public' AND tablename='staff_role';
  IF owned THEN IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END IF;
  IF TG_TABLE_NAME='staff_role' THEN
    IF (TG_OP <> 'INSERT' AND OLD.system) OR (TG_OP <> 'DELETE' AND NEW.system) THEN
      RAISE EXCEPTION 'Protected system role' USING ERRCODE='42501';
    END IF;
  ELSE
    IF EXISTS (SELECT 1 FROM public.staff_role WHERE (id=CASE WHEN TG_OP='INSERT' THEN NULL ELSE OLD.role_id END OR id=CASE WHEN TG_OP='DELETE' THEN NULL ELSE NEW.role_id END) AND system) THEN
      RAISE EXCEPTION 'Protected system permissions' USING ERRCODE='42501';
    END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
--> statement-breakpoint
CREATE TRIGGER staff_role_protected BEFORE INSERT OR UPDATE OR DELETE ON staff_role FOR EACH ROW EXECUTE FUNCTION staff_protect_system_role();
--> statement-breakpoint
CREATE TRIGGER staff_role_permission_protected BEFORE INSERT OR UPDATE OR DELETE ON staff_role_permission FOR EACH ROW EXECUTE FUNCTION staff_protect_system_role();
--> statement-breakpoint
CREATE FUNCTION staff_protect_final_owner() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE target text; removing boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(740202);
  IF TG_TABLE_NAME='staff_user_role' THEN
    target := OLD.user_id;
    removing := OLD.role_id='owner' AND (TG_OP='DELETE' OR NEW.role_id<>'owner' OR NEW.user_id<>OLD.user_id);
  ELSE
    target := OLD.id;
    removing := NOT OLD.suspended AND NEW.suspended;
  END IF;
  IF removing AND EXISTS(SELECT 1 FROM public.staff_user_role ur JOIN public.staff_user u ON u.id=ur.user_id WHERE ur.user_id=target AND ur.role_id='owner' AND NOT u.suspended)
    AND NOT EXISTS(SELECT 1 FROM public.staff_user_role ur JOIN public.staff_user u ON u.id=ur.user_id WHERE ur.user_id<>target AND ur.role_id='owner' AND NOT u.suspended) THEN
    RAISE EXCEPTION 'Final active owner must remain' USING ERRCODE='23514';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
--> statement-breakpoint
CREATE TRIGGER staff_final_owner_role BEFORE UPDATE OR DELETE ON staff_user_role FOR EACH ROW EXECUTE FUNCTION staff_protect_final_owner();
--> statement-breakpoint
CREATE TRIGGER staff_final_owner_status BEFORE UPDATE OF suspended ON staff_user FOR EACH ROW EXECUTE FUNCTION staff_protect_final_owner();
--> statement-breakpoint
ALTER TABLE staff_setup ADD CONSTRAINT staff_setup_singleton CHECK (id=1);
