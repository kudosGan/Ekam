/**
 * Raise Hand: the picture in public/raise-hand.png (197x237), animated with CSS only:
 * the whole picture bounces and sways while small wave marks flash beside the raised hand.
 */
export default function RaiseHandArt({ size = 40, animated = true }: { size?: number; animated?: boolean }) {
  const w = (size * 197) / 237;
  return (
    <span className={`inline-block align-middle ${animated ? '' : 'art-still'}`} style={{ width: w, height: size }}>
      <span className="art relative block h-full w-full" role="img" aria-label="Raised hand">
        <img src="/raise-hand.png" alt="" draggable={false} className="rh-bob absolute inset-0 h-full w-full" />
        <svg className="rh-lines absolute -right-[6%] -top-[4%] h-[34%] w-[34%]" viewBox="0 0 30 30" fill="none" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" aria-hidden>
          <path className="l1" d="M4 8 L10 12" />
          <path className="l2" d="M14 2 L16 9" />
          <path className="l3" d="M24 6 L20 12" />
        </svg>
      </span>
    </span>
  );
}
