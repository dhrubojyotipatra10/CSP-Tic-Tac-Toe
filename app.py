"""
Flask API wrapper for the unmodified CSP Tic-Tac-Toe engine in main.py.

This module imports and delegates core game logic to main.py:
- available_moves(board)
- check_winner(board, player)
- is_full(board)
- best_computer_move(board)

It does NOT modify main.py or reimplement Minimax.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request, send_from_directory

# Ensure the project root is on sys.path so main.py is importable in serverless runtimes.
BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from main import (  # noqa: E402
    COMPUTER,
    EMPTY,
    HUMAN,
    available_moves,
    best_computer_move,
    check_winner,
    is_full,
)

PUBLIC_DIR = BASE_DIR / "public"
VALID_CELL_VALUES = {HUMAN, COMPUTER, EMPTY}

# All 8 winning line coordinate triples used solely to highlight the winning cells
# after main.check_winner(board, player) confirms a winner.
WINNING_LINES = (
    ((0, 0), (0, 1), (0, 2)),
    ((1, 0), (1, 1), (1, 2)),
    ((2, 0), (2, 1), (2, 2)),
    ((0, 0), (1, 0), (2, 0)),
    ((0, 1), (1, 1), (2, 1)),
    ((0, 2), (1, 2), (2, 2)),
    ((0, 0), (1, 1), (2, 2)),
    ((0, 2), (1, 1), (2, 0)),
)

app = Flask(
    __name__,
    static_folder=str(PUBLIC_DIR),
    static_url_path="",
)


def create_empty_board() -> list[list[str]]:
    """Return a fresh 3x3 board using main.py's EMPTY token."""
    return [[EMPTY for _ in range(3)] for _ in range(3)]


def is_valid_int_coord(value: Any) -> bool:
    """Return True if value is an integer 0, 1, or 2 (excluding booleans)."""
    return isinstance(value, int) and not isinstance(value, bool) and 0 <= value <= 2


def validate_board(raw_board: Any) -> tuple[list[list[str]] | None, str | None]:
    """Validate and clone a 3x3 board payload from the client."""
    if not isinstance(raw_board, list) or len(raw_board) != 3:
        return None, "Board must be a 3x3 array."

    cleaned: list[list[str]] = []
    for row in raw_board:
        if not isinstance(row, list) or len(row) != 3:
            return None, "Each board row must contain exactly 3 cells."
        cleaned_row: list[str] = []
        for cell in row:
            if not isinstance(cell, str) or cell not in VALID_CELL_VALUES:
                return None, "Board cells must only contain 'X', 'O', or ' '."
            cleaned_row.append(cell)
        cleaned.append(cleaned_row)

    return cleaned, None


def count_symbols(board: list[list[str]]) -> tuple[int, int]:
    """Return (human_count, computer_count) on the board."""
    human_count = sum(cell == HUMAN for row in board for cell in row)
    computer_count = sum(cell == COMPUTER for row in board for cell in row)
    return human_count, computer_count


def find_winning_line(board: list[list[str]], player: str) -> list[list[int]] | None:
    """Return coordinates of the winning triple for UI highlighting.

    Only called after main.check_winner(board, player) returns True.
    """
    for line in WINNING_LINES:
        if all(board[r][c] == player for r, c in line):
            return [[r, c] for r, c in line]
    return None


def serialize_moves(moves: list[tuple[int, int]]) -> list[list[int]]:
    """Convert coordinate tuples returned by main.available_moves into JSON lists."""
    return [[r, c] for r, c in moves]


def error_response(code: str, message: str, status_code: int):
    """Return a consistent JSON error payload."""
    return jsonify({"error": code, "message": message}), status_code


@app.after_request
def add_security_headers(response):
    """Set basic security headers on every response."""
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    return response


@app.route("/", methods=["GET"])
def serve_index():
    """Serve the frontend entrypoint for local development."""
    return send_from_directory(app.static_folder, "index.html")


@app.route("/api/health", methods=["GET"])
def health_check():
    """Health check confirming the Python backend and main.py engine are active."""
    return jsonify(
        {
            "status": "ok",
            "engine": "main.py",
            "algorithm": "Minimax",
            "human": HUMAN,
            "computer": COMPUTER,
            "empty": EMPTY,
        }
    )


@app.route("/api/new-game", methods=["GET", "POST"])
def new_game():
    """Return a clean initial game state."""
    board = create_empty_board()
    return jsonify(
        {
            "board": board,
            "status": "in_progress",
            "currentTurn": HUMAN,
            "winner": None,
            "winningLine": None,
            "humanMove": None,
            "computerMove": None,
            "availableMoves": serialize_moves(available_moves(board)),
            "message": "Your turn. Select any empty cell to place X.",
        }
    )


@app.route("/api/move", methods=["POST"])
def play_move():
    """Validate a human move, execute main.py's Minimax response, and return state."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response(
            "invalid_json",
            "Request body must be a valid JSON object.",
            400,
        )

    board, board_error = validate_board(payload.get("board"))
    if board_error or board is None:
        return error_response("invalid_board", board_error or "Invalid board state.", 400)

    row = payload.get("row")
    col = payload.get("col")
    if not (is_valid_int_coord(row) and is_valid_int_coord(col)):
        return error_response(
            "invalid_coordinates",
            "Move coordinates 'row' and 'col' must be integers from 0 to 2.",
            400,
        )

    # Reject moves if the supplied board already represents a finished game.
    if check_winner(board, HUMAN) or check_winner(board, COMPUTER) or is_full(board):
        return error_response(
            "game_over",
            "The game has already ended. Start a new game to play again.",
            400,
        )

    # Ensure it is legitimately the human player's turn (X always moves first).
    human_count, computer_count = count_symbols(board)
    if human_count != computer_count:
        return error_response(
            "invalid_turn",
            "Invalid board turn state: expected an equal number of X and O marks before human move.",
            400,
        )

    # Delegate empty-cell validation to main.available_moves().
    legal_moves = available_moves(board)
    if (row, col) not in legal_moves:
        return error_response(
            "cell_occupied",
            "That cell is already occupied. Choose an empty cell.",
            409,
        )

    # Apply the human move.
    board[row][col] = HUMAN
    human_move = {"row": row, "col": col, "cell": row * 3 + col + 1}

    if check_winner(board, HUMAN):
        return jsonify(
            {
                "board": board,
                "status": "human_win",
                "currentTurn": None,
                "winner": HUMAN,
                "winningLine": find_winning_line(board, HUMAN),
                "humanMove": human_move,
                "computerMove": None,
                "availableMoves": serialize_moves(available_moves(board)),
                "message": "Congratulations! You win.",
            }
        )

    if is_full(board):
        return jsonify(
            {
                "board": board,
                "status": "draw",
                "currentTurn": None,
                "winner": None,
                "winningLine": None,
                "humanMove": human_move,
                "computerMove": None,
                "availableMoves": [],
                "message": "The game is a draw.",
            }
        )

    # Compute the optimal AI move using main.best_computer_move().
    ai_coords = best_computer_move(board)
    computer_move = None
    if ai_coords is not None:
        ai_row, ai_col = ai_coords
        board[ai_row][ai_col] = COMPUTER
        computer_move = {"row": ai_row, "col": ai_col, "cell": ai_row * 3 + ai_col + 1}

    if check_winner(board, COMPUTER):
        return jsonify(
            {
                "board": board,
                "status": "computer_win",
                "currentTurn": None,
                "winner": COMPUTER,
                "winningLine": find_winning_line(board, COMPUTER),
                "humanMove": human_move,
                "computerMove": computer_move,
                "availableMoves": serialize_moves(available_moves(board)),
                "message": "Computer wins. Better luck next time!",
            }
        )

    if is_full(board):
        return jsonify(
            {
                "board": board,
                "status": "draw",
                "currentTurn": None,
                "winner": None,
                "winningLine": None,
                "humanMove": human_move,
                "computerMove": computer_move,
                "availableMoves": [],
                "message": "The game is a draw.",
            }
        )

    return jsonify(
        {
            "board": board,
            "status": "in_progress",
            "currentTurn": HUMAN,
            "winner": None,
            "winningLine": None,
            "humanMove": human_move,
            "computerMove": computer_move,
            "availableMoves": serialize_moves(available_moves(board)),
            "message": f"You placed X on cell {human_move['cell']}. Computer answered with O on cell {computer_move['cell']}.",
        }
    )


@app.errorhandler(404)
def handle_not_found(error):
    if request.path.startswith("/api/"):
        return error_response("not_found", "API endpoint not found.", 404)
    return error


@app.errorhandler(405)
def handle_method_not_allowed(error):
    if request.path.startswith("/api/"):
        return error_response("method_not_allowed", "HTTP method not allowed for this endpoint.", 405)
    return error


@app.errorhandler(500)
def handle_internal_error(error):
    if request.path.startswith("/api/"):
        return error_response("internal_error", "An unexpected server error occurred.", 500)
    return error


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)
