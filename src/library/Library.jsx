import React, { useEffect, useMemo, useState } from 'react';
import { Compass } from 'lucide-react';
import '../curriculum/curriculum.css';
import { forgetScroll, writePlace } from '../keepPlace.js';
import { w } from '../wording.js';
import { BookBadge, BookLink } from './BookBadge.jsx';

const tr = (v, l) => (v && typeof v === 'object' ? v[l] || v.ar || v.en || '' : v || '');

// A note without its applied step, which shows inside the lesson.
const aboutText = note => note.replace(/\s*المخرج:[\s\S]*$/, '');

// Every published book, grouped by the pillar of the lesson it belongs to.
export default function LibraryPage({ sb, lang, onGo, PageHead }) {
  const ar = lang === 'ar';
  const about = b => aboutText(tr(b.places[0].lesson_notes, lang));
  const [books, setBooks] = useState(sb ? null : []);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!sb) return undefined;
    let live = true;
    sb.from('resources')
      .select('id,title,author,direct_url,access_type,content_format,lesson_resources(display_order,lesson_notes,lessons(id,code,title,modules(id,title,pillars(code,title))))')
      .eq('resource_type', 'book').eq('verification_status', 'verified')
      .then(({ data, error }) => { if (live) { setFailed(!!error); setBooks(data || []); } });
    return () => { live = false; };
  }, [sb]);

  const groups = useMemo(() => {
    const byPillar = {};
    (books || []).forEach(b => {
      const places = (b.lesson_resources || []).filter(x => x.lessons?.modules?.pillars).sort((x, y) => x.lessons.code.localeCompare(y.lessons.code) || x.display_order - y.display_order);
      if (!places.length) return;
      const pillar = places[0].lessons.modules.pillars;
      (byPillar[pillar.code] = byPillar[pillar.code] || { pillar, list: [] }).list.push({ ...b, places });
    });
    const at = b => [b.places[0].lessons.code, b.places[0].display_order];
    return Object.values(byPillar).sort((a, b) => a.pillar.code.localeCompare(b.pillar.code))
      .map(g => ({ ...g, list: g.list.sort((a, b) => at(a)[0].localeCompare(at(b)[0]) || at(a)[1] - at(b)[1]) }));
  }, [books]);

  const openLesson = (lesson, bookId) => {
    writePlace('roadmap.query', '');
    writePlace('roadmap.lesson', lesson.id);
    writePlace('roadmap.module', lesson.modules.id);
    writePlace('roadmap.focusResource', bookId);
    forgetScroll('roadmap/' + lesson.id);
    onGo('roadmap');
  };

  return (
    <div className="content">
      <PageHead kicker={ar ? 'كتب المسار' : 'BOOKS ON THE PATH'} title={ar ? 'المكتبة' : 'Library'} desc={ar ? w('كل الكتب اللي في الدروس، في مكان واحد. اختياري كله: خدي اللي يناسبك.', 'كل الكتب اللي في الدروس، في مكان واحد. اختياري كله: خد اللي يناسبك.') : 'Every book used in the lessons, in one place. All optional: take what suits you.'} />
      {books === null && <div className="loading">{ar ? 'بنجهّز المكتبة…' : 'Preparing the library…'}</div>}
      {books && !groups.length && <div className="empty-inline">{failed ? (ar ? 'المكتبة ماتحمّلتش. جرّب تحدّث الصفحة.' : 'The library did not load. Try refreshing the page.') : (ar ? 'مفيش كتب منشورة لسه.' : 'No books published yet.')}</div>}
      {groups.map(g => (
        <section className="library-group" key={g.pillar.code}>
          <h2>{tr(g.pillar.title, lang)}</h2>
          <div className="resource-grid">
            {g.list.map(b => (
              <article className="panel resource-card library-card" key={b.id}>
                <div className="lesson-video-tags"><BookBadge access={b.access_type} lang={lang} />{tr(b.content_format, lang) && <span dir="auto">{tr(b.content_format, lang)}</span>}</div>
                <h3 dir="auto">{tr(b.title, lang)}</h3>
                {b.author && <small className="lesson-video-author" dir="auto">{b.author}</small>}
                {about(b) && <p dir="auto" style={{ whiteSpace: 'pre-line' }}>{about(b)}</p>}
                {b.places.map(({ lessons: l }) => (
                  <button type="button" className="resource-place" key={l.id} onClick={() => openLesson(l, b.id)}>
                    <Compass size={16} /><span><b>{ar ? 'افتحه في درسه' : 'Open in its lesson'}</b><small>{[tr(l.modules.title, lang), tr(l.title, lang)].join(' › ')}</small></span>
                  </button>
                ))}
                <BookLink book={b} lang={lang} className="secondary-btn lesson-video-link" />
              </article>
            ))}
          </div>
        </section>
      ))}
      {groups.length > 0 && <p className="tasks-footnote">{ar ? 'الكتب ملك أصحابها وتُعرض بروابطها فقط.' : 'Books belong to their owners and are shown by link only.'}</p>}
    </div>
  );
}
