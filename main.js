const storageKey = "fairway-counter-state";
const defaultHoles = 9;
const minHoles = 3;
const maxHoles = 27;

// DOM
const holeCountInput = document.getElementById("hole-count");
const holeCountInc = document.getElementById("hole-count-inc");
const holeCountDec = document.getElementById("hole-count-dec");
const playerNameInput = document.getElementById("player-name");
const inviteNameInput = document.getElementById("invite-name");
const addPlayerBtn = document.getElementById("add-player");
const copyScorecardBtn = document.getElementById("copy-scorecard");
const copyStatus = document.getElementById("copy-status");
const startRoundBtn = document.getElementById("start-round");
const resetStrokesBtn = document.getElementById("reset-strokes");
const addStrokeBtn = document.getElementById("add-stroke");
const removeStrokeBtn = document.getElementById("remove-stroke");
const nextHoleBtn = document.getElementById("next-hole");
const prevHoleBtn = document.getElementById("prev-hole");
const currentHoleNumberEl = document.getElementById("current-hole-number");
const currentHoleStrokesEl = document.getElementById("current-hole-strokes");
const totalHolesEl = document.getElementById("total-holes");
const totalStrokesEl = document.getElementById("total-strokes");
const averageStrokesEl = document.getElementById("average-strokes");
const holesPlayedEl = document.getElementById("holes-played");
const holesGrid = document.getElementById("holes-grid");
const rosterEl = document.getElementById("player-roster");

// Round selector
const roundSelect = document.getElementById("round-select");
const newRoundBtn = document.getElementById("new-round");

// NEW: overview + profiles panels
const roundsListEl = document.getElementById("rounds-list");
const profilesListEl = document.getElementById("profiles-list");

// AppState v2:
// {
//   version: 2,
//   profiles: [{ id, name, createdAt }],
//   rounds: [{
//     id, name, holeCount, currentHoleIndex, activePlayerIndex,
//     players: [{ id, profileId, holes: number[] }],
//     createdAt
//   }],
//   activeRoundId: string
// }
let appState = loadState();
renderAll();

/* ---------- State + helpers ---------- */

function generateId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function clampHoleCount(value) {
  const num = Number(value) || defaultHoles;
  return Math.min(maxHoles, Math.max(minHoles, Math.round(num)));
}

function clampIndex(index, length) {
  if (length === 0) return 0;
  return Math.min(length - 1, Math.max(0, Number(index) || 0));
}

function resizeHoles(holes, holeCount) {
  const arr = Array.isArray(holes) ? holes : [];
  const trimmed = arr.slice(0, holeCount).map((n) => Math.max(0, Number(n) || 0));
  while (trimmed.length < holeCount) trimmed.push(0);
  return trimmed;
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(appState));
  } catch (err) {
    console.warn("Failed to save state", err);
  }
}

function createInitialAppState() {
  const holeCount = defaultHoles;
  const hostName = (playerNameInput?.value?.trim()) || "Player 1";
  const hostProfileId = generateId("profile");

  const hostProfile = {
    id: hostProfileId,
    name: hostName,
    createdAt: new Date().toISOString(),
  };

  const roundId = generateId("round");
  const round = {
    id: roundId,
    name: "Round 1",
    holeCount,
    currentHoleIndex: 0,
    activePlayerIndex: 0,
    players: [
      {
        id: generateId("rp"),
        profileId: hostProfileId,
        holes: Array.from({ length: holeCount }, () => 0),
      },
    ],
    createdAt: new Date().toISOString(),
  };

  return {
    version: 2,
    profiles: [hostProfile],
    rounds: [round],
    activeRoundId: roundId,
  };
}

function loadState() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) {
      return createInitialAppState();
    }
    const parsed = JSON.parse(saved);

    if (parsed && parsed.version === 2 && Array.isArray(parsed.rounds)) {
      return parsed;
    }

    return createInitialAppState();
  } catch (err) {
    console.warn("Failed to load saved state", err);
    return createInitialAppState();
  }
}

function activeRound() {
  if (!appState.rounds.length) {
    appState = createInitialAppState();
  }

  let round =
    appState.rounds.find((r) => r.id === appState.activeRoundId) ||
    appState.rounds[0];

  if (!round) {
    appState = createInitialAppState();
    round = appState.rounds[0];
  }

  appState.activeRoundId = round.id;
  return round;
}

function getProfile(profileId) {
  return appState.profiles.find((p) => p.id === profileId) || null;
}

function activePlayer() {
  const round = activeRound();
  if (!round.players.length) return null;
  return round.players[round.activePlayerIndex] || round.players[0];
}

function findOrCreateProfile(name) {
  const trimmed = (name || "").trim();
  if (!trimmed) return null;
  const key = trimmed.toLowerCase();
  let found = appState.profiles.find(
    (p) => (p.name || "").trim().toLowerCase() === key
  );
  if (!found) {
    found = {
      id: generateId("profile"),
      name: trimmed,
      createdAt: new Date().toISOString(),
    };
    appState.profiles.push(found);
  }
  return found;
}

/* ---------- Rendering ---------- */

function renderAll() {
  const round = activeRound();
  if (!round) return;

  holeCountInput.value = round.holeCount;
  totalHolesEl.textContent = round.holeCount;

  const hostProfile = appState.profiles[0];
  if (hostProfile && !playerNameInput.value) {
    playerNameInput.value = hostProfile.name;
  }

  renderRoundSelect();
  renderRoster();
  renderCurrentHole();
  renderHolesGrid();
  renderMetrics();
  renderRoundsList();
  renderProfilesList();
}

function renderRoundSelect() {
  if (!roundSelect) return;
  const round = activeRound();

  roundSelect.innerHTML = "";
  appState.rounds.forEach((r, idx) => {
    const option = document.createElement("option");
    option.value = r.id;
    option.textContent = r.name || `Round ${idx + 1}`;
    if (r.id === round.id) option.selected = true;
    roundSelect.appendChild(option);
  });
}

function renderCurrentHole() {
  const round = activeRound();
  const player = activePlayer();
  const strokes =
    player && round
      ? player.holes[round.currentHoleIndex] ?? 0
      : 0;

  currentHoleNumberEl.textContent = round.currentHoleIndex + 1;
  currentHoleStrokesEl.textContent = strokes;
  removeStrokeBtn.disabled = strokes === 0;
}

function renderHolesGrid() {
  const round = activeRound();
  const player = activePlayer();
  holesGrid.innerHTML = "";

  if (!player) return;

  player.holes.forEach((strokes, index) => {
    const card = document.createElement("article");
    card.className =
      "hole-card" +
      (index === round.currentHoleIndex ? " active" : "");
    card.setAttribute("data-index", index);
    card.innerHTML = `
      <header>
        <div class="hole-number">Hole ${index + 1}</div>
        <div class="label">Tap to focus</div>
      </header>
      <div class="hole-strokes">${strokes}</div>
      <div class="hole-actions">
        <button class="subtract" data-action="sub">-</button>
        <button class="add" data-action="add">+ Hit</button>
      </div>
    `;
    card.addEventListener("click", (evt) => {
      const target = evt.target;
      if (target instanceof HTMLElement && target.dataset.action) return;
      setCurrentHole(index);
    });
    const subBtn = card.querySelector("button.subtract");
    const addBtn = card.querySelector("button.add");
    subBtn.addEventListener("click", (evt) => {
      evt.stopPropagation();
      adjustStrokes(index, -1);
    });
    addBtn.addEventListener("click", (evt) => {
      evt.stopPropagation();
      adjustStrokes(index, 1);
    });
    holesGrid.appendChild(card);
  });
}

function renderMetrics() {
  const player = activePlayer();
  if (!player) {
    totalStrokesEl.textContent = 0;
    holesPlayedEl.textContent = 0;
    averageStrokesEl.textContent = "0.0";
    return;
  }

  const total = player.holes.reduce((sum, n) => sum + n, 0);
  const played = player.holes.filter((n) => n > 0).length;
  const avg = player.holes.length ? total / player.holes.length : 0;
  totalStrokesEl.textContent = total;
  holesPlayedEl.textContent = played;
  averageStrokesEl.textContent = avg.toFixed(1);
}

function renderRoster() {
  const round = activeRound();
  rosterEl.innerHTML = "";

  if (!round.players.length) {
    const empty = document.createElement("p");
    empty.className = "micro";
    empty.textContent = "No players yet. Add someone to start scoring.";
    rosterEl.appendChild(empty);
    return;
  }

  round.players.forEach((rp, idx) => {
    const profile = getProfile(rp.profileId);
    const name = profile?.name || `Player ${idx + 1}`;
    const total = rp.holes.reduce((sum, n) => sum + n, 0);

    const button = document.createElement("button");
    button.className =
      "player-chip" + (idx === round.activePlayerIndex ? " active" : "");
    button.setAttribute("data-index", idx);
    button.innerHTML = `
      <div>
        <div class="player-name">${name}</div>
        <div class="player-meta">Total ${total} \u00b7 ${rp.holes.length} holes</div>
      </div>
      <div class="player-meta">Tap</div>
    `;
    button.addEventListener("click", () => {
      round.activePlayerIndex = idx;
      renderAll();
      saveState();
    });
    rosterEl.appendChild(button);
  });
}

function renderRoundsList() {
  if (!roundsListEl) return;
  const round = activeRound();
  roundsListEl.innerHTML = "";

  if (!appState.rounds.length) {
    const empty = document.createElement("p");
    empty.className = "rounds-list-empty";
    empty.textContent = "No rounds yet. Use \"New\" to create one.";
    roundsListEl.appendChild(empty);
    return;
  }

  appState.rounds
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .forEach((r, idx) => {
      const totalStrokes = r.players.reduce(
        (sum, p) => sum + p.holes.reduce((s, n) => s + n, 0),
        0
      );
      const playerCount = r.players.length;
      const label = r.name || `Round ${idx + 1}`;
      const date = r.createdAt
        ? new Date(r.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })
        : "";

      const button = document.createElement("button");
      button.className =
        "round-item" + (r.id === round.id ? " active" : "");
      button.setAttribute("data-id", r.id);
      button.innerHTML = `
        <div class="round-item-main">
          <div class="round-title">${label}</div>
          <div class="round-meta">${playerCount} player${playerCount !== 1 ? "s" : ""} \u00b7 ${totalStrokes} stroke${totalStrokes !== 1 ? "s" : ""}</div>
        </div>
        <div class="pill-outline">${date || "Saved"}</div>
      `;
      button.addEventListener("click", () => {
        appState.activeRoundId = r.id;
        renderAll();
        saveState();
      });
      roundsListEl.appendChild(button);
    });
}

function renderProfilesList() {
  if (!profilesListEl) return;
  profilesListEl.innerHTML = "";

  if (!appState.profiles.length) {
    const empty = document.createElement("p");
    empty.className = "profiles-list-empty";
    empty.textContent = "No profiles yet. Add players to build your roster.";
    profilesListEl.appendChild(empty);
    return;
  }

  appState.profiles
    .slice()
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
    .forEach((profile) => {
      let roundsUsed = 0;
      let totalStrokes = 0;
      let totalAppearances = 0;

      appState.rounds.forEach((round) => {
        const matchingPlayers = round.players.filter(
          (p) => p.profileId === profile.id
        );
        if (matchingPlayers.length) {
          roundsUsed += 1;
          matchingPlayers.forEach((p) => {
            totalAppearances += 1;
            totalStrokes += p.holes.reduce((s, n) => s + n, 0);
          });
        }
      });

      const row = document.createElement("div");
      row.className = "profile-row";
      row.innerHTML = `
        <div class="profile-main">
          <div class="profile-name">${profile.name}</div>
          <div class="profile-meta">
            ${roundsUsed} round${roundsUsed !== 1 ? "s" : ""} \u00b7 
            ${totalAppearances} slot${totalAppearances !== 1 ? "s" : ""} \u00b7
            ${totalStrokes} stroke${totalStrokes !== 1 ? "s" : ""}
          </div>
        </div>
        <div class="profile-tag">Since ${new Date(profile.createdAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })}</div>
      `;
      profilesListEl.appendChild(row);
    });
}

/* ---------- Mutations ---------- */

function adjustStrokes(index, delta) {
  const round = activeRound();
  const player = activePlayer();
  if (!player || index < 0 || index >= player.holes.length) return;

  const next = Math.max(0, (player.holes[index] || 0) + delta);
  player.holes[index] = next;
  round.currentHoleIndex = index;
  renderAll();
  saveState();
}

function setCurrentHole(index) {
  const round = activeRound();
  round.currentHoleIndex = clampIndex(index, round.holeCount);
  renderCurrentHole();
  renderHolesGrid();
  saveState();
}

function resizeRoundHoles(round, nextCount, { reset = false } = {}) {
  round.holeCount = nextCount;
  round.players.forEach((p) => {
    p.holes = reset
      ? Array.from({ length: nextCount }, () => 0)
      : resizeHoles(p.holes, nextCount);
  });
  round.currentHoleIndex = clampIndex(round.currentHoleIndex, nextCount);
}

function startRound() {
  const round = activeRound();
  const nextCount = clampHoleCount(holeCountInput.value);
  resizeRoundHoles(round, nextCount, { reset: true });
  round.currentHoleIndex = 0;
  round.activePlayerIndex = 0;
  renderAll();
  saveState();
}

function clearStrokes() {
  const round = activeRound();
  resizeRoundHoles(round, round.holeCount, { reset: true });
  round.currentHoleIndex = 0;
  round.activePlayerIndex = 0;
  renderAll();
  saveState();
}

function stepHoleCount(step) {
  const round = activeRound();
  const next = clampHoleCount(
    (Number(holeCountInput.value) || round.holeCount || defaultHoles) + step
  );
  holeCountInput.value = next;
  applyHoleCountChange(next);
}

function applyHoleCountChange(next) {
  const round = activeRound();
  if (next === round.holeCount) return;
  resizeRoundHoles(round, next, { reset: false });
  renderAll();
  saveState();
}

function addPlayer() {
  const round = activeRound();
  const rawName = inviteNameInput.value.trim();
  const name =
    rawName ||
    `Player ${round.players.length + 1}`;
  const profile = findOrCreateProfile(name);
  if (!profile) return;

  const player = {
    id: generateId("rp"),
    profileId: profile.id,
    holes: Array.from({ length: round.holeCount }, () => 0),
  };
  round.players.push(player);
  round.activePlayerIndex = round.players.length - 1;
  inviteNameInput.value = "";
  renderAll();
  saveState();
}

function copyScorecard() {
  const round = activeRound();
  const lines = [];
  lines.push(`Fairway Counter \u2013 ${round.holeCount} holes`);

  round.players.forEach((rp, idx) => {
    const profile = getProfile(rp.profileId);
    const name = profile?.name || `Player ${idx + 1}`;
    const total = rp.holes.reduce((sum, n) => sum + n, 0);
    const strokes = rp.holes
      .map((n, i) => `H${i + 1}:${n}`)
      .join(" ");
    lines.push(
      `${idx === round.activePlayerIndex ? "* " : "  "}${name}: ${total} strokes`
    );
    lines.push(`   ${strokes}`);
  });

  const text = lines.join("\n");
  navigator.clipboard
    ?.writeText(text)
    .then(() => {
      copyStatus.textContent = "Copied scorecard";
      setTimeout(() => (copyStatus.textContent = ""), 2000);
    })
    .catch(() => {
      copyStatus.textContent = "Copy failed";
    });
}

function createNewRoundFromSettings() {
  const holeCount = clampHoleCount(holeCountInput.value);
  const roundIndex = appState.rounds.length;
  const roundId = generateId("round");
  const name = `Round ${roundIndex + 1}`;

  let hostProfile = appState.profiles[0];
  if (!hostProfile) {
    hostProfile = {
      id: generateId("profile"),
      name: playerNameInput?.value?.trim() || "Player 1",
      createdAt: new Date().toISOString(),
    };
    appState.profiles.push(hostProfile);
  }

  const round = {
    id: roundId,
    name,
    holeCount,
    currentHoleIndex: 0,
    activePlayerIndex: 0,
    players: [
      {
        id: generateId("rp"),
        profileId: hostProfile.id,
        holes: Array.from({ length: holeCount }, () => 0),
      },
    ],
    createdAt: new Date().toISOString(),
  };

  appState.rounds.push(round);
  appState.activeRoundId = roundId;
  renderAll();
  saveState();
}

/* ---------- Events ---------- */

holeCountInc.addEventListener("click", () => stepHoleCount(1));
holeCountDec.addEventListener("click", () => stepHoleCount(-1));

holeCountInput.addEventListener("change", () => {
  const next = clampHoleCount(holeCountInput.value);
  holeCountInput.value = next;
  applyHoleCountChange(next);
});

playerNameInput.addEventListener("input", (evt) => {
  const name = (evt.target.value || "").trim();
  const hostProfile = appState.profiles[0];
  if (hostProfile) {
    hostProfile.name = name || "Player 1";
    renderRoster();
    renderProfilesList();
    saveState();
  }
});

addPlayerBtn.addEventListener("click", () => addPlayer());
inviteNameInput.addEventListener("keydown", (evt) => {
  if (evt.key === "Enter") {
    evt.preventDefault();
    addPlayer();
  }
});

copyScorecardBtn.addEventListener("click", () => copyScorecard());

startRoundBtn.addEventListener("click", () => startRound());
resetStrokesBtn.addEventListener("click", () => clearStrokes());

addStrokeBtn.addEventListener("click", () =>
  adjustStrokes(activeRound().currentHoleIndex, 1)
);
removeStrokeBtn.addEventListener("click", () =>
  adjustStrokes(activeRound().currentHoleIndex, -1)
);
nextHoleBtn.addEventListener("click", () => {
  const round = activeRound();
  setCurrentHole(Math.min(round.holeCount - 1, round.currentHoleIndex + 1));
});
prevHoleBtn.addEventListener("click", () => {
  const round = activeRound();
  setCurrentHole(Math.max(0, round.currentHoleIndex - 1));
});

if (roundSelect) {
  roundSelect.addEventListener("change", (evt) => {
    const value = evt.target.value;
    appState.activeRoundId = value;
    renderAll();
    saveState();
  });
}

if (newRoundBtn) {
  newRoundBtn.addEventListener("click", () => createNewRoundFromSettings());
}

window.addEventListener("keydown", (evt) => {
  if (evt.key === "+" || evt.key === "=") {
    const round = activeRound();
    adjustStrokes(round.currentHoleIndex, 1);
  }
  if (evt.key === "-" || evt.key === "_") {
    const round = activeRound();
    adjustStrokes(round.currentHoleIndex, -1);
  }
});
