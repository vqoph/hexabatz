import type { ConfigFile } from '@rtk-query/codegen-openapi';

const config: ConfigFile = {
  schemaFile: 'http://localhost:3001/api/docs-json',
  apiFile: './store/api/base.ts',
  apiImport: 'baseApi',
  outputFiles: {
    './store/api/generated.ts': {
      filterEndpoints: [/^./i],
      hooks: true,
    },
  },
  flattenArg: true,
  // Clean type names by removing 'Controller' suffix
  responseSuffix: 'ApiResponse',
  argSuffix: 'ApiArg',
};

export default config;
