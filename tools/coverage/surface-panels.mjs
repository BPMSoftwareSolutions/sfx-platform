// The Foundry's and formal verification's evidence and conversation are mounted in the same shell dock as Maintenance.
import { shellPanelOf as resolve } from './panels.mjs';
export const shellPanelOf = panel => resolve(['#fy .fy-dock', '#fv .fv-dock', '#sr .sr-dock'].includes(panel.selector) ? { ...panel, selector: '.ag-dock' } : panel);
export const variableOf = panel => shellPanelOf(panel)?.variable ?? panel.variable;
