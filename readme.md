# CSP Tic-Tac-Toe using Python

A command-line Tic-Tac-Toe game where a human player competes against an AI opponent powered by the Minimax algorithm.

## Features
- Human vs Computer gameplay
- Intelligent AI using Minimax
- Automatic win and draw detection
- Input validation
- Interactive 3x3 game board

## Technologies Used
- Python 3
- Minimax Algorithm
- Recursion and Backtracking
- Constraint Satisfaction Problem concepts

## How to Run

1. Clone this repository:

   ```bash
   git clone https://github.com/dhrubojyotipatra10/CSP-Tic-Tac-Toe.git
   ```

2. Open the project folder:

   ```bash
   cd CSP-TicTacToe
   ```

3. Run the game:

   ```bash
   python main.py
   ```

## How to Play
- You play as X.
- The computer plays as O.
- Enter a number between 1 and 9 to select a cell.
- Enter 0 to quit.

## Algorithm

The computer uses the Minimax algorithm to explore possible future game states.

It maximizes its score while assuming the human opponent minimizes it.

| Outcome | Score |
|---|---:|
| Computer wins | +10 |
| Human wins | -10 |
| Draw | 0 |

## Author

Dhrubojyoti Patra