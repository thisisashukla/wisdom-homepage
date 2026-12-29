// Decides how hard the field presses. Waves say who comes; this says how many may act at once and how fast.
// Tune the game here first.
// Each entry is [who, second]. 'a' archer, 's' spearman with a shield, 'x' an arrow from the side or behind, 'e' elephant.
// squad(who, how many, when) lands them together: a surge, then room to breathe, then a bigger surge.
// Every wave brings more men than the one before, and inside a wave each surge is bigger than the last.
export const WAVES=[
 {t:'First volley',s:'Feel the string. Take your time.',e:'They fall back',l:[...squad('a',2,1),...squad('a',3,7),...squad('s',2,13),...squad('a',4,18)]},
 {t:'The charge',s:'Shields turn a hurried arrow. Draw fully.',e:'The charge is broken',l:[...squad('s',3,1),...squad('a',3,6),...squad('s',4,12),...squad('a',4,18),...squad('x',2,23,1.2),...squad('s',6,26)]},
 {t:'From every side',s:'Listen for the string behind you.',e:'Silence behind you',l:[...squad('a',4,1),...squad('x',2,5,1.2),...squad('s',4,9),...squad('a',5,16),...squad('x',3,21,1.1),...squad('s',5,26),...squad('a',5,33),...squad('x',3,38,1)]},
 {t:'The elephants',s:'Hold your breath. Let them come close.',e:'The ground is still',l:[['e',1],...squad('a',5,4),...squad('s',5,11),['e',17],...squad('a',5,21),...squad('x',4,27,1),...squad('s',7,32),['e',39],...squad('a',6,42)]},
 {t:'Before sunset',s:'Everything they have left.',e:'',l:[...squad('a',5,1),...squad('s',5,7),['e',13],...squad('x',4,17,1),...squad('a',6,22),...squad('s',6,29),['e',35],...squad('x',5,39,.9),...squad('a',6,45),...squad('s',7,52),['e',57],...squad('a',7,60)]}];
function squad(k,n,at,gap=.35){return Array.from({length:n},(_,i)=>[k,at+i*gap])}
// The press of battle climbs all the time, not in steps: each row is read between two waves by how far into the wave you are.
//     start of wave  1     2     3     4     5     sunset
const AIR=        [2,    3,    4,    5,    6.2,  8]  ,  // enemy arrows drawn or flying at the same time
      GAP=        [1.3,  .95,  .74,  .59,  .47,  .36],  // seconds between two enemy arrows
      SPEED=      [21,   23.5, 25.5, 27.5, 29.5, 31],   // metres a second
      STAB=       [1.8,  1.55, 1.38, 1.2,  1.05, .9],   // seconds between spear thrusts, for all spearmen together
      RUN=        [4.3,  4.7,  5.1,  5.5,  5.9,  6.3];  // how fast they charge
const at=(T,x)=>{const i=Math.min(T.length-2,Math.floor(x));return T[i]+(T[i+1]-T[i])*(x-i)};
export const LEN=WAVES.map(w=>Math.max(...w.l.map(q=>q[1]))+4);
// `ease` rises by one each time the player falls (to 3) and drops when a wave is held, so nobody stays stuck.
export function pressure(wave,ease,hp,t=0){const n=Math.max(0,Math.min(4,wave)),w=Math.min(4.999,n+Math.min(1,t/LEN[n])),low=hp<35?1:0;return{rest:18+8*ease,air:Math.max(1,Math.floor(at(AIR,w))-(ease>1?1:0)-low),gap:at(GAP,w)*(1+.18*ease+.3*low),speed:at(SPEED,w)-1.3*ease,stab:at(STAB,w)*(1+.2*ease),run:at(RUN,w),wound:Math.max(6,13-2*ease),cut:Math.max(4,9-1.5*ease)}}
