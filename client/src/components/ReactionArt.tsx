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

/** Angry cat (public/angry-cat.png, 300x~370): shakes with rage, red pulse and an anger mark. */
function AngryCat({ size }: { size: number }) {
  return (
    <span className="art art-dogwrap" style={{ width: (size * 300) / 363, height: size }} role="img" aria-label="Angry cat">
      <img src="/angry-cat.png" alt="" className="art-dog art-rage" draggable={false} />
      <svg className="art-anger" viewBox="0 0 40 40" aria-hidden>
        <path d="M6 14 Q14 14 14 6 M26 6 Q26 14 34 14 M6 26 Q14 26 14 34 M26 34 Q26 26 34 26" />
      </svg>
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
  if (id === 'art:cat') return <AngryCat size={size} />;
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
