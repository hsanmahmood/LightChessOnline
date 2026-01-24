import React from 'react'

function ColorSelection({ gameId, availableColors, onSelect, error }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            Join Game
          </h1>
          <p className="text-gray-400">
            Game Code: <span className="font-mono text-blue-400">{gameId.toUpperCase()}</span>
          </p>
        </div>

        {/* Color Selection Card */}
        <div className="bg-gray-800 rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl text-white font-semibold text-center mb-6">
            Choose Your Color
          </h2>

          <div className="grid grid-cols-2 gap-4">
            {/* White Button */}
            <button
              onClick={() => onSelect('white')}
              disabled={!availableColors.includes('white')}
              className={`relative p-6 rounded-xl transition-all duration-200 flex flex-col items-center space-y-3 ${
                availableColors.includes('white')
                  ? 'bg-white hover:bg-gray-100 transform hover:scale-105 cursor-pointer'
                  : 'bg-gray-600 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="text-6xl">♔</div>
              <span className={`font-semibold ${
                availableColors.includes('white') ? 'text-gray-800' : 'text-gray-400'
              }`}>
                White
              </span>
              {!availableColors.includes('white') && (
                <span className="absolute top-2 right-2 text-xs bg-red-500 text-white px-2 py-1 rounded">
                  Taken
                </span>
              )}
            </button>

            {/* Black Button */}
            <button
              onClick={() => onSelect('black')}
              disabled={!availableColors.includes('black')}
              className={`relative p-6 rounded-xl transition-all duration-200 flex flex-col items-center space-y-3 ${
                availableColors.includes('black')
                  ? 'bg-gray-900 border-2 border-gray-600 hover:border-gray-400 transform hover:scale-105 cursor-pointer'
                  : 'bg-gray-600 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="text-6xl">♚</div>
              <span className={`font-semibold ${
                availableColors.includes('black') ? 'text-white' : 'text-gray-400'
              }`}>
                Black
              </span>
              {!availableColors.includes('black') && (
                <span className="absolute top-2 right-2 text-xs bg-red-500 text-white px-2 py-1 rounded">
                  Taken
                </span>
              )}
            </button>
          </div>

          {/* Info text */}
          <p className="text-gray-400 text-sm text-center mt-6">
            {availableColors.length === 2
              ? 'You are the first player - choose any color!'
              : availableColors.length === 1
                ? `${availableColors[0] === 'white' ? 'White' : 'Black'} is available`
                : 'Both colors have been taken'
            }
          </p>

          {/* Error message */}
          {error && (
            <div className="mt-4 bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded-xl text-center">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center mt-6 text-gray-500 text-sm">
          <p>Share this link with a friend to play together</p>
        </div>
      </div>
    </div>
  )
}

export default ColorSelection
