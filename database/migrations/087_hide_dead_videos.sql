-- Two supplementary videos no longer exist on YouTube (checked 2026-12-29 with the YouTube API).
-- Hidden like the paid books in 081: rows and lesson links stay. To restore, set 'verified' again.
update public.resources set verification_status = 'unavailable'
where youtube_video_id in ('bBjajhsJZzw','EDmzcoGfpT4') and verification_status = 'verified';
