const COMMANDS: { when: string; say: string }[] = [
  { when: "To confirm and pay say:", say: "That's it. I would like to confirm and pay." },
  { when: "To restart say:", say: "I would like to start again." },
  { when: "To get help say:", say: "Please help me complete my order." },
];

/** Voice shortcuts, anchored to the bottom of the left column. */
export function CommandsCard() {
  return (
    <div className="shrink-0 px-5 pt-3 pb-5 md:px-6 md:pb-6">
      <div className="rounded-[28px] bg-panel px-5 py-4">
        <div className="mb-2 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand" aria-hidden />
          <span className="eyebrow">Commands</span>
        </div>
        <ol className="space-y-1.5 text-[10px] leading-4 text-body">
          {COMMANDS.map((c) => (
            <li key={c.say}>
              {c.when}
              <span className="font-bold text-brand"> &quot;{c.say}&quot;</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[11px] text-muted">
          Processing note: Please be <span className="font-bold text-brand">patient</span> while the
          assistant updates your order.
        </p>
      </div>
    </div>
  );
}
