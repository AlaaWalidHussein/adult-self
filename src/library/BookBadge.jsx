import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { w } from '../wording.js';

const ACCESS = { free: ['مجاني', 'Free'], partially_free: ['جزء منه مجاني', 'Partly free'], paid: ['مدفوع', 'Paid'] };

// "Book · free / paid" label, shared by the lesson card and the library page.
export function BookBadge({ access, lang }) {
  const ar = lang === 'ar', label = ACCESS[access]?.[ar ? 0 : 1];
  return <span className={'book-badge book-' + access}><BookOpen size={13} />{ar ? 'كتاب' : 'Book'}{label ? ` · ${label}` : ''}</span>;
}

export function BookLink({ book, lang, className }) {
  const ar = lang === 'ar';
  if (!book.direct_url) return null;
  const label = book.access_type === 'free' ? (ar ? w('اقرئي الكتاب', 'اقرأ الكتاب') : 'Read the book') : (ar ? 'صفحة الكتاب' : 'Book page');
  return <a className={className} href={book.direct_url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />{label}</a>;
}
