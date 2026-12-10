import { useEffect, useRef, useState } from "react";
import "./AwardToasts.css";
import { Icon } from "./Icon";
import { AWARD_ICON, findAward, type AwardId } from "../utils/awards";
import { subscribeUnlocks } from "../utils/awardStore";
import { playRing } from "../utils/chime";

/** How long a card stays up, in ms. */
const TOAST_MS = 5000;

interface Toast {
  key: number;
  id: AwardId;
}

/**
 * An award just earned, as a mako notification under the bar's right end:
 * the bell's chime, a card per award, gone after five seconds. Clicking one
 * opens the Awards page.
 *
 * A manual popover, so it paints in the top layer over a maximized window
 * and over the launcher's modal <dialog>; it is shown again for each new card,
 * which puts it back on top of a dialog opened since.
 */
export function AwardToasts({ onOpen }: { onOpen: () => void }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const stack = useRef<HTMLDivElement>(null);
  const next = useRef(0);

  useEffect(
    () =>
      subscribeUnlocks((ids) => {
        playRing();
        const added = ids.map((id) => ({ key: next.current++, id }));
        setToasts((t) => [...t, ...added]);
        for (const { key } of added) {
          window.setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), TOAST_MS);
        }
      }),
    [],
  );

  useEffect(() => {
    const el = stack.current;
    if (!el?.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (toasts.length) el.showPopover();
  }, [toasts.length]);

  return (
    <div ref={stack} className="award-toasts" popover="manual" aria-live="polite">
      {toasts.map(({ key, id }) => (
        <button
          key={key}
          type="button"
          className="award-toast"
          onClick={() => {
            setToasts((t) => t.filter((x) => x.key !== key));
            onOpen();
          }}
        >
          <Icon className="award-toast-icon" path={AWARD_ICON} />
          <span className="award-toast-text">
            <span className="award-toast-label">Award unlocked</span>
            <span className="award-toast-name">{findAward(id)?.name ?? id}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
