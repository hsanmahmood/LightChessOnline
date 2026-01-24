"""
Pydantic models for request/response validation.
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from enum import Enum


class PlayerColor(str, Enum):
    WHITE = "white"
    BLACK = "black"


class GameStatus(str, Enum):
    WAITING = "waiting"
    IN_PROGRESS = "in_progress"
    CHECKMATE = "checkmate"
    STALEMATE = "stalemate"
    DRAW = "draw"
    RESIGNED = "resigned"


class CreateGameResponse(BaseModel):
    game_id: str = Field(..., description="Unique 5-character game identifier")
    message: str = Field(default="Game created successfully")


class JoinGameRequest(BaseModel):
    player_id: str = Field(..., description="Unique player identifier")
    preferred_color: Optional[PlayerColor] = Field(None, description="Preferred color (white/black)")


class JoinGameResponse(BaseModel):
    success: bool
    game_id: str
    player_color: PlayerColor
    message: str


class GameInfoResponse(BaseModel):
    game_id: str
    status: GameStatus
    fen: str
    turn: PlayerColor
    white_player: Optional[str] = None
    black_player: Optional[str] = None
    move_history: List[str] = []
    is_check: bool = False
    is_checkmate: bool = False
    is_stalemate: bool = False
    is_game_over: bool = False
    result: Optional[str] = None


class MoveRequest(BaseModel):
    game_id: str
    player_id: str
    move: str = Field(..., description="Move in UCI format (e.g., 'e2e4') or SAN format (e.g., 'e4')")
    promotion: Optional[str] = Field(None, description="Promotion piece (q, r, b, n)")


class MoveResponse(BaseModel):
    success: bool
    fen: str
    move: str
    san: str
    turn: PlayerColor
    is_check: bool = False
    is_checkmate: bool = False
    is_stalemate: bool = False
    is_game_over: bool = False
    result: Optional[str] = None
    message: str


class WebSocketMessage(BaseModel):
    type: str
    data: dict


class ErrorResponse(BaseModel):
    success: bool = False
    error: str
    message: str
