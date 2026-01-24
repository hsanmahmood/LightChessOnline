# Multiplayer Chess Application

A real-time, browser-based multiplayer chess game built with FastAPI (Python) and React. Features unique 5-character game links, full server-side chess rule enforcement, and WebSocket-based real-time gameplay.

## Features

- **Real-time Multiplayer**: Play chess with friends through unique shareable links
- **Full Chess Rules**: Server-side enforcement of all chess rules including:
  - Legal move validation
  - Turn enforcement
  - Check, checkmate, and stalemate detection
  - Castling (kingside and queenside)
  - En passant captures
  - Pawn promotion
  - Draw conditions (50-move rule, threefold repetition, insufficient material)
- **Modern UI**: Clean, responsive interface with drag-and-drop piece movement
- **Game Actions**: Resign and offer/accept draws
- **Move History**: Full notation of all moves played
- **Visual Indicators**: Last move highlighting, check highlighting, legal move indicators

## Project Structure

```
chess-app/
├── backend/
│   ├── main.py              # FastAPI application, REST & WebSocket endpoints
│   ├── chess_manager.py     # Game logic and state management
│   ├── models.py            # Pydantic schemas
│   └── requirements.txt     # Python dependencies
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx          # Main React component
│   │   ├── components/
│   │   │   ├── ChessBoard.jsx       # Chess board UI
│   │   │   ├── ColorSelection.jsx   # Color picker when joining
│   │   │   ├── GameInfo.jsx         # Game status panel
│   │   │   ├── GameOverModal.jsx    # End game dialog
│   │   │   ├── GamePage.jsx         # Main game view
│   │   │   ├── Home.jsx             # Landing page
│   │   │   └── MoveHistory.jsx      # Move notation panel
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## Prerequisites

- **Python 3.11+**
- **Node.js 18+** (for frontend development)
- **Docker** (optional, for containerized deployment)

## Local Development Setup

### Backend Setup

```bash
# Navigate to backend directory
cd chess-app/backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# On Linux/macOS:
source venv/bin/activate
# On Windows:
.\venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run the backend server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The backend will be available at `http://localhost:8000`.

### Frontend Setup

```bash
# Navigate to frontend directory
cd chess-app/frontend

# Install dependencies
npm install

# Run development server
npm run dev
```

The frontend will be available at `http://localhost:3000` with automatic proxying to the backend.

## Docker Deployment

### Build and Run with Docker

```bash
# Navigate to chess-app directory
cd chess-app

# Build the Docker image
docker build -t chess-app .

# Run the container
docker run -p 8000:8000 chess-app
```

### Using Docker Compose

```bash
# Build and start
docker-compose up --build

# Run in background
docker-compose up -d --build

# Stop
docker-compose down
```

Access the application at `http://localhost:8000`.

## API Documentation

### REST Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/games` | Create a new game |
| GET | `/api/games/{game_id}` | Get game information |
| GET | `/api/games/{game_id}/available-colors` | Get available colors |
| POST | `/api/games/{game_id}/join` | Join a game |
| POST | `/api/games/{game_id}/move` | Make a move |
| POST | `/api/games/{game_id}/resign` | Resign from game |
| POST | `/api/games/{game_id}/draw` | Offer a draw |

### WebSocket Endpoint

Connect to `ws://localhost:8000/ws/{game_id}` for real-time updates.

#### Message Types (Client → Server)

```json
// Join game
{"type": "join", "player_id": "string", "preferred_color": "white|black"}

// Make move (UCI format)
{"type": "move", "player_id": "string", "move": "e2e4", "promotion": "q"}

// Resign
{"type": "resign", "player_id": "string"}

// Offer draw
{"type": "draw_offer", "player_id": "string"}

// Accept draw
{"type": "draw_accept", "player_id": "string"}

// Get current state
{"type": "get_state"}
```

#### Message Types (Server → Client)

```json
// Join confirmation
{"type": "joined", "player_id": "string", "color": "white|black", "game_state": {...}}

// Move made
{"type": "move_made", "move": "e2e4", "san": "e4", "fen": "...", "turn": "black", ...}

// Game over
{"type": "game_over", "reason": "checkmate|resignation|draw_accepted", "result": "..."}

// Error
{"type": "error", "message": "..."}
```

## Game Flow

1. **Create Game**: Player A clicks "Create New Game" → receives unique 5-character code (e.g., `ab3de`)
2. **Share Link**: Player A shares the link `http://yoursite.com/ab3de` with Player B
3. **Join Game**: Player B opens the link and selects their color
4. **Play**: Both players see real-time updates via WebSocket
5. **End**: Game ends on checkmate, stalemate, resignation, or draw

## Testing Moves

You can test moves using curl:

```bash
# Create a game
curl -X POST http://localhost:8000/api/games

# Join as white
curl -X POST http://localhost:8000/api/games/ab3de/join \
  -H "Content-Type: application/json" \
  -d '{"player_id": "player1", "preferred_color": "white"}'

# Make a move
curl -X POST http://localhost:8000/api/games/ab3de/move \
  -H "Content-Type: application/json" \
  -d '{"game_id": "ab3de", "player_id": "player1", "move": "e2e4"}'
```

## Technologies Used

### Backend
- **FastAPI** - Modern Python web framework
- **python-chess** - Chess library for move validation
- **uvicorn** - ASGI server
- **Pydantic** - Data validation
- **loguru** - Structured logging

### Frontend
- **React 18** - UI framework
- **react-chessboard** - Chess board component
- **chess.js** - Client-side move validation
- **React Router** - Routing
- **Tailwind CSS** - Styling
- **Vite** - Build tool

## Security Considerations

- All moves are validated server-side
- Player IDs are generated and stored in session storage
- Game codes use cryptographically secure random generation
- No arbitrary code execution possible through API

## Future Enhancements

- Persistent storage (Redis/PostgreSQL)
- User accounts and authentication
- Game history and replays
- Chess clock/timers
- Spectator mode
- ELO rating system
