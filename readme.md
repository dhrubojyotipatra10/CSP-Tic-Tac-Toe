# CSP Tic-Tac-Toe

A minimalist monochromatic web frontend for the Python-based CSP Tic-Tac-Toe project. All AI move selection continues to run in the original, unmodified [`main.py`](./main.py) via a lightweight Flask API.

## Architecture

```text
csp-tic-tac-toe/
├── main.py             # Original CLI & Minimax AI engine (READ ONLY / UNMODIFIED)
├── app.py              # Flask API wrapper calling main.py functions
├── requirements.txt    # Python dependency (Flask)
├── vercel.json         # Vercel Python function configuration
├── .gitignore          # Python & Vercel ignore rules
└── public/             # Static frontend served by Vercel CDN (and Flask locally)
    ├── index.html      # Semantic HTML5 layout + CSP academic explanation
    ├── style.css       # Monochromatic responsive CSS3 design system
    └── script.js       # Vanilla JS UI controller calling /api/* endpoints
```

### How `main.py` is reused
`app.py` imports and calls the original functions directly without modifying `main.py` or reimplementing Minimax:
- `available_moves(board)`
- `check_winner(board, player)`
- `is_full(board)`
- `best_computer_move(board)`

Because `main.py` guards its terminal loop with `if __name__ == "__main__":`, importing it in `app.py` never triggers interactive CLI input.

### API Endpoints
- `GET /api/health` — Backend and engine status check.
- `GET|POST /api/new-game` — Returns a clean 3×3 board state.
- `POST /api/move` — Accepts `{ "board": [...], "row": 0..2, "col": 0..2 }`, validates the board, turn parity, and move legality, applies `X`, runs `best_computer_move()` for `O`, and returns the updated board, winning line (if any), and status.

## Run Locally

```bash
python3 -m venv .venv
source .venv/bin/activate      # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
python3 app.py
```

Then open [http://localhost:5000](http://localhost:5000).

To run the original terminal game unchanged:
```bash
python3 main.py
```

## Deploy to Vercel

This project uses Vercel's native Python/Flask runtime (zero-configuration detection of `app.py` + `requirements.txt`) with static assets in `public/` served from Vercel's CDN.

1. Push this directory to a GitHub repository.
2. Open [Vercel](https://vercel.com/) → **Add New Project** → import the repository.
3. Keep the default **Root Directory** (`.`). Vercel automatically detects Flask from `requirements.txt` and exports `app` from `app.py`.
4. Click **Deploy**.

No hardcoded `localhost` URLs are used—the frontend sends relative requests to `/api/health`, `/api/new-game`, and `/api/move`.

### Deployment Notes & Limitations
- **Stateless backend:** Vercel serverless functions do not share in-memory session state between requests. To stay fully compatible with serverless execution, the client sends the current board state on each `POST /api/move`, and the Flask backend strictly validates board dimensions, allowed symbols, turn order, and game-over conditions before computing the AI response.
- **Cold starts:** The first API call after idle time may take slightly longer while the Python serverless container warms up.
- **Client-side scoreboard:** Win/loss/draw totals are held in browser memory for the current session (not persisted to a database).
- **Zero-config Flask entrypoint priority:** `app.py` takes precedence over `main.py` on Vercel, so your original `main.py` remains untouched at the root.
