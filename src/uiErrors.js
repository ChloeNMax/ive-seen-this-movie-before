// Translate known application errors at the UI boundary only.
const translations = {
  "Invalid movie category.": "올바르지 않은 영화 카테고리입니다.",
  "Invalid timer settings.": "올바르지 않은 시간 설정입니다.",
  "Unable to generate a room code.": "방 코드를 생성할 수 없습니다.",
  "Room not found.": "방을 찾을 수 없습니다.",
  "Room no longer exists.": "방이 더 이상 존재하지 않습니다.",
  "The room has been closed.": "방이 닫혔습니다.",
  "This game has already started.": "이미 게임이 시작되었습니다.",
  "Game has already started.": "이미 게임이 시작되었습니다.",
  "Only the host can start the game.": "방장만 게임을 시작할 수 있습니다.",
  "At least 2 players are required.": "최소 2명의 플레이어가 필요합니다.",
  "Invalid answer.": "올바르지 않은 답변입니다.",
  "It is not your turn.": "내 차례가 아닙니다.",
  "You cannot give coins to yourself.": "자신에게 코인을 줄 수 없습니다.",
  "Game is not active.": "게임이 진행 중이지 않습니다.",
  "Coin transfers are not available.": "지금은 코인을 줄 수 없습니다.",
  "Player not found.": "플레이어를 찾을 수 없습니다.",
  "Not enough coins.": "코인이 부족합니다.",
  "Round coin limit reached.": "라운드 코인 한도에 도달했습니다.",
  "Only the host can proceed.": "방장만 다음 단계로 진행할 수 있습니다.",
  "No available movies.": "선택 가능한 영화가 없습니다.",
  "You cannot leave after the game has started.": "게임 시작 후에는 대기실에서 나갈 수 없습니다.",
  "Only the host can start the tutorial.": "방장만 튜토리얼을 시작할 수 있습니다.",
  "Invalid number of rounds.": "올바르지 않은 라운드 수입니다.",
  "Not enough French movies.": "프랑스 영화가 부족합니다.",
  "Invalid difficulty.": "올바르지 않은 난이도입니다.",
  "Not enough movies for the selected settings.": "선택한 설정에 해당하는 영화가 부족합니다.",
};

const levels = { easy: "쉬움", normal: "보통", hard: "어려움", mixed: "혼합" };

export function localizeError(message, t) {
  const text = String(message ?? "");
  if (Object.prototype.hasOwnProperty.call(translations, text)) {
    return t(text, translations[text]);
  }
  const match = text.match(/^Not enough (easy|normal|hard|mixed) movies( for the selected years)?\.$/);
  if (match) {
    return t(text, match[2]
      ? `선택한 연대에 해당하는 ${levels[match[1]]} 난이도 영화가 부족합니다.`
      : `${levels[match[1]]} 난이도 영화가 부족합니다.`);
  }
  return text;
}
