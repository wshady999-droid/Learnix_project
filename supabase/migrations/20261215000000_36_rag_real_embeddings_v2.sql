-- Learnix RAG real embeddings migration (additive; no existing chunks are replaced).
-- Apply only after configuring a real embedding provider and reviewing provider dimensions.

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

ALTER TABLE public.ai_document_chunks
  ADD COLUMN IF NOT EXISTS embedding_v2 extensions.vector(1024);

CREATE INDEX IF NOT EXISTS ai_document_chunks_embedding_v2_hnsw_idx
  ON public.ai_document_chunks
  USING hnsw (embedding_v2 extensions.vector_cosine_ops);

COMMENT ON COLUMN public.ai_document_chunks.embedding_v2 IS
  'Provider-backed real embeddings (currently reserved for Cohere embed-multilingual-v3.0, 1024 dimensions).';

CREATE OR REPLACE FUNCTION public.match_teacher_document_chunks_v2(
  p_query_embedding text default null,
  p_query_text text default '',
  p_course_id uuid default null,
  p_match_count integer default 12
)
RETURNS TABLE (
  chunk_id uuid,
  course_id uuid,
  course_code text,
  course_title text,
  lesson_id uuid,
  source_title text,
  source_type text,
  source_key text,
  chunk_index integer,
  content text,
  metadata jsonb,
  semantic_score double precision,
  lexical_score double precision,
  combined_score double precision
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_vec extensions.vector(1024);
  v_clean_query text := trim(COALESCE(p_query_text, ''));
  v_tsquery tsquery;
  v_limit integer := LEAST(40, GREATEST(1, COALESCE(p_match_count, 12)));
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required for RAG retrieval.';
  END IF;

  IF p_query_embedding IS NOT NULL AND length(trim(p_query_embedding)) > 10 THEN
    v_vec := trim(p_query_embedding)::extensions.vector(1024);
  ELSE
    v_vec := NULL;
  END IF;

  IF length(v_clean_query) > 0 THEN
    BEGIN
      v_tsquery := websearch_to_tsquery('simple', v_clean_query);
    EXCEPTION WHEN OTHERS THEN
      v_tsquery := plainto_tsquery('simple', v_clean_query);
    END;
  ELSE
    v_tsquery := NULL;
  END IF;

  RETURN QUERY
  WITH scoped_chunks AS (
    SELECT
      adc.id AS chunk_id,
      adc.course_id,
      c.code AS course_code,
      c.title AS course_title,
      adc.lesson_id,
      adc.source_title,
      adc.source_type,
      adc.source_key,
      adc.chunk_index,
      adc.content,
      COALESCE(adc.metadata, '{}'::jsonb) AS metadata,
      CASE
        WHEN v_vec IS NOT NULL AND adc.embedding_v2 IS NOT NULL THEN
          GREATEST(0.0, 1.0 - (adc.embedding_v2 OPERATOR(extensions.<=>) v_vec))
        ELSE 0.0
      END AS sem_score,
      CASE
        WHEN v_tsquery IS NOT NULL AND adc.tsv @@ v_tsquery THEN
          LEAST(1.0, ts_rank_cd(adc.tsv, v_tsquery)::double precision)
        WHEN length(v_clean_query) >= 3
          AND position(lower(v_clean_query) IN lower(adc.content)) > 0 THEN 0.35
        ELSE 0.0
      END AS lex_score
    FROM public.ai_document_chunks adc
    JOIN public.courses c ON c.id = adc.course_id
    WHERE c.deleted_at IS NULL
      AND (
        c.teacher_id = v_caller
        OR (SELECT private.is_admin())
        OR (SELECT private.is_enrolled_in_course(adc.course_id))
      )
      AND (p_course_id IS NULL OR adc.course_id = p_course_id)
  )
  SELECT
    sc.chunk_id,
    sc.course_id,
    sc.course_code,
    sc.course_title,
    sc.lesson_id,
    sc.source_title,
    sc.source_type,
    sc.source_key,
    sc.chunk_index,
    sc.content,
    sc.metadata,
    sc.sem_score AS semantic_score,
    sc.lex_score AS lexical_score,
    (sc.sem_score * 0.65 + sc.lex_score * 0.35) AS combined_score
  FROM scoped_chunks sc
  WHERE sc.sem_score > 0.08 OR sc.lex_score > 0.0
  ORDER BY (sc.sem_score * 0.65 + sc.lex_score * 0.35) DESC, sc.chunk_index ASC
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.match_teacher_document_chunks_v2(text, text, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_teacher_document_chunks_v2(text, text, uuid, integer) TO authenticated, service_role;
