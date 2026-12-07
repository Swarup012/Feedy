"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { githubService, type GitHubPostIssue as IssueState, type GitHubRepository } from "@/services/githubService";

import { linearService, type LinearPostIssue, type LinearTeam } from "@/services/linearService";

type ProviderId = "github" | "linear";
const providerNames = { github: "GitHub", linear: "Linear" };

const closeReasons = {
  completed: "Completed",
  not_planned: "Not planned",
  duplicate: "Duplicate",
};

function message(error: unknown, provider: ProviderId = "github") {
  const response = error as { response?: { data?: { message?: string } } };
  return response.response?.data?.message || `${providerNames[provider]} could not be reached. Try again.`;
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
  id: ProviderId;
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
            onChange={event => setProviderId(event.target.value as ProviderId)}>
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
  const [linearState, setLinearState] = useState<LinearPostIssue>();
  const [provider, setProvider] = useState<ProviderId>("github");
  const [teams, setTeams] = useState<LinearTeam[]>([]);
  const [teamId, setTeamId] = useState("");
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
    void Promise.allSettled([
      githubService.postIssue(orgId, postId),
      linearService.postIssue(orgId, postId),
    ]).then(([github, linear]) => {
      if (!active) return;
      if (github.status === "fulfilled") setState(github.value);
      if (linear.status === "fulfilled") setLinearState(linear.value);
      if (github.status === "rejected" && (linear.status === "rejected" || !linear.value.issue)) {
        setError(message(github.reason));
      }
    });
    return () => { active = false; };
  }, [orgId, postId]);

  const linkedProvider = state?.issue ? "github" : linearState?.issue ? "linear" : null;
  useEffect(() => {
    if (!linkedProvider) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function refresh() {
      if (!document.hidden) {
        try {
          if (linkedProvider === "linear") {
            const value = await linearService.postIssue(orgId, postId);
            if (active && value.issue) setLinearState(value);
          } else {
            const value = await githubService.postIssue(orgId, postId);
            if (active) setState(value);
          }
        } catch {
          if (!active) return;
          if (linkedProvider === "linear") {
            setLinearState(current => current?.issue
              ? { ...current, issue: { ...current.issue, state: null } }
              : current);
          } else {
            setState(current => current?.issue
              ? { ...current, issue: { ...current.issue, state: null, stateReason: null } }
              : current);
          }
        }
      }
      if (active) timer = setTimeout(refresh, 30_000);
    }

    timer = setTimeout(refresh, 30_000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [linkedProvider, orgId, postId]);

  async function openForm(next: IssueAction, selectedProvider: ProviderId) {
    setProvider(selectedProvider);
    setMode(next);
    setDraft(seedGitHubDraft(postTitle));
    setError("");
    setReference("");
    setCanCreate(false);
    setRepos([]);
    setRepositoryId("");
    setTeams([]);
    setTeamId("");
    setBusy(true);
    try {
      if (selectedProvider === "linear") {
        if (next === "create") {
          const available = await linearService.teams(orgId);
          setTeams(available);
          setTeamId(available[0]?.id ?? "");
          if (!available.length) setError("No Linear teams are available to this connection.");
        }
        return;
      }
      const result = await githubService.repositories(orgId);
      setRepos(result.repositories);
      if (!result.repositories.length) setError("No authorized repositories with Issues enabled. Check the installation and verify access in Integrations.");
      setCanCreate(result.canCreate);
      setRepositoryId(state?.repositoryId || result.repositories[0]?.id || "");
    } catch (error) {
      setError(message(error, selectedProvider));
    } finally {
      setBusy(false);
    }
  }

  async function submit(action: "create" | "link" | "recover", selectedProvider = provider) {
    setBusy(true);
    setError("");
    try {
      if (selectedProvider === "linear") {
        const result = await linearService.postIssue(orgId, postId, { action, teamId, reference, ...draft });
        setLinearState({ ...result, enabled: linearState?.enabled });
        if (result.issue || result.pending || action === "create") setMode(null);
        if (!result.issue && action === "recover") setError("Linear has no confirmed match yet. Try checking again shortly.");
        return;
      }
      const result = await githubService.postIssue(orgId, postId, {
        action, repositoryId, reference, ...draft,
      });
      setState({ ...result, enabled: result.enabled ?? state?.enabled });
      if (result.issue || action === "create") setMode(null);
      if (!result.issue && action === "recover") setError("GitHub has no confirmed match yet. If the issue exists, paste its URL.");
    } catch (error) {
      setError(message(error, selectedProvider));
    } finally {
      setBusy(false);
    }
  }

  const providers: IssueProvider[] = [];
  if (state?.enabled) providers.push({ id: "github", name: "GitHub", chooseAction: action => openForm(action, "github") });
  if (linearState?.enabled) providers.push({ id: "linear", name: "Linear", chooseAction: action => openForm(action, "linear") });
  const isLinear = provider === "linear";
  const canSubmit = mode === "create"
    ? !!draft.title.trim() && (isLinear ? !!teamId : canCreate && !!repositoryId)
    : !!reference.trim() && (isLinear || !!repositoryId || /^https:\/\/github\.com\//i.test(reference.trim()));

  if (!state?.issue && !state?.pending && !linearState?.issue && !linearState?.pending && !providers.length && !error) return null;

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
        ) : linearState?.issue ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-xs font-medium text-muted-foreground">Linear</span>
            <a className="text-sm underline underline-offset-2 break-all" href={linearState.issue.url} target="_blank" rel="noopener noreferrer">
              {linearState.issue.identifier}
            </a>
            <span className="text-sm text-muted-foreground" role="status">
              {linearState.issue.state ?? "Linear status unavailable"}
            </span>
          </div>
        ) : linearState?.pending ? (
          <>
            <p className="text-sm text-muted-foreground">Linear creation is awaiting confirmation.</p>
            <Button size="sm" variant="outline" disabled={busy || !linearState.enabled} onClick={() => submit("recover", "linear")}>Check Linear</Button>
          </>
        ) : state?.pending ? (
          <>
            <p className="text-sm text-muted-foreground">Creation is awaiting confirmation. Check GitHub or paste the issue URL to recover the link.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy || !state.enabled} onClick={() => submit("recover", "github")}>Check GitHub</Button>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline" disabled={busy || !state.enabled} onClick={() => openForm("link", "github")}>Link existing issue</Button>
              </DialogTrigger>
            </div>
          </>
        ) : providers.length ? (
          <DialogTrigger asChild>
            <Button size="sm" variant="outline" onClick={() => { setError(""); setMode("choose"); }}>Add issue</Button>
          </DialogTrigger>
        ) : null}
        {!mode && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>

      <IssueDialogContent description={
        mode === "create"
          ? isLinear
            ? "Review what Linear will receive. Add only details you can share with the selected team."
            : "Review what GitHub will receive. Add only details you can share with the selected repository. Faddy adds a hidden reference for recovery."
          : mode === "link"
            ? isLinear
              ? "Paste a Linear issue URL or enter an issue identifier from the connected workspace."
              : "Paste a GitHub issue URL or enter an issue number in the selected repository."
            : "Create an engineering issue or link one that already exists."
      }>
        {mode === "choose" && providers.length > 0 && (
          <AddIssueChoices providers={providers} />
        )}
        {(mode === "create" || mode === "link") && (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">
                {providerNames[provider]} · {mode === "create" ? "Create new issue" : "Link existing issue"}
              </p>
              {!state?.pending && (
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { setError(""); setMode("choose"); }}>
                  Back
                </Button>
              )}
            </div>
            <form className="space-y-3" onSubmit={event => { event.preventDefault(); if (!busy && canSubmit) void submit(mode); }}>
              {isLinear && mode === "create" && (
                <label className="grid gap-1 text-sm font-medium">
                  Team
                  <select className="h-9 rounded-md border bg-background px-3" value={teamId}
                    disabled={busy} onChange={event => setTeamId(event.target.value)}>
                    <option value="">Select a team</option>
                    {teams.map(team => <option key={team.id} value={team.id}>{team.name} · {team.key}</option>)}
                  </select>
                </label>
              )}
              {!isLinear && <label className="grid gap-1 text-sm font-medium">
                Repository
                <select className="h-9 rounded-md border bg-background px-3" value={repositoryId}
                  disabled={busy || state?.pending} onChange={event => setRepositoryId(event.target.value)}>
                  <option value="">Select a repository</option>
                  {repos.map(repo => <option key={repo.id} value={repo.id}>{repo.name} · {repo.visibility}</option>)}
                </select>
              </label>}
              {mode === "create" ? (
                <>
                  <label className="grid gap-1 text-sm font-medium">Title
                    <Input required maxLength={256} value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} />
                  </label>
                  <label className="grid gap-1 text-sm font-medium">Description
                    <Textarea rows={8} maxLength={12000} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} />
                  </label>
                  {!isLinear && !busy && !canCreate && !error && <p className="text-sm text-muted-foreground">Approve Issues write access in GitHub before creating an issue.</p>}
                </>
              ) : (
                <label className="grid gap-1 text-sm font-medium">{isLinear ? "Linear issue URL or identifier" : "GitHub issue URL or number"}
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
