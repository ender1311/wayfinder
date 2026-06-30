'use client';

import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import { useAuth } from '@/providers/AuthProvider';
import BrazeLiquidBuilder from '@/components/BrazeLiquidBuilder';
import { useCurrentOrigin } from '@/lib/hooks/use-current-origin';
import { PageHero } from '@/components/PageHero';

type CopyableCodeBlockProps = {
  value: string;
  as?: 'pre' | 'p';
  className?: string;
  codeClassName?: string;
};

function CopyableCodeBlock({
  value,
  as = 'pre',
  className = '',
  codeClassName = '',
}: CopyableCodeBlockProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeout = window.setTimeout(() => setCopied(false), 1800);

    return () => window.clearTimeout(timeout);
  }, [copied]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch (error) {
      console.error('Failed to copy code block', error);
    }
  };

  const contentClasses = `block overflow-x-auto whitespace-pre-wrap break-all pr-20 ${codeClassName}`.trim();

  return (
    <div className={`group relative overflow-hidden ${className}`.trim()}>
      <button
        type="button"
        onClick={handleCopy}
        aria-live="polite"
        aria-label={copied ? 'Copied to clipboard' : 'Copy to clipboard'}
        className={`absolute right-3 top-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-all duration-300 ${
          copied
            ? 'border-off-white/40 bg-off-white text-charcoal'
            : 'border-off-white/15 bg-off-white/10 text-off-white/75 hover:border-off-white/30 hover:bg-off-white/15 hover:text-off-white'
        }`}
      >
        <span
          className={`inline-block h-2 w-2 rounded-full transition-all duration-300 ${
            copied ? 'scale-125 bg-ink' : 'bg-off-white/50'
          }`}
        />
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
      {as === 'p' ? (
        <p className={`${contentClasses}`.trim()}>{value}</p>
      ) : (
        <pre className={`${contentClasses}`.trim()}>
          <code>{value}</code>
        </pre>
      )}
    </div>
  );
}

const METHOD_STYLES: Record<string, string> = {
  GET: 'bg-[var(--color-green-10)] text-[var(--color-green-30)]',
  POST: 'bg-[var(--color-blue-10)] text-[var(--color-blue-30)]',
  PATCH: 'bg-[var(--color-orange-10)] text-[var(--color-orange-30)]',
  DELETE: 'bg-[var(--color-orange-10)] text-[var(--color-orange-40)]',
};

const METHOD_LEFT_BORDER: Record<string, string> = {
  GET: 'border-l-[var(--color-green-30)]',
  POST: 'border-l-[var(--color-blue-30)]',
  PATCH: 'border-l-[var(--color-orange-30)]',
  DELETE: 'border-l-[var(--color-orange-40)]',
};

function MethodBadge({ method }: { method: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${METHOD_STYLES[method] ?? 'bg-[rgba(18,18,18,0.06)] text-charcoal'}`}>
      {method}
    </span>
  );
}

type EndpointCardProps = {
  method: string;
  path: string;
  description: string;
  response: string;
  example: string;
  requestBody?: string;
};

function EndpointCard({ method, path, description, response, example, requestBody }: EndpointCardProps) {
  const leftBorder = METHOD_LEFT_BORDER[method] ?? 'border-l-border';
  return (
    <div className={`rounded-[var(--yv-radius-container)] border border-border border-l-4 ${leftBorder} bg-white p-6`}>
      <div className="flex flex-wrap items-center gap-2">
        <MethodBadge method={method} />
        <code className="text-sm font-semibold text-charcoal">{path}</code>
      </div>
      <p className="mt-3 text-sm text-muted">{description}</p>
      <div className={`mt-4 grid gap-4 ${requestBody ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
        {requestBody && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Request Body</p>
            <pre className="yv-code mt-2 rounded-[18px] px-4 py-3 text-xs">{requestBody}</pre>
          </div>
        )}
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Response</p>
          <pre className="yv-code mt-2 rounded-[18px] px-4 py-3 text-xs">{response}</pre>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Example</p>
          <CopyableCodeBlock
            value={example}
            className="yv-code mt-2 rounded-[18px] px-4 py-3 text-xs"
            codeClassName="text-xs"
          />
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-xl font-semibold tracking-[-0.03em] text-charcoal">{children}</h2>;
}

export default function ApiDocsPage() {
  const { user } = useAuth();
  const baseUrl = useCurrentOrigin('https://wayfinder.youversion.com');

  return (
    <>
      {user && <Navigation user={user} />}
      <div className="yv-shell yv-page">
        <div className="mx-auto max-w-5xl space-y-10">

          <PageHero
            eyebrow="API reference"
            title="Wayfinder API"
            description="REST endpoints for plan data, Branch deep links, collections, and admin operations."
          />

          {/* Header */}
          <section className="grid gap-4 rounded-[var(--yv-radius-container)] border border-border bg-white p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">
                  Base URL
                </p>
                <p className="yv-code mt-2 rounded-[18px] px-3 py-2 font-mono text-sm">
                  {baseUrl}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">
                  Authentication
                </p>
                <p className="mt-2 text-sm text-muted">
                  All endpoints are public. User-scoped routes under <code className="font-mono">/api/user/*</code> require an active session.
                </p>
              </div>
            </div>
            <div className="grid gap-3 text-sm text-muted">
              <p>
                Some server-handled endpoints are rate limited. If you receive a <span className="font-semibold">429</span>, honor the{' '}
                <span className="font-semibold">Retry-After</span> header before retrying.
              </p>
              <p>
                Responses are JSON. Check status codes and handle both <span className="font-semibold">message</span> and{' '}
                <span className="font-semibold">error</span> fields in error payloads.
              </p>
            </div>
          </section>

          {/* ── Braze Delivery ── */}
          <section className="space-y-4">
            <SectionHeading>Braze Delivery</SectionHeading>
            <p className="text-sm text-muted">Public CDN-cached endpoints optimized for Braze campaign webhooks. These routes intentionally bypass app proxy so cache hits avoid request-time compute.</p>

            <EndpointCard
              method="GET"
              path="/api/braze/plans/languages"
              description="Returns supported language tags and curated language sets."
              response={`{
  "language_tags": ["en", "es", "fr", ...],
  "language_sets": {
    "top4": ["en", "es", "fr", "pt"]
  }
}`}
              example={`curl "${baseUrl}/api/braze/plans/languages"`}
            />

            <EndpointCard
              method="GET"
              path="/api/braze/plans/details/{id}"
              description="Fetches plan details from YouVersion by plan ID."
              response={`{
  "id": "81",
  "title": "Bible Plan Name",
  "url": "https://www.bible.com/reading-plans/81"
}`}
              example={`curl "${baseUrl}/api/braze/plans/details/81"`}
            />

            <EndpointCard
              method="GET"
              path="/api/braze/plans/{planId}"
              description="Fetches plan details by plan ID (alias for details)."
              response={`{
  "id": "46440",
  "title": "Bible Plan Name",
  "url": "https://www.bible.com/reading-plans/46440"
}`}
              example={`curl "${baseUrl}/api/braze/plans/46440"`}
            />

            <EndpointCard
              method="GET"
              path="/api/braze/plans/collections/{setId}"
              description="Returns all collections for a set grouped by language."
              response={`{
  "set_id": 2,
  "slug": "prayer",
  "collections": [
    {"language": "en", "collection_id": "12345", "url": "https://www.bible.com/..."}
  ]
}`}
              example={`curl "${baseUrl}/api/braze/plans/collections/2"`}
            />

            <EndpointCard
              method="GET"
              path="/api/braze/plans/collections/validate/{setId}"
              description="Lightweight validation to confirm a collection set ID exists."
              response={`{
  "valid": true,
  "slug": "prayer"
}`}
              example={`curl "${baseUrl}/api/braze/plans/collections/validate/2"`}
            />

            <EndpointCard
              method="GET"
              path="/api/braze/plans/{planId}/collections"
              description="Lists collection sets containing a specific plan."
              response={`{
  "plan_id": "46440",
  "collections": [
    {"set_id": "2", "title": "Prayer"}
  ]
}`}
              example={`curl "${baseUrl}/api/braze/plans/46440/collections"`}
            />

            <EndpointCard
              method="GET"
              path="/api/braze/plans/{planId}/sets/{setId}"
              description="Returns whether the plan belongs to the collection set."
              response={`{
  "exists": true
}`}
              example={`curl "${baseUrl}/api/braze/plans/46440/sets/2"`}
            />

            <EndpointCard
              method="GET"
              path="/api/braze/plans/{planId}/in-any-set?ids={setId1,setId2,...}"
              description="Returns true if the plan belongs to any of the given collection sets. Accepts 1–20 comma-separated set IDs."
              response={`{
  "exists": true
}`}
              example={`curl "${baseUrl}/api/braze/plans/46440/in-any-set?ids=2,3,680"`}
            />
          </section>

          {/* ── Plans (Public) ── */}
          <section className="space-y-4">
            <SectionHeading>Plans</SectionHeading>
            <p className="text-sm text-muted">Public plan data endpoints with server-side caching.</p>

            <EndpointCard
              method="GET"
              path="/api/plans/languages"
              description="Returns supported language tags and curated language sets."
              response={`{
  "language_tags": ["en", "es", "fr", ...],
  "language_sets": {
    "top4": ["en", "es", "fr", "pt"]
  }
}`}
              example={`curl "${baseUrl}/api/plans/languages"`}
            />

            <EndpointCard
              method="GET"
              path="/api/plans/details/{id}"
              description="Fetches plan details from YouVersion by plan ID."
              response={`{
  "id": "81",
  "title": "Bible Plan Name",
  "url": "https://www.bible.com/reading-plans/81"
}`}
              example={`curl "${baseUrl}/api/plans/details/81"`}
            />

            <EndpointCard
              method="GET"
              path="/api/plans/collections/{setId}"
              description="Returns collections for a set. Add ?refresh=true to bypass cache."
              response={`{
  "set_id": 2,
  "slug": "prayer",
  "cached": true,
  "collections": [
    {"language": "en", "collection_id": "12345"}
  ]
}`}
              example={`curl "${baseUrl}/api/plans/collections/2"`}
            />

            <EndpointCard
              method="GET"
              path="/api/plans/collections/validate/{setId}"
              description="Lightweight validation to confirm a collection set ID exists."
              response={`{
  "valid": true,
  "slug": "prayer"
}`}
              example={`curl "${baseUrl}/api/plans/collections/validate/2"`}
            />

            <EndpointCard
              method="GET"
              path="/api/plans/{planId}/collections"
              description="Lists collection sets containing a specific plan."
              response={`{
  "plan_id": "46440",
  "collections": [
    {"set_id": "2", "title": "Prayer"}
  ]
}`}
              example={`curl "${baseUrl}/api/plans/46440/collections"`}
            />

            <EndpointCard
              method="GET"
              path="/api/plans/{planId}/sets/{setId}"
              description="Returns whether the plan belongs to the collection set."
              response={`{
  "exists": true
}`}
              example={`curl "${baseUrl}/api/plans/46440/sets/2"`}
            />

            <EndpointCard
              method="POST"
              path="/api/plans/process"
              description="Processes plans for a collection set. Resource-intensive with server-side caching. Admin-only."
              requestBody={`{
  "set_id": 2,
  "target_langs": ["en", "es"],
  "plan_limit": 24,
  "plan_array_limit": 8
}`}
              response={`{
  "set_id": 2,
  "slug": "prayer",
  "cached": true,
  "plans_by_language": {
    "en": [{"id": "81", "title": "..."}]
  }
}`}
              example={`curl -X POST "${baseUrl}/api/plans/process" \\
  -H "Content-Type: application/json" \\
  -d '{"set_id": 2, "target_langs": ["en"]}'`}
            />
          </section>

          {/* ── Admin Plans ── */}
          <section className="space-y-4">
            <SectionHeading>Admin Plans</SectionHeading>
            <p className="text-sm text-muted">Internal plan management endpoints. Mirror public plan routes with no caching.</p>

            <EndpointCard
              method="GET"
              path="/api/admin/plans/languages"
              description="Returns supported language tags and curated language sets."
              response={`{
  "language_tags": ["en", "es", "fr", ...],
  "language_sets": {
    "top4": ["en", "es", "fr", "pt"]
  }
}`}
              example={`curl "${baseUrl}/api/admin/plans/languages"`}
            />

            <EndpointCard
              method="GET"
              path="/api/admin/plans/details/{id}"
              description="Fetches plan details from YouVersion by plan ID."
              response={`{
  "id": "81",
  "title": "Bible Plan Name",
  "url": "https://www.bible.com/reading-plans/81"
}`}
              example={`curl "${baseUrl}/api/admin/plans/details/81"`}
            />

            <EndpointCard
              method="GET"
              path="/api/admin/plans/{planId}"
              description="Fetches plan details by plan ID."
              response={`{
  "id": "46440",
  "title": "Bible Plan Name",
  "url": "https://www.bible.com/reading-plans/46440"
}`}
              example={`curl "${baseUrl}/api/admin/plans/46440"`}
            />

            <EndpointCard
              method="GET"
              path="/api/admin/plans/collections/{setId}"
              description="Returns collections for a set grouped by language."
              response={`{
  "set_id": 2,
  "slug": "prayer",
  "collections": [
    {"language": "en", "collection_id": "12345"}
  ]
}`}
              example={`curl "${baseUrl}/api/admin/plans/collections/2"`}
            />

            <EndpointCard
              method="GET"
              path="/api/admin/plans/collections/validate/{setId}"
              description="Validates that a collection set ID exists."
              response={`{
  "valid": true,
  "slug": "prayer"
}`}
              example={`curl "${baseUrl}/api/admin/plans/collections/validate/2"`}
            />

            <EndpointCard
              method="GET"
              path="/api/admin/plans/{planId}/collections"
              description="Lists collection sets containing a specific plan."
              response={`{
  "plan_id": "46440",
  "collections": [
    {"set_id": "2", "title": "Prayer"}
  ]
}`}
              example={`curl "${baseUrl}/api/admin/plans/46440/collections"`}
            />

            <EndpointCard
              method="GET"
              path="/api/admin/plans/{planId}/sets/{setId}"
              description="Checks whether a plan belongs to a collection set (direct DB lookup)."
              response={`{
  "exists": true
}`}
              example={`curl "${baseUrl}/api/admin/plans/46440/sets/2"`}
            />

            <EndpointCard
              method="POST"
              path="/api/admin/plans/process"
              description="Processes plans for a collection set. No caching — always fetches fresh data."
              requestBody={`{
  "set_id": 2,
  "target_langs": ["en", "es"],
  "plan_limit": 10000,
  "plan_array_limit": 10000
}`}
              response={`{
  "set_id": 2,
  "slug": "prayer",
  "plans_by_language": {
    "en": [{"id": "81", "title": "..."}]
  }
}`}
              example={`curl -X POST "${baseUrl}/api/admin/plans/process" \\
  -H "Content-Type: application/json" \\
  -d '{"set_id": 2, "target_langs": ["en"]}'`}
            />
          </section>

          {/* ── Plan Collections ── */}
          <section className="space-y-4">
            <SectionHeading>Plan Collections</SectionHeading>
            <p className="text-sm text-muted">Manage plan-to-collection-set mappings.</p>

            <EndpointCard
              method="POST"
              path="/api/admin/plan-collections"
              description="Creates a plan-to-collection mapping."
              requestBody={`{
  "plan_id": "46440",
  "set_id": "2",
  "title": "Prayer Plan"
}`}
              response={`{
  "success": true,
  "id": "46440_2"
}`}
              example={`curl -X POST "${baseUrl}/api/admin/plan-collections" \\
  -H "Content-Type: application/json" \\
  -d '{"plan_id": "46440", "set_id": "2", "title": "Prayer Plan"}'`}
            />

            <EndpointCard
              method="DELETE"
              path="/api/admin/plan-collections"
              description="Deletes a plan-to-collection mapping."
              requestBody={`{
  "plan_id": "46440",
  "set_id": "2"
}`}
              response={`{
  "success": true
}`}
              example={`curl -X DELETE "${baseUrl}/api/admin/plan-collections" \\
  -H "Content-Type: application/json" \\
  -d '{"plan_id": "46440", "set_id": "2"}'`}
            />

            <EndpointCard
              method="POST"
              path="/api/admin/plan-collections/import"
              description="Bulk import/upsert plan-to-collection mappings."
              requestBody={`{
  "mappings": [
    {"plan_id": "46440", "set_id": "2", "title": "Prayer"}
  ]
}`}
              response={`{
  "success": true,
  "imported": 1
}`}
              example={`curl -X POST "${baseUrl}/api/admin/plan-collections/import" \\
  -H "Content-Type: application/json" \\
  -d '{"mappings": [{"plan_id": "46440", "set_id": "2", "title": "Prayer"}]}'`}
            />
          </section>

          {/* ── Master Collections ── */}
          <section className="space-y-4">
            <SectionHeading>Master Collections</SectionHeading>
            <p className="text-sm text-muted">Manage the master list of collection sets.</p>

            <EndpointCard
              method="GET"
              path="/api/master-collections"
              description="Lists all master collections."
              response={`{
  "collections": [
    {"id": 2, "slug": "prayer", "title": "Prayer", "category": "topic"}
  ]
}`}
              example={`curl "${baseUrl}/api/master-collections"`}
            />

            <EndpointCard
              method="POST"
              path="/api/master-collections"
              description="Adds a new master collection."
              requestBody={`{
  "id": 99,
  "slug": "new-collection",
  "title": "New Collection",
  "category": "topic"
}`}
              response={`{
  "collections": [...]
}`}
              example={`curl -X POST "${baseUrl}/api/master-collections" \\
  -H "Content-Type: application/json" \\
  -d '{"id": 99, "slug": "new-collection", "title": "New Collection"}'`}
            />
          </section>

          {/* ── Branch / Deep Links ── */}
          <section className="space-y-4">
            <SectionHeading>Branch / Deep Links</SectionHeading>
            <p className="text-sm text-muted">Create Branch.io deep links and fetch link analytics.</p>

            <EndpointCard
              method="POST"
              path="/api/branch"
              description="Creates a Branch.io deep link with the given parameters."
              requestBody={`{
  "fallbackUrl": "https://www.bible.com/reading-plans/81",
  "campaign": "my-campaign",
  "channel": "email",
  "feature": "reading-plan",
  "tags": ["prayer"],
  "data": {}
}`}
              response={`{
  "url": "https://wayfinder.sc.link/abc123",
  "branchLinkId": "1234567890"
}`}
              example={`curl -X POST "${baseUrl}/api/branch" \\
  -H "Content-Type: application/json" \\
  -d '{"fallbackUrl": "https://www.bible.com/reading-plans/81", "campaign": "test"}'`}
            />

            <EndpointCard
              method="GET"
              path="/api/branch/analytics?linkId={linkId}&startDate={iso}&endDate={iso}"
              description="Fetches click analytics for a saved Branch link. Requires active session. Date params optional (default: last 30 days)."
              response={`{
  "linkId": "abc123",
  "branchLinkId": "1234567890",
  "startDate": "2026-05-06T00:00:00.000Z",
  "endDate": "2026-06-05T00:00:00.000Z",
  "clicks": 150
}`}
              example={`curl "${baseUrl}/api/branch/analytics?linkId=abc123"`}
            />

            <EndpointCard
              method="POST"
              path="/api/branch/custom"
              description="Creates a Branch.io deep link with explicit desktop/iOS/Android URLs. Admin-only."
              requestBody={`{
  "url": "https://www.bible.com/reading-plans/81",
  "iosUrl": "https://apps.apple.com/...",
  "androidUrl": "https://play.google.com/...",
  "campaign": "my-campaign",
  "channel": "email",
  "feature": "reading-plan",
  "tags": ["prayer"]
}`}
              response={`{
  "url": "https://wayfinder.sc.link/abc123",
  "branchLinkId": "1234567890"
}`}
              example={`curl -X POST "${baseUrl}/api/branch/custom" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://www.bible.com/", "campaign": "test"}'`}
            />
          </section>

          {/* ── User Data ── */}
          <section className="space-y-4">
            <SectionHeading>User Data</SectionHeading>
            <p className="text-sm text-muted">User-scoped preferences and saved links. Requires an active session.</p>

            <EndpointCard
              method="GET"
              path="/api/user/versions"
              description="Lists the current user&apos;s saved Bible versions."
              response={`{
  "versions": [
    {"id": "111", "name": "NIV"}
  ]
}`}
              example={`curl "${baseUrl}/api/user/versions"`}
            />

            <EndpointCard
              method="POST"
              path="/api/user/versions"
              description="Adds a Bible version to the user&apos;s list."
              requestBody={`{
  "id": "111",
  "name": "NIV"
}`}
              response={`{
  "versions": [
    {"id": "111", "name": "NIV"}
  ]
}`}
              example={`curl -X POST "${baseUrl}/api/user/versions" \\
  -H "Content-Type: application/json" \\
  -d '{"id": "111", "name": "NIV"}'`}
            />

            <EndpointCard
              method="PATCH"
              path="/api/user/versions"
              description="Updates a saved Bible version&apos;s name."
              requestBody={`{
  "id": "111",
  "name": "NIV (Updated)"
}`}
              response={`{
  "versions": [...]
}`}
              example={`curl -X PATCH "${baseUrl}/api/user/versions" \\
  -H "Content-Type: application/json" \\
  -d '{"id": "111", "name": "NIV (Updated)"}'`}
            />

            <EndpointCard
              method="DELETE"
              path="/api/user/versions"
              description="Removes a Bible version from the user&apos;s list."
              requestBody={`{
  "id": "111"
}`}
              response={`{
  "versions": [...]
}`}
              example={`curl -X DELETE "${baseUrl}/api/user/versions" \\
  -H "Content-Type: application/json" \\
  -d '{"id": "111"}'`}
            />

            <EndpointCard
              method="GET"
              path="/api/user/collections"
              description="Lists the current user&apos;s saved collections."
              response={`{
  "collections": [
    {"id": 2, "title": "Prayer", "slug": "prayer"}
  ]
}`}
              example={`curl "${baseUrl}/api/user/collections"`}
            />

            <EndpointCard
              method="POST"
              path="/api/user/collections"
              description="Adds a collection to the user&apos;s list."
              requestBody={`{
  "id": 2,
  "title": "Prayer",
  "slug": "prayer"
}`}
              response={`{
  "collections": [...]
}`}
              example={`curl -X POST "${baseUrl}/api/user/collections" \\
  -H "Content-Type: application/json" \\
  -d '{"id": 2, "title": "Prayer", "slug": "prayer"}'`}
            />

            <EndpointCard
              method="PATCH"
              path="/api/user/collections"
              description="Updates a saved collection&apos;s title."
              requestBody={`{
  "id": 2,
  "title": "Prayer (Updated)"
}`}
              response={`{
  "collections": [...]
}`}
              example={`curl -X PATCH "${baseUrl}/api/user/collections" \\
  -H "Content-Type: application/json" \\
  -d '{"id": 2, "title": "Prayer (Updated)"}'`}
            />

            <EndpointCard
              method="DELETE"
              path="/api/user/collections"
              description="Removes a collection from the user&apos;s list."
              requestBody={`{
  "id": 2
}`}
              response={`{
  "collections": [...]
}`}
              example={`curl -X DELETE "${baseUrl}/api/user/collections" \\
  -H "Content-Type: application/json" \\
  -d '{"id": 2}'`}
            />

            <EndpointCard
              method="GET"
              path="/api/user/links"
              description="Lists the current user&apos;s saved deep links."
              response={`{
  "links": [
    {"id": "abc123", "branchUrl": "https://wayfinder.sc.link/abc", "campaign": "test"}
  ]
}`}
              example={`curl "${baseUrl}/api/user/links"`}
            />

            <EndpointCard
              method="POST"
              path="/api/user/links"
              description="Saves a new deep link to the user&apos;s history."
              requestBody={`{
  "branchUrl": "https://wayfinder.sc.link/abc",
  "fallbackUrl": "https://www.bible.com/...",
  "campaign": "test",
  "channel": "email",
  "feature": "reading-plan",
  "tags": [],
  "data": {},
  "source": "wayfinder",
  "title": "My Link"
}`}
              response={`{
  "id": "abc123",
  "links": [...]
}`}
              example={`curl -X POST "${baseUrl}/api/user/links" \\
  -H "Content-Type: application/json" \\
  -d '{"branchUrl": "https://wayfinder.sc.link/abc", "fallbackUrl": "https://www.bible.com/reading-plans/81", "campaign": "test"}'`}
            />
          </section>

          {/* ── Notifications ── */}
          <section className="space-y-4">
            <SectionHeading>Notifications</SectionHeading>
            <p className="text-sm text-muted">Manage Teams webhook notifications for plan processing.</p>

            <EndpointCard
              method="GET"
              path="/api/admin/notifications"
              description="Lists all configured Teams webhooks."
              response={`{
  "success": true,
  "webhooks": [
    {"id": "abc", "webhookUrl": "https://...", "channelName": "General"}
  ]
}`}
              example={`curl "${baseUrl}/api/admin/notifications"`}
            />

            <EndpointCard
              method="POST"
              path="/api/admin/notifications"
              description="Registers a new Teams webhook. Requires active session."
              requestBody={`{
  "webhookUrl": "https://outlook.office.com/webhook/...",
  "channelName": "General"
}`}
              response={`{
  "success": true,
  "id": "abc123"
}`}
              example={`curl -X POST "${baseUrl}/api/admin/notifications" \\
  -H "Content-Type: application/json" \\
  -d '{"webhookUrl": "https://outlook.office.com/webhook/...", "channelName": "General"}'`}
            />

            <EndpointCard
              method="DELETE"
              path="/api/admin/notifications"
              description="Removes a Teams webhook by ID."
              requestBody={`{
  "webhookId": "abc123"
}`}
              response={`{
  "success": true
}`}
              example={`curl -X DELETE "${baseUrl}/api/admin/notifications" \\
  -H "Content-Type: application/json" \\
  -d '{"webhookId": "abc123"}'`}
            />

            <EndpointCard
              method="POST"
              path="/api/admin/notifications/send"
              description="Sends a notification to all active Teams webhooks."
              response={`{
  "success": true,
  "message": "Sent to 2 webhooks.",
  "commitCount": 5,
  "sentCount": 2,
  "failedCount": 0
}`}
              example={`curl -X POST "${baseUrl}/api/admin/notifications/send"`}
            />

            <EndpointCard
              method="POST"
              path="/api/admin/notifications/test"
              description="Sends a test notification to a specific webhook."
              requestBody={`{
  "webhookId": "abc123"
}`}
              response={`{
  "success": true,
  "message": "Test notification sent successfully."
}`}
              example={`curl -X POST "${baseUrl}/api/admin/notifications/test" \\
  -H "Content-Type: application/json" \\
  -d '{"webhookId": "abc123"}'`}
            />
          </section>

          {/* ── Utility ── */}
          <section className="space-y-4">
            <SectionHeading>Utility</SectionHeading>

            <EndpointCard
              method="GET"
              path="/api/version?id={versionId}"
              description="Validates a Bible version ID and returns the abbreviation."
              response={`{
  "valid": true,
  "id": "111",
  "name": "NIV"
}`}
              example={`curl "${baseUrl}/api/version?id=111"`}
            />
          </section>

          {/* ── Best Practices ── */}
          <section className="space-y-4">
            <SectionHeading>Best Practices</SectionHeading>
            <div className="rounded-[var(--yv-radius-container)] border border-border bg-white p-6">
              <ul className="space-y-3 text-sm text-muted">
                <li>Use Braze delivery paths under <code className="font-mono">/api/braze/plans/*</code> for cached public reads.</li>
                <li>Use sensible timeouts and exponential backoff for retries on 429/5xx responses.</li>
                <li>Limit <code className="font-mono">plan_limit</code> and <code className="font-mono">plan_array_limit</code> to what you need.</li>
              </ul>
            </div>
          </section>

          {/* ── JavaScript Example ── */}
          <section className="space-y-4">
            <SectionHeading>JavaScript Example</SectionHeading>
            <div className="rounded-[var(--yv-radius-container)] border border-border bg-white p-6">
              <CopyableCodeBlock
                value={`const res = await fetch(
  "${baseUrl}/api/braze/plans/collections/2"
);
if (!res.ok) {
  const err = await res.json().catch(() => ({}));
  throw new Error(err.message || err.error || "Request failed");
}
const data = await res.json();
console.log(data);`}
                className="yv-code rounded-[18px] px-4 py-3 text-xs"
                codeClassName="text-xs"
              />
            </div>
          </section>

          <BrazeLiquidBuilder />
        </div>
      </div>
    </>
  );
}
