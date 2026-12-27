const signed = Boolean(process.env.CSC_LINK && process.env.CSC_KEY_PASSWORD);
module.exports = {
  appId: 'dev.vppkatta.app', productName: 'Katta',
  asar: true, npmRebuild: false,
  directories: { app: 'electron', output: process.env.KATTA_WINDOWS_OUTPUT || 'native-output/windows' },
  files: ['main.cjs', 'policy.cjs', 'package.json', { from: '../dist', to: 'dist', filter: ['**/*'] }],
  forceCodeSigning: signed,
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    artifactName: 'Katta-${version}-windows' + (signed ? '' : '-unsigned') + '.exe',
    signAndEditExecutable: signed
  },
  nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true },
  publish: null
};
