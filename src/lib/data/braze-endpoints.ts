export interface ParamDef {
  name: string;
  label: string;
  placeholder: string;
  type: 'path' | 'query';
}

export interface EndpointDef {
  id: string;
  method: 'GET' | 'POST';
  label: string;
  description: string;
  urlTemplate: string;
  params: ParamDef[];
  defaultSaveVar: string;
  isMultiSetCapable?: boolean;
  isPost?: boolean;
}

export const ENDPOINTS: EndpointDef[] = [
  {
    id: 'plan-collections',
    method: 'GET',
    label: '/api/braze/plans/{planId}/collections',
    description: 'List collection sets containing a plan',
    urlTemplate: '/api/braze/plans/{planId}/collections',
    params: [
      {
        name: 'planId',
        label: 'Plan ID',
        placeholder: '{{custom_attribute.${plan_day_last_plan_id}}}',
        type: 'path',
      },
    ],
    defaultSaveVar: 'plan_collections',
  },
  {
    id: 'plan-in-set',
    method: 'GET',
    label: '/api/braze/plans/{planId}/sets/{setId}',
    description: 'Check if a plan belongs to a collection set',
    urlTemplate: '/api/braze/plans/{planId}/sets/{setId}',
    params: [
      {
        name: 'planId',
        label: 'Plan ID',
        placeholder: '{{custom_attribute.${plan_day_last_plan_id}}}',
        type: 'path',
      },
      {
        name: 'setId',
        label: 'Set ID',
        placeholder: '2',
        type: 'path',
      },
    ],
    defaultSaveVar: 'plan_set',
    isMultiSetCapable: true,
  },
  {
    id: 'plan-details',
    method: 'GET',
    label: '/api/braze/plans/details/{id}',
    description: 'Fetch plan metadata from YouVersion',
    urlTemplate: '/api/braze/plans/details/{id}',
    params: [
      {
        name: 'id',
        label: 'Plan ID',
        placeholder: '{{custom_attribute.${plan_day_last_plan_id}}}',
        type: 'path',
      },
    ],
    defaultSaveVar: 'plan_details',
  },
  {
    id: 'validate-set',
    method: 'GET',
    label: '/api/braze/plans/collections/validate/{setId}',
    description: 'Validate that a collection set exists',
    urlTemplate: '/api/braze/plans/collections/validate/{setId}',
    params: [
      {
        name: 'setId',
        label: 'Set ID',
        placeholder: '2',
        type: 'path',
      },
    ],
    defaultSaveVar: 'set_validation',
  },
  {
    id: 'collections-by-set',
    method: 'GET',
    label: '/api/braze/plans/collections/{setId}',
    description: 'Get collections for a set grouped by language',
    urlTemplate: '/api/braze/plans/collections/{setId}',
    params: [
      {
        name: 'setId',
        label: 'Set ID',
        placeholder: '2',
        type: 'path',
      },
    ],
    defaultSaveVar: 'set_collections',
  },
  {
    id: 'languages',
    method: 'GET',
    label: '/api/braze/plans/languages',
    description: 'List available language tags and curated sets',
    urlTemplate: '/api/braze/plans/languages',
    params: [],
    defaultSaveVar: 'plan_languages',
  },
  {
    id: 'version',
    method: 'GET',
    label: '/api/version?id={id}',
    description: 'Validate a Bible version ID',
    urlTemplate: '/api/version',
    params: [
      {
        name: 'id',
        label: 'Version ID',
        placeholder: '111',
        type: 'query',
      },
    ],
    defaultSaveVar: 'bible_version',
  },
];
