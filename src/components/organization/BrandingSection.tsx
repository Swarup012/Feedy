'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useOrganization } from '@/context/OrganizationContext';
import api, { isPlanUpgradeRequired } from '@/lib/api';
import { uploadService } from '@/services/uploadService';
import { UpgradeDialog } from '@/components/UpgradeDialog';
import { contrastForeground } from '@/lib/branding-color';
import { ShellIcon } from '@/components/shell/ShellIcon';
import { useFeatureAccess, LockedFeatureBlock } from '@/components/ProFeatureGate';
import { Image as ImageIcon, Loader2, X, ArrowUp, MessageSquare } from 'lucide-react';

const DEFAULT_COLOR = '#3b82f6';
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const LOGO_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

/**
 * Admin editor for org branding: organizations.logo_url + settings.branding.
 * Logo uploads go through uploadService (folder 'branding' — owner + plan
 * gated server-side); settings save through PUT /api/organizations/:id.
 * Portal rendering happens elsewhere — this is settings UI only.
 */
export function BrandingSection() {
  const { toast } = useToast();
  const { organization, organizationRole, refreshOrganization } = useOrganization();
  const isOwner = organizationRole === 'owner';
  const { loading, hasAccess, requiredPlan } = useFeatureAccess('custom_branding');
  const locked = !loading && !hasAccess;
  const editable = isOwner && hasAccess;

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [hex, setHex] = useState(DEFAULT_COLOR);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLogoUrl(organization?.logo_url || null);
    const stored = organization?.settings?.branding?.primaryColor;
    setHex(stored && HEX_RE.test(stored) ? stored : DEFAULT_COLOR);
  }, [organization]);

  const hexValid = HEX_RE.test(hex);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;

    if (!LOGO_TYPES.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Only JPEG, PNG, GIF or WebP images are allowed.',
        variant: 'destructive',
      });
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast({
        title: 'File too large',
        description: 'Logo must be 5MB or smaller.',
        variant: 'destructive',
      });
      return;
    }

    try {
      setUploading(true);
      const url = await uploadService.uploadImage(file, 'branding');
      setLogoUrl(url);
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: isPlanUpgradeRequired(error)
          ? 'Custom branding requires a Starter or Pro plan.'
          : error?.response?.data?.message || 'Could not upload the logo.',
        variant: 'destructive',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!organization) return;
    if (!hexValid) {
      toast({
        title: 'Invalid color',
        description: 'Use a hex color like #3b82f6.',
        variant: 'destructive',
      });
      return;
    }

    const normalized = hex.toLowerCase();
    try {
      setSaving(true);
      await api.put(`/api/organizations/${organization.id}`, {
        logo_url: logoUrl || null,
        settings: {
          branding: normalized === DEFAULT_COLOR ? {} : { primaryColor: normalized },
        },
      });
      toast({ title: 'Branding saved' });
      await refreshOrganization();
    } catch (error: any) {
      if (isPlanUpgradeRequired(error)) {
        setShowUpgrade(true);
        return;
      }
      toast({
        title: 'Error',
        description: error?.response?.data?.message || 'Failed to save branding.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="settings-section">
      <div className="settings-section__head">
        <h3 className="settings-section__title">Branding</h3>
        <p className="settings-section__desc">
          Logo and brand color shown on your public portal and widget.
        </p>
      </div>

      {!isOwner && (
        <p className="settings-hint">Only the organization owner can change branding.</p>
      )}

      {locked ? (
        <>
          <LockedFeatureBlock
            featureName="Custom branding"
            requiredPlan={requiredPlan}
            description="Match your portal and widget to your brand with your own logo and color."
            onUpgrade={() => setShowUpgrade(true)}
          />
          <Button
            disabled
            className="disabled:!pointer-events-auto disabled:!cursor-not-allowed disabled:!opacity-[0.45]"
          >
            Save Branding
          </Button>
        </>
      ) : (
        <>
      {/* Logo */}
      <div className="settings-field">
        <Label className="settings-label">Logo</Label>
        <div className="settings-logo-row">
          {logoUrl ? (
            <div className="settings-logo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl}
                alt="Organization logo"
                className="settings-logo__img"
              />
              {editable && (
                <button
                  type="button"
                  onClick={() => setLogoUrl(null)}
                  className="settings-logo__remove"
                  aria-label="Remove logo"
                >
                  <ShellIcon icon={X} />
                </button>
              )}
            </div>
          ) : (
            <div className="settings-logo settings-logo--empty">
              <ShellIcon icon={ImageIcon} />
            </div>
          )}
          {editable && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="hidden"
                onChange={handleFileChange}
                aria-label="Upload logo"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                {uploading ? 'Uploading…' : logoUrl ? 'Replace logo' : 'Upload logo'}
              </Button>
            </>
          )}
        </div>
      </div>

        {/* Brand color */}
        <div className="space-y-2">
          <Label htmlFor="branding-color" className="text-sm font-medium text-foreground">
            Brand color
          </Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={hexValid ? hex : DEFAULT_COLOR}
              onChange={(e) => setHex(e.target.value)}
              disabled={!editable}
              className="h-9 w-10 cursor-pointer rounded-md border border-border bg-background p-1"
              aria-label="Brand color picker"
            />
            <Input
              id="branding-color"
              value={hex}
              onChange={(e) => setHex(e.target.value)}
              disabled={!editable}
              placeholder={DEFAULT_COLOR}
              className="w-32 font-mono"
            />
            {editable && (
              <Button variant="ghost" size="sm" onClick={() => setHex(DEFAULT_COLOR)}>
                Reset
              </Button>
            )}
          </div>
          {!hexValid && (
            <p className="text-xs text-destructive">
              Enter a hex color like #3b82f6.
            </p>
          )}
        </div>

        {/* Live preview — mini portal page, mirrors (public) feedback layout */}
        <div className="space-y-2">
          <Label className="text-sm font-medium text-foreground">Preview</Label>
          {(() => {
            const brandHex = hexValid ? hex : DEFAULT_COLOR;
            const brandFg = contrastForeground(brandHex) || '0 0% 100%';
            const brandSoft = `${brandHex}1a`;
            const posts = [
              { title: 'Dark mode support', desc: 'Would love a dark theme for the feedback portal.', status: 'Planned', votes: 42, comments: 8, author: 'Sarah K.' },
              { title: 'Export roadmap as CSV', desc: 'Need to share the roadmap with my team.', status: 'In Progress', votes: 27, comments: 5, author: 'Alex M.' },
            ];

            return (
              <div className="overflow-hidden rounded-lg border border-border bg-background">
                {/* Browser chrome */}
                <div className="flex items-center gap-1.5 border-b border-border bg-muted/50 px-3 py-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/40" />
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/25" />
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/15" />
                  <div className="ml-2 flex-1 truncate rounded bg-background px-2 py-0.5 text-[10px] text-muted-foreground">
                    {organization?.subdomain ? `${organization.subdomain}.faddy.online` : 'your-org.faddy.online'}
                  </div>
                </div>

                {/* Portal header */}
                <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoUrl} alt="" className="h-6 w-16 shrink-0 object-contain object-left" />
                  ) : (
                    <div className="h-6 w-16 shrink-0 rounded border border-dashed border-border" />
                  )}
                  <span className="truncate text-sm font-semibold text-foreground">
                    {organization?.name || 'Your Organization'}
                  </span>
                  <nav className="ml-auto flex shrink-0 items-center gap-3 text-xs">
                    <span
                      className="border-b-2 pb-0.5 font-medium"
                      style={{ borderColor: brandHex, color: brandHex }}
                    >
                      Feedback
                    </span>
                    <span className="text-muted-foreground">Roadmap</span>
                    <span className="text-muted-foreground">Changelog</span>
                  </nav>
                </div>

                {/* Board + posts */}
                <div className="space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold" style={{ color: brandHex }}>
                      Feature Requests
                    </h4>
                    <span
                      className="rounded-md px-2.5 py-1 text-[11px] font-medium"
                      style={{ backgroundColor: brandHex, color: `hsl(${brandFg})` }}
                    >
                      + New Post
                    </span>
                  </div>

                  {posts.map((post) => (
                    <div key={post.title} className="rounded-md border border-border p-3">
                      <div className="flex gap-3">
                        <div className="flex shrink-0 flex-col items-center rounded-md border border-border px-2 py-1">
                          <ArrowUp className="h-3 w-3" style={{ color: brandHex }} />
                          <span className="text-[11px] font-semibold text-foreground">{post.votes}</span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="truncate text-xs font-semibold text-foreground">{post.title}</p>
                          <p className="line-clamp-1 text-[11px] text-muted-foreground">{post.desc}</p>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                            <span
                              className="rounded-full px-1.5 py-0.5 font-medium"
                              style={{ backgroundColor: brandSoft, color: brandHex }}
                            >
                              {post.status}
                            </span>
                            <span className="flex items-center gap-0.5">
                              <MessageSquare className="h-3 w-3" />
                              {post.comments}
                            </span>
                            <span>by {post.author}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>

        {editable && (
          <Button onClick={handleSave} disabled={saving || uploading || !hexValid}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? 'Saving…' : 'Save Branding'}
          </Button>
        )}
        </>
      )}

        <UpgradeDialog
          open={showUpgrade}
          onOpenChange={setShowUpgrade}
          featureName="Custom Branding"
          subscription={null}
        />
    </section>
  );
}
