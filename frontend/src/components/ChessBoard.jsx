import React, { useState, useMemo, useCallback } from 'react'
import { Chessboard } from 'react-chessboard'
import { Chess } from 'chess.js'

function ChessBoard({ gameState, playerColor, onMove, isMyTurn }) {
  const [moveFrom, setMoveFrom] = useState(null)
  const [moveTo, setMoveTo] = useState(null)
  const [showPromotionDialog, setShowPromotionDialog] = useState(false)
  const [rightClickedSquares, setRightClickedSquares] = useState({})
  const [optionSquares, setOptionSquares] = useState({})

  // Create a Chess instance to check legal moves
  const game = useMemo(() => {
    const g = new Chess()
    if (gameState?.fen) {
      g.load(gameState.fen)
    }
    return g
  }, [gameState?.fen])

  // Board orientation based on player color
  const boardOrientation = playerColor === 'black' ? 'black' : 'white'

  // Check if move is a promotion
  const isPromotion = useCallback((from, to) => {
    const piece = game.get(from)
    if (!piece || piece.type !== 'p') return false

    const targetRank = parseInt(to[1])
    if (piece.color === 'w' && targetRank === 8) return true
    if (piece.color === 'b' && targetRank === 1) return true

    return false
  }, [game])

  // Get legal moves for a square
  const getMoveOptions = useCallback((square) => {
    const moves = game.moves({
      square,
      verbose: true
    })

    if (moves.length === 0) {
      setOptionSquares({})
      return false
    }

    const newSquares = {}
    moves.forEach((move) => {
      newSquares[move.to] = {
        background:
          game.get(move.to) && game.get(move.to).color !== game.get(square).color
            ? 'radial-gradient(circle, rgba(0,0,0,.1) 85%, transparent 85%)'
            : 'radial-gradient(circle, rgba(0,0,0,.1) 25%, transparent 25%)',
        borderRadius: '50%'
      }
    })
    newSquares[square] = {
      background: 'rgba(255, 255, 0, 0.4)'
    }
    setOptionSquares(newSquares)
    return true
  }, [game])

  // Handle square click
  const onSquareClick = useCallback((square) => {
    if (!isMyTurn || gameState?.is_game_over) return

    setRightClickedSquares({})

    // If no square is selected, select this one
    if (!moveFrom) {
      const piece = game.get(square)
      if (piece && piece.color === (playerColor === 'white' ? 'w' : 'b')) {
        setMoveFrom(square)
        getMoveOptions(square)
      }
      return
    }

    // If clicking on the same square, deselect
    if (moveFrom === square) {
      setMoveFrom(null)
      setOptionSquares({})
      return
    }

    // Check if clicking on own piece (switch selection)
    const piece = game.get(square)
    if (piece && piece.color === (playerColor === 'white' ? 'w' : 'b')) {
      setMoveFrom(square)
      getMoveOptions(square)
      return
    }

    // Try to make the move
    const moveUci = moveFrom + square

    // Check if it's a promotion
    if (isPromotion(moveFrom, square)) {
      setMoveTo(square)
      setShowPromotionDialog(true)
      return
    }

    // Make the move
    const success = onMove(moveUci)
    if (success) {
      setMoveFrom(null)
      setOptionSquares({})
    }
  }, [moveFrom, isMyTurn, gameState, playerColor, game, getMoveOptions, isPromotion, onMove])

  // Handle piece drag
  const onPieceDragBegin = useCallback((piece, sourceSquare) => {
    if (!isMyTurn || gameState?.is_game_over) return false

    const pieceColor = piece[0]
    if ((playerColor === 'white' && pieceColor !== 'w') ||
        (playerColor === 'black' && pieceColor !== 'b')) {
      return false
    }

    getMoveOptions(sourceSquare)
    return true
  }, [isMyTurn, gameState, playerColor, getMoveOptions])

  // Handle piece drop
  const onPieceDrop = useCallback((sourceSquare, targetSquare) => {
    if (!isMyTurn || gameState?.is_game_over) return false

    setOptionSquares({})

    // Check if it's a promotion
    if (isPromotion(sourceSquare, targetSquare)) {
      setMoveFrom(sourceSquare)
      setMoveTo(targetSquare)
      setShowPromotionDialog(true)
      return false // Return false to prevent the piece from moving until promotion is chosen
    }

    const moveUci = sourceSquare + targetSquare
    return onMove(moveUci)
  }, [isMyTurn, gameState, isPromotion, onMove])

  // Handle promotion piece selection
  const onPromotionPieceSelect = useCallback((piece) => {
    if (moveFrom && moveTo) {
      const promotionPiece = piece ? piece[1].toLowerCase() : 'q'
      const moveUci = moveFrom + moveTo
      onMove(moveUci, promotionPiece)
    }

    setMoveFrom(null)
    setMoveTo(null)
    setShowPromotionDialog(false)
    setOptionSquares({})
    return true
  }, [moveFrom, moveTo, onMove])

  // Handle right click for annotations
  const onSquareRightClick = useCallback((square) => {
    const colour = 'rgba(0, 0, 255, 0.4)'
    setRightClickedSquares({
      ...rightClickedSquares,
      [square]: rightClickedSquares[square] ? undefined : { backgroundColor: colour }
    })
  }, [rightClickedSquares])

  // Custom square styles for last move highlight
  const lastMoveSquares = useMemo(() => {
    if (!gameState?.move_history?.length) return {}

    const lastMove = gameState.move_history[gameState.move_history.length - 1]
    if (!lastMove || lastMove.length < 4) return {}

    const from = lastMove.slice(0, 2)
    const to = lastMove.slice(2, 4)

    return {
      [from]: { backgroundColor: 'rgba(255, 255, 0, 0.3)' },
      [to]: { backgroundColor: 'rgba(255, 255, 0, 0.3)' }
    }
  }, [gameState?.move_history])

  // Check highlight
  const checkSquare = useMemo(() => {
    if (!gameState?.is_check) return {}

    // Find the king's position
    const turn = game.turn()
    const board = game.board()

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col]
        if (piece && piece.type === 'k' && piece.color === turn) {
          const square = String.fromCharCode(97 + col) + (8 - row)
          return {
            [square]: { backgroundColor: 'rgba(255, 0, 0, 0.5)' }
          }
        }
      }
    }
    return {}
  }, [gameState?.is_check, game])

  // Combine all custom square styles
  const customSquareStyles = {
    ...lastMoveSquares,
    ...checkSquare,
    ...optionSquares,
    ...rightClickedSquares
  }

  // Check if the player can interact
  const isDraggablePiece = ({ piece }) => {
    if (!isMyTurn || gameState?.is_game_over) return false

    const pieceColor = piece[0]
    return (playerColor === 'white' && pieceColor === 'w') ||
           (playerColor === 'black' && pieceColor === 'b')
  }

  return (
    <div className="chess-board-container">
      <div className="bg-gray-800 rounded-2xl p-4 shadow-2xl">
        {/* Turn Indicator */}
        <div className={`text-center mb-3 py-2 px-4 rounded-lg ${
          isMyTurn && !gameState?.is_game_over
            ? 'bg-green-600/30 text-green-400'
            : 'bg-gray-700/50 text-gray-400'
        }`}>
          {gameState?.is_game_over ? (
            <span className="font-semibold">Game Over</span>
          ) : isMyTurn ? (
            <span className="font-semibold">Your turn</span>
          ) : (
            <span>Waiting for opponent...</span>
          )}
        </div>

        {/* Chess Board */}
        <div className="relative">
          <Chessboard
            id="chess-board"
            position={gameState?.fen || 'start'}
            boardOrientation={boardOrientation}
            onSquareClick={onSquareClick}
            onSquareRightClick={onSquareRightClick}
            onPieceDragBegin={onPieceDragBegin}
            onPieceDrop={onPieceDrop}
            customSquareStyles={customSquareStyles}
            isDraggablePiece={isDraggablePiece}
            promotionToSquare={moveTo}
            showPromotionDialog={showPromotionDialog}
            onPromotionPieceSelect={onPromotionPieceSelect}
            customBoardStyle={{
              borderRadius: '8px',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.3)'
            }}
            customDarkSquareStyle={{ backgroundColor: '#b58863' }}
            customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
          />
        </div>

        {/* Player Color Indicator */}
        <div className="mt-3 flex justify-center">
          <div className="flex items-center space-x-2 bg-gray-700/50 px-4 py-2 rounded-lg">
            <div className={`w-4 h-4 rounded-full ${
              playerColor === 'white' ? 'bg-white' : 'bg-gray-900 border border-white'
            }`}></div>
            <span className="text-gray-300 text-sm capitalize">
              Playing as {playerColor}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChessBoard
