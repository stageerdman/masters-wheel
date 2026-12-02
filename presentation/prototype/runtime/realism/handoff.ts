// SPEC §7.2: "Take it to training". The call's drill restarts at its
// opening lines, becomes the newest session (the Training Room opens the
// newest), and the viewer lands there with the reply box focused.
import { drillPath, drillSession } from "../seed";
import { savePrototypeFiles } from "../persist";
import { navigate } from "../router";
import { resetReplies } from "./store";

/* eslint-disable @typescript-eslint/no-explicit-any */
const w = window as any;

function focusReply() {
  const started = performance.now();
  const tick = () => {
    const box = document.querySelector<HTMLElement>('input[placeholder^="Reply to"], textarea[placeholder^="Reply to"]');
    if (box) {
      box.focus();
      return;
    }
    if (performance.now() - started < 1000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function takeToTraining(call: any, _item: unknown) {
  const session = drillSession(call, w.PROTOTYPE_DATA?.criteria ?? [], new Date().toISOString(), `h${Date.now()}-`);
  if (!session) return;
  w.__VFS__.put(drillPath(call), JSON.stringify(session, null, 2));
  savePrototypeFiles();
  resetReplies(`drill-${call.id}`);
  navigate("#/training");
  focusReply();
}
