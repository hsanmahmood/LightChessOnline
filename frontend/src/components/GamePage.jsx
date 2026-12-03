import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import ChessBoard from './ChessBoard'
import ColorSelection from './ColorSelection'
import GameInfo from './GameInfo'
import MoveHistory from './MoveHistory'
import GameOverModal from './GameOverModal'
import { API_BASE_URL, WEBSOCKET_BASE_URL } from '../deploymentConfig'

// Generate a unique player ID (persisted in sessionStorage)
const getPlayerId = () => {
  let playerId = sessionStorage.getItem('playerId')
  if (!playerId) {
    playerId = 'player_' + Math.random().toString(36).substr(2, 9)
    sessionStorage.setItem('playerId', playerId)
  }
  return playerId
}

function GamePage() {
  const { gameId } = useParams()
  const navigate = useNavigate()
  const playerId = getPlayerId()

  // Game state
  const [gameState, setGameState] = useState(null)
  const [playerColor, setPlayerColor] = useState(null)
  const [isConnected, setIsConnected] = useState(false)
  const [availableColors, setAvailableColors] = useState([])
  const [error, setError] = useState('')
  const [showGameOver, setShowGameOver] = useState(false)
  const [gameResult, setGameResult] = useState(null)
  const [drawOffered, setDrawOffered] = useState(false)
  const [drawOfferFrom, setDrawOfferFrom] = useState(null)

  // WebSocket ref
  const wsRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)

  // Get WebSocket URL
  const getWsUrl = () => {
    return `${WEBSOCKET_BASE_URL}/ws/${gameId}`
  }

  // Connect to WebSocket
  const connectWebSocket = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return
    }

    const ws = new WebSocket(getWsUrl())

    ws.onopen = () => {
      console.log('WebSocket connected')
      setIsConnected(true)
      setError('')

      // If we already have a color, rejoin
      if (playerColor) {
        ws.send(JSON.stringify({
          type: 'join',
          player_id: playerId,
          preferred_color: playerColor
        }))
      }
    }

    ws.onclose = () => {
      console.log('WebSocket disconnected')
      setIsConnected(false)

      // Attempt to reconnect
      reconnectTimeoutRef.current = setTimeout(() => {
        connectWebSocket()
      }, 3000)
    }

    ws.onerror = (err) => {
      console.error('WebSocket error:', err)
      setError('Connection error')
    }

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data)
      handleWebSocketMessage(message)
    }

    wsRef.current = ws
  }, [gameId, playerId, playerColor])

  // Handle WebSocket messages
  const handleWebSocketMessage = (message) => {
    console.log('Received:', message)

    switch (message.type) {
      case 'joined':
        setPlayerColor(message.color)
        setGameState(message.game_state)
        break

      case 'player_joined':
        setGameState(message.game_state)
        break

      case 'move_made':
        setGameState(message.game_state)
        if (message.is_game_over) {
          setGameResult(message.result)
          setShowGameOver(true)
        }
        break

      case 'game_state':
        setGameState(message.game_state)
        break

      case 'game_over':
        setGameState(message.game_state)
        setGameResult(message.result)
        setShowGameOver(true)
        break

      case 'draw_offered':
        setDrawOffered(true)
        setDrawOfferFrom(message.by_color)
        break

      case 'draw_declined':
        setDrawOffered(false)
        setDrawOfferFrom(null)
        break

      case 'error':
        setError(message.message)
        setTimeout(() => setError(''), 3000)
        break

      default:
        console.log('Unknown message type:', message.type)
    }
  }

  // Fetch initial game info
  useEffect(() => {
    const fetchGameInfo = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/games/${gameId}`)
        if (!response.ok) {
          if (response.status === 404) {
            setError('Game not found')
            return
          }
          throw new Error('Failed to fetch game info')
        }

        const data = await response.json()
        setGameState(data)

        // Check if player is already in the game
        if (data.white_player === playerId) {
          setPlayerColor('white')
        } else if (data.black_player === playerId) {
          setPlayerColor('black')
        }

        // Fetch available colors
        const colorsResponse = await fetch(`${API_BASE_URL}/api/games/${gameId}/available-colors`)
        if (colorsResponse.ok) {
          const colorsData = await colorsResponse.json()
          setAvailableColors(colorsData.available_colors)
        }
      } catch (err) {
        console.error('Error fetching game info:', err)
        setError('Failed to load game')
      }
    }

    fetchGameInfo()
  }, [gameId, playerId])

  // Connect WebSocket when player has selected color
  useEffect(() => {
    if (playerColor) {
      connectWebSocket()
    }

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [playerColor, connectWebSocket])

  // Join game with selected color
  const handleColorSelect = async (color) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/games/${gameId}/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          player_id: playerId,
          preferred_color: color
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.detail || 'Failed to join game')
      }

      const data = await response.json()
      setPlayerColor(data.player_color)
    } catch (err) {
      setError(err.message)
    }
  }

  // Make a move
  const handleMove = (move, promotion = null) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setError('Not connected')
      return false
    }

    wsRef.current.send(JSON.stringify({
      type: 'move',
      player_id: playerId,
      move: move,
      promotion: promotion
    }))

    return true
  }

  // Resign
  const handleResign = () => {
    if (confirm('Are you sure you want to resign?')) {
      wsRef.current?.send(JSON.stringify({
        type: 'resign',
        player_id: playerId
      }))
    }
  }

  // Offer draw
  const handleOfferDraw = () => {
    wsRef.current?.send(JSON.stringify({
      type: 'draw_offer',
      player_id: playerId
    }))
  }

  // Accept draw
  const handleAcceptDraw = () => {
    wsRef.current?.send(JSON.stringify({
      type: 'draw_accept',
      player_id: playerId
    }))
    setDrawOffered(false)
  }

  // Decline draw
  const handleDeclineDraw = () => {
    wsRef.current?.send(JSON.stringify({
      type: 'draw_decline',
      player_id: playerId
    }))
    setDrawOffered(false)
  }

  // Copy game link
  const copyGameLink = () => {
    navigator.clipboard.writeText(window.location.href)
    alert('Game link copied to clipboard!')
  }

  // Show color selection if player hasn't joined
  if (!playerColor && availableColors.length > 0) {
    return (
      <ColorSelection
        gameId={gameId}
        availableColors={availableColors}
        onSelect={handleColorSelect}
        error={error}
      />
    )
  }

  // Loading state
  if (!gameState) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white text-xl">
          {error || 'Loading game...'}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <button
            onClick={() => navigate('/')}
            className="text-gray-400 hover:text-white transition-colors"
          >
            ← Back to Home
          </button>
          <div className="flex items-center space-x-4">
            <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`}></span>
            <span className="text-gray-400 text-sm">
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded-xl text-center mb-4 fade-in">
            {error}
          </div>
        )}

        {/* Draw Offer Banner */}
        {drawOffered && drawOfferFrom !== playerColor && (
          <div className="bg-yellow-900/50 border border-yellow-500 text-yellow-200 px-4 py-3 rounded-xl text-center mb-4 fade-in flex items-center justify-center space-x-4">
            <span>Your opponent offers a draw</span>
            <button
              onClick={handleAcceptDraw}
              className="bg-green-600 hover:bg-green-700 px-3 py-1 rounded text-white"
            >
              Accept
            </button>
            <button
              onClick={handleDeclineDraw}
              className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded text-white"
            >
              Decline
            </button>
          </div>
        )}

        {/* Main Game Area */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel - Game Info */}
          <div className="lg:col-span-1 order-2 lg:order-1">
            <GameInfo
              gameId={gameId}
              gameState={gameState}
              playerColor={playerColor}
              onCopyLink={copyGameLink}
              onResign={handleResign}
              onOfferDraw={handleOfferDraw}
            />
          </div>

          {/* Center - Chess Board */}
          <div className="lg:col-span-1 order-1 lg:order-2">
            <ChessBoard
              gameState={gameState}
              playerColor={playerColor}
              onMove={handleMove}
              isMyTurn={gameState?.turn === playerColor}
            />
          </div>

          {/* Right Panel - Move History */}
          <div className="lg:col-span-1 order-3">
            <MoveHistory moves={gameState?.san_history || []} />
          </div>
        </div>

        {/* Game Over Modal */}
        {showGameOver && (
          <GameOverModal
            result={gameResult}
            onNewGame={() => navigate('/')}
            onClose={() => setShowGameOver(false)}
          />
        )}
      </div>
    </div>
  )
}

export default GamePage
