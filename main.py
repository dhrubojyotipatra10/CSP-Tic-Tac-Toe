
HUMAN = "X"
COMPUTER = "O"
EMPTY = " "


def print_board(board):
    """Display the 3x3 board with cell numbers for empty cells."""
    print()

    for r in range(3):
        cells = []

        for c in range(3):
            value = board[r][c]
            cells.append(value if value != EMPTY else str(r * 3 + c + 1))

        print(" " + " | ".join(cells))

        if r < 2:
            print("---+---+---")

    print()


def available_moves(board):
    """Return coordinates of all empty cells."""
    moves = []

    for r in range(3):
        for c in range(3):
            if board[r][c] == EMPTY:
                moves.append((r, c))

    return moves


def check_winner(board, player):
    """Check all rows, columns and diagonals."""

    for r in range(3):
        if all(board[r][c] == player for c in range(3)):
            return True

    for c in range(3):
        if all(board[r][c] == player for r in range(3)):
            return True

    if all(board[i][i] == player for i in range(3)):
        return True

    if all(board[i][2 - i] == player for i in range(3)):
        return True

    return False


def is_full(board):
    """Check whether the board is full."""

    return all(
        board[r][c] != EMPTY
        for r in range(3)
        for c in range(3)
    )


def minimax(board, is_maximizing):
    """Evaluate future states and return the best score."""

    if check_winner(board, COMPUTER):
        return 10

    if check_winner(board, HUMAN):
        return -10

    if is_full(board):
        return 0

    if is_maximizing:
        best_score = -float("inf")

        for r, c in available_moves(board):
            board[r][c] = COMPUTER

            score = minimax(board, False)

            board[r][c] = EMPTY

            best_score = max(best_score, score)

        return best_score

    else:
        best_score = float("inf")

        for r, c in available_moves(board):
            board[r][c] = HUMAN

            score = minimax(board, True)

            board[r][c] = EMPTY

            best_score = min(best_score, score)

        return best_score


def best_computer_move(board):
    """Find the move with the highest Minimax score."""

    best_score = -float("inf")
    move = None

    for r, c in available_moves(board):
        board[r][c] = COMPUTER

        score = minimax(board, False)

        board[r][c] = EMPTY

        if score > best_score:
            best_score = score
            move = (r, c)

    return move


def main():

    board = [[EMPTY for _ in range(3)] for _ in range(3)]

    print("================================")
    print("       CSP TIC-TAC-TOE")
    print("================================")

    print("You are X. The computer is O.")
    print("Choose a cell by entering a number from 1 to 9.")
    print("Enter 0 to quit.")

    while True:

        print_board(board)

        # Human player's turn
        try:
            choice = int(input("Choose a cell (1-9, 0 to quit): "))

        except ValueError:
            print("Please enter a number.")
            continue

        if choice == 0:
            print("Game ended. Thanks for playing!")
            break

        if choice < 1 or choice > 9:
            print("Invalid choice. Enter a number from 1 to 9.")
            continue

        row = (choice - 1) // 3
        col = (choice - 1) % 3

        if board[row][col] != EMPTY:
            print("That cell is already occupied. Try again.")
            continue

        board[row][col] = HUMAN

        if check_winner(board, HUMAN):
            print_board(board)
            print("Congratulations! You win.")
            break

        if is_full(board):
            print_board(board)
            print("The game is a draw.")
            break

        # Computer's turn
        move = best_computer_move(board)

        if move is not None:
            board[move[0]][move[1]] = COMPUTER
            print("Computer placed O.")

        if check_winner(board, COMPUTER):
            print_board(board)
            print("Computer wins. Better luck next time!")
            break

        if is_full(board):
            print_board(board)
            print("The game is a draw.")
            break


if __name__ == "__main__":
    main()
