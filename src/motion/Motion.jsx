import React, { useState } from 'react';
import { Wind } from 'lucide-react';
import { BUD, flyBuds, motionOn, setMotionOn } from './motion.js';
import './motion.css';

// Faint buds floating slowly behind the page. Not on worship or focus pages, which stay quiet.
export function FloatingBuds({ page }) {
  if (page === 'quran' || page === 'focus') return null;
  return <div className="float-buds" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <span key={i}><svg viewBox="0 0 100 100"><path d={BUD} /></svg></span>)}</div>;
}

export function MotionSetting({ ar }) {
  const [on, setOn] = useState(motionOn);
  const change = v => { setMotionOn(v); setOn(v); };
  return <section className="panel settings-card"><span className="stat-icon green"><Wind /></span><h3>{ar ? 'الحركة' : 'Motion'}</h3><p>{ar ? 'أجزاء الصفحة بتدخل من فوق وتحت واليمين والشمال، وبراعم بتعوم في الخلفية وبتطير لما مهمة أو درس يخلص. صفحات العبادة حركتها هادية.' : 'Parts of the page fly in from every side, and buds float in the background and fly up when you finish a task or lesson. Worship pages stay calm.'}</p><div className="sound-actions"><button className="secondary-btn" onClick={() => change(!on)}>{on ? (ar ? 'إيقاف الحركة' : 'Turn motion off') : (ar ? 'تشغيل الحركة' : 'Turn motion on')}</button>{on && <button className="ghost-btn" onClick={flyBuds}>{ar ? 'تجربة الحركة' : 'Try it'}</button>}</div></section>;
}
