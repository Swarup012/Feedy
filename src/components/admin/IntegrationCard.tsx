'use client';

import { type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  AlertTriangle,
  Info,
  Loader2,
  Plug,
  SlidersHorizontal,
  Unplug,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { INTERCOM_UNDER_REVIEW } from '@/components/admin/integration-brands';

export function IntercomUnderReviewBadge() {
  if (!INTERCOM_UNDER_REVIEW) return null;
  return <span className="integrations-tag">Under review</span>;
}

export function IntercomUnderReviewNotice({ className }: { className?: string }) {
  if (!INTERCOM_UNDER_REVIEW) return null;
  return (
    <div role="alert" className={cn('integrations-notice', className)}>
      <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        Intercom is under review. The integration is available, but Intercom has not fully approved it yet, so connecting may be limited until approval.
      </p>
    </div>
  );
}

function formatDate(iso: string | null) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/* ── Status ── */

export function IntegrationStatus({
  status,
  text,
}: {
  status: 'active' | 'error' | null;
  text?: string;
}) {
  const label =
    text ??
    (status === 'active' ? 'Connected' : status === 'error' ? 'Error' : 'Not connected');

  return (
    <span
      className={cn(
        'integrations-status',
        status === 'active' && 'integrations-status--ok',
        status === 'error' && 'integrations-status--error',
      )}
    >
      <span className="integrations-status__dot" aria-hidden="true" />
      {label}
    </span>
  );
}

function StatusBadge({ status }: { status: 'active' | 'error' | null }) {
  if (status === 'active') {
    return (
      <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-0">
        Connected
      </Badge>
    );
  }

  if (status === 'error') {
    return (
      <Badge className="bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300 border-0">
        Error — reconnect required
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="text-muted-foreground">
      Not connected
    </Badge>
  );
}

/* ── Settings popover primitives ── */

export function IntegrationPopover({
  title,
  icon,
  children,
  footer,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <>
      <div className="integrations-popover__head">
        <h4>
          {icon}
          <span>{title}</span>
        </h4>
      </div>
      <div className="integrations-popover__body">{children}</div>
      {footer ? <div className="integrations-popover__footer">{footer}</div> : null}
    </>
  );
}

export function IntegrationSwitchRow({
  id,
  label,
  icon,
  description,
  checked,
  disabled,
  onCheckedChange,
  error,
}: {
  id: string;
  label: string;
  icon?: ReactNode;
  description?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
  error?: ReactNode;
}) {
  return (
    <div className="intg-switch-row">
      <div className="intg-switch-row__text">
        <Label htmlFor={id} className="intg-label">
          {icon}
          {label}
        </Label>
        {description ? <p className="intg-desc">{description}</p> : null}
        {error ? <p className="intg-error">{error}</p> : null}
      </div>
      <Switch
        id={id}
        className="intg-switch"
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}

export function IntegrationField({
  label,
  children,
  hint,
  error,
}: {
  label: string;
  children: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}) {
  return (
    <div className="intg-field">
      <span className="intg-label">{label}</span>
      {children}
      {hint ? <p className="intg-desc">{hint}</p> : null}
      {error ? <p className="intg-error">{error}</p> : null}
    </div>
  );
}

export function IntegrationHint({
  children,
  tone = 'muted',
}: {
  children: ReactNode;
  tone?: 'muted' | 'warn';
}) {
  return (
    <div className={cn('intg-hint', tone === 'warn' && 'intg-hint--warn')}>
      {children}
    </div>
  );
}

export function IntegrationPopoverSection({
  label,
  icon,
  children,
}: {
  label?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="intg-section">
      {label ? (
        <h5 className="intg-label intg-section__title">
          {icon}
          {label}
        </h5>
      ) : null}
      {children}
    </section>
  );
}

/* ── Connected Row ── */

export interface IntegrationCardConnectedProps {
  name: string;
  icon: ReactNode;
  brandColor: string;
  status: 'active' | 'error' | null;
  subtitle: string;
  settingsContent: ReactNode;
  footerContent?: ReactNode;
  reconnectButton?: ReactNode;
  badge?: ReactNode;
  tag?: ReactNode;
  statusText?: string;
}

export function IntegrationCardConnected({
  name,
  icon,
  brandColor,
  status,
  subtitle,
  settingsContent,
  footerContent,
  reconnectButton,
  badge,
  tag,
  statusText,
}: IntegrationCardConnectedProps) {
  return (
    <>
      <div className="integrations-row">
        <div className="integrations-row__icon" style={{ color: brandColor }}>
          {icon}
        </div>
        <div className="integrations-row__body">
          <div className="integrations-row__name">
            <span>{name}</span>
            {badge}
            <IntegrationStatus status={status} text={statusText ?? 'Active'} />
            {tag}
          </div>
          <p className="integrations-row__meta">{subtitle}</p>
        </div>
        <div className="integrations-row__actions">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="integrations-btn"
                aria-label={`Manage ${name} settings`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" /> Manage
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" sideOffset={6} className="integrations-popover">
              <IntegrationPopover
                title={`${name} settings`}
                icon={icon}
                footer={footerContent}
              >
                {settingsContent}
              </IntegrationPopover>
            </PopoverContent>
          </Popover>
        </div>
      </div>
      {reconnectButton}
    </>
  );
}

export function SmartFlowSourceTile({ name, icon, brandColor, onConnect, disabled }: {
  name: string;
  icon: ReactNode;
  brandColor: string;
  onConnect: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onConnect} disabled={disabled}
      className="group flex items-center gap-3 rounded-xl border bg-card px-4 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 cursor-pointer disabled:opacity-50">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${brandColor}15` }}>
        {icon}
      </span>
      <span className="min-w-0 text-sm font-semibold transition-colors group-hover:text-primary">{name}</span>
    </button>
  );
}

/* ── Add Integration Row ── */

export interface IntegrationCardAddProps {
  name: string;
  icon: ReactNode;
  brandColor: string;
  description: string;
  onConnect: () => void;
  disabled?: boolean;
  badge?: ReactNode;
}

export function IntegrationCardAdd({
  name,
  icon,
  brandColor,
  description,
  onConnect,
  disabled,
  badge,
}: IntegrationCardAddProps) {
  return (
    <div className="integrations-row">
      <div className="integrations-row__icon" style={{ color: brandColor }}>
        {icon}
      </div>
      <div className="integrations-row__body">
        <h3 className="integrations-row__name">
          <span>{name}</span>
          {badge}
        </h3>
        <p className="integrations-row__meta">{description}</p>
      </div>
      <div className="integrations-row__actions">
        <Button
          variant="outline"
          size="sm"
          className="integrations-btn"
          onClick={onConnect}
          disabled={disabled}
        >
          Connect
        </Button>
      </div>
    </div>
  );
}

/* ── Disconnect Button (used inside settings popover) ── */

export function IntegrationDisconnectButton({
  onClick,
  loading,
  label = 'Disconnect',
  note,
}: {
  onClick: () => void;
  loading: boolean;
  label?: string;
  note?: string;
}) {
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="integrations-btn integrations-btn--danger"
        onClick={onClick}
        disabled={loading}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {label}
      </Button>
      {note && <p className="intg-desc">{note}</p>}
    </>
  );
}

/* ── Reconnect Banner ── */

export function IntegrationReconnectBanner({
  name,
  message,
  onReconnect,
}: {
  name: string;
  message: string;
  onReconnect: () => void;
}) {
  return (
    <div className="integrations-reconnect">
      <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <p className="integrations-reconnect__title">{name} connection lost</p>
        <p className="integrations-reconnect__message">{message}</p>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="integrations-btn"
        onClick={onReconnect}
      >
        <Plug className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" /> Reconnect
      </Button>
    </div>
  );
}

export { StatusBadge, formatDate };
