import PanelShell from './PanelShell';

/** Placeholder shown for the MurphyGAN assistant while the Pro plan is off (see lib/config.ts, proplan/config.ts). */
export default function ComingSoonPanel({ onClose }: { onClose: () => void }) {
  return (
    <PanelShell
      title={
        <span className="flex items-center gap-2">
          <img src="/murphy-dog.png" alt="" className="h-6 w-6 rounded-full bg-white object-cover" />
          MurphyGAN
        </span>
      }
      onClose={onClose}
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <img src="/murphy-dog.png" alt="" className="h-24 w-24 rounded-full bg-white object-cover shadow" />
        <p className="text-lg font-semibold">Coming soon</p>
        <p className="text-sm text-neutral-400">
          MurphyGAN, your meeting assistant for summaries, action items and questions, is part of the Pro plan and isn&apos;t switched on yet. Meetings work fully without it.
        </p>
      </div>
    </PanelShell>
  );
}
