"""
Chess game management module.
Handles game state, move validation, and player management.
"""
import chess
import secrets
import string
import threading
from typing import Dict, Optional, List, Set
from dataclasses import dataclass, field
from enum import Enum
from loguru import logger
from fastapi import WebSocket


class GameStatus(str, Enum):
    WAITING = "waiting"
    IN_PROGRESS = "in_progress"
    CHECKMATE = "checkmate"
    STALEMATE = "stalemate"
    DRAW = "draw"
    RESIGNED = "resigned"


@dataclass
class Player:
    player_id: str
    color: str  # "white" or "black"
    websocket: Optional[WebSocket] = None


@dataclass
class Game:
    game_id: str
    board: chess.Board = field(default_factory=chess.Board)
    white_player: Optional[Player] = None
    black_player: Optional[Player] = None
    status: GameStatus = GameStatus.WAITING
    move_history: List[str] = field(default_factory=list)
    san_history: List[str] = field(default_factory=list)

    def get_turn(self) -> str:
        return "white" if self.board.turn == chess.WHITE else "black"

    def is_player_turn(self, player_id: str) -> bool:
        current_turn = self.get_turn()
        if current_turn == "white" and self.white_player:
            return self.white_player.player_id == player_id
        elif current_turn == "black" and self.black_player:
            return self.black_player.player_id == player_id
        return False

    def get_player_color(self, player_id: str) -> Optional[str]:
        if self.white_player and self.white_player.player_id == player_id:
            return "white"
        if self.black_player and self.black_player.player_id == player_id:
            return "black"
        return None

    def is_full(self) -> bool:
        return self.white_player is not None and self.black_player is not None

    def get_result(self) -> Optional[str]:
        if self.board.is_checkmate():
            winner = "Black" if self.board.turn == chess.WHITE else "White"
            return f"{winner} wins by checkmate"
        elif self.board.is_stalemate():
            return "Draw by stalemate"
        elif self.board.is_insufficient_material():
            return "Draw by insufficient material"
        elif self.board.is_fifty_moves():
            return "Draw by fifty-move rule"
        elif self.board.is_repetition():
            return "Draw by repetition"
        return None


class ChessManager:
    """Thread-safe manager for multiple chess games."""

    def __init__(self):
        self._games: Dict[str, Game] = {}
        self._lock = threading.RLock()
        self._websockets: Dict[str, Set[WebSocket]] = {}  # game_id -> set of websockets
        logger.info("ChessManager initialized")

    def _generate_game_id(self) -> str:
        """Generate a unique 5-character game ID."""
        chars = string.ascii_lowercase + string.digits
        while True:
            game_id = ''.join(secrets.choice(chars) for _ in range(5))
            if game_id not in self._games:
                return game_id

    def create_game(self) -> str:
        """Create a new game and return its ID."""
        with self._lock:
            game_id = self._generate_game_id()
            self._games[game_id] = Game(game_id=game_id)
            self._websockets[game_id] = set()
            logger.info(f"Created new game: {game_id}")
            return game_id

    def get_game(self, game_id: str) -> Optional[Game]:
        """Get a game by its ID."""
        with self._lock:
            return self._games.get(game_id)

    def game_exists(self, game_id: str) -> bool:
        """Check if a game exists."""
        with self._lock:
            return game_id in self._games

    def join_game(self, game_id: str, player_id: str, preferred_color: Optional[str] = None) -> Optional[str]:
        """
        Join a game with the given player ID.
        Returns the assigned color or None if the game is full/doesn't exist.
        """
        with self._lock:
            game = self._games.get(game_id)
            if not game:
                logger.warning(f"Attempted to join non-existent game: {game_id}")
                return None

            # Check if player is already in the game
            existing_color = game.get_player_color(player_id)
            if existing_color:
                logger.info(f"Player {player_id} already in game {game_id} as {existing_color}")
                return existing_color

            # Check if game is full
            if game.is_full():
                logger.warning(f"Game {game_id} is full")
                return None

            # Assign color based on preference and availability
            assigned_color = None

            if preferred_color == "white":
                if game.white_player is None:
                    game.white_player = Player(player_id=player_id, color="white")
                    assigned_color = "white"
                elif game.black_player is None:
                    game.black_player = Player(player_id=player_id, color="black")
                    assigned_color = "black"
            elif preferred_color == "black":
                if game.black_player is None:
                    game.black_player = Player(player_id=player_id, color="black")
                    assigned_color = "black"
                elif game.white_player is None:
                    game.white_player = Player(player_id=player_id, color="white")
                    assigned_color = "white"
            else:
                # No preference, assign randomly available
                if game.white_player is None and game.black_player is None:
                    # First player, random assignment
                    if secrets.randbelow(2) == 0:
                        game.white_player = Player(player_id=player_id, color="white")
                        assigned_color = "white"
                    else:
                        game.black_player = Player(player_id=player_id, color="black")
                        assigned_color = "black"
                elif game.white_player is None:
                    game.white_player = Player(player_id=player_id, color="white")
                    assigned_color = "white"
                else:
                    game.black_player = Player(player_id=player_id, color="black")
                    assigned_color = "black"

            # Update game status if both players joined
            if game.is_full():
                game.status = GameStatus.IN_PROGRESS
                logger.info(f"Game {game_id} is now in progress")

            logger.info(f"Player {player_id} joined game {game_id} as {assigned_color}")
            return assigned_color

    def get_available_colors(self, game_id: str) -> List[str]:
        """Get list of available colors for a game."""
        with self._lock:
            game = self._games.get(game_id)
            if not game:
                return []

            available = []
            if game.white_player is None:
                available.append("white")
            if game.black_player is None:
                available.append("black")
            return available

    def make_move(self, game_id: str, player_id: str, move_str: str, promotion: Optional[str] = None) -> dict:
        """
        Make a move in the game.
        Returns a dict with success status and game state.
        """
        with self._lock:
            game = self._games.get(game_id)
            if not game:
                return {"success": False, "error": "Game not found"}

            # Check if game is in progress
            if game.status not in [GameStatus.WAITING, GameStatus.IN_PROGRESS]:
                return {"success": False, "error": "Game has ended"}

            # Check if it's the player's turn
            if not game.is_player_turn(player_id):
                return {"success": False, "error": "Not your turn"}

            # Parse and validate the move
            try:
                # Try UCI format first (e.g., "e2e4")
                move = None

                # Handle promotion
                if promotion and len(move_str) == 4:
                    move_str = move_str + promotion.lower()

                try:
                    move = chess.Move.from_uci(move_str)
                except ValueError:
                    # Try SAN format (e.g., "e4", "Nf3")
                    try:
                        move = game.board.parse_san(move_str)
                    except ValueError:
                        return {"success": False, "error": f"Invalid move format: {move_str}"}

                # Check if move is legal
                if move not in game.board.legal_moves:
                    return {"success": False, "error": f"Illegal move: {move_str}"}

                # Get SAN before making the move
                san = game.board.san(move)

                # Make the move
                game.board.push(move)
                game.move_history.append(move.uci())
                game.san_history.append(san)

                # Check game end conditions
                is_game_over = game.board.is_game_over()
                is_check = game.board.is_check()
                is_checkmate = game.board.is_checkmate()
                is_stalemate = game.board.is_stalemate()

                result = None
                if is_checkmate:
                    game.status = GameStatus.CHECKMATE
                    result = game.get_result()
                elif is_stalemate:
                    game.status = GameStatus.STALEMATE
                    result = game.get_result()
                elif game.board.is_insufficient_material() or game.board.is_fifty_moves() or game.board.is_repetition():
                    game.status = GameStatus.DRAW
                    result = game.get_result()

                logger.info(f"Game {game_id}: {player_id} played {san}")

                return {
                    "success": True,
                    "fen": game.board.fen(),
                    "move": move.uci(),
                    "san": san,
                    "turn": game.get_turn(),
                    "is_check": is_check,
                    "is_checkmate": is_checkmate,
                    "is_stalemate": is_stalemate,
                    "is_game_over": is_game_over,
                    "result": result,
                    "message": "Move successful"
                }

            except Exception as e:
                logger.error(f"Error making move: {e}")
                return {"success": False, "error": str(e)}

    def get_game_info(self, game_id: str) -> Optional[dict]:
        """Get full game information."""
        with self._lock:
            game = self._games.get(game_id)
            if not game:
                return None

            return {
                "game_id": game.game_id,
                "status": game.status.value,
                "fen": game.board.fen(),
                "turn": game.get_turn(),
                "white_player": game.white_player.player_id if game.white_player else None,
                "black_player": game.black_player.player_id if game.black_player else None,
                "move_history": game.move_history,
                "san_history": game.san_history,
                "is_check": game.board.is_check(),
                "is_checkmate": game.board.is_checkmate(),
                "is_stalemate": game.board.is_stalemate(),
                "is_game_over": game.board.is_game_over(),
                "result": game.get_result(),
                "legal_moves": [move.uci() for move in game.board.legal_moves]
            }

    def register_websocket(self, game_id: str, websocket: WebSocket):
        """Register a WebSocket connection for a game."""
        with self._lock:
            if game_id in self._websockets:
                self._websockets[game_id].add(websocket)
                logger.debug(f"WebSocket registered for game {game_id}")

    def unregister_websocket(self, game_id: str, websocket: WebSocket):
        """Unregister a WebSocket connection from a game."""
        with self._lock:
            if game_id in self._websockets:
                self._websockets[game_id].discard(websocket)
                logger.debug(f"WebSocket unregistered from game {game_id}")

    def get_websockets(self, game_id: str) -> Set[WebSocket]:
        """Get all WebSocket connections for a game."""
        with self._lock:
            return self._websockets.get(game_id, set()).copy()

    def resign_game(self, game_id: str, player_id: str) -> dict:
        """Resign from a game."""
        with self._lock:
            game = self._games.get(game_id)
            if not game:
                return {"success": False, "error": "Game not found"}

            player_color = game.get_player_color(player_id)
            if not player_color:
                return {"success": False, "error": "Player not in game"}

            game.status = GameStatus.RESIGNED
            winner = "Black" if player_color == "white" else "White"
            result = f"{winner} wins by resignation"

            logger.info(f"Game {game_id}: {player_color} resigned")

            return {
                "success": True,
                "result": result,
                "resigned_color": player_color
            }

    def offer_draw(self, game_id: str, player_id: str) -> dict:
        """Offer a draw (simplified - auto-accepts for demo)."""
        with self._lock:
            game = self._games.get(game_id)
            if not game:
                return {"success": False, "error": "Game not found"}

            # For simplicity, this returns a draw offer that needs to be accepted
            return {
                "success": True,
                "message": "Draw offered",
                "player_id": player_id
            }

    def accept_draw(self, game_id: str) -> dict:
        """Accept a draw offer."""
        with self._lock:
            game = self._games.get(game_id)
            if not game:
                return {"success": False, "error": "Game not found"}

            game.status = GameStatus.DRAW
            result = "Draw by agreement"

            logger.info(f"Game {game_id}: Draw accepted")

            return {
                "success": True,
                "result": result
            }


# Global instance
chess_manager = ChessManager()
