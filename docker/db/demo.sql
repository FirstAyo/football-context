DO $$ BEGIN
 IF current_database() <> 'reader_demo' THEN RAISE EXCEPTION 'Wrong database'; END IF;
END $$;
COMMENT ON DATABASE reader_demo IS 'local reader demonstration only';
