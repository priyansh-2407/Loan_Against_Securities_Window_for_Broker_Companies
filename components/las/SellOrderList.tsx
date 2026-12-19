"use client";
/**
 * Sell order (F3, editable later from the dashboard).
 * Drag by the handle (dnd-kit, vertical only), or use the up/down buttons:
 * the buttons are the accessible path and the easier one on a small screen.
 * Each row shows what selling it costs, so the order is an informed choice.
 */
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import type { DemoHolding } from "@/lib/data/portfolio";
import { formatINR, holdingValue, redeemCosts, zeroTaxReason } from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";
import { useHoldingName } from "./Holding";

export function SellOrderList({
  holdings,
  order,
  onChange,
}: {
  holdings: DemoHolding[];
  order: string[];
  onChange: (order: string[]) => void;
}) {
  const t = useT();
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const byId = new Map(holdings.map((h) => [h.id, h]));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) {
      onChange(arrayMove(order, order.indexOf(String(active.id)), order.indexOf(String(over.id))));
    }
  };
  const move = (i: number, dir: -1 | 1) => onChange(arrayMove(order, i, i + dir));

  return (
    <>
    <p className="text-pretty text-[0.875rem] text-ink-muted">{t("pledge.order.more")}</p>
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={order} strategy={verticalListSortingStrategy}>
        <ol className="relative flex flex-col gap-2.5">
          {order.map((id, i) =>
            byId.has(id) ? (
              <Row
                key={id}
                h={byId.get(id)!}
                index={i}
                count={order.length}
                onUp={() => move(i, -1)}
                onDown={() => move(i, 1)}
              />
            ) : null,
          )}
        </ol>
      </SortableContext>
    </DndContext>
    </>
  );
}

function Row({
  h,
  index,
  count,
  onUp,
  onDown,
}: {
  h: DemoHolding;
  index: number;
  count: number;
  onUp: () => void;
  onDown: () => void;
}) {
  const t = useT();
  const name = useHoldingName();
  const today = useApp((s) => s.clock);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: h.id,
  });

  // The most it could cost: everything pledged of this holding sold today. Usually only part would be.
  const all = holdingValue(h);
  const costs = redeemCosts(h, all, today);
  const noTax = zeroTaxReason(h, all, today);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex min-h-16 items-center gap-1 rounded-2xl border bg-card py-2 ${count > 1 ? "pl-1 pr-2" : "px-3"} ${
        isDragging ? "relative z-10 border-primary shadow-[var(--shadow-float)]" : "border-border"
      }`}
    >
      {count > 1 && (
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={t("pledge.order.drag", { name: name(h) })}
        className="grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-ink-muted active:cursor-grabbing"
      >
        <GripVertical aria-hidden size={20} />
      </button>
      )}
      <span className="tabular grid size-7 shrink-0 place-items-center rounded-full bg-primary-tint text-[0.875rem] font-semibold text-primary">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1 px-2">
        <p className="line-clamp-2 text-[0.9375rem] font-medium leading-snug">{name(h)}</p>
        <p className="tabular text-pretty text-[0.8125rem] text-ink-muted">
          {noTax ? t(`pledge.order.tax0.${noTax}`) : t("pledge.order.tax", { amount: formatINR(costs.tax) })}
        </p>
        {costs.exitLoad > 0 && (
          <p className="tabular text-[0.8125rem] text-watch">{t("pledge.order.exitLoad", { amount: formatINR(costs.exitLoad) })}</p>
        )}
      </div>
      {count > 1 && (
      <div className="flex shrink-0 flex-col">
        <button
          type="button"
          onClick={onUp}
          disabled={index === 0}
          aria-label={t("pledge.order.up", { name: name(h) })}
          className="pressable grid size-11 place-items-center rounded-lg text-ink active:bg-surface-muted disabled:opacity-25"
        >
          <ChevronUp aria-hidden size={20} />
        </button>
        <button
          type="button"
          onClick={onDown}
          disabled={index === count - 1}
          aria-label={t("pledge.order.down", { name: name(h) })}
          className="pressable grid size-11 place-items-center rounded-lg text-ink active:bg-surface-muted disabled:opacity-25"
        >
          <ChevronDown aria-hidden size={20} />
        </button>
      </div>
      )}
    </li>
  );
}
