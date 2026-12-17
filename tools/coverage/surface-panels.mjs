// The Foundry's evidence and conversation are mounted in the same shell dock as Maintenance.
import { shellPanelOf as resolve } from './panels.mjs';
export const shellPanelOf = panel => resolve(panel.selector === '#fy .fy-dock' ? { ...panel, selector: '.ag-dock' } : panel);
export const variableOf = panel => shellPanelOf(panel)?.variable ?? panel.variable;
