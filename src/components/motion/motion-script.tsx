/**
 * Site-wide scroll motion, as two tiny inline scripts rather than a React
 * component: it starts before hydration (so nothing flashes in and then
 * hides) and costs nothing per page.
 *
 * It never adds attributes or classes to React-rendered elements (React would
 * report a hydration mismatch). Instead:
 * - <MotionHead/> sets html[data-motion] (the <html> tag suppresses hydration
 *   warnings), unless the visitor prefers reduced motion. Only under that flag
 *   does the inline <style> hide reveal targets, so with no JS, or with
 *   reduced motion, everything is simply visible. A failsafe clears the flag
 *   if the body script never runs.
 * - <MotionBody/> observes every target. When one scrolls into view it is
 *   animated in with the Web Animations API (fill: both, so the end state
 *   holds). Targets entering together are staggered. A MutationObserver picks
 *   up content from client navigations and re-renders.
 *
 * Targets: band typography and photos automatically, plus anything with
 * data-reveal="up|rise|fade|scale" and the children of [data-reveal-children].
 * On desktop, headlines and intros replay when scrolled back down to (see
 * REVEAL_REPLAY); the rest animates once. On phones everything animates once,
 * with shorter, compositor-only motion. Anything inside a reveal host animates with its
 * host, not on its own. Opt a subtree out with [data-reveal-off].
 * Styles that go with this (the headline em sheen, page cross-fades) live in
 * src/styles/motion.css.
 */

const AUTO = [
  ".band .kicker",
  ".band .display",
  ".band .lead",
  ".band .section-intro-aside",
  ".band img",
  "[data-reveal]",
  "[data-reveal-children] > *",
].join(",");
const SKIP = '[data-reveal-off],[role="dialog"],.slot-section';
const HOST = "[data-reveal],[data-reveal-children] > *";

/** Exactly the elements that start hidden and get revealed. */
export const REVEAL_TARGET = `:is(${AUTO}):not(:is(${SKIP}) *):not(:is(${HOST}) *)`;

/**
 * Targets that replay (desktop only): section headlines and intros hide again
 * when the visitor scrolls back up past them. Everything else (photos, lists, cards)
 * animates once and stays.
 */
const REVEAL_REPLAY =
  ".band .kicker,.band .display,.band .lead,.band .section-intro-aside,[data-reveal-replay]";

const HEAD = `(function(){try{
var r=document.documentElement;
if(!('IntersectionObserver' in window)||!Element.prototype.animate)return;
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
r.setAttribute('data-motion','');
setTimeout(function(){if(!window.__nbgMotion)r.removeAttribute('data-motion');},3000);
}catch(e){}})();`;

const STYLE = `html[data-motion] ${REVEAL_TARGET}{opacity:0}`;

const BODY = `(function(){try{
var r=document.documentElement;
if(!r.hasAttribute('data-motion'))return;
window.__nbgMotion=true;
var T=${JSON.stringify(REVEAL_TARGET)};
var REPLAY=${JSON.stringify(REVEAL_REPLAY)};
var EASE='cubic-bezier(.16,1,.3,1)';
var phone=matchMedia('(max-width: 767px)');
var seen=new WeakSet(),anims=new WeakMap();
function kind(el){
  var k=el.getAttribute('data-reveal');
  if(k)return k;
  if(el.classList.contains('display'))return 'rise';
  return 'up';
}
/* Phones get short, compositor-only motion (opacity + translate): no
   clip-path, which repaints every frame and stutters while scrolling on iOS. */
function play(el,delay){
  var p=phone.matches,k=kind(el),f,d,list=[];
  if(k==='rise'){
    if(p){f=[{opacity:0,translate:'0 .4em'},{opacity:1,translate:'0 0'}];d=650;}
    else{f=[{opacity:0,translate:'0 .55em',clipPath:'inset(0 -12% 100% -12%)'},{opacity:1,translate:'0 0',clipPath:'inset(-30% -12% -40% -12%)'}];d=1150;}
    var em=el.querySelectorAll('em');
    for(var i=0;i<em.length;i++)list.push(em[i].animate([{backgroundPosition:'100% 0'},{backgroundPosition:'0% 0'}],{duration:p?1100:1700,delay:delay+(p?250:500),easing:'cubic-bezier(.45,0,.2,1)',fill:'both'}));
  }else if(k==='fade'){
    f=[{opacity:0},{opacity:1}];d=p?450:900;
  }else if(k==='scale'){
    f=[{opacity:0,scale:'.96'},{opacity:1,scale:'1'}];d=p?500:850;
  }else{
    f=[{opacity:0,translate:p?'0 14px':'0 30px'},{opacity:1,translate:'0 0'}];d=p?500:950;
  }
  list.push(el.animate(f,{duration:d,delay:delay,easing:EASE,fill:'both'}));
  anims.set(el,list);
}
function reset(el){
  var list=anims.get(el);if(!list)return;
  for(var i=0;i<list.length;i++)list[i].cancel();
  anims.delete(el);
}
function onHits(entries,obs){
  var hits=[];
  for(var i=0;i<entries.length;i++){var e=entries[i];if(e.isIntersecting&&!anims.has(e.target))hits.push(e);}
  hits.sort(function(a,b){var d=a.boundingClientRect.top-b.boundingClientRect.top;return Math.abs(d)>8?d:a.boundingClientRect.left-b.boundingClientRect.left;});
  /* Stagger a beat apart, but keep the whole group within ~420 ms (phones ~200). */
  var p=phone.matches,step=p?40:80,n=Math.min(hits.length,9);
  if(n>1)step=Math.min(step,(p?200:420)/(n-1));
  for(var j=0;j<hits.length;j++){
    var el=hits[j].target;
    /* Replay is desktop only: on phones things stay once they're in. */
    var again=!p&&el.matches(REPLAY);
    if(!again){obs.unobserve(el);waiting.delete(el);}
    play(el,Math.min(j,8)*step);
    if(again)played.push(el);
  }
}
/* When to start. Desktop: as soon as an element is a little way into the
   window. Phones: only <main> scrolls, and an observer on the viewport is
   clipped by it, so elements in <main> are watched with <main> as the root,
   grown downwards so they start just before they scroll into sight.
   Streamed content is parsed outside <main> and moved in later, so an
   element is re-routed to the right observer whenever it is (re)inserted. */
var waiting=new Set(),which=new WeakMap(),region=null,ioMain=null,ioView=null;
function build(){
  if(ioMain)ioMain.disconnect();
  if(ioView)ioView.disconnect();
  var p=phone.matches;
  region=p?document.querySelector('.app-scroll-region'):null;
  ioMain=region?new IntersectionObserver(onHits,{root:region,rootMargin:'0px 0px 12% 0px',threshold:0}):null;
  ioView=new IntersectionObserver(onHits,{rootMargin:p?'0px':'0px 0px -4% 0px',threshold:0});
  which=new WeakMap();
  waiting.forEach(function(el){if(el.isConnected)observe(el);else waiting.delete(el);});
}
function observe(el){
  var o=region&&region.contains(el)?ioMain:ioView,cur=which.get(el);
  if(cur===o)return;
  if(cur)cur.unobserve(el);
  which.set(el,o);o.observe(el);
}
/* Replay (desktop): once a replaying element is fully below the screen again
   (the visitor scrolled back up past it), hide it so it plays again on the
   way down. Elements scrolled past upward stay visible. Checked on scroll
   rather than with an observer, because a jump such as tap-to-top crosses no
   threshold. Only played replay elements are checked. */
var played=[],queued=false;
function check(){
  queued=false;
  if(phone.matches){played=[];return;}
  var h=innerHeight,keep=[];
  for(var i=0;i<played.length;i++){
    var el=played[i];
    if(!el.isConnected||!anims.has(el))continue;
    if(el.getBoundingClientRect().top>=h)reset(el);else keep.push(el);
  }
  played=keep;
}
window.addEventListener('scroll',function(){if(!queued&&played.length){queued=true;requestAnimationFrame(check);}},{passive:true});
function watch(el){
  if(!seen.has(el)){seen.add(el);waiting.add(el);}
  if(waiting.has(el))observe(el);
}
build();
if(phone.addEventListener)phone.addEventListener('change',build);
function scan(node){
  if(!node||node.nodeType!==1)return;
  if(node.matches(T))watch(node);
  var list=node.querySelectorAll(T);
  for(var i=0;i<list.length;i++)watch(list[i]);
}
scan(document.body);
new MutationObserver(function(muts){
  for(var i=0;i<muts.length;i++){var a=muts[i].addedNodes;for(var j=0;j<a.length;j++)scan(a[j]);}
}).observe(document.body,{childList:true,subtree:true});
}catch(e){document.documentElement.removeAttribute('data-motion');}})();`;

export function MotionHead() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: STYLE }} />
      <script dangerouslySetInnerHTML={{ __html: HEAD }} />
    </>
  );
}

export function MotionBody() {
  return <script dangerouslySetInnerHTML={{ __html: BODY }} />;
}
