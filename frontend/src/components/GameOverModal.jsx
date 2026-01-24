import React from 'react'

function GameOverModal({ result, onNewGame, onClose }) {
  // Determine if the result indicates a win or draw
  const isWin = result?.includes('wins')
  const isDraw = result?.includes('Draw') || result?.includes('draw')

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 fade-in">
      <div className="bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-8 transform transition-all">
        {/* Icon */}
        <div className="text-center mb-6">
          {isWin ? (
            <div className="text-6xl mb-2">🏆</div>
          ) : isDraw ? (
            <div className="text-6xl mb-2">🤝</div>
          ) : (
            <div className="text-6xl mb-2">♟️</div>
          )}
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold text-white text-center mb-2">
          Game Over
        </h2>

        {/* Result */}
        <p className={`text-xl text-center mb-8 ${
          isDraw ? 'text-yellow-400' : 'text-green-400'
        }`}>
          {result || 'The game has ended'}
        </p>

        {/* Actions */}
        <div className="space-y-3">
          <button
            onClick={onNewGame}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 transform hover:scale-[1.02]"
          >
            New Game
          </button>
          <button
            onClick={onClose}
            className="w-full bg-gray-700 hover:bg-gray-600 text-gray-300 font-semibold py-3 px-6 rounded-xl transition-all duration-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

export default GameOverModal
