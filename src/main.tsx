import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { CartProvider } from './lib/cart'
import { SiteSettingsProvider } from './lib/site'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SiteSettingsProvider>
        <CartProvider>
          <App />
        </CartProvider>
      </SiteSettingsProvider>
    </BrowserRouter>
  </StrictMode>,
)
