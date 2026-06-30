import type { EndpointDef } from '@/lib/data/braze-endpoints';
import { DEFAULT_PLAN_LIMIT } from '@/lib/constants';

export function buildUrl(
  endpoint: EndpointDef,
  paramValues: Record<string, string>,
  baseUrl: string,
): string {
  let url = baseUrl + endpoint.urlTemplate;
  const queryParts: string[] = [];

  for (const param of endpoint.params) {
    const val = paramValues[param.name] || param.placeholder;
    if (param.type === 'path') {
      url = url.replace(`{${param.name}}`, val);
    } else {
      queryParts.push(`${param.name}=${val}`);
    }
  }

  if (queryParts.length > 0) {
    url += '?' + queryParts.join('&');
  }

  return url;
}

export function buildGetSnippet(url: string, saveVar: string): string {
  return `{% connected_content ${url}\n  :method GET\n  :content_type application/json\n  :save ${saveVar}\n%}`;
}

export function buildPostSnippet(
  url: string,
  saveVar: string,
  body: Record<string, string>,
): string {
  const bodyObj: Record<string, unknown> = {};
  if (body.set_id) bodyObj.set_id = isNaN(Number(body.set_id)) ? body.set_id : Number(body.set_id);
  if (body.target_langs) {
    bodyObj.target_langs = body.target_langs
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (body.plan_limit) bodyObj.plan_limit = Number(body.plan_limit) || DEFAULT_PLAN_LIMIT;
  if (body.plan_array_limit) bodyObj.plan_array_limit = Number(body.plan_array_limit) || DEFAULT_PLAN_LIMIT;

  const bodyJson = JSON.stringify(bodyObj);

  return `{% connected_content ${url}\n  :method POST\n  :headers {"Content-Type":"application/json"}\n  :body ${bodyJson}\n  :save ${saveVar}\n%}`;
}

export function buildMultiSetSnippet(
  endpoint: EndpointDef,
  paramValues: Record<string, string>,
  setIds: string[],
  titleById: Map<string, string>,
  baseUrl: string,
): string {
  if (setIds.length === 0) return '';

  const planId =
    paramValues['planId'] ||
    endpoint.params.find((p) => p.name === 'planId')?.placeholder ||
    'PLAN_ID';

  const blocks = setIds.map((sid) => {
    const url = `${baseUrl}/api/braze/plans/${planId}/sets/${sid}`;
    const varName = `plan_set_${sid}`;
    return `{% connected_content ${url}\n  :method GET\n  :content_type application/json\n  :save ${varName}\n%}`;
  });

  const conditionals = setIds
    .map((sid, i) => {
      const varName = `plan_set_${sid}`;
      const keyword = i === 0 ? 'if' : 'elsif';
      const title = titleById.get(sid);
      const titleSuffix = title ? ` (${title})` : '';
      return `{% ${keyword} ${varName}.exists %}\n  {% comment %}Plan is in set ${sid}${titleSuffix}{% endcomment %}`;
    })
    .join('\n');

  const ifBlock = `${conditionals}\n{% else %}\n  {% comment %}Plan is not in any set{% endcomment %}\n{% endif %}`;

  return [...blocks, '', ifBlock].join('\n');
}
