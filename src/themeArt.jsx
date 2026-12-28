// Pieces that would otherwise bring their own colors (the logo, emojis), drawn so they take the active theme's color.
import React from 'react';
import {Angry,Annoyed,Frown,Heart,HeartHandshake,Laugh,Meh,Smile,TriangleAlert} from 'lucide-react';

// Same shapes as public/favicon.svg. The browser tab and app icons keep the brand colors.
export function BrandMark(){return <svg className="brand-mark" viewBox="0 0 100 100" width="42" height="42" aria-hidden="true"><rect className="brand-mark-tile" width="100" height="100" rx="24"/><g transform="translate(14 14) scale(0.72)"><path className="brand-mark-outer" fillRule="evenodd" d="M50 5C68.5 23 87 39.2 87 62.6C87 84.2 70.35 95 50 95C29.65 95 13 84.2 13 62.6C13 39.2 31.5 23 50 5ZM50 22.6C64.06 36.28 78.12 48.59 78.12 66.38C78.12 82.79 65.47 91 50 91C34.53 91 21.88 82.79 21.88 66.38C21.88 48.59 35.94 36.28 50 22.6Z"/><path className="brand-mark-inner" fillRule="evenodd" d="M50 22.6C64.06 36.28 78.12 48.59 78.12 66.38C78.12 82.79 65.47 91 50 91C34.53 91 21.88 82.79 21.88 66.38C21.88 48.59 35.94 36.28 50 22.6ZM50 40.2C59.62 49.56 69.24 57.98 69.24 70.15C69.24 81.38 60.58 87 50 87C39.42 87 30.76 81.38 30.76 70.15C30.76 57.98 40.38 49.56 50 40.2Z"/><path className="brand-mark-star" d="M50 59Q52.2 67.8 61 70Q52.2 72.2 50 81Q47.8 72.2 39 70Q47.8 67.8 50 59Z"/></g></svg>}

const FACES={laugh:Laugh,smile:Smile,meh:Meh,annoyed:Annoyed,frown:Frown,angry:Angry};
export function MoodFace({face}){const Icon=FACES[face];return <span className="mood-face"><Icon size={20} aria-hidden="true"/></span>}

const ICONS={'🤍':Heart,'🙂':Smile,'🤝':HeartHandshake,'⚠':TriangleAlert};
// Shows the emojis our own texts use as line icons in the text's color.
export function withIcons(text){
  if(typeof text!=='string')return text;
  const parts=text.split(/(🤍|🙂|🤝|⚠)\uFE0F?/u);
  return parts.length===1?text:parts.map((part,i)=>{const Icon=ICONS[part];return Icon?<Icon key={i} className="text-icon" aria-hidden="true"/>:part});
}
