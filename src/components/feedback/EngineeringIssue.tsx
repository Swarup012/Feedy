"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { githubService, type GitHubPostIssue as IssueState, type GitHubRepository } from "@/services/githubService";

const closeReasons = {
  completed: "Completed",
  not_planned: "Not planned",
  duplicate: "Duplicate",
};

function message(error: unknown) {
  const response = error as { response?: { data?: { message?: string } } };
  return response.response?.data?.message || "GitHub could not be reached. Try again.";
}

export function seedGitHubDraft(title: string) {
  const cleaned = title
    .replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[redacted]")
    .replace(/\b(?:token|secret|password|api[ _-]?key|authorization)\b\s*[:=]\s*\S+/gi, "[redacted]")
    .replace(/\/(?:invites?|join)\/[^\s]+/gi, "[redacted]")
    .replace(/\b[\w+/=-]{24,}\b/g, "[redacted]")
    .replace(/[\r\n]+/g, " ")
    .trim();
  return {
    title: cleaned.slice(0, 256) || "Feedback follow-up",
    description: "Reported behavior\n\n\nExpected behavior\n\n\nSteps to reproduce\n",
  };
}

type IssueAction = "create" | "link";

interface IssueProvider {
  id: string;
  name: string;
  chooseAction: (action: IssueAction) => void;
}

function AddIssueChoices({ providers }: { providers: IssueProvider[] }) {
  const [providerId, setProviderId] = useState(providers[0].id);
  const provider = providers.find(item => item.id === providerId) ?? providers[0];

  return (
    <>
      {providers.length > 1 ? (
        <label className="grid gap-1 text-sm font-medium">
          Provider
          <select className="h-9 rounded-md border bg-background px-3" value={provider.id}
            onChange={event => setProviderId(event.target.value)}>
            {providers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      ) : (
        <p className="text-sm font-medium">{provider.name}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => provider.chooseAction("create")}>Create new issue</Button>
        <Button type="button" variant="outline" onClick={() => provider.chooseAction("link")}>Link existing issue</Button>
      </div>
    </>
  );
}

function IssueDialogContent({ description, children }: { description: string; children: ReactNode }) {
  return (
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Add issue</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {children}
    </DialogContent>
  );
}

export function EngineeringIssue({ orgId, postId, postTitle }: {
  orgId: string;
  postId: string;
  postTitle: string;
}) {
  const [state, setState] = useState<IssueState>();
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<IssueAction | "choose" | null>(null);
  const [repos, setRepos] = useState<GitHubRepository[]>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [repositoryId, setRepositoryId] = useState("");
  const [draft, setDraft] = useState(() => seedGitHubDraft(postTitle));
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    githubService.postIssue(orgId, postId).then(value => {
      if (active) {
        setState(value);
        setEnabled(!!value.enabled);
      }
    }).catch(error => {
      if (active) setError(message(error));
    });
    return () => { active = false; };
  }, [orgId, postId]);

  const hasLinkedIssue = Boolean(state?.issue);
  useEffect(() => {
    if (!hasLinkedIssue) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function refresh() {
      if (!document.hidden) {
        try {
          const value = await githubService.postIssue(orgId, postId);
          if (active) setState(value);
        } catch {
          if (active) setState(current => current?.issue
            ? { ...current, issue: { ...current.issue, state: null, stateReason: null } }
            : current);
        }
      }
      if (active) timer = setTimeout(refresh, 30_000);
    }

    timer = setTimeout(refresh, 30_000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [hasLinkedIssue, orgId, postId]);

  async function openGitHubForm(next: IssueAction) {
    setMode(next);
    setDraft(seedGitHubDraft(postTitle));
    setError("");
    setReference("");
    setBusy(true);
    try {
      const result = await githubService.repositories(orgId);
      setRepos(result.repositories);
      if (!result.repositories.length) setError("No authorized repositories with Issues enabled. Check the installation and verify access in Integrations.");
      setCanCreate(result.canCreate);
      setRepositoryId(state?.repositoryId || result.repositories[0]?.id || "");
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }

  async function submit(action: "create" | "link" | "recover") {
    setBusy(true);
    setError("");
    try {
      const result = await githubService.postIssue(orgId, postId, {
        action, repositoryId, reference, ...draft,
      });
      setState(result);
      if (result.issue || action === "create") setMode(null);
      if (!result.issue && action === "recover") setError("GitHub has no confirmed match yet. If the issue exists, paste its URL.");
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }

  const canSubmit = mode === "create"
    ? canCreate && !!repositoryId
    : !!reference.trim() && (!!repositoryId || /^https:\/\/github\.com\//i.test(reference.trim()));

  if (!state?.issue && !state?.pending && !enabled && !error) return null;

  return (
    <Dialog open={mode !== null} onOpenChange={open => { if (!open && !busy) setMode(null); }}>
      <div className="pd__field space-y-2">
        <span className="pd__field-label">Engineering issue</span>
        {state?.issue ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-xs font-medium text-muted-foreground">GitHub</span>
            <a className="text-sm underline underline-offset-2 break-all" href={state.issue.url} target="_blank" rel="noopener noreferrer">
              {state.issue.repository}#{state.issue.number}
            </a>
            <span className="text-sm text-muted-foreground" role="status">
              {state.issue.state === "open" ? "Open" : state.issue.state === "closed"
                ? state.issue.stateReason ? `Closed · ${closeReasons[state.issue.stateReason]}` : "Closed"
                : "GitHub status unavailable"}
            </span>
          </div>
        ) : state?.pending ? (
          <>
            <p className="text-sm text-muted-foreground">Creation is awaiting confirmation. Check GitHub or paste the issue URL to recover the link.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy || !enabled} onClick={() => submit("recover")}>Check GitHub</Button>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline" disabled={busy || !enabled} onClick={() => openGitHubForm("link")}>Link existing issue</Button>
              </DialogTrigger>
            </div>
          </>
        ) : enabled && state ? (
          <DialogTrigger asChild>
            <Button size="sm" variant="outline" onClick={() => { setError(""); setMode("choose"); }}>Add issue</Button>
          </DialogTrigger>
        ) : null}
        {!mode && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>

      <IssueDialogContent description={
        mode === "create"
          ? "Review what GitHub will receive. Add only details you can share with the selected repository. Faddy adds a hidden reference for recovery."
          : mode === "link"
            ? "Paste a GitHub issue URL or enter an issue number in the selected repository."
            : "Create an engineering issue or link one that already exists."
      }>
        {mode === "choose" && (
          <AddIssueChoices providers={[{ id: "github", name: "GitHub", chooseAction: openGitHubForm }]} />
        )}
        {(mode === "create" || mode === "link") && (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">
                GitHub · {mode === "create" ? "Create new issue" : "Link existing issue"}
              </p>
              {!state?.pending && (
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { setError(""); setMode("choose"); }}>
                  Back
                </Button>
              )}
            </div>
            <form className="space-y-3" onSubmit={event => { event.preventDefault(); if (!busy && canSubmit) void submit(mode); }}>
              <label className="grid gap-1 text-sm font-medium">
                Repository
                <select className="h-9 rounded-md border bg-background px-3" value={repositoryId}
                  disabled={busy || state?.pending} onChange={event => setRepositoryId(event.target.value)}>
                  <option value="">Select a repository</option>
                  {repos.map(repo => <option key={repo.id} value={repo.id}>{repo.name} · {repo.visibility}</option>)}
                </select>
              </label>
              {mode === "create" ? (
                <>
                  <label className="grid gap-1 text-sm font-medium">Title
                    <Input required maxLength={256} value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} />
                  </label>
                  <label className="grid gap-1 text-sm font-medium">Description
                    <Textarea rows={8} maxLength={12000} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} />
                  </label>
                  {!busy && !canCreate && !error && <p className="text-sm text-muted-foreground">Approve Issues write access in GitHub before creating an issue.</p>}
                </>
              ) : (
                <label className="grid gap-1 text-sm font-medium">GitHub issue URL or number
                  <Input required value={reference} onChange={event => setReference(event.target.value)} />
                </label>
              )}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={busy || !canSubmit}>
                {busy ? "Working…" : mode === "create" ? "Create issue" : "Link issue"}
              </Button>
            </form>
          </>
        )}
      </IssueDialogContent>
    </Dialog>
  );
}
