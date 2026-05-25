// --- State Management ---
const defaultState = {
    isSetupComplete: false,
    name: '',
    goal: 2500,
    interval: 20, // minutes
    wakeTime: '08:00',
    sleepTime: '22:00',
    soundEnabled: true,
    soundVolume: 50,
    soundType: 'droplet',
    notificationsEnabled: false,
    darkMode: false,
    currentAmount: 0,
    history: [], // { time: '09:00 AM', amount: 250, timestamp: 123456 }
    weeklyData: [500, 1200, 1800, 800, 2100, 1500, 0], // Sun - Sat totals (with mock data)
    streak: 0,
    lastActiveDate: new Date().toDateString(),
    nextSipTime: null, // Timestamp
    isFocusMode: false,
    waterLoggedRecently: true,
    currentWeekStr: ''
};

let state = { ...defaultState };

function updateChartToday(amount) {
    const day = new Date().getDay();
    state.weeklyData[day] += amount;
    renderChart();
}

// --- DOM Elements ---
const DOM = {
    modal: document.getElementById('setup-modal'),
    appContainer: document.getElementById('app-container'),
    setupForm: document.getElementById('setup-form'),
    goalDisplay: document.getElementById('goal-display'),
    setupGoal: document.getElementById('setup-goal'),
    
    // Nav
    navAvatar: document.getElementById('nav-avatar'),
    navName: document.getElementById('nav-name'),
    navItems: document.querySelectorAll('.nav-item'),
    views: document.querySelectorAll('.view'),
    
    // Dashboard
    greetingText: document.getElementById('greeting-text'),
    bottleWaterFill: document.getElementById('bottle-water-fill'),
    currentMl: document.getElementById('current-ml'),
    goalMl: document.getElementById('goal-ml'),
    timerText: document.getElementById('countdown-text'),
    timerRing: document.getElementById('timer-ring'),
    timerWidget: document.getElementById('timer-widget'),
    btnCustomAdd: document.getElementById('btn-custom-add'),
    customAmount: document.getElementById('custom-amount'),
    btnIDrank: document.getElementById('btn-i-drank'),
    timelineContainer: document.getElementById('timeline-container'),
    btnAddSip: document.getElementById('btn-add-sip'),
    btnAddGlass: document.getElementById('btn-add-glass'),
    btnAddBottle: document.getElementById('btn-add-bottle'),
    
    bottleMark100: document.getElementById('mark-100'),
    bottleMark75: document.getElementById('mark-75'),
    bottleMark50: document.getElementById('mark-50'),
    bottleMark25: document.getElementById('mark-25'),
    
    // Goal View
    goalProgressRing: document.getElementById('goal-progress-ring'),
    goalPercentage: document.getElementById('goal-percentage'),
    streakCount: document.getElementById('streak-count'),
    historyChart: document.getElementById('history-chart'),
    motivationalText: document.getElementById('motivational-text'),
    
    // Settings
    settingName: document.getElementById('setting-name'),
    settingGoal: document.getElementById('setting-goal'),
    settingGoalDisplay: document.getElementById('setting-goal-display'),
    settingSound: document.getElementById('setting-sound'),
    settingVolume: document.getElementById('setting-volume'),
    settingVolumeDisplay: document.getElementById('setting-volume-display'),
    settingSoundType: document.getElementById('setting-sound-type'),
    settingNotif: document.getElementById('setting-notif'),
    settingDarkmode: document.getElementById('setting-darkmode'),
    settingFocusMode: document.getElementById('setting-focus-mode'),
    settingInterval: document.getElementById('setting-interval'),
    btnExport: document.getElementById('btn-export-data'),
    btnReset: document.getElementById('btn-reset-data'),
    
    // Tournament
    tourneyLobby: document.getElementById('tourney-lobby'),
    tourneyArena: document.getElementById('tourney-arena'),
    tourneyPodium: document.getElementById('tourney-podium'),
    btnTourneyHost: document.getElementById('btn-tourney-host'),
    btnTourneyJoin: document.getElementById('btn-tourney-join'),
    btnTourneyLeave: document.getElementById('btn-tourney-leave'),
    btnTourneyLeaveMatch: document.getElementById('btn-tourney-leave-match'),
    btnTourneyEndEarly: document.getElementById('btn-tourney-end-early'),
    tourneyDuration: document.getElementById('tourney-duration'),
    tourneyDurationDisplay: document.getElementById('tourney-duration-display'),
    tourneyJoinCode: document.getElementById('tourney-join-code'),
    arenaRoomCode: document.getElementById('arena-room-code'),
    arenaTimer: document.getElementById('arena-timer'),
    leaderboardList: document.getElementById('leaderboard-list'),
    podiumDisplay: document.getElementById('podium-display'),

    toastContainer: document.getElementById('toast-container')
};

// --- ISO Week Logic ---
function getISOWeekYearString(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
    const week = Math.ceil((((d - yearStart) / 86400000) + 1)/7);
    return `${d.getUTCFullYear()}-W${week}`;
}

// --- Unit Test ---
function testISOWeekBoundary() {
    const sunday = new Date('2026-10-18T10:00:00Z');
    const monday = new Date('2026-10-19T10:00:00Z');
    const weekSun = getISOWeekYearString(sunday);
    const weekMon = getISOWeekYearString(monday);
    if (weekSun !== weekMon) {
        console.log("✅ SUCCESS: Boundary test passed! Sunday and Monday are in different ISO weeks.");
    } else {
        console.error("❌ FAILED: Boundary test failed! They are grouping in the same week.");
    }
}
testISOWeekBoundary();

// --- Audio Context ---
let audioCtx = null;
function playSound() {
    if (!state.soundEnabled) return;
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    const baseGain = state.soundVolume / 100;

    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    if (state.soundType === 'droplet') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(baseGain * 0.5, now + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        
        osc.start(now);
        osc.stop(now + 0.3);
    } else if (state.soundType === 'chime') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1046.50, now); // C6
        osc.frequency.setValueAtTime(1318.51, now + 0.1); // E6
        osc.frequency.setValueAtTime(1567.98, now + 0.2); // G6
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(baseGain * 0.3, now + 0.05);
        gainNode.gain.setValueAtTime(baseGain * 0.3, now + 0.2);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.8);
        
        osc.start(now);
        osc.stop(now + 0.8);
    } else if (state.soundType === 'beep') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(600, now);
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.setValueAtTime(baseGain * 0.2, now + 0.01);
        gainNode.gain.setValueAtTime(0, now + 0.1);
        gainNode.gain.setValueAtTime(baseGain * 0.2, now + 0.15);
        gainNode.gain.setValueAtTime(0, now + 0.25);

        osc.start(now);
        osc.stop(now + 0.3);
    } else if (state.soundType === 'bell') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, now);
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(baseGain * 0.6, now + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
        
        osc.start(now);
        osc.stop(now + 1.5);
    }
}

// --- Initialization ---
function init() {
    loadState();
    checkDailyReset();
    
    if (!state.isSetupComplete) {
        DOM.modal.classList.remove('hidden');
        DOM.appContainer.classList.add('hidden');
    } else {
        DOM.modal.classList.add('hidden');
        DOM.appContainer.classList.remove('hidden');
        applyTheme();
        updateUI();
        startTimer();
        startNudgeLoop();
        updateFavicon('green');
    }
    
    setupEventListeners();
}

function loadState() {
    const saved = localStorage.getItem('hydrationNudgeState');
    if (saved) {
        state = { ...defaultState, ...JSON.parse(saved) };
    }
}

function saveState() {
    localStorage.setItem('hydrationNudgeState', JSON.stringify(state));
}

function checkDailyReset() {
    const today = new Date().toDateString();
    
    // Check Weekly Reset
    const currentWeek = getISOWeekYearString(new Date());
    if (state.currentWeekStr !== currentWeek) {
        state.weeklyData = [0,0,0,0,0,0,0];
        state.currentWeekStr = currentWeek;
        saveState();
    }
    
    if (state.lastActiveDate !== today) {
        // New day reset
        const todayDay = new Date().getDay(); // 0 (Sun) - 6 (Sat)
        // Check if goal was met yesterday
        if (state.currentAmount >= state.goal) {
            state.streak += 1;
        } else {
            state.streak = 0;
        }
        
        state.currentAmount = 0;
        state.history = [];
        state.lastActiveDate = today;
        resetTimer();
        saveState();
    }
}

// --- Event Listeners ---
function setupEventListeners() {
    // Setup Modal
    DOM.setupGoal.addEventListener('input', (e) => {
        DOM.goalDisplay.textContent = e.target.value;
    });
    
    DOM.setupForm.addEventListener('submit', (e) => {
        e.preventDefault();
        state.name = document.getElementById('setup-name').value;
        state.goal = parseInt(DOM.setupGoal.value);
        state.interval = parseInt(document.getElementById('setup-interval').value);
        state.wakeTime = document.getElementById('setup-wake').value;
        state.sleepTime = document.getElementById('setup-sleep').value;
        state.isSetupComplete = true;
        
        saveState();
        
        DOM.modal.style.animation = 'modalSlideUp 0.5s reverse forwards';
        setTimeout(() => {
            DOM.modal.classList.add('hidden');
            DOM.appContainer.classList.remove('hidden');
            updateUI();
            resetTimer();
        }, 500);
        
        requestNotificationPermission();
    });

    // Navigation
    DOM.navItems.forEach(item => {
        item.addEventListener('click', () => {
            // Update active nav
            DOM.navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            
            // Show target view
            const target = item.getAttribute('data-target');
            DOM.views.forEach(view => {
                if (view.id === `view-${target}`) {
                    view.classList.remove('hidden');
                    view.classList.add('active-view');
                } else {
                    view.classList.add('hidden');
                    view.classList.remove('active-view');
                }
            });
            
            if (target === 'settings') populateSettings();
        });
    });

    // Quick Actions
    document.querySelectorAll('[data-add]').forEach(btn => {
        btn.addEventListener('click', () => {
            const amount = parseInt(btn.getAttribute('data-add'));
            addWater(amount);
        });
    });
    
    // Global Keyboard Listeners for Quick Add
    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        
        let btn = null;
        if (e.key === '1') btn = DOM.btnAddSip;
        else if (e.key === '2') btn = DOM.btnAddGlass;
        else if (e.key === '3') btn = DOM.btnAddBottle;
        
        if (btn) {
            btn.classList.add('active-flash');
            setTimeout(() => btn.classList.remove('active-flash'), 200);
            const amount = parseInt(btn.getAttribute('data-add'));
            addWater(amount);
        }
    });
    
    document.querySelectorAll('[data-subtract]').forEach(btn => {
        btn.addEventListener('click', () => {
            const amount = parseInt(btn.getAttribute('data-subtract'));
            subtractWater(amount);
        });
    });
    
    const btnResetToday = document.getElementById('btn-reset-today');
    if (btnResetToday) {
        btnResetToday.addEventListener('click', resetTodayData);
    }
    
    DOM.btnCustomAdd.addEventListener('click', () => {
        const amount = parseInt(DOM.customAmount.value);
        if (amount > 0) {
            addWater(amount);
            DOM.customAmount.value = '';
        }
    });

    DOM.btnIDrank.addEventListener('click', () => {
        resetTimer();
        playSound();
        showToast("Great job!", "Timer reset. Keep it up! 💧");
    });

    // Settings
    DOM.settingGoal.addEventListener('input', (e) => {
        DOM.settingGoalDisplay.textContent = e.target.value;
    });

    DOM.settingName.addEventListener('change', (e) => { state.name = e.target.value; saveAndRefresh(); });
    DOM.settingGoal.addEventListener('change', (e) => { state.goal = parseInt(e.target.value); saveAndRefresh(); });
    DOM.settingSound.addEventListener('change', (e) => { 
        state.soundEnabled = e.target.checked; 
        if (state.soundEnabled) playSound();
        saveAndRefresh(); 
    });
    
    DOM.settingVolume.addEventListener('input', (e) => {
        DOM.settingVolumeDisplay.textContent = e.target.value;
    });

    DOM.settingVolume.addEventListener('change', (e) => {
        state.soundVolume = parseInt(e.target.value);
        playSound();
        saveAndRefresh();
    });

    DOM.settingSoundType.addEventListener('change', (e) => {
        state.soundType = e.target.value;
        playSound();
        saveAndRefresh();
    });

    DOM.settingDarkmode.addEventListener('change', (e) => { 
        state.darkMode = e.target.checked; 
        applyTheme();
        saveAndRefresh(); 
    });
    DOM.settingFocusMode.addEventListener('change', (e) => {
        state.isFocusMode = e.target.checked;
        if (!state.isFocusMode) {
            resetTimer(); // Reset the 15m countdown when toggled off
            state.waterLoggedRecently = true;
            updateFavicon('green');
        }
        saveAndRefresh();
    });
    DOM.settingNotif.addEventListener('change', (e) => {
        state.notificationsEnabled = e.target.checked;
        if (state.notificationsEnabled) requestNotificationPermission();
        saveAndRefresh();
    });
    
    DOM.settingInterval.addEventListener('change', (e) => {
        let val = parseInt(e.target.value);
        if (val < 1 || isNaN(val)) val = 1;
        state.interval = val;
        resetTimer();
        saveAndRefresh();
    });

    DOM.btnReset.addEventListener('click', () => {
        if(confirm("Are you sure you want to reset all data? This cannot be undone.")) {
            localStorage.removeItem('hydrationNudgeState');
            location.reload();
        }
    });
    
    DOM.btnExport.addEventListener('click', () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state));
        const dlAnchorElem = document.createElement('a');
        dlAnchorElem.setAttribute("href", dataStr);
        dlAnchorElem.setAttribute("download", "hydration_data.json");
        dlAnchorElem.click();
    });

    // Tournament Events
    if (DOM.tourneyDuration) {
        DOM.tourneyDuration.addEventListener('input', (e) => {
            DOM.tourneyDurationDisplay.textContent = e.target.value;
        });
        
        DOM.btnTourneyHost.addEventListener('click', () => {
            if (!socket) return showToast("Error", "Server disconnected.");
            const duration = parseInt(DOM.tourneyDuration.value);
            socket.emit('create_room', { name: state.name, duration: duration }, (res) => {
                if (res.success) {
                    isHost = true;
                    const durationMs = duration === 99 ? 60000 : duration * 3600000;
                    enterArena(res.roomCode, Date.now() + durationMs);
                }
            });
        });
        
        DOM.btnTourneyJoin.addEventListener('click', () => {
            if (!socket) return showToast("Error", "Server disconnected.");
            const code = DOM.tourneyJoinCode.value.toUpperCase();
            if (code.length !== 6) return showToast("Error", "Invalid code length.");
            
            socket.emit('join_room', { name: state.name, roomCode: code }, (res) => {
                if (res.success) {
                    isHost = false;
                    enterArena(res.roomCode, res.endTime);
                } else {
                    showToast("Join Failed", res.message);
                }
            });
        });
        
        DOM.btnTourneyLeave.addEventListener('click', () => {
            currentRoom = null;
            if (tournamentTimerId) clearInterval(tournamentTimerId);
            DOM.tourneyLobby.classList.remove('hidden');
            DOM.tourneyArena.classList.add('hidden');
            DOM.tourneyPodium.classList.add('hidden');
        });
        
        if (DOM.btnTourneyLeaveMatch) {
            DOM.btnTourneyLeaveMatch.addEventListener('click', () => {
                if (socket && currentRoom) socket.emit('leave_room');
                currentRoom = null;
                isHost = false;
                if (tournamentTimerId) clearInterval(tournamentTimerId);
                DOM.tourneyLobby.classList.remove('hidden');
                DOM.tourneyArena.classList.add('hidden');
                DOM.tourneyPodium.classList.add('hidden');
            });
        }
        
        if (DOM.btnTourneyEndEarly) {
            DOM.btnTourneyEndEarly.addEventListener('click', () => {
                if (socket && currentRoom && isHost) {
                    socket.emit('end_tournament');
                }
            });
        }
    }
}

// --- Logic ---
function addWater(amount) {
    state.currentAmount += amount;
    
    if (socket && currentRoom) {
        socket.emit('log_water', { roomCode: currentRoom, amount: amount });
    }
    
    state.waterLoggedRecently = true;
    updateFavicon('green');
    
    // Add to history
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    state.history.unshift({ time: timeStr, amount: amount, timestamp: now.getTime() });
    
    // Add to weekly data
    updateChartToday(amount);
    
    playSound();
    resetTimer();
    updateUI();
    saveState();
}

function subtractWater(amount) {
    if (state.currentAmount < amount) amount = state.currentAmount;
    if (amount === 0) return;

    state.currentAmount -= amount;
    
    if (socket && currentRoom) {
        socket.emit('log_water', { roomCode: currentRoom, amount: -amount });
    }
    
    // Remove from weekly data
    const day = new Date().getDay();
    if (state.weeklyData[day] >= amount) {
        state.weeklyData[day] -= amount;
    } else {
        state.weeklyData[day] = 0;
    }
    
    // Add to history
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    state.history.unshift({ time: timeStr, amount: -amount, timestamp: now.getTime() });
    
    renderChart();
    updateUI();
    saveState();
}

function resetTodayData() {
    if(confirm("Are you sure you want to reset today's hydration data?")) {
        const day = new Date().getDay();
        state.weeklyData[day] -= state.currentAmount;
        if (state.weeklyData[day] < 0) state.weeklyData[day] = 0;
        
        state.currentAmount = 0;
        state.history = [];
        
        renderChart();
        updateUI();
        saveState();
        showToast("Reset", "Today's data has been cleared.");
    }
}

function updateUI() {
    // Nav Profile
    DOM.navName.textContent = state.name;
    DOM.navAvatar.textContent = state.name.charAt(0).toUpperCase();
    DOM.greetingText.textContent = `Good ${getGreetingTime()}, ${state.name}!`;

    // Dashboard Bottle
    DOM.currentMl.textContent = `${state.currentAmount}ml`;
    DOM.goalMl.textContent = state.goal;
    
    const percentage = Math.min((state.currentAmount / state.goal) * 100, 100);
    DOM.bottleWaterFill.style.height = `${percentage}%`;

    if (DOM.bottleMark100) {
        DOM.bottleMark100.textContent = `${state.goal}ml (100%)`;
        DOM.bottleMark75.textContent = `${Math.round(state.goal * 0.75)}ml (75%)`;
        DOM.bottleMark50.textContent = `${Math.round(state.goal * 0.5)}ml (50%)`;
        DOM.bottleMark25.textContent = `${Math.round(state.goal * 0.25)}ml (25%)`;
    }

    // Timeline
    DOM.timelineContainer.innerHTML = '';
    if (state.history.length === 0) {
        DOM.timelineContainer.innerHTML = `<div class="timeline-empty">Start your hydration journey today!</div>`;
    } else {
        state.history.forEach(item => {
            const card = document.createElement('div');
            card.className = 'timeline-card';
            const sign = item.amount > 0 ? '+' : '';
            card.innerHTML = `<span class="time">${item.time}</span> <span class="amount">${sign}${item.amount}ml</span>`;
            if (item.amount < 0) card.querySelector('.amount').style.color = 'var(--danger)';
            DOM.timelineContainer.appendChild(card);
        });
    }

    // Goal View
    DOM.goalPercentage.textContent = `${Math.round(percentage)}%`;
    const offset = 552.9 - (552.9 * percentage / 100);
    DOM.goalProgressRing.style.strokeDashoffset = offset;
    
    DOM.streakCount.textContent = `${state.streak} day streak! 🔥`;
    
    if (percentage >= 100) {
        DOM.motivationalText.textContent = "Goal reached! Amazing work! 🎉";
    } else if (percentage > 50) {
        DOM.motivationalText.textContent = "More than halfway there! Keep going!";
    } else {
        DOM.motivationalText.textContent = "You've got this! Let's get hydrated.";
    }

    renderChart();
}

function populateSettings() {
    DOM.settingName.value = state.name;
    DOM.settingGoal.value = state.goal;
    DOM.settingGoalDisplay.textContent = state.goal;
    DOM.settingSound.checked = state.soundEnabled;
    DOM.settingVolume.value = state.soundVolume;
    DOM.settingVolumeDisplay.textContent = state.soundVolume;
    DOM.settingSoundType.value = state.soundType;
    DOM.settingNotif.checked = state.notificationsEnabled;
    DOM.settingDarkmode.checked = state.darkMode;
    if (DOM.settingFocusMode) DOM.settingFocusMode.checked = state.isFocusMode;
    if (DOM.settingInterval) DOM.settingInterval.value = state.interval;
}

function saveAndRefresh() {
    saveState();
    updateUI();
}

function applyTheme() {
    if (state.darkMode) {
        document.body.classList.add('dark-theme');
    } else {
        document.body.classList.remove('dark-theme');
    }
}

function getGreetingTime() {
    const hr = new Date().getHours();
    if (hr < 12) return 'morning';
    if (hr < 18) return 'afternoon';
    return 'evening';
}

let chartInstance = null;

function renderChart() {
    const ctx = document.getElementById('hydrationChart');
    if (!ctx) return;

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const data = state.weeklyData;

    if (chartInstance) {
        chartInstance.data.datasets[0].data = data;
        chartInstance.update();
    } else {
        const isDark = document.body.classList.contains('dark-theme');
        const textColor = isDark ? '#9CA3AF' : '#6B7280';

        chartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: days,
                datasets: [{
                    label: 'Hydration History',
                    data: data,
                    backgroundColor: '#4ECDC4',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 3000,
                        ticks: { color: textColor, callback: (val) => val + 'ml' }
                    },
                    x: {
                        ticks: { color: textColor }
                    }
                },
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }
}

// --- Timer Logic ---
let timerIntervalId = null;

function resetTimer() {
    state.nextSipTime = new Date().getTime() + (state.interval * 60 * 1000);
    saveState();
    startTimer();
}

function startTimer() {
    if (timerIntervalId) clearInterval(timerIntervalId);
    
    if (!state.nextSipTime) {
        resetTimer();
        return;
    }

    timerIntervalId = setInterval(() => {
        if (state.isFocusMode) {
            // Pause timer if focus mode is active
            state.nextSipTime += 1000; // Keep pushing the deadline forward
            return;
        }

        const now = new Date().getTime();
        const distance = state.nextSipTime - now;

        if (distance <= 0) {
            // Timer finished
            clearInterval(timerIntervalId);
            DOM.timerText.textContent = "00:00";
            DOM.timerRing.style.strokeDashoffset = 213.6; // Empty ring
            DOM.timerWidget.classList.add('urgent-pulse');
            
            triggerReminder();
            // Automatically restart timer for next interval
            resetTimer(); 
        } else {
            DOM.timerWidget.classList.remove('urgent-pulse');
            const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((distance % (1000 * 60)) / 1000);
            
            DOM.timerText.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            
            // Update Ring (213.6 is the circumference)
            const totalMs = state.interval * 60 * 1000;
            const pct = distance / totalMs;
            DOM.timerRing.style.strokeDashoffset = 213.6 - (213.6 * pct);
        }
    }, 1000);
}

// --- Notifications ---
function requestNotificationPermission() {
    if ("Notification" in window) {
        if (Notification.permission !== "granted" && Notification.permission !== "denied") {
            Notification.requestPermission().then(permission => {
                if (permission === "granted") {
                    state.notificationsEnabled = true;
                    saveState();
                } else {
                    state.notificationsEnabled = false;
                    saveState();
                }
            });
        }
    }
}

function triggerReminder() {
    // Check if within active hours
    const now = new Date();
    const currentMin = now.getHours() * 60 + now.getMinutes();
    
    const wakeParts = state.wakeTime.split(':');
    const wakeMin = parseInt(wakeParts[0]) * 60 + parseInt(wakeParts[1]);
    
    const sleepParts = state.sleepTime.split(':');
    const sleepMin = parseInt(sleepParts[0]) * 60 + parseInt(sleepParts[1]);
    
    // Simple check (assumes sleep is after wake in the same day for simplicity, 
    // or handles overnight if sleepMin < wakeMin)
    let isActive = false;
    if (sleepMin > wakeMin) {
        isActive = currentMin >= wakeMin && currentMin <= sleepMin;
    } else {
        // e.g. wake 08:00, sleep 02:00
        isActive = currentMin >= wakeMin || currentMin <= sleepMin;
    }
    
    if (!isActive) return; // Do not remind during sleep

    playSound();
    
    if (state.notificationsEnabled && "Notification" in window && Notification.permission === "granted") {
        new Notification("Time to hydrate! 💧", {
            body: "Take a sip of water to stay on track with your daily goal.",
            icon: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%234ECDC4'><path d='M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z'/></svg>"
        });
    } else {
        showToast("Time to hydrate! 💧", "Take a sip of water to stay on track.");
    }
}

function showToast(title, message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <div class="toast-icon">💧</div>
        <div class="toast-content">
            <h4>${title}</h4>
            <p>${message}</p>
        </div>
    `;
    
    DOM.toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// --- Nudge System & Favicon ---
let nudgeIntervalId = null;

function updateFavicon(color) {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    
    ctx.beginPath();
    ctx.arc(16, 16, 16, 0, 2 * Math.PI);
    ctx.fillStyle = color === 'red' ? '#ef4444' : '#4ECDC4';
    ctx.fill();
    
    let link = document.querySelector("link[rel*='icon']");
    if (!link) {
        link = document.createElement('link');
        link.type = 'image/x-icon';
        link.rel = 'shortcut icon';
        document.getElementsByTagName('head')[0].appendChild(link);
    }
    link.href = canvas.toDataURL("image/x-icon");
}

function startNudgeLoop() {
    if (nudgeIntervalId) clearInterval(nudgeIntervalId);
    
    // Check every 15 minutes
    nudgeIntervalId = setInterval(() => {
        if (state.isFocusMode) return;
        
        if (!state.waterLoggedRecently) {
            updateFavicon('red');
            playSound();
            if (state.notificationsEnabled && "Notification" in window && Notification.permission === "granted") {
                new Notification("Time to hydrate! Grab a sip.", {
                    body: "Keep up with your hydration goals.",
                    icon: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%234ECDC4'><path d='M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z'/></svg>"
                });
            } else {
                showToast("Time to hydrate!", "Grab a sip. It's been 15 minutes.");
            }
        }
        
        state.waterLoggedRecently = false;
        saveState();
    }, 15 * 60 * 1000);
}

// Start app
init();

// --- Tournament Logic ---
let socket = null;
let currentRoom = null;
let tournamentTimerId = null;
let tournamentEndTime = null;
let isHost = false;

if (typeof io !== 'undefined') {
    socket = io();
    
    socket.on('leaderboard_update', (leaderboard) => {
        renderLeaderboard(leaderboard);
    });
    
    socket.on('tournament_end', (top3) => {
        showPodium(top3);
    });
}

function enterArena(code, endTime) {
    currentRoom = code;
    tournamentEndTime = endTime;
    
    if (isHost) {
        DOM.btnTourneyEndEarly.classList.remove('hidden');
    } else {
        DOM.btnTourneyEndEarly.classList.add('hidden');
    }
    
    DOM.arenaRoomCode.textContent = code;
    DOM.tourneyLobby.classList.add('hidden');
    DOM.tourneyPodium.classList.add('hidden');
    DOM.tourneyArena.classList.remove('hidden');
    DOM.tourneyArena.style.display = 'flex';
    
    if (tournamentTimerId) clearInterval(tournamentTimerId);
    tournamentTimerId = setInterval(() => {
        const remaining = tournamentEndTime - Date.now();
        if (remaining <= 0) {
            clearInterval(tournamentTimerId);
            DOM.arenaTimer.textContent = "00:00:00";
        } else {
            const h = Math.floor(remaining / 3600000).toString().padStart(2, '0');
            const m = Math.floor((remaining % 3600000) / 60000).toString().padStart(2, '0');
            const s = Math.floor((remaining % 60000) / 1000).toString().padStart(2, '0');
            DOM.arenaTimer.textContent = `${h}:${m}:${s}`;
        }
    }, 1000);
}

function renderLeaderboard(leaderboard) {
    const list = DOM.leaderboardList;
    if (!list) return;
    
    const existing = {};
    Array.from(list.children).forEach(child => {
        existing[child.dataset.id] = child;
    });
    
    const heightPerItem = 70; // 58px height + 12px margin
    
    leaderboard.forEach((player, index) => {
        let el = existing[player.id];
        if (!el) {
            el = document.createElement('div');
            el.className = 'leaderboard-item';
            el.dataset.id = player.id;
            el.innerHTML = `
                <span class="lb-rank">#${index + 1}</span>
                <span class="lb-name">${player.name}</span>
                <span class="lb-amount">${player.amount}ml</span>
            `;
            list.appendChild(el);
        } else {
            el.querySelector('.lb-rank').textContent = `#${index + 1}`;
            el.querySelector('.lb-amount').textContent = `${player.amount}ml`;
            el.classList.remove('rank-1', 'rank-2', 'rank-3');
            delete existing[player.id];
        }
        
        if (index === 0) el.classList.add('rank-1');
        else if (index === 1) el.classList.add('rank-2');
        else if (index === 2) el.classList.add('rank-3');
        
        el.style.transform = `translateY(${index * heightPerItem}px)`;
    });
    
    Object.values(existing).forEach(el => el.remove());
}

function showPodium(top3) {
    if (tournamentTimerId) clearInterval(tournamentTimerId);
    currentRoom = null;
    
    DOM.tourneyArena.classList.add('hidden');
    DOM.tourneyPodium.classList.remove('hidden');
    DOM.tourneyPodium.style.display = 'flex';
    
    DOM.podiumDisplay.innerHTML = '';
    
    const order = [1, 0, 2];
    order.forEach(i => {
        const player = top3[i];
        if (player) {
            const block = document.createElement('div');
            block.className = `podium-block podium-${i+1}`;
            block.innerHTML = `
                <div class="name">${player.name}</div>
                <div class="amount">${player.amount}ml</div>
            `;
            DOM.podiumDisplay.appendChild(block);
        }
    });
}
