// electron-builder afterSign hook: notarize the signed .app with Apple.
//
// No-op (logs and returns) unless ALL of the following hold, so Windows and
// unsigned local builds are never blocked:
//   - platform being built is macOS
//   - the app was actually code-signed (CSC_LINK / keychain identity present)
//   - notarization credentials are in the environment
//
// Credentials (either set works):
//   Apple ID:  APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID
//   API key:   APPLE_API_KEY (path to .p8), APPLE_API_KEY_ID, APPLE_API_ISSUER
//
// Requires the `@electron/notarize` devDependency.

const { notarize } = require('@electron/notarize')

exports.default = async function notarizeHook(context) {
  const { electronPlatformName, appOutDir, packager } = context

  if (electronPlatformName !== 'darwin') {
    return
  }

  // If signing was skipped there is nothing valid to notarize.
  const signingSkipped = !process.env.CSC_LINK && !process.env.CSC_NAME
  const hasApiKey =
    process.env.APPLE_API_KEY &&
    process.env.APPLE_API_KEY_ID &&
    process.env.APPLE_API_ISSUER
  const hasAppleId =
    process.env.APPLE_ID &&
    process.env.APPLE_APP_SPECIFIC_PASSWORD &&
    process.env.APPLE_TEAM_ID

  if (!hasApiKey && !hasAppleId) {
    console.log('[notarize] skipped: no APPLE_* credentials in environment')
    return
  }
  if (signingSkipped && !process.env.APPLE_TEAM_ID && !hasApiKey) {
    console.log('[notarize] skipped: app was not code-signed')
    return
  }

  const appName = packager.appInfo.productFilename
  const appPath = `${appOutDir}/${appName}.app`

  const auth = hasApiKey
    ? {
        appleApiKey: process.env.APPLE_API_KEY,
        appleApiKeyId: process.env.APPLE_API_KEY_ID,
        appleApiIssuer: process.env.APPLE_API_ISSUER,
      }
    : {
        appleId: process.env.APPLE_ID,
        appleIdPassword: process.env.APPLE_APP_SPECIFIC_PASSWORD,
        teamId: process.env.APPLE_TEAM_ID,
      }

  console.log(`[notarize] submitting ${appName}.app to Apple (notarytool)…`)
  await notarize({
    tool: 'notarytool',
    appPath,
    ...auth,
  })
  console.log(`[notarize] done: ${appName}.app stapled and notarized`)
}
