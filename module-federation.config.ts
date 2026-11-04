import { createModuleFederationConfig } from '@module-federation/vite'

export default createModuleFederationConfig({
  name: 'app3',
  filename: 'remoteEntry.js',
  exposes: {
    './App': './src/App.tsx',
  },
  bundleAllCSS: true,
  dev: {
    disableDynamicRemoteTypeHints: true,
  },
  shared: {
    react: { singleton: true, requiredVersion: '^19.3.0' },
    'react-dom': { singleton: true, requiredVersion: '^19.3.0' },
    'react-router-dom': { singleton: true, requiredVersion: '^7.18.4' },
  },
})
