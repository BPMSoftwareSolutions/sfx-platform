// Version 2.0.0: same region contract as the other compatible versions; different content.
import { conformanceProvider } from '../../conformance-provider.mjs';
export const { descriptor, invoke } = conformanceProvider({ version: '2.0.0', assets: new URL('./assets/', import.meta.url), outputContractId: 'ui-region-content.v1' });
