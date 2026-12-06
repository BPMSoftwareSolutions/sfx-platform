// Renderer acceptance over kept evidence: the desktop bridge's session answered as a verified one, by explicit IPC
// fixtures in the test's own app, so the shell opens the page a test drives without the sign-in sheet over it. The
// workspace reads themselves are the test's own routes; no test bridge ships in the app.
export async function verifiedSession(app, { endpoint = 'https://api-staging.sidefx.io', principalId = '11111111-1111-4111-8111-111111111111' } = {}) {
  await app.evaluate(({ ipcMain, app: electronApp }, fixture) => {
    const value = { state: 'session-available', endpoint: fixture.endpoint, principalId: fixture.principalId, verified: true,
      expiresAt: new Date(Date.now() + 3600000).toISOString(), platform: process.platform, release: electronApp.getVersion() };
    for (const name of ['status', 'verify']) { ipcMain.removeHandler('desktop:' + name); ipcMain.handle('desktop:' + name, async () => ({ ok: true, value })); }
  }, { endpoint, principalId });
}
// The theme a person picks, kept by the app across launches, as the shell keeps it.
export const chooseTheme = (page, theme) => page.evaluate(t => window.sidefx.preference('sfx.theme', t), theme);
