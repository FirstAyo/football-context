-- An unverified or unenrolled replacement cannot prevent owner lockout.
-- Refine the existing function without changing any staff data or prior migration.
CREATE OR REPLACE FUNCTION staff_protect_final_owner() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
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
    AND NOT EXISTS(SELECT 1 FROM public.staff_user_role ur JOIN public.staff_user u ON u.id=ur.user_id WHERE ur.user_id<>target AND ur.role_id='owner' AND NOT u.suspended AND u.email_verified AND u.two_factor_enabled) THEN
    RAISE EXCEPTION 'A verified MFA-enabled active owner must remain' USING ERRCODE='23514';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
