"use client";
import { brand } from "@/lib/brand";
import * as Dialog from "@radix-ui/react-dialog";
import { cloneElement, isValidElement, useId } from "react";
import { X, Radar } from "lucide-react";
import type { Status } from "@/types/domain";

export function Mark({ size = 34 }: { size?: number }) {
  const height = Math.round((size * 40) / 64);
  const simple = size <= 22;
  return (
    <svg
      width={size}
      height={height}
      viewBox={brand.markViewBox}
      fill="none"
      aria-hidden="true"
    >
      <path
        d={simple ? brand.markSimplePath : brand.markPath}
        fill="currentColor"
      />
      <path d={simple ? brand.tieSimplePath : brand.tiePath} fill="var(--bg)" />
    </svg>
  );
}

export function BatSignalGraphic({
  size = 22,
  lit = false,
}: {
  size?: number;
  lit?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={lit ? "signal-svg lit" : "signal-svg"}
    >
      <circle
        cx="32"
        cy="32"
        r="29"
        fill={lit ? "var(--signal-accent, var(--gold))" : "none"}
        stroke="currentColor"
        strokeWidth="2.5"
        strokeOpacity={lit ? 0.9 : 0.45}
      />
      <g transform="translate(8 17) scale(0.75)">
        <path
          d={brand.markSimplePath}
          fill={lit ? "var(--bg)" : "currentColor"}
        />
        <path
          d={brand.tieSimplePath}
          fill={lit ? "var(--signal-accent, var(--gold))" : "var(--bg)"}
        />
      </g>
    </svg>
  );
}

export function SkylineStrip() {
  return (
    <div className="skyline-strip" aria-hidden="true">
      <svg viewBox="0 0 1440 72" preserveAspectRatio="xMidYMax slice">
        <path
          d="M0 72V44H38V34H72V46H118V22H144V10H156V22H182V42H248V28H288V48H352V24H390V14H418V24H452V46H516V18H542V6H556V18H582V40H654V26H706V48H772V20H814V12H838V20H876V44H948V30H1004V48H1082V18H1118V8H1134V18H1172V40H1244V28H1296V48H1366V24H1408V38H1440V72Z"
          fill="currentColor"
        />
        <g fill="var(--gold)" fillOpacity="0.45">
          <rect x="136" y="30" width="4" height="5" />
          <rect x="148" y="30" width="4" height="5" />
          <rect x="394" y="28" width="4" height="5" />
          <rect x="536" y="24" width="4" height="5" />
          <rect x="548" y="24" width="4" height="5" />
          <rect x="818" y="26" width="4" height="5" />
          <rect x="1114" y="24" width="4" height="5" />
          <rect x="1126" y="24" width="4" height="5" />
        </g>
      </svg>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={`modal ${wide ? "wide" : ""}`}>
          <div className="modal-head">
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>
                {description || "Manage your job search information."}
              </Dialog.Description>
            </div>
            <Dialog.Close className="icon-button" aria-label="Close dialog">
              <X size={20} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Badge({
  status,
}: {
  status: Pick<Status, "label" | "category">;
}) {
  return (
    <span className={`badge ${status.category}`}>
      <i />
      {status.label}
    </span>
  );
}

export function Empty({
  title = "Even Batman had to start somewhere.",
  text = "Add your first case and take control of the search.",
  action,
}: {
  title?: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <Radar size={36} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {isValidElement<Record<string, unknown>>(children)
        ? cloneElement(children, {
            id,
            "aria-describedby": hint ? `${id}-hint` : undefined,
          })
        : children}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

export function Skeleton() {
  return (
    <div
      className="skeleton-grid"
      aria-label="Loading dashboard"
      aria-busy="true"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <div className="skeleton" key={i} />
      ))}
    </div>
  );
}
