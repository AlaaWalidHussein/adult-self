-- The gratitude prompt spoke in the feminine to everyone; this wording fits every reader.
update public.journal_prompts
set prompt_text = jsonb_set(prompt_text, '{ar}', to_jsonb('إيه حاجة صغيرة حسيت بالامتنان لوجودها النهارده؟'::text))
where prompt_text->>'ar' = 'إيه حاجة صغيرة أنا ممتنة لوجودها النهارده؟';
