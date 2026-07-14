// Game State
const gameState = {
  playerName: "",
  startTime: null,
  timerInterval: null,
  currentRound: 0,
  currentCard: null,
  cardsDrawn: 0,
  deck: [],
  lines: [],
  stations: [],
  lineOrder: [],
  segments: [], // [{lineId, from, to}]
  trainStationsVisited: 0,
  roundScores: [],
  waitingForBuild: false,
};

const TRAIN_POINTS = [0, 1, 2, 4, 6, 8, 11, 14, 17, 21, 25];

// DOM Elements
const menuScreen = document.querySelector("#menuScreen");
const rulesScreen = document.querySelector("#rulesScreen");
const gameScreen = document.querySelector("#gameScreen");
const startBtn = document.querySelector("#startBtn");
const rulesBtn = document.querySelector("#rulesBtn");
const backBtn = document.querySelector("#backBtn");
const playerNameInput = document.querySelector("#playerName");
const drawCardBtn = document.querySelector("#drawCardBtn");
const skipBtn = document.querySelector("#skipBtn");
const endGameModal = document.querySelector("#endGameModal");
const playAgainBtn = document.querySelector("#playAgainBtn");

// Navigation
startBtn.addEventListener("click", startGame);
rulesBtn.addEventListener("click", () => showScreen("rules"));
backBtn.addEventListener("click", () => showScreen("menu"));
drawCardBtn.addEventListener("click", drawCard);
skipBtn.addEventListener("click", skipTurn);
playAgainBtn.addEventListener("click", () => {
  endGameModal.classList.add("hidden");
  showScreen("menu");
  location.reload();
});

function showScreen(screen) {
  menuScreen.classList.add("hidden");
  rulesScreen.classList.add("hidden");
  gameScreen.classList.add("hidden");

  if (screen === "menu") {
    menuScreen.classList.remove("hidden");
  } else if (screen === "rules") {
    rulesScreen.classList.remove("hidden");
  } else if (screen === "game") {
    gameScreen.classList.remove("hidden");
  }
}

async function loadData() {
  try {
    const linesResponse = await fetch("lines.json");
    const stationsResponse = await fetch("stations.json");

    gameState.lines = await linesResponse.json();
    gameState.stations = await stationsResponse.json();

    return true;
  } catch (error) {
    console.error("Error loading data:", error);
    return false;
  }
}

async function startGame() {
  const name = playerNameInput.value.trim();
  if (!name) {
    playerNameInput.focus();
    return;
  }

  const loaded = await loadData();
  if (!loaded) {
    alert(
      "Error loading game data. Please check that lines.json and stations.json are available."
    );
    return;
  }

  gameState.playerName = name;
  gameState.startTime = Date.now();

  document.querySelector("#playerNameDisplay").textContent = name;

  initializeGame();
  showScreen("game");
  startTimer();
}

function startTimer() {
  if (gameState.timerInterval) {
    clearInterval(gameState.timerInterval);
  }

  gameState.timerInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - gameState.startTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    document.querySelector("#timer").textContent = `${String(minutes).padStart(
      2,
      "0"
    )}:${String(seconds).padStart(2, "0")}`;
  }, 1000);
}

function initializeGame() {
  // Randomize line order
  gameState.lineOrder = [...gameState.lines].sort(() => Math.random() - 0.5);
  gameState.currentRound = 0;
  gameState.segments = [];
  gameState.trainStationsVisited = 0;
  gameState.roundScores = [];

  renderBoard();
  initializeRound();
  renderTrainTracker();
}

function initializeRound() {
  gameState.cardsDrawn = 0;
  gameState.currentCard = null;
  gameState.waitingForBuild = false;

  // Create deck
  gameState.deck = [
    "A",
    "B",
    "C",
    "D",
    "Joker",
    "A",
    "B",
    "C",
    "D",
    "Joker",
    "Switch",
  ];
  shuffleDeck();

  updateCurrentLine();
  updateCardsInfo();
  updateRoundScores();
  document.querySelector("#currentCard").textContent = "?";
  document.querySelector("#cardType").textContent = "";
  drawCardBtn.disabled = false;
  skipBtn.disabled = true;
}

function shuffleDeck() {
  for (let i = gameState.deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [gameState.deck[i], gameState.deck[j]] = [
      gameState.deck[j],
      gameState.deck[i],
    ];
  }
}

function updateCurrentLine() {
  const currentLine = gameState.lineOrder[gameState.currentRound];
  document.querySelector("#currentLineColor").style.backgroundColor =
    currentLine.color;
  document.querySelector("#currentLineName").textContent = currentLine.name;
  document.querySelector("#roundDisplay").textContent = `${
    gameState.currentRound + 1
  }/4`;
}

function updateCardsInfo() {
  document.querySelector(
    "#cardsInfo"
  ).textContent = `Cards drawn: ${gameState.cardsDrawn}/8`;
}

function drawCard() {
  if (gameState.deck.length === 0) return;

  gameState.currentCard = gameState.deck.pop();
  gameState.cardsDrawn++;

  document.querySelector("#currentCard").textContent = gameState.currentCard;
  document.querySelector("#cardType").textContent =
    gameState.cardsDrawn <= 5 ? "Side Platform" : "Center Platform";

  updateCardsInfo();

  gameState.waitingForBuild = true;
  drawCardBtn.disabled = true;
  skipBtn.disabled = false;

  highlightValidTargets();
}

function skipTurn() {
  gameState.waitingForBuild = false;
  clearHighlights();

  if (gameState.cardsDrawn >= 8) {
    endRound();
  } else {
    drawCardBtn.disabled = false;
    skipBtn.disabled = true;
  }
}

function highlightValidTargets() {
  clearHighlights();

  const currentLine = gameState.lineOrder[gameState.currentRound];
  const endpoints = getLineEndpoints(currentLine.id);

  if (endpoints.length === 0) {
    // First segment - start from starting station
    endpoints.push(currentLine.start);
  }

  const validTargets = new Set();

  for (const startId of endpoints) {
    for (const station of gameState.stations) {
      if (canBuildSegment(startId, station.id, currentLine.id)) {
        validTargets.add(station.id);
      }
    }
  }

  // Highlight valid targets and add click handlers
  validTargets.forEach((stationId) => {
    const station = gameState.stations.find((s) => s.id === stationId);
    const cell = document.querySelector(
      `[data-x="${station.x}"][data-y="${station.y}"]`
    );
    if (cell) {
      cell.classList.add("valid-target");
      cell.addEventListener("click", () => handleStationClick(stationId));
    }
  });
}

function handleStationClick(toStationId) {
  if (!gameState.waitingForBuild) return;

  const currentLine = gameState.lineOrder[gameState.currentRound];
  const endpoints = getLineEndpoints(currentLine.id);

  let fromStationId = null;

  if (endpoints.length === 0) {
    fromStationId = currentLine.start;
  } else {
    // Find which endpoint can connect to the target
    for (const startId of endpoints) {
      if (canBuildSegment(startId, toStationId, currentLine.id)) {
        fromStationId = startId;
        break;
      }
    }
  }

  if (fromStationId !== null) {
    buildSegment(fromStationId, toStationId, currentLine.id);
    gameState.waitingForBuild = false;
    clearHighlights();

    // Check if this station is a train station
    const toStation = gameState.stations.find((s) => s.id === toStationId);
    if (toStation.train) {
      const alreadyCounted = gameState.segments
        .filter((seg) => seg.lineId !== currentLine.id)
        .some((seg) => {
          const segTo = gameState.stations.find((s) => s.id === seg.to);
          return segTo.train;
        });

      if (
        !alreadyCounted ||
        gameState.segments.filter((seg) => {
          const segTo = gameState.stations.find((s) => s.id === seg.to);
          return segTo.train;
        }).length > gameState.trainStationsVisited
      ) {
        gameState.trainStationsVisited++;
        renderTrainTracker();
      }
    }

    updateRoundScores();
    updateTotalScore();

    if (gameState.cardsDrawn >= 8) {
      endRound();
    } else {
      drawCardBtn.disabled = false;
      skipBtn.disabled = true;
    }
  }
}

function clearHighlights() {
  const validCells = document.querySelectorAll(".valid-target");
  validCells.forEach((cell) => {
    cell.classList.remove("valid-target");
    const newCell = cell.cloneNode(true);
    cell.parentNode.replaceChild(newCell, cell);
  });
}

function getLineEndpoints(lineId) {
  const lineSegments = gameState.segments.filter(
    (seg) => seg.lineId === lineId
  );

  if (lineSegments.length === 0) {
    return [];
  }

  const stationCounts = {};
  lineSegments.forEach((seg) => {
    stationCounts[seg.from] = (stationCounts[seg.from] || 0) + 1;
    stationCounts[seg.to] = (stationCounts[seg.to] || 0) + 1;
  });

  const endpoints = [];
  for (const [stationId, count] of Object.entries(stationCounts)) {
    if (count === 1) {
      endpoints.push(parseInt(stationId));
    }
  }

  return endpoints;
}

function canBuildSegment(fromId, toId, lineId) {
  const fromStation = gameState.stations.find((s) => s.id === fromId);
  const toStation = gameState.stations.find((s) => s.id === toId);

  if (!fromStation || !toStation) return false;
  if (fromId === toId) return false;

  // Check if card matches
  if (gameState.currentCard !== "Joker" && gameState.currentCard !== "Switch") {
    if (toStation.type !== "?" && toStation.type !== gameState.currentCard) {
      return false;
    }
  }

  // Check if already visited by this line
  const alreadyVisited = gameState.segments.some(
    (seg) => seg.lineId === lineId && (seg.to === toId || seg.from === toId)
  );
  if (alreadyVisited) return false;

  // Check if segment already exists
  const segmentExists = gameState.segments.some(
    (seg) =>
      (seg.from === fromId && seg.to === toId) ||
      (seg.from === toId && seg.to === fromId)
  );
  if (segmentExists) return false;

  // Check if it's a valid straight line
  const dx = toStation.x - fromStation.x;
  const dy = toStation.y - fromStation.y;

  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) {
    return false; // Not horizontal, vertical, or 45° diagonal
  }

  // Check for intersections with other stations
  if (passesThrough(fromStation, toStation)) {
    return false;
  }

  // Check for segment crossings
  if (crossesOtherSegments(fromStation, toStation)) {
    return false;
  }

  return true;
}

function passesThrough(from, to) {
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);

  let x = from.x + dx;
  let y = from.y + dy;

  while (x !== to.x || y !== to.y) {
    const stationAt = gameState.stations.find((s) => s.x === x && s.y === y);
    if (stationAt) return true;

    x += dx;
    y += dy;
  }

  return false;
}

function crossesOtherSegments(from, to) {
  for (const seg of gameState.segments) {
    const segFrom = gameState.stations.find((s) => s.id === seg.from);
    const segTo = gameState.stations.find((s) => s.id === seg.to);

    if (!segFrom || !segTo) continue;

    // Check if they share a station (allowed)
    if (
      from.id === segFrom.id ||
      from.id === segTo.id ||
      to.id === segFrom.id ||
      to.id === segTo.id
    ) {
      continue;
    }

    // Check for intersection
    if (segmentsIntersect(from, to, segFrom, segTo)) {
      return true;
    }
  }

  return false;
}

function segmentsIntersect(a1, a2, b1, b2) {
  const det = (a2.x - a1.x) * (b2.y - b1.y) - (b2.x - b1.x) * (a2.y - a1.y);

  if (det === 0) {
    return false; // Parallel
  }

  const lambda =
    ((b2.y - b1.y) * (b2.x - a1.x) + (b1.x - b2.x) * (b2.y - a1.y)) / det;
  const gamma =
    ((a1.y - a2.y) * (b2.x - a1.x) + (a2.x - a1.x) * (b2.y - a1.y)) / det;

  return 0 < lambda && lambda < 1 && 0 < gamma && gamma < 1;
}

function buildSegment(fromId, toId, lineId) {
  gameState.segments.push({ lineId, from: fromId, to: toId });
  renderSegment(fromId, toId, lineId);
  updateStationVisuals();
}

function renderSegment(fromId, toId, lineId) {
  const fromStation = gameState.stations.find((s) => s.id === fromId);
  const toStation = gameState.stations.find((s) => s.id === toId);
  const line = gameState.lines.find((l) => l.id === lineId);

  if (!fromStation || !toStation || !line) return;

  const svg = document.querySelector("#segmentLayer");

  // Create SVG line element
  const lineEl = document.createElementNS("http://www.w3.org/2000/svg", "line");

  // Use grid coordinates (0-10) for SVG positioning
  // Add 0.5 to center in the cell (since stations are centered in cells)
  lineEl.setAttribute("x1", fromStation.x + 0.5);
  lineEl.setAttribute("y1", fromStation.y + 0.5);
  lineEl.setAttribute("x2", toStation.x + 0.5);
  lineEl.setAttribute("y2", toStation.y + 0.5);

  lineEl.setAttribute("stroke", line.color);
  lineEl.setAttribute("stroke-width", "0.3"); // Relative to grid size
  lineEl.setAttribute("stroke-linecap", "round");

  svg.appendChild(lineEl);
}

function updateStationVisuals() {
  const stationLines = {};

  gameState.segments.forEach((seg) => {
    if (!stationLines[seg.from]) stationLines[seg.from] = new Set();
    if (!stationLines[seg.to]) stationLines[seg.to] = new Set();
    stationLines[seg.from].add(seg.lineId);
    stationLines[seg.to].add(seg.lineId);
  });

  gameState.stations.forEach((station) => {
    const cell = document.querySelector(
      `[data-x="${station.x}"][data-y="${station.y}"]`
    );
    const stationEl = cell?.querySelector(".station");

    if (stationEl && stationLines[station.id]) {
      const lines = Array.from(stationLines[station.id]);

      stationEl.classList.remove(
        "visited-1",
        "visited-2",
        "visited-3",
        "visited-4",
        "multiple-lines"
      );

      if (lines.length === 1) {
        stationEl.classList.add("visited");
        stationEl.classList.add(`visited-${lines[0] + 1}`);
      } else if (lines.length > 1) {
        stationEl.classList.add("visited", "multiple-lines");
        const colors = lines.map((lineId) => gameState.lines[lineId].color);
        stationEl.style.setProperty("--line-count", lines.length);
        colors.forEach((color, i) => {
          stationEl.style.setProperty(`--line-color-${i + 1}`, color);
        });
      }
    }
  });
}

function renderBoard() {
  const board = document.querySelector("#gameBoard");
  board.innerHTML = "";

  // Create SVG layer FIRST
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.id = "segmentLayer";
  svg.style.cssText =
    "position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:1;";
  svg.setAttribute("viewBox", "0 0 10 10");
  svg.setAttribute("preserveAspectRatio", "none");
  board.appendChild(svg);

  // Then create the grid cells
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 10; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.x = x;
      cell.dataset.y = y;

      const station = gameState.stations.find((s) => s.x === x && s.y === y);

      if (station) {
        cell.classList.add(station.side.toLowerCase());

        const stationEl = document.createElement("div");
        stationEl.className = "station";
        stationEl.dataset.stationId = station.id;

        if (station.type === "?") {
          stationEl.classList.add("joker");
          stationEl.textContent = "★";
        } else {
          stationEl.textContent = station.type;
        }

        if (station.train) {
          stationEl.classList.add("train");
        }

        // Check if it's a starting station and apply line color
        const startLine = gameState.lines.find(
          (line) => line.start === station.id
        );
        if (startLine) {
          stationEl.classList.add("start");
          stationEl.style.backgroundColor = startLine.color;
          stationEl.style.borderColor = startLine.color;
          // Add white text for better contrast on colored backgrounds
          if (startLine.id === 1 || startLine.id === 2 || startLine.id === 3) {
            stationEl.style.color = "white";
          }
        }

        cell.appendChild(stationEl);
      } else {
        cell.classList.add(x < 5 ? "buda" : "pest");
      }

      board.appendChild(cell);
    }
  }
}

function renderTrainTracker() {
  const container = document.querySelector("#trainPoints");
  container.innerHTML = "";

  TRAIN_POINTS.forEach((points, index) => {
    const pointEl = document.createElement("div");
    pointEl.className = "train-point";
    if (index < gameState.trainStationsVisited) {
      pointEl.classList.add("active");
    }
    pointEl.textContent = points;
    container.appendChild(pointEl);
  });
}

function updateRoundScores() {
  const currentLine = gameState.lineOrder[gameState.currentRound];
  const lineSegments = gameState.segments.filter(
    (seg) => seg.lineId === currentLine.id
  );

  const districts = new Set();
  const districtCounts = {};

  lineSegments.forEach((seg) => {
    const toStation = gameState.stations.find((s) => s.id === seg.to);
    if (toStation) {
      districts.add(toStation.district);
      districtCounts[toStation.district] =
        (districtCounts[toStation.district] || 0) + 1;
    }
  });

  // Add starting station
  const startStation = gameState.stations.find(
    (s) => s.id === currentLine.start
  );
  if (startStation) {
    districts.add(startStation.district);
    districtCounts[startStation.district] =
      (districtCounts[startStation.district] || 0) + 1;
  }

  const PK = districts.size;
  const PM = Math.max(0, ...Object.values(districtCounts));

  let PD = 0;
  lineSegments.forEach((seg) => {
    const fromStation = gameState.stations.find((s) => s.id === seg.from);
    const toStation = gameState.stations.find((s) => s.id === seg.to);
    if (fromStation && toStation && fromStation.side !== toStation.side) {
      PD++;
    }
  });

  const FP = PK * PM + PD;

  document.querySelector("#districtScore").textContent = PK;
  document.querySelector("#maxDistrictScore").textContent = PM;
  document.querySelector("#danubeScore").textContent = PD;
  document.querySelector("#roundScore").textContent = FP;
}

function updateTotalScore() {
  let total = 0;

  gameState.roundScores.forEach((score) => {
    total += score;
  });

  const PP =
    gameState.trainStationsVisited < TRAIN_POINTS.length
      ? TRAIN_POINTS[gameState.trainStationsVisited]
      : TRAIN_POINTS[TRAIN_POINTS.length - 1];
  total += PP;

  const junctions = calculateJunctions();
  total += junctions.P2 * 2 + junctions.P3 * 5 + junctions.P4 * 9;

  document.querySelector("#score").textContent = total;
}

function calculateJunctions() {
  const stationLines = {};

  gameState.segments.forEach((seg) => {
    if (!stationLines[seg.from]) stationLines[seg.from] = new Set();
    if (!stationLines[seg.to]) stationLines[seg.to] = new Set();
    stationLines[seg.from].add(seg.lineId);
    stationLines[seg.to].add(seg.lineId);
  });

  let P2 = 0,
    P3 = 0,
    P4 = 0;

  Object.values(stationLines).forEach((lines) => {
    if (lines.size === 2) P2++;
    else if (lines.size === 3) P3++;
    else if (lines.size === 4) P4++;
  });

  return { P2, P3, P4 };
}

function endRound() {
  const currentRoundScore = parseInt(
    document.querySelector("#roundScore").textContent
  );
  gameState.roundScores.push(currentRoundScore);

  gameState.currentRound++;

  if (gameState.currentRound >= 4) {
    endGame();
  } else {
    initializeRound();
  }
}

function endGame() {
  clearInterval(gameState.timerInterval);

  const elapsed = Math.floor((Date.now() - gameState.startTime) / 1000);
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const timeString = `${String(minutes).padStart(2, "0")}:${String(
    seconds
  ).padStart(2, "0")}`;

  let total = gameState.roundScores.reduce((a, b) => a + b, 0);
  const PP =
    gameState.trainStationsVisited < TRAIN_POINTS.length
      ? TRAIN_POINTS[gameState.trainStationsVisited]
      : TRAIN_POINTS[TRAIN_POINTS.length - 1];
  total += PP;

  const junctions = calculateJunctions();
  total += junctions.P2 * 2 + junctions.P3 * 5 + junctions.P4 * 9;

  document.querySelector("#finalScore").textContent = total;

  const breakdown = document.querySelector("#scoreBreakdown");
  breakdown.innerHTML = `
        <div style="margin-bottom: 10px;"><strong>Player:</strong> ${
          gameState.playerName
        }</div>
        <div style="margin-bottom: 10px;"><strong>Time:</strong> ${timeString}</div>
        <div style="margin-bottom: 15px; padding-bottom: 15px; border-bottom: 2px solid #ddd;">
            <div>Round Scores: ${gameState.roundScores.join(
              " + "
            )} = ${gameState.roundScores.reduce((a, b) => a + b, 0)}</div>
            <div>Train Stations: ${PP}</div>
            <div>Junctions (2): ${junctions.P2} × 2 = ${junctions.P2 * 2}</div>
            <div>Junctions (3): ${junctions.P3} × 5 = ${junctions.P3 * 5}</div>
            <div>Junctions (4): ${junctions.P4} × 9 = ${junctions.P4 * 9}</div>
        </div>
        <div style="font-size: 1.2em;"><strong>Final Score: ${total}</strong></div>
    `;

  endGameModal.classList.remove("hidden");
}
