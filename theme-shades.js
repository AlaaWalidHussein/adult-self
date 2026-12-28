// Keeps every theme to one color. Stylesheets are written with ordinary color values; at build time each
// value becomes a variable (#315fa8 -> var(--c-315fa8)) that every theme defines as a shade of its own hue.
// The shade has the same luminance as the original, so contrast between any two colors never changes.
// Pure grays, white and black stay as they are. New CSS needs nothing special: any color it uses is covered.
// To leave a rule alone, such as the theme swatches in settings, put /* keep-colors */ inside it.

// hue: OKLCH hue of the theme. chroma: how strong its shades are compared with the original color. max: upper limit.
export const THEMES={
  sage:{hue:158,chroma:1,max:.1},
  pink:{hue:354,chroma:1.5,max:.13},
  'sage-green':{hue:146,chroma:1.2,max:.12},
  sunshine:{hue:92,chroma:1.5,max:.12},
  midnight:{hue:252,chroma:1.3,max:.11},
  obsidian:{hue:0,chroma:0,max:0},
  minimal:{hue:250,chroma:.4,max:.03}
};
const FALLBACK='sage';

const toLinear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const toGamma=c=>c<=.0031308?c*12.92:1.055*c**(1/2.4)-.055;
const luminance=([r,g,b])=>.2126*r+.7152*g+.0722*b;
const oklab=([r,g,b])=>{const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]};
const fromOklch=(L,C,h)=>{const a=C*Math.cos(h*Math.PI/180),b=C*Math.sin(h*Math.PI/180),l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]};
const inGamut=rgb=>rgb.every(c=>c>=-.0005&&c<=1.0005);

const atLuminance=(Y,C,h)=>{let lo=0,hi=1.2;for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(luminance(fromOklch(mid,C,h))<Y)lo=mid;else hi=mid}return fromOklch((lo+hi)/2,C,h)};
export const chromaOf=rgb=>{const [,a,b]=oklab(rgb.map(c=>toLinear(c/255)));return Math.hypot(a,b)};
export function shade(rgb,{hue,chroma,max}){
  const linear=rgb.map(c=>toLinear(c/255)),Y=luminance(linear);let C=Math.min(chromaOf(rgb)*chroma,max),out=atLuminance(Y,C,hue);
  if(!inGamut(out)){let lo=0,hi=C;for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(inGamut(atLuminance(Y,mid,hue)))lo=mid;else hi=mid}out=atLuminance(Y,lo,hue)}
  return out.map(c=>Math.round(toGamma(Math.min(1,Math.max(0,c)))*255));
}

const hex2=n=>n.toString(16).padStart(2,'0');
const COLOR=/#[0-9a-f]{3,8}\b|rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)/gi;
function parse(text,m){
  if(text[0]==='#'){let h=text.slice(1);if(h.length<5)h=[...h].map(c=>c+c).join('');if(h.length!==6&&h.length!==8)return null;return {rgb:[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)),alpha:h.slice(6)}}
  const alpha=m[4]===undefined?'':hex2(Math.round(Math.min(1,m[5]?m[4]/100:+m[4])*255));return {rgb:[+m[1],+m[2],+m[3]],alpha};
}
// The one theme a rule belongs to, or null when it serves several.
function themeOf(rule){
  if(rule?.type!=='rule')return null;
  const names=rule.selectors.map(s=>{const set=new Set([...s.replace(/:not\([^)]*\)/g,'').matchAll(/data-theme="([a-z-]+)"/g)].map(m=>m[1].replace(/-dark$/,'')));return set.size===1?[...set][0]:null});
  return names[0]&&THEMES[names[0]]&&names.every(n=>n===names[0])?names[0]:null;
}

export const oneColorPerTheme={
  postcssPlugin:'one-color-per-theme',
  OnceExit(root,{Rule,Declaration}){
    const used=new Map();
    root.walkDecls(decl=>{
      if(decl.parent.nodes?.some(n=>n.type==='comment'&&n.text==='keep-colors'))return;
      const own=themeOf(decl.parent);
      decl.value=decl.value.split(/(url\([^)]*\))/).map(part=>part.startsWith('url(')?part:part.replace(COLOR,(text,...m)=>{
        const c=parse(text,[text,...m]);if(!c||chromaOf(c.rgb)<.002)return text;
        if(own){const t=THEMES[own];return '#'+shade(c.rgb,{...t,chroma:t.max?1:0,max:t.max&&Math.max(t.max,.15)}).map(hex2).join('')+c.alpha}
        const key=c.rgb.map(hex2).join('')+c.alpha;used.set(key,c);return `var(--c-${key})`;
      })).join('');
    });
    if(!used.size)return;
    for(const [name,theme] of Object.entries(THEMES)){
      const rule=new Rule({selector:name===FALLBACK?':root':`:root[data-theme="${name}"]`});
      for(const [key,c] of used)rule.append(new Declaration({prop:`--c-${key}`,value:'#'+shade(c.rgb,theme).map(hex2).join('')+c.alpha}));
      root.append(rule);
    }
  }
};
