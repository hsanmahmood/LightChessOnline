"""
FastAPI backend for multiplayer chess application.
Provides REST API endpoints and WebSocket support for real-time gameplay.
"""
import json
import sys
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from loguru import logger

from chess_manager import chess_manager
from models import (
    CreateGameResponse,
    JoinGameRequest,
    JoinGameResponse,
    GameInfoResponse,
    MoveRequest,
    MoveResponse,
    ErrorResponse,
    PlayerColor,
    GameStatus
)

# Configure logging
logger.remove()
logger.add(
    sys.stdout,
    format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | <level>{level: <8}</level> | <cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> - <level>{message}</level>",
    level="INFO"
)
logger.add(
    "chess_app.log",
    rotation="10 MB",
    retention="7 days",
    level="DEBUG"
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    logger.info("Chess application starting up...")
    yield
    logger.info("Chess application shutting down...")


app = FastAPI(
    title="Multiplayer Chess API",
    description="Real-time multiplayer chess game with WebSocket support",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://ncst-chess.vercel.app",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================================
# REST API Endpoints
# ============================================================================

@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "service": "chess-api"}


@app.post("/api/games", response_model=CreateGameResponse)
async def create_game():
    """Create a new chess game and return the unique game ID."""
    try:
        game_id = chess_manager.create_game()
        logger.info(f"New game created: {game_id}")
        return CreateGameResponse(game_id=game_id)
    except Exception as e:
        logger.error(f"Error creating game: {e}")
        raise HTTPException(status_code=500, detail="Failed to create game")


@app.get("/api/games/{game_id}")
async def get_game_info(game_id: str):
    """Get information about a specific game."""
    game_info = chess_manager.get_game_info(game_id)
    if not game_info:
        raise HTTPException(status_code=404, detail="Game not found")
    return game_info


@app.get("/api/games/{game_id}/available-colors")
async def get_available_colors(game_id: str):
    """Get available colors for a game."""
    if not chess_manager.game_exists(game_id):
        raise HTTPException(status_code=404, detail="Game not found")

    available = chess_manager.get_available_colors(game_id)
    return {"available_colors": available}


@app.post("/api/games/{game_id}/join", response_model=JoinGameResponse)
async def join_game(game_id: str, request: JoinGameRequest):
    """Join an existing game with a preferred color."""
    if not chess_manager.game_exists(game_id):
        raise HTTPException(status_code=404, detail="Game not found")

    preferred = request.preferred_color.value if request.preferred_color else None
    assigned_color = chess_manager.join_game(game_id, request.player_id, preferred)

    if not assigned_color:
        raise HTTPException(status_code=400, detail="Cannot join game - game is full")

    return JoinGameResponse(
        success=True,
        game_id=game_id,
        player_color=PlayerColor(assigned_color),
        message=f"Joined as {assigned_color}"
    )


@app.post("/api/games/{game_id}/move", response_model=MoveResponse)
async def make_move(game_id: str, request: MoveRequest):
    """Make a move in the game (alternative to WebSocket)."""
    result = chess_manager.make_move(
        game_id=game_id,
        player_id=request.player_id,
        move_str=request.move,
        promotion=request.promotion
    )

    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error", "Invalid move"))

    return MoveResponse(
        success=True,
        fen=result["fen"],
        move=result["move"],
        san=result["san"],
        turn=PlayerColor(result["turn"]),
        is_check=result["is_check"],
        is_checkmate=result["is_checkmate"],
        is_stalemate=result["is_stalemate"],
        is_game_over=result["is_game_over"],
        result=result.get("result"),
        message=result["message"]
    )


@app.post("/api/games/{game_id}/resign")
async def resign_game(game_id: str, player_id: str = Query(...)):
    """Resign from a game."""
    result = chess_manager.resign_game(game_id, player_id)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error"))
    return result


@app.post("/api/games/{game_id}/draw")
async def offer_draw(game_id: str, player_id: str = Query(...)):
    """Offer a draw."""
    result = chess_manager.offer_draw(game_id, player_id)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error"))
    return result


# ============================================================================
# WebSocket Endpoints
# ============================================================================

@app.websocket("/ws/{game_id}")
async def websocket_endpoint(websocket: WebSocket, game_id: str):
    """
    WebSocket endpoint for real-time game updates.

    Message types:
    - join: {type: "join", player_id: str, preferred_color: str?}
    - move: {type: "move", player_id: str, move: str, promotion: str?}
    - resign: {type: "resign", player_id: str}
    - draw_offer: {type: "draw_offer", player_id: str}
    - draw_accept: {type: "draw_accept", player_id: str}
    - get_state: {type: "get_state"}
    """
    await websocket.accept()
    logger.info(f"WebSocket connected for game {game_id}")

    # Check if game exists
    if not chess_manager.game_exists(game_id):
        await websocket.send_json({
            "type": "error",
            "message": "Game not found"
        })
        await websocket.close()
        return

    # Register this WebSocket
    chess_manager.register_websocket(game_id, websocket)

    try:
        while True:
            # Receive message
            data = await websocket.receive_text()
            message = json.loads(data)
            msg_type = message.get("type")

            logger.debug(f"Game {game_id} received: {message}")

            if msg_type == "join":
                # Handle player joining
                player_id = message.get("player_id")
                preferred_color = message.get("preferred_color")

                if not player_id:
                    await websocket.send_json({
                        "type": "error",
                        "message": "player_id required"
                    })
                    continue

                assigned_color = chess_manager.join_game(game_id, player_id, preferred_color)

                if assigned_color:
                    # Send join confirmation to this player
                    await websocket.send_json({
                        "type": "joined",
                        "player_id": player_id,
                        "color": assigned_color,
                        "game_state": chess_manager.get_game_info(game_id)
                    })

                    # Broadcast to all players that someone joined
                    await broadcast_to_game(game_id, {
                        "type": "player_joined",
                        "color": assigned_color,
                        "game_state": chess_manager.get_game_info(game_id)
                    }, exclude=websocket)
                else:
                    await websocket.send_json({
                        "type": "error",
                        "message": "Cannot join game - game is full"
                    })

            elif msg_type == "move":
                # Handle move
                player_id = message.get("player_id")
                move = message.get("move")
                promotion = message.get("promotion")

                if not player_id or not move:
                    await websocket.send_json({
                        "type": "error",
                        "message": "player_id and move required"
                    })
                    continue

                result = chess_manager.make_move(game_id, player_id, move, promotion)

                if result["success"]:
                    # Broadcast move to all players
                    game_state = chess_manager.get_game_info(game_id)
                    await broadcast_to_game(game_id, {
                        "type": "move_made",
                        "move": result["move"],
                        "san": result["san"],
                        "fen": result["fen"],
                        "turn": result["turn"],
                        "is_check": result["is_check"],
                        "is_checkmate": result["is_checkmate"],
                        "is_stalemate": result["is_stalemate"],
                        "is_game_over": result["is_game_over"],
                        "result": result.get("result"),
                        "game_state": game_state
                    })
                else:
                    await websocket.send_json({
                        "type": "error",
                        "message": result.get("error", "Invalid move")
                    })

            elif msg_type == "resign":
                player_id = message.get("player_id")
                result = chess_manager.resign_game(game_id, player_id)

                if result["success"]:
                    await broadcast_to_game(game_id, {
                        "type": "game_over",
                        "reason": "resignation",
                        "result": result["result"],
                        "resigned_color": result["resigned_color"],
                        "game_state": chess_manager.get_game_info(game_id)
                    })
                else:
                    await websocket.send_json({
                        "type": "error",
                        "message": result.get("error")
                    })

            elif msg_type == "draw_offer":
                player_id = message.get("player_id")
                game = chess_manager.get_game(game_id)
                player_color = game.get_player_color(player_id) if game else None

                # Broadcast draw offer to opponent
                await broadcast_to_game(game_id, {
                    "type": "draw_offered",
                    "by_color": player_color,
                    "player_id": player_id
                }, exclude=websocket)

            elif msg_type == "draw_accept":
                result = chess_manager.accept_draw(game_id)

                if result["success"]:
                    await broadcast_to_game(game_id, {
                        "type": "game_over",
                        "reason": "draw_accepted",
                        "result": result["result"],
                        "game_state": chess_manager.get_game_info(game_id)
                    })

            elif msg_type == "draw_decline":
                await broadcast_to_game(game_id, {
                    "type": "draw_declined"
                })

            elif msg_type == "get_state":
                game_state = chess_manager.get_game_info(game_id)
                await websocket.send_json({
                    "type": "game_state",
                    "game_state": game_state
                })

            else:
                await websocket.send_json({
                    "type": "error",
                    "message": f"Unknown message type: {msg_type}"
                })

    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected from game {game_id}")
    except Exception as e:
        logger.error(f"WebSocket error for game {game_id}: {e}")
    finally:
        chess_manager.unregister_websocket(game_id, websocket)


async def broadcast_to_game(game_id: str, message: dict, exclude: Optional[WebSocket] = None):
    """Broadcast a message to all WebSocket connections for a game."""
    websockets = chess_manager.get_websockets(game_id)
    for ws in websockets:
        if ws != exclude:
            try:
                await ws.send_json(message)
            except Exception as e:
                logger.warning(f"Failed to send to WebSocket: {e}")


# ============================================================================
# Static Files (for serving frontend in production)
# ============================================================================

# Try to mount static files if they exist (for production Docker build)
try:
    app.mount("/assets", StaticFiles(directory="static/assets"), name="assets")
except Exception:
    logger.info("Static assets directory not found - running in development mode")

# Catch-all route for SPA - must be last
@app.get("/{full_path:path}")
async def serve_spa(full_path: str):
    """Serve the React SPA for all non-API routes."""
    try:
        # Check if it's an API route that wasn't matched
        if full_path.startswith("api/") or full_path.startswith("ws/"):
            raise HTTPException(status_code=404, detail="Not found")

        # Try to serve static file
        return FileResponse("static/index.html")
    except Exception:
        raise HTTPException(status_code=404, detail="Not found")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
