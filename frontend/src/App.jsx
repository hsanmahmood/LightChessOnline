import React from 'react'
import { Routes, Route } from 'react-router-dom'
import Home from './components/Home'
import GamePage from './components/GamePage'

function App() {
  return (
    <div className="min-h-screen">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/:gameId" element={<GamePage />} />
      </Routes>
    </div>
  )
}

export default App
