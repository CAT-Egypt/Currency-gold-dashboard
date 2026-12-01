import { Bell, Calculator, ChartNoAxesCombined, SlidersHorizontal } from "lucide-react";
import { motion } from "framer-motion";
import type { ViewId } from "../types";

const items = [
  { id: "rates" as const, label: "Rates", icon: ChartNoAxesCombined },
  { id: "convert" as const, label: "Convert", icon: Calculator },
  { id: "alerts" as const, label: "Alerts", icon: Bell },
  { id: "settings" as const, label: "Settings", icon: SlidersHorizontal },
];

export default function BottomNav({ active, onChange, alertCount }: { active: ViewId; onChange: (view: ViewId) => void; alertCount: number }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {items.map((item) => {
        const Icon = item.icon;
        const selected = item.id === active;
        return (
          <button key={item.id} className={selected ? "active" : ""} onClick={() => onChange(item.id)} aria-current={selected ? "page" : undefined}>
            {selected && <motion.span className="nav-active-bg" layoutId="nav-active" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="nav-icon"><Icon size={20} strokeWidth={selected ? 2.2 : 1.8} />{item.id === "alerts" && alertCount > 0 && <i>{alertCount > 9 ? "9+" : alertCount}</i>}</span>
            <small>{item.label}</small>
          </button>
        );
      })}
    </nav>
  );
}
