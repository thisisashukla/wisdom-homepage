// Decides how hard the field presses. Waves say who comes; this says how many may act at once and how fast.
// Tune the game here first.
// Each entry is [who, second]. 'a' archer, 's' spearman with a shield, 'x' an arrow from behind, 'e' elephant,
// 'c' an enemy chariot that comes up from the rear, 'C' one that passes head-on, wheels round and gives chase.
// squad(who, how many, when) lands them together: a surge, then room to breathe, then a bigger surge.
// Every wave brings more than the one before, and Krishna drives faster, so they also come at you sooner.
export const VEL=[8.5,10.5,12.5,14.5,16.5]; // metres a second: 31, 38, 45, 52 and 59 km/h
export const WAVES=[
 {t:'First volley',s:'Feel the string. Take your time.',e:'They fall back',l:[...squad('a',2,.5),...squad('a',3,5),...squad('a',3,10),...squad('s',2,14),...squad('a',4,18)]},
 {t:'The charge',s:'Shields turn a hurried arrow. Draw fully.',e:'The charge is broken',l:[...squad('s',3,.5),...squad('a',3,4),['c',7],...squad('s',3,10),...squad('a',4,14),...squad('x',1,18,1.2),...squad('s',4,21),...squad('a',3,25)]},
 {t:'From every side',s:'Chariots. Turn and face them.',e:'Silence behind you',l:[...squad('a',4,.5),['C',3],...squad('x',1,6,1.2),...squad('s',4,9),['c',12],...squad('a',5,15),...squad('x',2,19,1.1),...squad('s',4,23),['C',26],...squad('a',5,29),...squad('x',2,33,1)]},
 {t:'The elephants',s:'Hold your breath. Let them come close.',e:'The ground is still',l:[['e',.5],...squad('a',5,3),['c',6],...squad('s',5,9),['e',13],...squad('a',5,16),...squad('x',3,20,1),['C',22],...squad('s',6,25),['e',30],...squad('a',6,33),['c',36]]},
 {t:'Before sunset',s:'Everything they have left.',e:'',l:[...squad('a',5,.5),['C',2],...squad('s',5,5),['e',9],['c',11],...squad('x',3,13,1),...squad('a',6,17),...squad('s',6,22),['e',26],['C',28],...squad('x',4,31,.9),...squad('a',6,35),['c',38],...squad('s',7,41),['e',45],...squad('a',7,48),['c',50]]}];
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
