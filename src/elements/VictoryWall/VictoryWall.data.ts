import type { WinType } from "@/lib/victoryWall";

// The label each win type shows beside its icon (SPEC §4 "Type labels").
export const WIN_TYPE_META: Record<WinType, { label: string }> = {
  "great-question": { label: "Great question" },
  "objection-handled": { label: "Objection handled" },
  "strong-close": { label: "Strong close" },
  rapport: { label: "Rapport" },
  "value-made-clear": { label: "Value made clear" },
  "active-listening": { label: "Active listening" },
  "next-step-locked": { label: "Next step locked" },
};
