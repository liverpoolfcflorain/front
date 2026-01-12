function submitMatch() {
    const teamEl = document.querySelector('.inp-team');
    const opponentEl = document.querySelector('.inp-op');
    const sportEl = document.querySelector('.inp-sport');
    const typeEl = document.getElementById('type');
    const timeEl = document.querySelector('.time');
    const dateEl = document.querySelector('.date');
    const schoolEl = document.querySelector('.school');
    
    if (!teamEl) {
        console.error('Form elements not found');
        alert('Form not loaded correctly');
        return;
    }
    
    const team = teamEl.value.trim();
    const opponent = opponentEl.value.trim();
    const sport = sportEl ? sportEl.value.trim() : '';
    const type = typeEl.value.trim();
    const time = timeEl.value.trim();
    const date = dateEl.value.trim();
    const school = schoolEl.value.trim();
    
    // Basic validation
    if (!team || !opponent || !sport) {
        alert('Team, opponent and sport are required');
        console.log('Validation failed:', { team, opponent, sport, type, time });
        return;
    }
    
    const payload = {
        team: team,
        vs: opponent,
        sport: sport,
        type: type,
        time: time,
        date: date,
        school: school,
        // Add default values for required fields
        team1Score: 0,
        team2Score: 0,
        team1Wicket: 0,
        team2Wicket: 0,
        currentState: false
    };
    
    // UPDATED: Change to your local PHP API endpoint
    fetch('http://localhost/cricket-api/index.php/insert/match', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    })
    .then(async response => {
        if (!response.ok) {
            const text = await response.text();
            throw new Error('Server error: ' + text);
        }
        return response.json();
    })
    .then(data => {
        console.log('Success:', data);
        alert('Match submitted successfully!');
        
        // UPDATED: Response now returns { success: true, id: 1 }
        // instead of { match: {...}, save: {...} }
        console.log('New match ID:', data.id);
        
        document.location.href = 'admin.html';
    })
    .catch((error) => {
        console.error('Error:', error);
        alert('Submit failed: ' + error.message);
    });
}

document.querySelector('.submit').addEventListener('click', submitMatch);