import React, { useEffect, useRef } from 'react'

function MoveHistory({ moves }) {
  const scrollRef = useRef(null)

  // Auto-scroll to bottom when new moves are added
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [moves])

  // Group moves into pairs (white, black)
  const movePairs = []
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({
      number: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1] || null
    })
  }

  return (
    <div className="bg-gray-800 rounded-2xl p-6 shadow-2xl h-full">
      <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-4">
        Move History
      </h3>

      {moves.length === 0 ? (
        <div className="text-gray-500 text-center py-8">
          No moves yet
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="space-y-1 max-h-96 overflow-y-auto pr-2 custom-scrollbar"
        >
          {movePairs.map((pair, index) => (
            <div
              key={index}
              className={`grid grid-cols-[40px_1fr_1fr] gap-2 py-2 px-2 rounded ${
                index % 2 === 0 ? 'bg-gray-700/30' : ''
              }`}
            >
              {/* Move number */}
              <span className="text-gray-500 text-sm font-mono">
                {pair.number}.
              </span>

              {/* White's move */}
              <span className="text-white font-mono text-sm">
                {pair.white}
              </span>

              {/* Black's move */}
              <span className="text-gray-300 font-mono text-sm">
                {pair.black || '...'}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Move count summary */}
      {moves.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Total moves</span>
            <span className="text-white font-semibold">{moves.length}</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default MoveHistory
