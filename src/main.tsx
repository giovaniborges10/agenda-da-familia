import '@fontsource-variable/archivo/wdth.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { isDemo, startDemo } from './demo'
import './styles.css'

if (isDemo) startDemo()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
