const signed = Boolean(process.env.CSC_LINK && process.env.CSC_KEY_PASSWORD);
module.exports = {
  appId: 'dev.vppkatta.app', productName: 'Katta',
  asar: true, npmRebuild: false,
  directories: { app: 'electron', output: process.env.KATTA_WINDOWS_OUTPUT || 'native-output/windows' },
  files: ['main.cjs', 'preload.cjs', 'policy.cjs', 'oauth.cjs', 'icon.ico', 'icon.png', 'package.json', { from: '../dist', to: 'dist', filter: ['**/*'] }],
  forceCodeSigning: signed,
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'electron/icon.ico',
    artifactName: 'Katta-${version}-windows' + (signed ? '' : '-unsigned') + '.exe',
    signAndEditExecutable: signed
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    installerIcon: 'electron/icon.ico',
    uninstallerIcon: 'electron/icon.ico',
    installerHeaderIcon: 'electron/icon.ico'
  },
  publish: null
};
