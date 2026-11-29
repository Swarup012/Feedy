'use client';

import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Copy, Check, Lock, BookOpen, Terminal, Code2, FileCode } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';

// ─────────────────────────────────────────────────────────────
// Copy button
// ─────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// Code block
// ─────────────────────────────────────────────────────────────

function CodeBlock({ title, children, hideHeader }: { title?: string; children: string; hideHeader?: boolean }) {
  return (
    <div className="rounded-xl border border-border/50 bg-zinc-950 dark:bg-zinc-900 overflow-hidden">
      {title && !hideHeader && (
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/30 bg-zinc-900 dark:bg-zinc-800">
          <span className="text-xs font-medium text-zinc-400">{title}</span>
          <CopyButton text={children} />
        </div>
      )}
      <pre className="p-4 text-[13px] leading-relaxed overflow-x-auto text-zinc-300">
        <code>{children}</code>
      </pre>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Language-aware code block
// ─────────────────────────────────────────────────────────────

type Language = 'curl' | 'node' | 'typescript';

const LANGUAGE_ICONS: Record<Language, React.ReactNode> = {
  curl: <Terminal className="h-3.5 w-3.5" />,
  node: <Code2 className="h-3.5 w-3.5" />,
  typescript: <FileCode className="h-3.5 w-3.5" />,
};

function CodeBlockMulti({
  title,
  examples,
  language,
}: {
  title?: string;
  examples: Record<Language, string>;
  language: Language;
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-zinc-950 dark:bg-zinc-900 overflow-hidden">
      {title && (
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/30 bg-zinc-900 dark:bg-zinc-800">
          <span className="text-xs font-medium text-zinc-400">{title}</span>
          <CopyButton text={examples[language]} />
        </div>
      )}
      <pre className="p-4 text-[13px] leading-relaxed overflow-x-auto text-zinc-300">
        <code>{examples[language]}</code>
      </pre>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Endpoint row
// ─────────────────────────────────────────────────────────────

function Endpoint({
  method,
  path,
  description,
  scopes,
  examples,
  response,
  language,
}: {
  method: string;
  path: string;
  description: string;
  scopes: string[];
  examples: Record<Language, string>;
  response: string;
  language: Language;
}) {
  const methodColors: Record<string, string> = {
    GET: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    POST: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    PATCH: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    DELETE: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
  };

  return (
    <div className="rounded-xl border border-border overflow-hidden bg-card">
      {/* Endpoint header */}
      <div className="flex flex-wrap items-center gap-3 px-5 py-4 bg-muted/30">
        <Badge
          className={`font-mono text-xs font-semibold px-2.5 py-1 border ${methodColors[method] || ''}`}
          variant="outline"
        >
          {method}
        </Badge>
        <code className="text-sm font-mono font-medium text-foreground">{path}</code>
        <div className="ml-auto flex gap-1.5">
          {scopes.map((s) => (
            <Badge key={s} variant="secondary" className="text-[10px] px-2 py-0.5 font-medium">
              {s}
            </Badge>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="px-5 py-5 space-y-4">
        <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        <div className="space-y-3">
          <CodeBlockMulti title="Request" examples={examples} language={language} />
          <CodeBlock title="Response">{response}</CodeBlock>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Examples
// ─────────────────────────────────────────────────────────────

const BASE = 'https://api.faddy.online';
const KEY = 'fdy_live_YOUR_KEY';

function examples(get: string, post?: { body: string; patch?: boolean; idempotencyKey?: string }): Record<Language, string> {
  const curlGet = `curl -H "Authorization: Bearer ${KEY}" \\
  ${BASE}${get}`;

  const nodeGet = `const res = await fetch('${BASE}${get}', {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
const data = await res.json();
console.log(data);`;

  const tsGet = `interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

const res = await fetch('${BASE}${get}', {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
const data: ApiResponse<unknown> = await res.json();
console.log(data);`;

  if (!post) {
    return { curl: curlGet, node: nodeGet, typescript: tsGet };
  }

  const method = post.patch ? 'PATCH' : 'POST';
  const curlPost = `curl -X ${method} \\
  -H "Authorization: Bearer ${KEY}" \\
  -H "Content-Type: application/json" \\
${post.idempotencyKey ? `  -H "Idempotency-Key: ${post.idempotencyKey}" \\
` : ''}  -d '${post.body}' \\
  ${BASE}${get}`;

  const nodePost = `const res = await fetch('${BASE}${get}', {
  method: '${method}',
  headers: {
    'Authorization': 'Bearer ${KEY}',
    'Content-Type': 'application/json'${post.idempotencyKey ? `,
    'Idempotency-Key': '${post.idempotencyKey}'` : ''}
  },
  body: JSON.stringify(${post.body})
});
const data = await res.json();
console.log(data);`;

  const tsPost = `interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

const res = await fetch('${BASE}${get}', {
  method: '${method}',
  headers: {
    'Authorization': 'Bearer ${KEY}',
    'Content-Type': 'application/json'${post.idempotencyKey ? `,
    'Idempotency-Key': '${post.idempotencyKey}'` : ''}
  },
  body: JSON.stringify(${post.body} as const)
});
const data: ApiResponse<unknown> = await res.json();
console.log(data);`;

  return { curl: curlPost, node: nodePost, typescript: tsPost };
}

// ─────────────────────────────────────────────────────────────
// Page data — all response shapes verified against real output
// ─────────────────────────────────────────────────────────────

const commentCreatedResponse = `{
  "success": true,
  "message": "Comment added",
  "data": {
    "comment": {
      "id": "89a99485-79fa-4170-8f6e-1b88ba162fd1",
      "post_id": "ec9f4d97-c054-4052-962f-c0c7346c3b36",
      "author_id": null,
      "content": "Thanks for the feedback!",
      "is_admin": false,
      "created_at": "2026-09-15T12:20:40.61535+00:00",
      "updated_at": "2026-09-15T12:20:40.61535+00:00",
      "parent_id": null,
      "like_count": 0,
      "tracking_code": null,
      "author": null
    }
  }
}`;

const endpoints = [
  {
    method: 'GET',
    path: '/api/v1/boards',
    description: 'List all boards in your organization.',
    scopes: ['boards:read'],
    examples: examples('/api/v1/boards'),
    response: `{
  "success": true,
  "message": "Boards retrieved",
  "data": {
    "boards": [
      {
        "id": "5d37ba74-ca2b-4ad5-a4ea-d6b8c300de73",
        "name": "Feature Requests",
        "slug": "feature-requests",
        "description": "Suggest new features",
        "is_private": false,
        "owner_id": "ccffc95b-8c67-43e1-901c-b8892d92d9fe",
        "created_at": "2026-09-13T00:20:03.211023+00:00",
        "updated_at": "2026-09-15T10:40:38.088199+00:00",
        "allow_anonymous": false,
        "icon": "Lightbulb",
        "post_count": 25,
        "organization_id": "34c02762-b708-4751-8b31-ef5b5c134925",
        "visible_to_roles": ["product_manager", "founder", "developer"]
      }
    ]
  }
}`,
  },
  {
    method: 'GET',
    path: '/api/v1/posts',
    description: 'List posts with optional filters. Supports pagination.',
    scopes: ['posts:read'],
    examples: {
      curl: `# List all posts
curl -H "Authorization: Bearer ${KEY}" \\
  ${BASE}/api/v1/posts

# Filter by board and status, paginated
curl -H "Authorization: Bearer ${KEY}" \\
  "${BASE}/api/v1/posts?boardId=abc-123&status=open&limit=10&offset=0"`,
      node: `// List all posts
let res = await fetch('${BASE}/api/v1/posts', {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
let data = await res.json();
console.log(data);

// Filter by board and status, paginated
const params = new URLSearchParams({
  boardId: 'abc-123',
  status: 'open',
  limit: '10',
  offset: '0'
});
res = await fetch(\`${BASE}/api/v1/posts?\${params}\`, {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
data = await res.json();
console.log(data);`,
      typescript: `interface Post {
  id: string;
  board_id: string;
  title: string;
  description: string;
  author_id: string;
  status: string;
  upvotes: number;
  comment_count: number;
  is_pinned: boolean;
  is_archived: boolean;
  needs_approval: boolean;
  created_at: string;
  updated_at: string;
  organization_id: string;
  images: string[];
  source: string;
  severity: string;
  ai_classification: string;
  author: { id: string; name: string; email: string } | null;
  board: { id: string; icon: string; name: string; slug: string };
}

interface ListResponse {
  success: boolean;
  message: string;
  data: { posts: Post[]; limit: number; offset: number };
}

// List all posts
let res = await fetch('${BASE}/api/v1/posts', {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
let data: ListResponse = await res.json();
console.log(data);

// Filter by board and status, paginated
const params = new URLSearchParams({
  boardId: 'abc-123',
  status: 'open',
  limit: '10',
  offset: '0'
});
res = await fetch(\`${BASE}/api/v1/posts?\${params}\`, {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
data = await res.json();
console.log(data);`,
    },
    response: `{
  "success": true,
  "message": "Posts retrieved",
  "data": {
    "posts": [
      {
        "id": "ec9f4d97-c054-4052-962f-c0c7346c3b36",
        "board_id": "5d37ba74-ca2b-4ad5-a4ea-d6b8c300de73",
        "title": "Dark mode support",
        "description": "Would love a dark theme",
        "author_id": "ccffc95b-8c67-43e1-901c-b8892d92d9fe",
        "status": "open",
        "upvotes": 42,
        "comment_count": 5,
        "is_pinned": false,
        "is_archived": false,
        "needs_approval": false,
        "created_at": "2026-09-14T06:23:41.460983+00:00",
        "updated_at": "2026-09-15T10:37:11.424539+00:00",
        "organization_id": "34c02762-b708-4751-8b31-ef5b5c134925",
        "images": [],
        "source": "web",
        "severity": "low",
        "ai_classification": "other",
        "author": {
          "id": "ccffc95b-8c67-43e1-901c-b8892d92d9fe",
          "name": "Jane",
          "email": "jane@example.com"
        },
        "board": {
          "id": "5d37ba74-ca2b-4ad5-a4ea-d6b8c300de73",
          "icon": "Lightbulb",
          "name": "Feature Requests",
          "slug": "feature-requests"
        }
      }
    ],
    "limit": 10,
    "offset": 0
  }
}`,
  },
  {
    method: 'GET',
    path: '/api/v1/posts/:id',
    description: 'Get a single post by ID.',
    scopes: ['posts:read'],
    examples: examples('/api/v1/posts/post-456'),
    response: `{
  "success": true,
  "message": "Post retrieved",
  "data": {
    "post": {
      "id": "ec9f4d97-c054-4052-962f-c0c7346c3b36",
      "board_id": "5d37ba74-ca2b-4ad5-a4ea-d6b8c300de73",
      "title": "Dark mode support",
      "description": "Would love a dark theme",
      "author_id": "ccffc95b-8c67-43e1-901c-b8892d92d9fe",
      "status": "open",
      "upvotes": 42,
      "comment_count": 5,
      "is_pinned": false,
      "is_archived": false,
      "needs_approval": false,
      "created_at": "2026-09-14T06:23:41.460983+00:00",
      "updated_at": "2026-09-15T10:37:11.424539+00:00",
      "organization_id": "34c02762-b708-4751-8b31-ef5b5c134925",
      "images": [],
      "source": "web",
      "severity": "low",
      "ai_classification": "other",
      "author": {
        "id": "ccffc95b-8c67-43e1-901c-b8892d92d9fe",
        "name": "Jane",
        "email": "jane@example.com",
        "avatar_url": "https://lh3.googleusercontent.com/..."
      },
      "board": {
        "id": "5d37ba74-ca2b-4ad5-a4ea-d6b8c300de73",
        "icon": "Lightbulb",
        "name": "Feature Requests",
        "slug": "feature-requests",
        "is_private": false
      }
    }
  }
}`,
  },
  {
    method: 'GET',
    path: '/api/v1/posts/:id/comments',
    description: 'Get all comments for a post.',
    scopes: ['posts:read'],
    examples: examples('/api/v1/posts/post-456/comments'),
    response: `{
  "success": true,
  "message": "Comments retrieved",
  "data": {
    "comments": [
      {
        "id": "89a99485-79fa-4170-8f6e-1b88ba162fd1",
        "post_id": "ec9f4d97-c054-4052-962f-c0c7346c3b36",
        "author_id": "ccffc95b-8c67-43e1-901c-b8892d92d9fe",
        "content": "Great idea!",
        "is_admin": true,
        "created_at": "2026-09-15T12:20:40.61535+00:00",
        "updated_at": "2026-09-15T12:20:40.61535+00:00",
        "parent_id": null,
        "like_count": 3,
        "tracking_code": null,
        "author": {
          "id": "ccffc95b-8c67-43e1-901c-b8892d92d9fe",
          "name": "Jane",
          "email": "jane@example.com"
        }
      }
    ]
  }
}`,
  },
  {
    method: 'POST',
    path: '/api/v1/posts',
    description: 'Create a new post. Webhooks fire automatically (post.created). Posts created through the API also fire post.created, so a Zap that creates posts in Faddy must filter out data.post.source = "api" to avoid loops. Optional attribution: author_name is stored on the post; author_email links (or creates) an end-user contact — existing contacts are never modified.',
    scopes: ['posts:write'],
    examples: examples('/api/v1/posts', {
      idempotencyKey: 'feature-created-event-123',
      body: `{
  "board_id": "abc-123",
  "title": "New feature",
  "description": "Details here",
  "author_name": "Jane Doe",
  "author_email": "jane@example.com"
}`,
    }),
    response: `{
  "success": true,
  "message": "Post created",
  "data": {
    "post": {
      "id": "f726bd3b-644c-425a-a339-6e55d8e7b7a2",
      "board_id": "5d37ba74-ca2b-4ad5-a4ea-d6b8c300de73",
      "title": "New feature",
      "description": "Details here",
      "author_id": null,
      "status": "open",
      "upvotes": 0,
      "comment_count": 0,
      "is_pinned": false,
      "is_archived": false,
      "needs_approval": false,
      "created_at": "2026-09-15T12:20:18.073355+00:00",
      "updated_at": "2026-09-15T12:20:18.073355+00:00",
      "organization_id": "34c02762-b708-4751-8b31-ef5b5c134925",
      "images": [],
      "source": "api",
      "severity": null,
      "ai_classification": null,
      "external_submitter_name": "Jane Doe",
      "org_end_user_id": "2a5c4e5c-9f6e-4a4b-9a4c-7e4b8f9d1c22",
      "author": null,
      "board": {
        "id": "5d37ba74-ca2b-4ad5-a4ea-d6b8c300de73",
        "name": "Feature Requests",
        "slug": "feature-requests"
      }
    }
  }
}`,
  },
  {
    method: 'PATCH',
    path: '/api/v1/posts/:id/status',
    description: 'Update a post\'s status. Webhooks fire automatically (post.status_changed).',
    scopes: ['posts:write'],
    examples: examples('/api/v1/posts/post-456/status', {
      body: `{
  "status": "in_progress",
  "note": "Starting work on this"
}`,
      patch: true,
    }),
    response: `{
  "success": true,
  "message": "Post status updated",
  "data": {
    "post": {
      "id": "f726bd3b-644c-425a-a339-6e55d8e7b7a2",
      "board_id": "5d37ba74-ca2b-4ad5-a4ea-d6b8c300de73",
      "title": "New feature",
      "description": "Details here",
      "author_id": null,
      "status": "in_progress",
      "upvotes": 0,
      "comment_count": 0,
      "is_pinned": false,
      "is_archived": false,
      "needs_approval": false,
      "created_at": "2026-09-15T12:20:18.073355+00:00",
      "updated_at": "2026-09-15T12:20:39.367974+00:00",
      "organization_id": "34c02762-b708-4751-8b31-ef5b5c134925",
      "images": [],
      "source": "api",
      "severity": "low",
      "ai_classification": "other"
    }
  }
}`,
  },
  {
    method: 'POST',
    path: '/api/v1/posts/:id/comments',
    description: 'Add a comment to a post. Webhooks fire automatically (comment.created).',
    scopes: ['comments:write'],
    examples: examples('/api/v1/posts/post-456/comments', {
      body: `{
  "content": "Thanks for the feedback!"
}`,
    }),
    response: commentCreatedResponse,
  },
  {
    method: 'POST',
    path: '/api/v1/comments',
    description: 'Add a comment with the target post_id in the JSON body. The post must belong to the API key’s organization.',
    scopes: ['comments:write'],
    examples: examples('/api/v1/comments', {
      idempotencyKey: 'comment-created-event-123',
      body: `{
  "post_id": "ec9f4d97-c054-4052-962f-c0c7346c3b36",
  "content": "Thanks for the feedback!"
}`,
    }),
    response: commentCreatedResponse,
  },
  {
    method: 'GET',
    path: '/api/v1/users',
    description: 'List end users in your organization. Supports pagination and optional exact-match filters.',
    scopes: ['users:read'],
    examples: {
      curl: `# List all users
curl -H "Authorization: Bearer ${KEY}" \\
  ${BASE}/api/v1/users

# Filter by email
curl -H "Authorization: Bearer ${KEY}" \\
  "${BASE}/api/v1/users?email=jane@example.com"

# Filter by external_user_id
curl -H "Authorization: Bearer ${KEY}" \\
  "${BASE}/api/v1/users?external_user_id=usr_abc"

# Paginated
curl -H "Authorization: Bearer ${KEY}" \\
  "${BASE}/api/v1/users?limit=10&offset=0"`,
      node: `// List all users
let res = await fetch('${BASE}/api/v1/users', {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
let data = await res.json();
console.log(data);

// Filter by email
const params = new URLSearchParams({ email: 'jane@example.com' });
res = await fetch(\`${BASE}/api/v1/users?\${params}\`, {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
data = await res.json();
console.log(data);`,
      typescript: `interface User {
  id: string;
  external_user_id: string;
  email: string;
  name: string;
  identity_type: string;
  custom_fields: Record<string, unknown>;
  created_at: string;
  last_seen_at: string;
}

interface ListResponse {
  success: boolean;
  message: string;
  data: { users: User[]; limit: number; offset: number };
}

// List all users
const res = await fetch('${BASE}/api/v1/users', {
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
const data: ListResponse = await res.json();
console.log(data);`,
    },
    response: `{
  "success": true,
  "message": "Users retrieved",
  "data": {
    "users": [
      {
        "id": "9e8f844b-76f3-4189-bd6c-5848e0bea205",
        "external_user_id": "usr_abc",
        "email": "jane@example.com",
        "name": "Jane",
        "identity_type": "verified",
        "custom_fields": {},
        "created_at": "2026-09-15T12:20:42.458248+00:00",
        "last_seen_at": "2026-09-15T12:20:41.993+00:00"
      }
    ],
    "limit": 25,
    "offset": 0
  }
}`,
  },
  {
    method: 'GET',
    path: '/api/v1/users/:id',
    description: 'Get a single end user by ID.',
    scopes: ['users:read'],
    examples: examples('/api/v1/users/9e8f844b-76f3-4189-bd6c-5848e0bea205'),
    response: `{
  "success": true,
  "message": "User retrieved",
  "data": {
    "user": {
      "id": "9e8f844b-76f3-4189-bd6c-5848e0bea205",
      "external_user_id": "usr_abc",
      "email": "jane@example.com",
      "name": "Jane",
      "identity_type": "verified",
      "custom_fields": {},
      "created_at": "2026-09-15T12:20:42.458248+00:00",
      "last_seen_at": "2026-09-15T12:20:41.993+00:00"
    }
  }
}`,
  },
  {
    method: 'POST',
    path: '/api/v1/users/identify',
    description: 'Upsert an end user identity into your organization.',
    scopes: ['users:write'],
    examples: examples('/api/v1/users/identify', {
      body: `{
  "external_user_id": "usr_abc",
  "email": "jane@example.com",
  "name": "Jane"
}`,
    }),
    response: `{
  "success": true,
  "message": "User identified",
  "data": {
    "user": {
      "id": "9e8f844b-76f3-4189-bd6c-5848e0bea205",
      "external_user_id": "usr_abc",
      "email": "jane@example.com",
      "name": "Jane",
      "identity_type": "verified",
      "custom_fields": {},
      "created_at": "2026-09-15T12:20:42.458248+00:00",
      "last_seen_at": "2026-09-15T12:20:41.993+00:00"
    }
  }
}`,
  },
  {
    method: 'POST',
    path: '/api/v1/webhooks',
    description:
      'Subscribe: create a webhook that delivers events (e.g. post.created) to your URL. HTTPS required. Subscribing again with the same key and active URL returns the existing webhook (200). The secret_key is not returned by the v1 API, and posts created with severity "high" do not fire post.created (use post.needs_attention).',
    scopes: ['webhooks:write'],
    examples: examples('/api/v1/webhooks', {
      body: `{
  "url": "https://hooks.example.com/faddy",
  "events": ["post.created"]
}`,
    }),
    response: `{
  "success": true,
  "message": "Webhook subscribed",
  "data": {
    "webhook": {
      "id": "8b0d7e4a-1f2c-4a6e-9f0e-3d5b7c9a1e44",
      "organization_id": "34c02762-b708-4751-8b31-ef5b5c134925",
      "name": "zapier-9f2c4e1a7b3d5e80",
      "url": "https://hooks.example.com/faddy",
      "type": "custom",
      "events": ["post.created"],
      "board_ids": null,
      "is_active": true,
      "is_verified": false,
      "description": null,
      "created_by": null,
      "created_at": "2026-10-01T12:05:11.482+00:00",
      "updated_at": "2026-10-01T12:05:11.482+00:00",
      "last_triggered_at": null,
      "total_deliveries": 0,
      "failed_deliveries": 0
    }
  }
}`,
  },
  {
    method: 'GET',
    path: '/api/v1/webhooks',
    description:
      'List the API-managed webhooks for your organization. Never exposes secret_key.',
    scopes: ['webhooks:read'],
    examples: examples('/api/v1/webhooks'),
    response: `{
  "success": true,
  "message": "Webhooks retrieved",
  "data": {
    "webhooks": [
      {
        "id": "8b0d7e4a-1f2c-4a6e-9f0e-3d5b7c9a1e44",
        "name": "zapier-9f2c4e1a7b3d5e80",
        "url": "https://hooks.example.com/faddy",
        "type": "custom",
        "events": ["post.created"],
        "board_ids": null,
        "is_active": true,
        "is_verified": false,
        "description": null,
        "created_by": null,
        "created_at": "2026-10-01T12:05:11.482+00:00",
        "updated_at": "2026-10-01T12:05:11.482+00:00",
        "last_triggered_at": null,
        "total_deliveries": 3,
        "failed_deliveries": 0
      }
    ]
  }
}`,
  },
  {
    method: 'DELETE',
    path: '/api/v1/webhooks/:id',
    description:
      'Unsubscribe: delete one of your organization\'s webhooks. Returns 404 for unknown ids or webhooks you do not manage.',
    scopes: ['webhooks:write'],
    examples: {
      curl: `curl -X DELETE \\
  -H "Authorization: Bearer ${KEY}" \\
  ${BASE}/api/v1/webhooks/8b0d7e4a-1f2c-4a6e-9f0e-3d5b7c9a1e44`,
      node: `const res = await fetch('${BASE}/api/v1/webhooks/8b0d7e4a-1f2c-4a6e-9f0e-3d5b7c9a1e44', {
  method: 'DELETE',
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
const data = await res.json();
console.log(data);`,
      typescript: `interface ApiResponse {
  success: boolean;
  message: string;
}

const res = await fetch('${BASE}/api/v1/webhooks/8b0d7e4a-1f2c-4a6e-9f0e-3d5b7c9a1e44', {
  method: 'DELETE',
  headers: { 'Authorization': 'Bearer ${KEY}' }
});
const data: ApiResponse = await res.json();
console.log(data);`,
    },
    response: `{
  "success": true,
  "message": "Webhook unsubscribed"
}`,
  },
];

// ─────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────

export default function ApiDocsPage() {
  const [lang, setLang] = useState<Language>('curl');

  return (
    <div className="min-h-full bg-background">
      <div className="container max-w-4xl mx-auto py-10 px-4">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">REST API v1</h1>
              <p className="text-sm text-muted-foreground">
                Programmatic access to your feedback data
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-4">
            <Badge variant="outline" className="text-xs font-mono">
              Base URL: {BASE}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              Pro Plan Required
            </Badge>
          </div>
        </div>

        {/* Auth section */}
        <div className="mb-8 rounded-xl border bg-card overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-4 border-b bg-muted/30">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Lock className="h-4 w-4 text-primary" />
            </div>
            <h2 className="font-semibold">Authentication</h2>
          </div>
          <div className="px-6 py-5 space-y-4 text-sm">
            <p className="text-muted-foreground">
              All requests require a Bearer token in the <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">Authorization</code> header.
              Generate keys in{' '}
              <Link href="/admin/organization?tab=api-keys" className="text-primary hover:underline font-medium">
                Organization Settings → API Keys
              </Link>.
            </p>
            <CodeBlock title="Header format">{`Authorization: Bearer fdy_live_YOUR_API_KEY`}</CodeBlock>
            <div className="grid grid-cols-2 gap-6 pt-2">
              <div className="space-y-2">
                <p className="font-medium text-xs uppercase tracking-wider text-muted-foreground">Key format</p>
                <ul className="text-xs text-muted-foreground space-y-1.5">
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">fdy_live_*</code>
                    <span>Production key</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">fdy_test_*</code>
                    <span>Legacy test keys are disabled</span>
                  </li>
                </ul>
              </div>
              <div className="space-y-2">
                <p className="font-medium text-xs uppercase tracking-wider text-muted-foreground">Scopes</p>
                <ul className="text-xs text-muted-foreground space-y-1.5">
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">boards:read</code>
                    <span>List boards</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">posts:read</code>
                    <span>List and retrieve posts + comments</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">posts:write</code>
                    <span>Create posts and update status</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">comments:write</code>
                    <span>Add comments</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">users:read</code>
                    <span>List and retrieve end users</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">users:write</code>
                    <span>Upsert end user identities</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">webhooks:read</code>
                    <span>List your organization's webhooks</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <code className="font-mono bg-muted px-1.5 py-0.5 rounded">webhooks:write</code>
                    <span>Subscribe and unsubscribe webhooks</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Rate limits */}
        <div className="mb-10 rounded-xl border bg-card overflow-hidden">
          <div className="px-6 py-4 border-b bg-muted/30">
            <h2 className="font-semibold">Rate Limits</h2>
          </div>
          <div className="px-6 py-5 space-y-4 text-sm">
            <p className="text-muted-foreground">
              API keys are rate limited per organization. Limits are returned in response headers:
            </p>
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-lg border p-3">
                <code className="text-xs font-mono font-medium">X-RateLimit-Limit</code>
                <p className="text-xs text-muted-foreground mt-1">Max requests per window</p>
              </div>
              <div className="rounded-lg border p-3">
                <code className="text-xs font-mono font-medium">X-RateLimit-Remaining</code>
                <p className="text-xs text-muted-foreground mt-1">Remaining in window</p>
              </div>
              <div className="rounded-lg border p-3">
                <code className="text-xs font-mono font-medium">X-RateLimit-Reset</code>
                <p className="text-xs text-muted-foreground mt-1">Unix timestamp when window resets</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Pro plan: 600 requests per minute. Returns <code className="font-mono bg-muted px-1 py-0.5 rounded">429</code> when exceeded.
            </p>
          </div>
        </div>

        <div className="mb-10 rounded-xl border bg-card p-6 text-sm">
          <h2 className="font-semibold mb-2">Idempotency</h2>
          <p className="text-muted-foreground">
            Add an optional <code>Idempotency-Key</code> header to <code>POST /api/v1/posts</code>,
            {' '}<code>POST /api/v1/comments</code>, or <code>POST /api/v1/posts/:id/comments</code>.
            Use 1–128 visible ASCII characters without commas. For retries, send the same key, body,
            and endpoint with the same API key. Within 24 hours the API returns the original
            {' '}<code>201</code> response. Using the key for a different request returns <code>409</code>.
            After 24 hours, the same key can create another record.
          </p>
        </div>

        {/* Endpoints */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Endpoints</h2>
            <Select value={lang} onValueChange={(v) => setLang(v as Language)}>
              <SelectTrigger className="h-9 w-[140px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="curl">
                  <span className="flex items-center gap-2"><Terminal className="h-3.5 w-3.5" /> cURL</span>
                </SelectItem>
                <SelectItem value="node">
                  <span className="flex items-center gap-2"><Code2 className="h-3.5 w-3.5" /> Node.js</span>
                </SelectItem>
                <SelectItem value="typescript">
                  <span className="flex items-center gap-2"><FileCode className="h-3.5 w-3.5" /> TypeScript</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Tabs defaultValue="read">
            <TabsList className="h-10">
              <TabsTrigger value="read" className="text-sm">Read</TabsTrigger>
              <TabsTrigger value="write" className="text-sm">Write</TabsTrigger>
            </TabsList>

            <TabsContent value="read" className="space-y-4 mt-4">
              {endpoints
                .filter((e) => e.method === 'GET')
                .map((ep, i) => (
                  <Endpoint key={i} {...ep} language={lang} />
                ))}
            </TabsContent>

            <TabsContent value="write" className="space-y-4 mt-4">
              {endpoints
                .filter((e) => e.method !== 'GET')
                .map((ep, i) => (
                  <Endpoint key={i} {...ep} language={lang} />
                ))}
            </TabsContent>
          </Tabs>
        </div>

        {/* Footer */}
        <div className="mt-12 pt-6 border-t text-center text-xs text-muted-foreground">
          API version: v1 · Base URL: <code className="font-mono">{BASE}</code>
        </div>
      </div>
    </div>
  );
}
