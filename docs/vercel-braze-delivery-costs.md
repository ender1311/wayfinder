# Vercel Braze Delivery Cost Notes

**Date:** 2026-03-14

## Goal

Keep the public Braze delivery routes as cheap as possible at very high request volume while still serving correct data.

## Findings

- The public Braze delivery surface lives under `/api/braze/plans/*`.
- These routes are already set up as cache-first endpoints with `dynamic = "force-static"`, `revalidate = 604800`, and explicit Vercel CDN cache headers.
- Before this change, `src/proxy.ts` matched all `/api/*` requests, so Braze requests still invoked proxy even when the final response was served from cache.
- Next.js proxy runs before filesystem routes and before cached route responses are selected, so excluding a route inside proxy is not enough. The route must be excluded in the matcher to avoid the proxy invocation entirely.
- The in-app rate limiting used `RateLimiterMemory` from `rate-limiter-flexible`. On Vercel this is per-instance memory, not a shared global limit, so it is weak protection for internet-scale traffic and not a good trade for a hot cacheable route.

## Usage Snapshot

Command run on 2026-03-14:

```bash
vercel usage
```

Billing period shown by the CLI:

- 2026-03-01 through 2026-03-14

Relevant usage lines:

- `Function Invocations`: `$1.8000`
- `Fluid Active CPU`: `$1.3182`
- `Fluid Provisioned Memory`: `$0.4586`
- `Edge Middleware Invocations`: `$0.0000`

Interpretation:

- The exact billing bucket names in Vercel are less important than the execution path.
- If proxy runs on every Braze request, cache hits still spend request-time compute before the cached response is returned.

## Changes Made

- Updated `src/proxy.ts` to exclude `/api/braze/plans/*` from proxy matching.
- Removed the stale `campaign` in-app rate-limit tier from `src/lib/server/rate-limiter.ts`.
- Updated `src/app/api-docs/page.tsx` so the public docs no longer claim a proxy-enforced Braze burst limit.

## Why This Is Better

- Cache hits on Braze delivery routes can now bypass proxy entirely.
- That removes unnecessary middleware compute from the hottest public request path.
- It also makes the implementation match the intended architecture: public Braze routes are cache-first delivery endpoints, not app-middleware-protected endpoints.

## Recommended Platform Controls

These controls should live in Vercel, not in application middleware, because they can run before app code and protect cache-first traffic without charging the app for every request.

### Preferred

- Configure Vercel WAF or Firewall rules for `/api/braze/plans/*`.
- Add path-specific rate limiting or challenge behavior for obvious abusive traffic.
- If Braze egress IPs are stable and available from Braze, prefer an allowlist or bypass rule for Braze plus stricter handling for non-Braze traffic on the same path.

### Important Caveat

- These controls are not currently codified in this repo.
- They need to be configured in the Vercel project via the dashboard or Firewall API.

## How To Configure Firewall Rules In Vercel

These steps are written for the Vercel dashboard because that is the simplest and safest way to roll this out incrementally.

### Rule Design For This Project

The goal is to protect the public Braze delivery surface:

- `/api/braze/plans/*`

without forcing every request through app proxy or route code.

Important implementation detail:

- In Vercel Firewall, use **Request Path**, not **Route**, for these rules.
- Vercel's rule configuration docs note that `Route` matching can run after middleware, which can still incur middleware charges.
- `Request Path` is evaluated on the incoming request itself and preserves the cost-saving goal.

### Recommended Rollout

1. Add a log-only rule first so you can observe real traffic before blocking anything.
2. If you have trusted Braze identifiers, add a higher-priority bypass rule for Braze traffic.
3. Add a rate-limit rule for the same request path.
4. If you later see obvious non-browser abuse, add a challenge or deny rule for the residual abusive traffic.
5. If Vercel system mitigations ever block legitimate Braze traffic, add a **System Bypass Rule** for Braze IPs or CIDRs.

### Rule 1: Log Braze Delivery Traffic

Purpose:

- Establish a baseline before enforcing anything.

Dashboard steps:

1. Open the Vercel project.
2. Open **Firewall** in the left sidebar.
3. Select **Configure**.
4. Select **Add New... > Rule**.
5. Name it `Log Braze delivery traffic`.
6. Add conditions:
   - `Request Path` `starts with` `/api/braze/plans`
   - `Method` `equals` `GET`
   - `Environment` `equals` `Production`
7. Set **Then** to `Log`.
8. Save the rule.
9. Select **Review Changes**.
10. Select **Publish**.

What to watch:

- Request volume by path
- Top IPs
- Top user agents
- Whether most traffic is concentrated in a small set of trusted patterns

### Rule 2: Bypass Trusted Braze Traffic

Purpose:

- Prevent your own custom WAF rules from challenging or rate limiting known-good Braze requests.

Use this only if you have a stable matching signal such as:

- Braze source IPs or CIDR ranges
- A stable Braze user agent string
- A trusted request header added by Braze

Recommended condition shape:

- `Request Path` `starts with` `/api/braze/plans`
- plus one trusted Braze identifier

Action:

- `Bypass`

Important ordering rule:

- Put this bypass rule **above** any challenge, deny, or rate-limit rule for the same path.
- In Vercel, a bypass action skips remaining custom rules, but it does **not** bypass system-level mitigations such as DDoS mitigation.

Suggested rule name:

- `Bypass trusted Braze delivery traffic`

### Rule 3: Rate Limit Non-Bypassed Braze Path Traffic

Purpose:

- Protect the public endpoint from accidental loops, scraping, or abuse without reintroducing app-level proxy cost.

Dashboard steps:

1. In the same project, open **Firewall > Configure**.
2. Select **Add New... > Rule**.
3. Name it `Rate limit Braze delivery path`.
4. Add conditions:
   - `Request Path` `starts with` `/api/braze/plans`
   - `Method` `equals` `GET`
   - `Environment` `equals` `Production`
5. Set **Then** to `Rate Limit`.
6. Choose the limiting strategy:
   - `Fixed Window` on Pro and Hobby
   - `Token Bucket` only if you are on Enterprise and need smoother burst handling
7. Start with a conservative threshold and adjust after observing traffic.

Suggested starting point for first rollout:

- `Time Window`: `60s`
- `Request Limit`: `300`
- `Counting Key`: `IP`
- Follow-up action: `Log` first, then move to `429` or `Challenge` after validation

Why this starting point:

- It is intentionally lower than your old in-app `60000/60s` pseudo-limit because the old limit was effectively not meaningful protection in a distributed runtime.
- The first objective is to identify whether abusive or misconfigured clients exist, not to guess a final threshold on day one.

After validation, likely production shape:

- Keep the same path match.
- Keep `IP` as the key on Pro, since Vercel documents IP and JA4 Digest as the included counting keys on Pro.
- Change the follow-up action from `Log` to either:
  - `Default (429)` if you want a hard block
  - `Challenge` if the abusive traffic looks browser-like and you want a softer gate

If using a blocking action, consider enabling a persistent action window so repeated offenders are blocked before hitting your app or CDN usage repeatedly.

### Rule 4: Optional Challenge Rule For Residual Bad Traffic

Purpose:

- Add a stricter rule if you discover a clear abusive segment that is not Braze.

Examples:

- `Request Path` starts with `/api/braze/plans`
- `User Agent` contains a scraping client
- `Country` is outside expected traffic patterns
- `AS Number` matches a repeated offender

Action:

- `Challenge` first
- `Deny` only when you are highly confident

Recommended process:

- Start with `Log`
- Observe in Firewall overview
- Promote to `Challenge`
- Promote to `Deny` only if false positives are extremely unlikely

### System Bypass Rules

Use a **System Bypass Rule** only if Vercel's system-level mitigations, such as DDoS protection, are incorrectly blocking legitimate Braze traffic.

This is separate from the custom-rule `Bypass` action.

Dashboard steps:

1. Open **Firewall > Configure**.
2. Scroll to **System Bypass Rules**.
3. Select **+ Add Rule**.
4. Enter:
   - `IP Address Or CIDR`
   - `Domain`
   - optional note such as `Braze production egress`
5. Save the rule.
6. Review and publish the changes.

Use this sparingly:

- Only for trusted Braze IP ranges
- Only after confirming the source of the false positive

### Practical Recommendation For Wayfinder

If I were setting this up for this project, I would start with this exact sequence:

1. Create a `Log Braze delivery traffic` rule on `Request Path starts with /api/braze/plans` and `Method = GET`.
2. Let it run for at least one real campaign cycle.
3. If you can identify stable Braze source IPs, add `Bypass trusted Braze delivery traffic` above everything else.
4. Add `Rate limit Braze delivery path` on the same request path with `60s / 300 / IP / Log`.
5. Observe for a day or two.
6. If the logs look clean, convert the rate-limit rule follow-up action from `Log` to `429`.
7. If you see Vercel system protections catching legitimate Braze traffic, add a **System Bypass Rule** for the exact Braze CIDRs involved.

### What I Would Not Do

- I would not match on `Route` for this path, because Vercel documents that route matching can run after middleware.
- I would not keep Braze protection in `src/proxy.ts`, because that guarantees request-time app compute on a hot cacheable path.
- I would not start with an aggressive deny rule until you have observed real traffic in Firewall.
- I would not create a wide allowlist without validating Braze's current IP ranges or other trusted identifiers.

## Verification

Commands run after the code change:

```bash
bun run typecheck
bun run build
```

Both completed successfully on 2026-03-14.

## Relevant Files

- `src/proxy.ts`
- `src/lib/server/rate-limiter.ts`
- `src/app/api/braze/plans/[planId]/sets/[setId]/route.ts`
- `src/lib/server/cache-headers.ts`
- `src/app/api-docs/page.tsx`

## References

- [Next.js proxy file convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [Vercel Functions](https://vercel.com/docs/functions)
- [Vercel Fluid compute pricing](https://vercel.com/docs/functions/usage-and-pricing/)
- [Vercel WAF](https://vercel.com/docs/security/vercel-waf/)
- [Vercel WAF Custom Rules](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules)
- [Vercel WAF Rule Configuration](https://vercel.com/docs/vercel-firewall/vercel-waf/rule-configuration)
- [Vercel WAF Rate Limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)
- [Vercel Firewall API](https://vercel.com/docs/vercel-firewall/firewall-api)
- [Vercel WAF System Bypass Rules](https://vercel.com/docs/vercel-firewall/vercel-waf/system-bypass-rules)
