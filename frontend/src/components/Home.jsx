import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../deploymentConfig'

function Home() {
  const [isCreating, setIsCreating] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const createGame = async () => {
    setIsCreating(true)
    setError('')

    try {
      const response = await fetch(`${API_BASE_URL}/api/games`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        throw new Error('Failed to create game')
      }

      const data = await response.json()
      navigate(`/${data.game_id}`)
    } catch (err) {
      setError('Failed to create game. Please try again.')
      console.error('Error creating game:', err)
    } finally {
      setIsCreating(false)
    }
  }

  const joinGame = async (e) => {
    e.preventDefault()
    setError('')

    const code = joinCode.trim().toLowerCase()
    if (code.length !== 5) {
      setError('Game code must be 5 characters')
      return
    }

    // Check if game exists
    try {
      const response = await fetch(`${API_BASE_URL}/api/games/${code}`)
      if (!response.ok) {
        setError('Game not found')
        return
      }
      navigate(`/${code}`)
    } catch (err) {
      setError('Failed to join game. Please try again.')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-5xl font-bold text-white mb-4">
            <span className="inline-block mr-3">♟</span>
            Chess
          </h1>
          <p className="text-gray-400 text-lg">
            Play chess with friends in real-time
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-gray-800 rounded-2xl shadow-2xl p-8 space-y-6">
          {/* Create Game Button */}
          <button
            onClick={createGame}
            disabled={isCreating}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center space-x-2"
          >
            {isCreating ? (
              <>
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Creating...</span>
              </>
            ) : (
              <>
                <span className="text-xl">+</span>
                <span>Create New Game</span>
              </>
            )}
          </button>

          {/* Divider */}
          <div className="flex items-center space-x-4">
            <div className="flex-1 h-px bg-gray-600"></div>
            <span className="text-gray-400 text-sm">or join existing</span>
            <div className="flex-1 h-px bg-gray-600"></div>
          </div>

          {/* Join Game Form */}
          <form onSubmit={joinGame} className="space-y-4">
            <div>
              <label htmlFor="gameCode" className="block text-gray-300 text-sm font-medium mb-2">
                Game Code
              </label>
              <input
                type="text"
                id="gameCode"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.slice(0, 5))}
                placeholder="Enter 5-character code"
                className="w-full bg-gray-700 border border-gray-600 rounded-xl py-3 px-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center text-xl tracking-widest uppercase"
                maxLength={5}
              />
            </div>
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 transform hover:scale-[1.02]"
            >
              Join Game
            </button>
          </form>

          {/* Error Message */}
          {error && (
            <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded-xl text-center fade-in">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center mt-8 text-gray-500 text-sm">
          <p>Create a game and share the link with a friend to play!</p>
        </div>
      </div>
    </div>
  )
}

export default Home
