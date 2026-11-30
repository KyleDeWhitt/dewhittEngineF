import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { captureLeadSource } from './utils/leadSource'

captureLeadSource()

// 👇 FIXED: Removed <BrowserRouter> because App.jsx already has one!
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)