import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            fontSize: '14px',
            borderRadius: '10px',
            fontFamily: "'DM Sans', sans-serif",
            background: '#181c2a',
            color: '#eef0f6',
            border: '1px solid #232843',
          },
          success: { iconTheme: { primary: '#22c55e', secondary: '#181c2a' } },
          error:   { iconTheme: { primary: '#ef4444', secondary: '#181c2a' } },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
)