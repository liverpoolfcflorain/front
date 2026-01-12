// UPDATED: Change API URL to your local PHP backend
const API = 'http://localhost/cricket-api/index.php';
const arr = [];

// Fetch total match count
async function fetchMatchCount() {
  try {
    const res = await fetch(`${API}/amount/matches`);
    const body = await res.json();
    return (body && typeof body.count === 'number') ? body.count : body;
  } catch (err) {
    console.error('Fetch failed:', err);
    return null;
  }
}

// Fetch all matches
async function fetchMatches() {
  try {
    const res = await fetch(`${API}/match`);
    const body = await res.json();
    return Array.isArray(body) ? body : [];
  } catch (err) {
    console.error('Fetch failed:', err);
    return [];
  }
}

// Escape HTML to prevent injection
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Load score from backend
async function loadScore(matchId, team1Input, team2Input) {
  try {
    const res = await fetch(`${API}/matches/${matchId}/score`);
    const data = await res.json();
    team1Input.value = data.team1Score ?? 0;
    team2Input.value = data.team2Score ?? 0;
  } catch (err) {
    console.error('Failed to load score:', err);
  }
}

// Save score to backend
function saveScore(matchId, team1Input, team2Input, da) {
  fetch(`${API}/matches/${matchId}/score`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      team1Score: Number(team1Input.value),
      team2Score: Number(team2Input.value),
      da: da
    })
  }).catch(console.error);
}

// Add match row to container
const addRow = (container, cl, teamName, op, sport, id, score = 0, vsScore = 0, da) => {
  arr.push(id);

  // Add Next Ball button only for cricket
  const cricketControls = sport.toLowerCase() === 'cricket' 
    ? `<button id="next-ball-${id}" class="next-ball-btn">Next Ball</button>` 
    : '';

  container.insertAdjacentHTML('beforeend', `
    <div class="match-card" data-id="${id}">
      <button class="match-btn" data-id="${id}">
        <div class="${cl} match-row">
          <div class="team-left">
            <div class="team-name">${escapeHtml(teamName)}</div>
            <input type="number" class="team1-score" value="0" />
            <div class="team-score">${escapeHtml(score)}</div>
          </div>
          <div class="center">
            <div class="vs">vs</div>
            <div class="vs-sport">${escapeHtml(sport || '')}</div>
          </div>
          <div class="team-right">
            <div class="team-name">${escapeHtml(op)}</div>
            <input type="number" class="team2-score" value="0" />
            <div class="team-score">${escapeHtml(vsScore)}</div>
          </div>
        </div>
      </button>

      <button class="delete" onclick="deleteMatch('${id}', this)">Delete</button>

      <!-- Timer controls -->
      <div class="timer-controls">
        <button id="start-${id}" class="start-btn">Start</button>
        <button id="stop-${id}" class="stop-btn" disabled>Stop</button>
        ${cricketControls}
      </div>
    </div>
  `);

  const btn = container.querySelector(`.match-btn[data-id="${id}"]`);
  const team1Input = btn.querySelector('.team1-score');
  const team2Input = btn.querySelector('.team2-score');

  // Load scores from DB
  loadScore(id, team1Input, team2Input);

  // Auto-save on input change
  team1Input.addEventListener('input', () => saveScore(id, team1Input, team2Input, da));
  team2Input.addEventListener('input', () => saveScore(id, team1Input, team2Input, da));

  // ----- MATCH CLOCK LOGIC -----
  let elapsed = 0; // in seconds
  let intervalId = null;

  const startBtn = document.getElementById(`start-${id}`);
  const stopBtn = document.getElementById(`stop-${id}`);

  // Update timer display
  function updateTimerDisplay() {
    let minutes = Math.floor(elapsed / 60);
    let seconds = elapsed % 60;
    btn.querySelector('.team-left .team-score').textContent = `${minutes}:${seconds.toString().padStart(2,'0')}`;
  }

  // Load initial elapsed time from backend
  async function loadElapsed() {
    try {
      const res = await fetch(`${API}/matches/${id}`);
      const data = await res.json();
      elapsed = data.matchClock || 0; // number of seconds
      updateTimerDisplay();
    } catch (err) {
      console.error('Failed to load match clock:', err);
    }
  }
  loadElapsed();

  // Start button
  startBtn.addEventListener('click', () => {
    if (intervalId) return; // already running
    startBtn.disabled = true;
    stopBtn.disabled = false;

    intervalId = setInterval(async () => {
      elapsed++;
      updateTimerDisplay();

      // Update backend matchClock field
      try {
        await fetch(`${API}/matches/${id}/new`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ matchClock: elapsed })
        });
      } catch (err) {
        console.error('Failed to update matchClock:', err);
      }
    }, 1000);

    fetch(`${API}/currentState/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentState: true
      })
    });
  });

  // Stop button
  stopBtn.addEventListener('click', () => {
    if (intervalId) clearInterval(intervalId);
    intervalId = null;

    startBtn.disabled = false;
    stopBtn.disabled = true;

    setTimeout(async () => {
      try {
        await fetch(`${API}/currentState/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentState: false })
        });
      } catch (err) {
        console.error('Failed to update currentState:', err);
      }
    }, 1000);
  });

  // ----- CRICKET: NEXT BALL LOGIC -----
  if (sport.toLowerCase() === 'cricket') {
    const nextBallBtn = document.getElementById(`next-ball-${id}`);
    
    if (nextBallBtn) {
      nextBallBtn.addEventListener('click', async () => {
        try {
          // Fetch current match data
          const res = await fetch(`${API}/matches/${id}`);
          const matchData = await res.json();

          // Create modal for ball options
          const modal = document.createElement('div');
          modal.className = 'ball-modal';
          modal.innerHTML = `
            <div class="ball-modal-content">
              <h3>What happened on this ball?</h3>
              <div class="ball-options">
                <label class="ball-option">
                  <input type="radio" name="ballEvent" value="runs" checked>
                  <span>Runs</span>
                </label>
                <label class="ball-option">
                  <input type="radio" name="ballEvent" value="out">
                  <span>Out</span>
                </label>
                <label class="ball-option">
                  <input type="radio" name="ballEvent" value="extra">
                  <span>Extra</span>
                </label>
                <label class="ball-option">
                  <input type="radio" name="ballEvent" value="dot">
                  <span>Dot Ball</span>
                </label>
              </div>
              <div class="ball-actions">
                <button id="ball-next-btn" class="btn-primary">Next</button>
                <button id="ball-cancel-btn" class="btn-secondary">Cancel</button>
              </div>
            </div>
          `;
          document.body.appendChild(modal);

          // Handle cancel
          document.getElementById('ball-cancel-btn').addEventListener('click', () => {
            document.body.removeChild(modal);
          });

          // Handle next
          document.getElementById('ball-next-btn').addEventListener('click', async () => {
            const selectedEvent = document.querySelector('input[name="ballEvent"]:checked').value;
            
            let payload = {
              // PRESERVE EXISTING DATA
              team: matchData.team,
              vs: matchData.vs,
              sport: matchData.sport,
              type: matchData.type,
              date: matchData.date,
              time: matchData.time,
              title: matchData.title,
              school: matchData.school,
              batterName: matchData.batterName || '',
              secondBatterName: matchData.secondBatterName || '',
              bowlerName: matchData.bowlerName || '',
              team1Score: matchData.team1Score || 0,
              team2Score: matchData.team2Score || 0,
              team1Wicket: matchData.team1Wicket || 0,
              team2Wicket: matchData.team2Wicket || 0,
              runsScored: matchData.runsScored || 0,
              batsman1Balls: matchData.batsman1Balls || 0,
              secondRunsScored: matchData.secondRunsScored || 0,
              batsman2Balls: matchData.batsman2Balls || 0,
              wicketsTaken: matchData.wicketsTaken || 0,
              balls: matchData.balls || 0
            };

            // Remove first modal
            document.body.removeChild(modal);

            // RUNS
            if (selectedEvent === 'runs') {
              const runsModal = document.createElement('div');
              runsModal.className = 'ball-modal';
              runsModal.innerHTML = `
                <div class="ball-modal-content">
                  <h3>How many runs?</h3>
                  <div class="runs-options">
                    <button class="runs-btn" data-runs="0">0</button>
                    <button class="runs-btn" data-runs="1">1</button>
                    <button class="runs-btn" data-runs="2">2</button>
                    <button class="runs-btn" data-runs="3">3</button>
                    <button class="runs-btn" data-runs="4">4</button>
                    <button class="runs-btn" data-runs="6">6</button>
                  </div>
                  <button id="runs-cancel-btn" class="btn-secondary">Cancel</button>
                </div>
              `;
              document.body.appendChild(runsModal);

              document.getElementById('runs-cancel-btn').addEventListener('click', () => {
                document.body.removeChild(runsModal);
              });

              document.querySelectorAll('.runs-btn').forEach(runBtn => {
                runBtn.addEventListener('click', async () => {
                  const runs = Number(runBtn.dataset.runs);
                  
                  payload.team1Score = (matchData.team1Score || 0) + runs;
                  payload.runsScored = (matchData.runsScored || 0) + runs;
                  payload.batsman1Balls = (matchData.batsman1Balls || 0) + 1;
                  payload.balls = (matchData.balls || 0) + 1;

                  await updateMatch(id, payload, runsModal);
                });
              });
            }

            // OUT
            else if (selectedEvent === 'out') {
              const outModal = document.createElement('div');
              outModal.className = 'ball-modal';
              outModal.innerHTML = `
                <div class="ball-modal-content">
                  <h3>Which batsman got out?</h3>
                  <div class="ball-options">
                    <label class="ball-option">
                      <input type="radio" name="outBatsman" value="1" checked>
                      <span>${escapeHtml(matchData.batterName || 'Batsman 1')}</span>
                    </label>
                    <label class="ball-option">
                      <input type="radio" name="outBatsman" value="2">
                      <span>${escapeHtml(matchData.secondBatterName || 'Batsman 2')}</span>
                    </label>
                  </div>
                  <div class="input-group">
                    <label>New batsman name:</label>
                    <input type="text" id="new-batsman-name" placeholder="Enter name">
                  </div>
                  <div class="ball-actions">
                    <button id="out-confirm-btn" class="btn-primary">Confirm</button>
                    <button id="out-cancel-btn" class="btn-secondary">Cancel</button>
                  </div>
                </div>
              `;
              document.body.appendChild(outModal);

              document.getElementById('out-cancel-btn').addEventListener('click', () => {
                document.body.removeChild(outModal);
              });

              document.getElementById('out-confirm-btn').addEventListener('click', async () => {
                const outBatsman = document.querySelector('input[name="outBatsman"]:checked').value;
                const newBatsmanName = document.getElementById('new-batsman-name').value.trim();

                if (!newBatsmanName) {
                  alert('Please enter new batsman name');
                  return;
                }

                payload.team1Wicket = (matchData.team1Wicket || 0) + 1;
                payload.wicketsTaken = (matchData.wicketsTaken || 0) + 1;
                payload.batsman1Balls = (matchData.batsman1Balls || 0) + 1;
                payload.balls = (matchData.balls || 0) + 1;

                if (outBatsman === '1') {
                  payload.batterName = newBatsmanName;
                  payload.runsScored = 0;
                  payload.batsman1Balls = 0;
                } else {
                  payload.secondBatterName = newBatsmanName;
                  payload.secondRunsScored = 0;
                  payload.batsman2Balls = 0;
                }

                await updateMatch(id, payload, outModal);
              });
            }

            // EXTRA
            else if (selectedEvent === 'extra') {
              const extraModal = document.createElement('div');
              extraModal.className = 'ball-modal';
              extraModal.innerHTML = `
                <div class="ball-modal-content">
                  <h3>How many extra runs?</h3>
                  <div class="runs-options">
                    <button class="runs-btn" data-runs="1">1</button>
                    <button class="runs-btn" data-runs="2">2</button>
                    <button class="runs-btn" data-runs="3">3</button>
                    <button class="runs-btn" data-runs="4">4</button>
                    <button class="runs-btn" data-runs="5">5</button>
                  </div>
                  <button id="extra-cancel-btn" class="btn-secondary">Cancel</button>
                </div>
              `;
              document.body.appendChild(extraModal);

              document.getElementById('extra-cancel-btn').addEventListener('click', () => {
                document.body.removeChild(extraModal);
              });

              document.querySelectorAll('.runs-btn').forEach(extraBtn => {
                extraBtn.addEventListener('click', async () => {
                  const extraRuns = Number(extraBtn.dataset.runs);
                  
                  payload.team1Score = (matchData.team1Score || 0) + extraRuns;
                  // DO NOT increase balls bowled for extras

                  await updateMatch(id, payload, extraModal);
                });
              });
            }

            // DOT BALL
            else if (selectedEvent === 'dot') {
              payload.batsman1Balls = (matchData.batsman1Balls || 0) + 1;
              payload.balls = (matchData.balls || 0) + 1;

              await updateMatch(id, payload, null);
            }
          });

          // Helper function to update match
          async function updateMatch(matchId, payload, modalToClose) {
            try {
              const updateRes = await fetch(`${API}/matches/${matchId}/new`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });

              const updated = await updateRes.json();

              // Refresh display
              const refreshRes = await fetch(`${API}/matches/${matchId}`);
              const refreshData = await refreshRes.json();

              const matchBtn = document.querySelector(`.match-btn[data-id="${matchId}"]`);
              if (matchBtn) {
                const leftScore = matchBtn.querySelector('.team-left .team-score');
                const rightScore = matchBtn.querySelector('.team-right .team-score');
                
                if (leftScore) leftScore.textContent = refreshData.team1Score || 0;
                if (rightScore) rightScore.textContent = refreshData.team2Score || 0;
              }

              if (modalToClose) {
                document.body.removeChild(modalToClose);
              }

              alert('Ball updated successfully!');
            } catch (err) {
              console.error('Update error:', err);
              alert('Failed to update: ' + err.message);
              if (modalToClose) {
                try {
                  document.body.removeChild(modalToClose);
                } catch (e) {
                  console.error('Modal already removed');
                }
              }
            }
          }

        } catch (err) {
          console.error('Next ball error:', err);
          alert('Failed to load match data: ' + err.message);
        }
      });
    }
  }
};

// Attach sport click logging
function getSport() {
  for (const btn of document.querySelectorAll('.match-btn')) {
    btn.addEventListener('click', () => {
      const sport = btn.querySelector('.vs-sport')?.textContent || '';
      console.log('Sport selected:', sport);
    });
  }
}

// Enable match editing
function enableMatchEditing() {
  document.querySelectorAll('.match-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const matchId = btn.dataset.id;
      const sport = btn.querySelector('.vs-sport')?.textContent.toLowerCase();

      try {
        let payload = {};

        // ===================== CRICKET =====================
        if (sport === 'cricket') {
          payload.team1Score = Number(prompt('Team 1 runs'));
          payload.team2Score = Number(prompt('Team 2 runs'));
          payload.batterName = prompt('Batsman 1 name');
          payload.runsScored = Number(prompt('Runs by batsman 1'));
          payload.batsman1Balls = Number(prompt('Balls faced by batsman 1'));
          payload.secondBatterName = prompt('Batsman 2 name');
          payload.secondRunsScored = Number(prompt('Runs by batsman 2'));
          payload.batsman2Balls = Number(prompt('Balls faced by batsman 2'));
          payload.bowlerName = prompt('Bowler name');
          payload.wicketsTaken = Number(prompt('Wickets taken'));
          payload.balls = Number(prompt('Runs conceded'));
          payload.team1Wicket = Number(prompt('Team 1 wickets'));
          payload.team2Wicket = Number(prompt('Team 2 wickets'));
        }

        // ========== FOOTBALL / HOCKEY / RUGBY ==========
        else if (['football', 'hockey', 'rugby'].includes(sport)) {
          payload.team1Score = Number(prompt('Score for Team 1'));
          payload.team2Score = Number(prompt('Score for Team 2'));
          payload.goals = { team1: [], team2: [] };
          payload.quater = Number(prompt('Quarter'));

          for (let i = 0; i < payload.team1Score; i++) {
            payload.goals.team1.push({
              scorer: prompt(`Team 1 scorer ${i + 1}`),
              time: prompt('Time')
            });
          }
          for (let i = 0; i < payload.team2Score; i++) {
            payload.goals.team2.push({
              scorer: prompt(`Team 2 scorer ${i + 1}`),
              time: prompt('Time')
            });
          }
        }

        // ===================== BASKETBALL =====================
        else if (sport === 'basketball') {
          payload.team1Score = Number(prompt('Team 1 total points'));
          payload.team2Score = Number(prompt('Team 2 total points'));
          payload.periods = {
            q1: prompt('Q1 score (e.g. 20-18)'),
            q2: prompt('Q2 score'),
            q3: prompt('Q3 score'),
            q4: prompt('Q4 score')
          };
        }

        // ===================== SQUASH =====================
        else if (sport === 'squash') {
          payload.team1Score = Number(prompt('Games won by Player 1'));
          payload.team2Score = Number(prompt('Games won by Player 2'));
          payload.games = [];
          const totalGames = payload.team1Score + payload.team2Score;
          for (let i = 0; i < totalGames; i++) {
            payload.games.push(prompt(`Game ${i + 1} score (e.g. 11-8)`));
          }
        }

        // ================= ATHLETICS =================
        else if (sport === 'athletics') {
          const count = Number(prompt('Number of athletes'));
          payload.athleticsResults = [];
          for (let i = 0; i < count; i++) {
            payload.athleticsResults.push({
              athlete: prompt('Athlete name'),
              position: Number(prompt('Position')),
              time: prompt('Time')
            });
          }
        }

        // ================= HORSE RIDING =================
        else if (sport === 'horse riding') {
          const count = Number(prompt('Number of riders'));
          payload.horseResults = [];
          for (let i = 0; i < count; i++) {
            payload.horseResults.push({
              rider: prompt('Rider name'),
              horse: prompt('Horse name'),
              time: prompt('Completion time'),
              penalties: Number(prompt('Penalty points'))
            });
          }
        }

        // ========= SEND =========
        const res = await fetch(`${API}/matches/${matchId}/new`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const updated = await res.json();

        if (updated.team1Score != null && updated.team2Score != null) {
          btn.querySelector('.team-left .team-score').textContent = updated.team1Score;
          btn.querySelector('.team-right .team-score').textContent = updated.team2Score;
        }

        btn.classList.add('edit');
      } catch (err) {
        console.error(err);
        alert('Update failed');
      }
    });
  });
}

// Main page loader
async function startPage() {
  const count = await fetchMatchCount();
  const matches = await fetchMatches();

  const container =
    document.querySelector('.matches-div') ||
    document.querySelector('#main-div') ||
    document.querySelector('.main-div');

  if (!container) {
    console.warn('Container element not found.');
    return;
  }
  if (count == null) return;

  container.innerHTML = '';

  if (typeof count === 'number') {
    if (count <= 0) return;
    for (let i = 0; i < count; i++) {
      if (matches[i])
        addRow(
          container,
          matches[i].team + '-' + matches[i].vs,
          matches[i].team,
          matches[i].vs,
          matches[i].sport,
          matches[i].id, // CHANGED: from _id to id
          matches[i].team1Score,
          matches[i].team2Score,
          matches[i].da
        );
    }
  } else if (Array.isArray(count)) {
    for (const _item of count) {
      if (matches[_item])
        addRow(
          container,
          matches[_item].team + '-' + matches[_item].vs,
          matches[_item].team,
          matches[_item].vs,
          matches[_item].sport,
          matches[_item].id, // CHANGED: from _id to id
          matches[_item].team1Score,
          matches[_item].team2Score,
          matches[_item].da
        );
    }
  } else if (count == 1) {
    if (matches[0])
      addRow(
        container,
        matches[0].team + '-' + matches[0].vs,
        matches[0].team,
        matches[0].vs,
        matches[0].sport,
        matches[0].id // CHANGED: from _id to id
      );
  } else {
    container.textContent = String(count);
  }

  getSport();
  enableMatchEditing();
}

startPage();

// Delete a match
async function deleteMatch(matchId, btn) {
  if (!confirm('Delete this match?')) return;

  try {
    const res = await fetch(`${API}/matches/${matchId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Delete failed');

    // Remove from DOM
    const card = btn.closest('.match-card');
    card.remove();
  } catch (err) {
    alert('Failed to delete match');
    console.error(err);
  }
}