import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@shared/styles/index.css'
import '@shared/styles/shared-ui.css'
import './admin.css'
import App from './App.jsx'
import { setupFetchInterceptor } from '@shared/api/setupFetchInterceptor.js'

setupFetchInterceptor()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
