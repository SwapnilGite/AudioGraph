import { useState } from 'react'

import './App.css'
import GraphSonification from './components/GraphSonification'
import WaveformSynthesis from './components/WaveformSynthesis'

const TABS = [
  { key: 'graph', label: 'Graph Sonification' },
  { key: 'waveform', label: 'Waveform Synthesis' },
]

function App() {
  const [activeTab, setActiveTab] = useState('graph')

  return (
    <div className="app-root">
      <div className="app-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`app-tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="app-view">
        {activeTab === 'graph' ? (
          <GraphSonification />
        ) : (
          <WaveformSynthesis />
        )}
      </div>
    </div>
  )
}

export default App
