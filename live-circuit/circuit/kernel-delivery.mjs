// API-owned transport selection. Keep the installed command usable by one-shot
// consumers such as the pinned identity host; only the API speaks resident stdin.
// The API reads the machine observation lane (SFX_OBSERVATION lines). The Node
// and Python kernels emit it only under --json, which the API's one-shot argv
// always carried; C# emits it either way.
export function residentKernelDelivery(cli) {
  if (!cli || !['process', 'resident'].includes(cli.deliveryType) ||
      !Array.isArray(cli.deliveryArgs) || !cli.deliveryArgs.some(arg => ['--stdin-envelope', '--resident-envelopes'].includes(arg)))
    throw new Error('INSTALLED_KERNEL_DELIVERY_REQUIRED');
  const deliveryArgs = cli.deliveryArgs.map(arg => arg === '--stdin-envelope' ? '--resident-envelopes' : arg);
  if (!deliveryArgs.includes('--json')) deliveryArgs.push('--json');
  return { ...cli, deliveryType: 'resident', deliveryArgs };
}
