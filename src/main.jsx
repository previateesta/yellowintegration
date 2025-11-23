import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Nota: StrictMode deshabilitado para evitar inicializaciones duplicadas con MetaMask
// En producción (npm run build) esto no afecta ya que StrictMode solo funciona en desarrollo
ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)
