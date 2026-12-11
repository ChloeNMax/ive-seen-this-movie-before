function GameSymbols() {
  return (
    <div className="game-symbols">
      <svg viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="20" />
        <polygon
          points="19,14 33,24 19,34"
          fill="currentColor"
          stroke="none"
        />
      </svg>

      <svg viewBox="0 0 48 48">
        <polygon points="24,4 44,44 4,44" />
        <line x1="24" y1="18" x2="24" y2="29" />
        <circle
          cx="24"
          cy="36"
          r="2"
          fill="currentColor"
          stroke="none"
        />
      </svg>

      <svg viewBox="0 0 48 48">
        <rect x="4" y="4" width="40" height="40" />
        <line x1="4" y1="16" x2="44" y2="16" />
        <line x1="10" y1="4" x2="18" y2="16" />
        <line x1="24" y1="4" x2="32" y2="16" />
        <line x1="12" y1="28" x2="36" y2="28" />
        <line x1="12" y1="36" x2="28" y2="36" />
      </svg>
    </div>
  );
}

export default GameSymbols;