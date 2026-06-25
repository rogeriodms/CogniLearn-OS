/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-domain-to-infra',
      comment: 'domain must not import infrastructure',
      severity: 'error',
      from: { path: '^core/[^/]+/src/domain' },
      to: { path: '^core/[^/]+/src/infrastructure' },
    },
    {
      name: 'no-core-to-apps',
      comment: 'core packages must not import apps',
      severity: 'error',
      from: { path: '^core/' },
      to: { path: '^apps/' },
    },
    {
      name: 'apps-via-sdk-only',
      comment: 'apps should use sdk, not core directly',
      severity: 'warn',
      from: { path: '^apps/' },
      to: { path: '^core/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
