import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import './styles/global.css'

// Type augmentation for window.api (defined by preload contextBridge)
import type { ElectronAPI } from '../../preload/index'
declare global {
  interface Window {
    api: ElectronAPI
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
