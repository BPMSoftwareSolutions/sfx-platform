// Version 3.0.0: declares an incompatible region content contract; the host must refuse it.
import { conformanceProvider } from '../../conformance-provider.mjs';
export const { descriptor, invoke } = conformanceProvider({ version: '3.0.0', assets: new URL('./assets/', import.meta.url), outputContractId: 'ui-region-content.v2' });
