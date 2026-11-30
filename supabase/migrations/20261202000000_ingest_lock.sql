-- When an ingest run started. A run that crashed leaves "processing" behind; this lets the next run
-- tell a live job from a dead one instead of refusing to touch the document forever.
alter table public.documents add column processing_since timestamptz;
-- Written only by the ingest job (service role). Readers have no update grant on it.
