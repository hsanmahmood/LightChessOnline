import React from 'react'

function GameInfo({ gameId, gameState, playerColor, onCopyLink, onResign, onOfferDraw }) {
  const isGameOver = gameState?.is_game_over

  // Get status text
  const getStatusText = () => {
    if (gameState?.is_checkmate) {
      const winner = gameState.turn === 'white' ? 'Black' : 'White'
      return `Checkmate! ${winner} wins`
    }
    if (gameState?.is_stalemate) {
      return 'Stalemate - Draw'
    }
    if (gameState?.result) {
      return gameState.result
    }
    if (gameState?.status === 'waiting') {
      return 'Waiting for opponent...'
    }
    if (gameState?.is_check) {
      return `${gameState.turn === 'white' ? 'White' : 'Black'} is in check!`
    }
    return `${gameState?.turn === 'white' ? 'White' : 'Black'} to move`
  }

  // Get status color
  const getStatusColor = () => {
    if (gameState?.is_checkmate) return 'text-red-400'
    if (gameState?.is_stalemate || gameState?.result?.includes('Draw')) return 'text-yellow-400'
    if (gameState?.is_check) return 'text-orange-400'
    return 'text-gray-300'
  }

  return (
    <div className="bg-gray-800 rounded-2xl p-6 shadow-2xl space-y-6">
      {/* Game Code Section */}
      <div>
        <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-2">Game Code</h3>
        <div className="flex items-center justify-between bg-gray-700 rounded-lg p-3">
          <span className="font-mono text-2xl text-white tracking-widest">
            {gameId.toUpperCase()}
          </span>
          <button
            onClick={onCopyLink}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm transition-colors"
          >
            Copy Link
          </button>
        </div>
      </div>

      {/* Game Status */}
      <div>
        <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-2">Status</h3>
        <div className={`text-lg font-semibold ${getStatusColor()}`}>
          {getStatusText()}
        </div>
      </div>

      {/* Players Section */}
      <div>
        <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-3">Players</h3>
        <div className="space-y-2">
          {/* White Player */}
          <div className={`flex items-center justify-between p-3 rounded-lg ${
            gameState?.turn === 'white' && !isGameOver
              ? 'bg-green-900/30 border border-green-700'
              : 'bg-gray-700'
          }`}>
            <div className="flex items-center space-x-3">
              <div className="w-6 h-6 rounded-full bg-white shadow-md"></div>
              <span className="text-white">White</span>
            </div>
            <div className="flex items-center space-x-2">
              {gameState?.white_player ? (
                <>
                  {playerColor === 'white' && (
                    <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">You</span>
                  )}
                  <span className="text-gray-400 text-sm">Joined</span>
                </>
              ) : (
                <span className="text-yellow-400 text-sm pulse">Waiting...</span>
              )}
            </div>
          </div>

          {/* Black Player */}
          <div className={`flex items-center justify-between p-3 rounded-lg ${
            gameState?.turn === 'black' && !isGameOver
              ? 'bg-green-900/30 border border-green-700'
              : 'bg-gray-700'
          }`}>
            <div className="flex items-center space-x-3">
              <div className="w-6 h-6 rounded-full bg-gray-900 border-2 border-white shadow-md"></div>
              <span className="text-white">Black</span>
            </div>
            <div className="flex items-center space-x-2">
              {gameState?.black_player ? (
                <>
                  {playerColor === 'black' && (
                    <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">You</span>
                  )}
                  <span className="text-gray-400 text-sm">Joined</span>
                </>
              ) : (
                <span className="text-yellow-400 text-sm pulse">Waiting...</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Game Actions */}
      {!isGameOver && gameState?.status === 'in_progress' && (
        <div>
          <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-3">Actions</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOfferDraw}
              className="bg-gray-600 hover:bg-gray-500 text-white py-2 px-4 rounded-lg text-sm transition-colors"
            >
              Offer Draw
            </button>
            <button
              onClick={onResign}
              className="bg-red-600/70 hover:bg-red-600 text-white py-2 px-4 rounded-lg text-sm transition-colors"
            >
              Resign
            </button>
          </div>
        </div>
      )}

      {/* Game Statistics */}
      <div>
        <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-2">Statistics</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="bg-gray-700 rounded-lg p-3">
            <div className="text-gray-400">Moves</div>
            <div className="text-white text-xl font-semibold">
              {gameState?.move_history?.length || 0}
            </div>
          </div>
          <div className="bg-gray-700 rounded-lg p-3">
            <div className="text-gray-400">Status</div>
            <div className="text-white text-xl font-semibold capitalize">
              {gameState?.status?.replace('_', ' ') || 'Unknown'}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default GameInfo
