/** Animated cartoon reactions (hand-drawn SVG + CSS). Their ids travel through the same `reaction` socket event as emoji. */

export const ART_REACTIONS = [
  { id: 'art:dog', label: 'Happy dog' },
  { id: 'art:listen', label: 'Listening dog' },
  { id: 'art:wink', label: 'Winking girl' },
  { id: 'art:love', label: 'Love' },
  { id: 'art:cat', label: 'Angry cat' },
  { id: 'art:squirrel', label: 'Squirrel snacking' },
] as const;

export const isArtReaction = (id: string) => ART_REACTIONS.some((r) => r.id === id);

const OUT = '#4a2608'; // warm dark outline shared by the animals
const LINE = { stroke: OUT, strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/* ---------- Angry cat: shaking, hissing, claws out, steaming ---------- */
function Cat() {
  const fur = '#f59a2e';
  return (
    <g className="art-shake">
      <g className="art-steam" fill="#fff" stroke="#9aa0a6" strokeWidth="1">
        <circle cx="12" cy="14" r="3.4" />
        <circle cx="18" cy="7" r="2.4" />
      </g>
      <g className="art-steam s2" fill="#fff" stroke="#9aa0a6" strokeWidth="1">
        <circle cx="88" cy="14" r="3.4" />
        <circle cx="82" cy="7" r="2.4" />
      </g>
      {/* shoulders and raised paws with claws out */}
      <path d="M16 100 Q14 80 34 76 L66 76 Q86 80 84 100 Z" fill={fur} {...LINE} />
      <ellipse cx="50" cy="94" rx="14" ry="9" fill="#fde6c4" />
      <g className="art-paw">
        <ellipse cx="19" cy="86" rx="9" ry="8" fill={fur} {...LINE} />
        <path d="M13 80 l-1 -7 l4 5 M19 78 l0 -8 l3 6 M25 80 l2 -7 l1 7" fill="#fff" stroke={OUT} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <g className="art-paw p2">
        <ellipse cx="81" cy="86" rx="9" ry="8" fill={fur} {...LINE} />
        <path d="M75 80 l-2 -7 l-1 7 M81 78 l0 -8 l-3 6 M87 80 l1 -7 l-4 5" fill="#fff" stroke={OUT} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      {/* flattened, angry ears */}
      <path d="M14 46 L3 20 L38 28 Z" fill="#e8851c" {...LINE} />
      <path d="M86 46 L97 20 L62 28 Z" fill="#e8851c" {...LINE} />
      <path d="M15 38 L9 26 L30 30 Z" fill="#f4a3a3" />
      <path d="M85 38 L91 26 L70 30 Z" fill="#f4a3a3" />
      {/* head with fur tufts on the cheeks */}
      <path d="M6 56 L14 50 L10 60 L16 64 L10 70 L18 70 Z" fill={fur} {...LINE} strokeWidth={1.8} />
      <path d="M94 56 L86 50 L90 60 L84 64 L90 70 L82 70 Z" fill={fur} {...LINE} strokeWidth={1.8} />
      <ellipse cx="50" cy="52" rx="37" ry="30" fill={fur} {...LINE} />
      <path d="M50 24 L50 36 M40 26 L43 37 M60 26 L57 37 M30 31 L35 40 M70 31 L65 40" stroke="#c4650f" strokeWidth="3.2" strokeLinecap="round" />
      <ellipse cx="50" cy="68" rx="16" ry="10.5" fill="#fde6c4" />
      {/* furious eyes: slit pupils under heavy slanted lids */}
      <ellipse cx="33" cy="53" rx="10.5" ry="8.8" fill="#fff" {...LINE} strokeWidth={1.8} />
      <ellipse cx="67" cy="53" rx="10.5" ry="8.8" fill="#fff" {...LINE} strokeWidth={1.8} />
      <circle cx="35" cy="55" r="6.2" fill="#d4de3c" />
      <circle cx="65" cy="55" r="6.2" fill="#d4de3c" />
      <ellipse cx="35" cy="55" rx="1.9" ry="6" fill="#111" />
      <ellipse cx="65" cy="55" rx="1.9" ry="6" fill="#111" />
      <path d="M20 38 L47 57 L47 38 Z" fill={fur} />
      <path d="M80 38 L53 57 L53 38 Z" fill={fur} />
      <path d="M19 37 L48 57 M81 37 L52 57" stroke={OUT} strokeWidth="4.4" strokeLinecap="round" />
      {/* nose and snarl with fangs */}
      <path d="M44.5 64 h11 l-5.5 6.5 z" fill="#d6455f" {...LINE} strokeWidth={1.6} />
      <path d="M33 77 Q50 64 67 77 Q50 91 33 77 Z" fill="#6e1414" {...LINE} strokeWidth={2} />
      <path d="M39 74 l4 11 l4 -11 M53 74 l4 11 l4 -11" fill="#fff" stroke={OUT} strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M4 66 L22 69 M5 76 L23 73 M96 66 L78 69 M95 76 L77 73" stroke="#6b4a2b" strokeWidth="2" strokeLinecap="round" />
      {/* anger mark */}
      <g className="art-vein" style={{ transformOrigin: '70px 14px' }} stroke="#e11d2e" strokeWidth="3.4" strokeLinecap="round" fill="none">
        <path d="M62 8 Q69 9 69 16 M75 6 Q73 13 80 14 M64 22 Q70 20 72 26 M78 22 Q76 18 83 18" />
      </g>
    </g>
  );
}

/* ---------- Squirrel munching an acorn ---------- */
function Acorn({ x, y, r = 0, k = 1 }: { x: number; y: number; r?: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${k})`}>
      <ellipse cx="0" cy="2" rx="8" ry="10" fill="#b9792f" {...LINE} strokeWidth={2} />
      <path d="M-9 -3 Q0 -15 9 -3 Q0 1 -9 -3 Z" fill="#6b4420" {...LINE} strokeWidth={2} />
      <path d="M-5 -6 l2 3 M0 -8 l0 4 M5 -6 l-2 3" stroke="#4a2c12" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="-1.2" y="-14" width="2.4" height="5" rx="1" fill="#4a2c12" />
      <ellipse cx="-3" cy="4" rx="2" ry="4" fill="#d9a35a" opacity="0.7" />
    </g>
  );
}

function Squirrel() {
  const fur = '#f26a1d';
  return (
    <>
      {/* acorns on the ground */}
      <Acorn x={11} y={90} r={-70} k={0.7} />
      <Acorn x={9} y={70} r={40} k={0.6} />
      {/* big swirly tail */}
      <g className="art-bigtail">
        <path d="M60 92 Q106 98 99 54 Q95 14 68 20 Q58 22 62 34 Q80 26 82 48 Q84 74 54 78 Z" fill={fur} {...LINE} />
        <path d="M70 86 Q94 78 90 52 Q88 36 74 32" stroke="#ff9a4d" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M86 24 Q96 26 98 40" stroke="#fbd9a8" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      {/* body, belly, legs */}
      <ellipse cx="46" cy="72" rx="21" ry="24" fill={fur} {...LINE} />
      <ellipse cx="42" cy="78" rx="11" ry="15" fill="#fbd9a8" />
      <ellipse cx="60" cy="86" rx="10" ry="8" fill={fur} {...LINE} />
      <ellipse cx="62" cy="95" rx="10" ry="4.2" fill="#fbd9a8" {...LINE} strokeWidth={2} />
      <ellipse cx="32" cy="95" rx="9" ry="4.2" fill="#fbd9a8" {...LINE} strokeWidth={2} />
      <g className="art-chew">
        {/* tufted ears */}
        <path d="M27 24 L25 3 L41 16 Z" fill={fur} {...LINE} />
        <path d="M49 16 L63 3 L61 24 Z" fill={fur} {...LINE} />
        <path d="M29 19 L28 9 L36 15 Z" fill="#f4a3a3" />
        <path d="M54 15 L60 9 L59 20 Z" fill="#f4a3a3" />
        <path d="M25 3 l-2 -4 M63 3 l2 -4" stroke={OUT} strokeWidth="2.2" strokeLinecap="round" />
        {/* head */}
        <circle cx="44" cy="38" r="20" fill="#f57a2a" {...LINE} />
        <ellipse cx="45" cy="47" rx="14" ry="10" fill="#fbd9a8" />
        <circle cx="29" cy="45" r="4.2" fill="#f4a3a3" opacity="0.8" />
        <circle cx="60" cy="45" r="4.2" fill="#f4a3a3" opacity="0.8" />
        {/* big eyes with lashes */}
        <ellipse cx="36" cy="33" rx="6.2" ry="7.4" fill="#fff" {...LINE} strokeWidth={1.6} />
        <ellipse cx="53" cy="33" rx="6.2" ry="7.4" fill="#fff" {...LINE} strokeWidth={1.6} />
        <circle cx="37.4" cy="34" r="4" fill="#4a2608" />
        <circle cx="54.4" cy="34" r="4" fill="#4a2608" />
        <circle cx="37.4" cy="34" r="2" fill="#111" />
        <circle cx="54.4" cy="34" r="2" fill="#111" />
        <circle cx="38.8" cy="32" r="1.4" fill="#fff" />
        <circle cx="55.8" cy="32" r="1.4" fill="#fff" />
        <path d="M29 28 L32 30 M31 24 L34 27 M60 28 L57 30 M58 24 L55 27" stroke={OUT} strokeWidth="1.8" strokeLinecap="round" />
        {/* nose, smile, buck teeth */}
        <ellipse cx="44.5" cy="42" rx="3.4" ry="2.5" fill="#d6455f" {...LINE} strokeWidth={1.4} />
        <path d="M38 47 Q44.5 54 51 47" stroke={OUT} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <rect x="42" y="47.5" width="5" height="5.5" rx="1.2" fill="#fff" {...LINE} strokeWidth={1.3} />
        {/* the acorn it is nibbling, held in both paws */}
        <g className="art-nut">
          <Acorn x={34} y={60} r={-18} k={1.25} />
        </g>
        <ellipse cx="45" cy="65" rx="5" ry="3.6" fill="#fbd9a8" {...LINE} strokeWidth={1.8} />
        <ellipse cx="24" cy="63" rx="5" ry="3.6" fill="#fbd9a8" {...LINE} strokeWidth={1.8} />
      </g>
      <circle className="art-crumb c1" cx="40" cy="55" r="1.8" fill="#8b5a2b" />
      <circle className="art-crumb c2" cx="46" cy="57" r="1.4" fill="#8b5a2b" />
      <circle className="art-crumb c3" cx="36" cy="58" r="1.2" fill="#8b5a2b" />
    </>
  );
}

const ART: Record<string, { el: () => JSX.Element; w: number; h: number }> = {
  'art:cat': { el: Cat, w: 100, h: 100 },
  'art:squirrel': { el: Squirrel, w: 100, h: 100 },
};

/** Happy dog: a cartoon image (public/happy-dog.png, 192x168) with CSS bounce, head wiggle and floating hearts. */
function HappyDog({ size }: { size: number }) {
  return (
    <span className="art art-dogwrap" style={{ width: (size * 192) / 168, height: size }} role="img" aria-label="Happy dog">
      <img src="/happy-dog.png" alt="" className="art-dog" draggable={false} />
      <span className="art-heart h1">♥</span>
      <span className="art-heart h2">♥</span>
      <span className="art-heart h3">♥</span>
    </span>
  );
}

/** Winking girl: a cartoon sticker (public/winking-girl.png, 300x480 with its own pink backdrop) that sways, with a twinkling star. */
function WinkingGirl({ size }: { size: number }) {
  return (
    <span className="art art-dogwrap" style={{ width: (size * 300) / 480, height: size }} role="img" aria-label="Winking girl">
      <img src="/winking-girl.png" alt="" className="art-dog art-girl" draggable={false} />
      <span className="art-star">✦</span>
      <span className="art-heart h1">♥</span>
      <span className="art-heart h3">♥</span>
    </span>
  );
}

/** Love: a dog with a rose (public/love-dog.png, 420x280) that pulses while hearts float up. */
function LoveDog({ size }: { size: number }) {
  return (
    <span className="art art-dogwrap" style={{ width: (size * 420) / 280, height: size }} role="img" aria-label="Love">
      <img src="/love-dog.png" alt="" className="art-dog art-love" draggable={false} />
      <span className="art-heart h1">❤</span>
      <span className="art-heart h2">❤</span>
      <span className="art-heart h3">❤</span>
    </span>
  );
}

/** Listening dog: attentive pose that sways its head, with sound waves arriving at the ear (public/listening-dog.png, 231x360). */
function ListeningDog({ size }: { size: number }) {
  return (
    <span className="art art-dogwrap" style={{ width: (size * 231) / 360, height: size }} role="img" aria-label="Listening dog">
      <img src="/listening-dog.png" alt="" className="art-dog art-listen" draggable={false} />
      <svg className="art-waves" viewBox="0 0 40 60" aria-hidden>
        <path className="w1" d="M8 20 Q2 30 8 40" />
        <path className="w2" d="M16 14 Q6 30 16 46" />
        <path className="w3" d="M24 8 Q10 30 24 52" />
      </svg>
    </span>
  );
}

/** `size` is the height in px; width follows the drawing's aspect ratio. */
export default function ReactionArt({ id, size = 64, still = false }: { id: string; size?: number; still?: boolean }) {
  // `still` = a plain icon (used in chat): the same drawing without any motion.
  if (!still) return <ReactionAnimated id={id} size={size} />;
  return (
    <span className="art-still inline-block align-middle">
      <ReactionAnimated id={id} size={size} />
    </span>
  );
}

function ReactionAnimated({ id, size }: { id: string; size: number }) {
  if (id === 'art:dog') return <HappyDog size={size} />;
  if (id === 'art:wink') return <WinkingGirl size={size} />;
  if (id === 'art:love') return <LoveDog size={size} />;
  if (id === 'art:listen') return <ListeningDog size={size} />;
  const art = ART[id];
  if (!art) return null;
  const { el: Art, w, h } = art;
  return (
    <svg
      className="art"
      width={(size * w) / h}
      height={size}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={ART_REACTIONS.find((r) => r.id === id)?.label}
    >
      <Art />
    </svg>
  );
}
