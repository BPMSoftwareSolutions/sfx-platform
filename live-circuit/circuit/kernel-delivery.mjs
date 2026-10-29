// API-owned transport selection. Keep the installed command usable by one-shot
// consumers such as the pinned identity host; only the API speaks resident stdin.
export function residentKernelDelivery(cli) {
  if (!cli || !['process', 'resident'].includes(cli.deliveryType) ||
      !Array.isArray(cli.deliveryArgs) || !cli.deliveryArgs.some(arg => ['--stdin-envelope', '--resident-envelopes'].includes(arg)))
    throw new Error('INSTALLED_KERNEL_DELIVERY_REQUIRED');
  return { ...cli, deliveryType: 'resident', deliveryArgs: cli.deliveryArgs.map(arg => arg === '--stdin-envelope' ? '--resident-envelopes' : arg) };
}
