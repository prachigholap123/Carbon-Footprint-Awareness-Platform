// Eco Application Logic

// Constant Emission Coefficients (kg CO2e)
const COEFFICIENTS = {
    vehicle: {
        'none': 0,
        'petrol-medium': 0.18, // per km
        'petrol-large': 0.27,  // per km
        'diesel': 0.16,        // per km
        'hybrid': 0.10,        // per km
        'electric': 0.04       // per km
    },
    transit: {
        'never': 0,
        'occasional': 150, // per year
        'frequent': 400,   // per year
        'commuter': 800    // per year
    },
    heating: {
        'gas': 1200,       // per year
        'electricity': 400,// per year (heat pump / standard)
        'oil': 2500,       // per year
        'coal': 3000,      // per year
        'none': 0
    },
    diet: {
        'heavy-meat': 2900,// per year
        'medium-meat': 2000,// per year
        'low-meat': 1400,  // per year
        'pescatarian': 1200,// per year
        'vegetarian': 1000,// per year
        'vegan': 700       // per year
    },
    localFood: {
        'rarely': 0,
        'sometimes': -50,
        'mostly': -150
    },
    purchases: {
        'high': 1500,      // per year
        'average': 600,    // per year
        'low': 150         // per year
    },
    wastePerBag: 3 * 52,    // 3kg per bag * 52 weeks = 156 kg/bag/yr
    recycleReductions: {
        'paper': 0.15,
        'plastic': 0.15,
        'glass': 0.10,
        'metal': 0.10
    }
};

// Static Pledges Database
const PLEDGES = [
    { id: 'led-bulbs', title: 'Switch to LED Bulbs', category: 'energy', savings: 150, desc: 'Replace standard lightbulbs with energy-efficient LEDs to cut energy loss.', icon: '💡' },
    { id: 'meatless-mondays', title: 'Meatless Mondays', category: 'food', savings: 220, desc: 'Go vegetarian one day a week to reduce agricultural emissions.', icon: '🥗' },
    { id: 'public-transit', title: 'Use Transit 2x/Week', category: 'transport', savings: 450, desc: 'Leave the car home two days a week and ride bus or train.', icon: '🚌' },
    { id: 'cold-wash', title: 'Wash Laundry in Cold Water', category: 'energy', savings: 80, desc: 'Heating water accounts for 90% of washing machine energy.', icon: '❄️' },
    { id: 'composting', title: 'Compost Food Scraps', category: 'waste', savings: 120, desc: 'Prevent food waste from decaying into methane in landfills.', icon: '🍂' },
    { id: 'smart-thermostat', title: 'Install Smart Thermostat', category: 'energy', savings: 350, desc: 'Automatically adjust home temperatures for efficiency when away.', icon: '🌡️' },
    { id: 'carpool', title: 'Carpool to Work', category: 'transport', savings: 500, desc: 'Share your commute with a colleague to halve travel footprint.', icon: '🚗' },
    { id: 'secondhand', title: 'Buy Secondhand First', category: 'waste', savings: 250, desc: 'Opt for pre-owned clothing & devices to avoid manufacturing footprint.', icon: '🛍️' },
    { id: 'tree-planter', title: 'Offset: Plant 5 Trees', category: 'offset', savings: 110, desc: 'Support reforestation. A mature tree absorbs ~22kg CO2 yearly.', icon: '🌳' }
];

// Regional Footprint Averages (tonnes CO2e/year)
const REGION_AVERAGES = {
    'North America': 16.0,
    'Europe': 6.4,
    'Asia': 3.2,
    'South America': 2.1,
    'India': 1.9,
    'Africa': 1.0
};

// Application Auth Store & Active Session
let authStore = {
    users: {}, // username -> { password, profile: { name, region, goal }, baseFootprint, logs, activePledges }
    currentUser: null
};

// Current active session state
let state = {
    userProfile: {
        name: '',
        region: 'North America',
        goal: 'learn'
    },
    baseFootprint: {
        transport: 0,
        energy: 0,
        food: 0,
        waste: 0
    },
    logs: [],
    activePledges: []
};

// Local Storage Handlers
function saveStateToLocalStorage() {
    if (authStore.currentUser && authStore.users[authStore.currentUser]) {
        authStore.users[authStore.currentUser].profile.name = state.userProfile.name;
        authStore.users[authStore.currentUser].profile.region = state.userProfile.region;
        authStore.users[authStore.currentUser].profile.goal = state.userProfile.goal;
        authStore.users[authStore.currentUser].baseFootprint = { ...state.baseFootprint };
        authStore.users[authStore.currentUser].logs = [ ...state.logs ];
        authStore.users[authStore.currentUser].activePledges = [ ...state.activePledges ];
    }
    localStorage.setItem('eco_auth_store', JSON.stringify(authStore));
}

function loadStateFromLocalStorage() {
    let saved = localStorage.getItem('eco_auth_store');
    if (!saved) {
        saved = localStorage.getItem('ecosphere_auth_store');
    }
    if (saved) {
        try {
            authStore = JSON.parse(saved);
        } catch (e) {
            console.error("Error parsing saved auth store: ", e);
        }
    }
    
    // If there is a current user logged in, load their state
    if (authStore.currentUser && authStore.users[authStore.currentUser]) {
        const user = authStore.users[authStore.currentUser];
        state.userProfile = {
            name: user.profile.name,
            region: user.profile.region,
            goal: user.profile.goal
        };
        state.baseFootprint = { ...user.baseFootprint };
        state.logs = [ ...user.logs ];
        state.activePledges = [ ...user.activePledges ];
        return true;
    }
    return false;
}

// Initialize application on page load
document.addEventListener('DOMContentLoaded', () => {
    const isLoggedIn = loadStateFromLocalStorage();
    initAppRouting();
    initRangeSliders();
    initAuthSystem();
    initCalculatorWizard();
    initTrackerForm();
    
    if (!isLoggedIn) {
        showAuthOverlay();
    } else {
        hideAuthOverlay();
        renderAll();
    }
});

// App View Routing (Tabs)
function initAppRouting() {
    const tabs = document.querySelectorAll('.nav-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            const selectedTab = e.currentTarget.getAttribute('data-tab');
            switchTab(selectedTab);
        });
    });
}

function switchTab(tabId) {
    // Update nav classes
    document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
    document.querySelector(`.nav-tab[data-tab="${tabId}"]`).classList.add('active');
    
    // Update tab content panels
    document.querySelectorAll('.tab-content').forEach(panel => panel.classList.remove('active'));
    document.getElementById(`${tabId}-tab`).classList.add('active');
    
    // Custom actions per tab switch
    if (tabId === 'dashboard') {
        renderAll();
    } else if (tabId === 'pledges') {
        renderPledgesTab();
    }
}

// Range Sliders Bubble Indicator Updates
function initRangeSliders() {
    const ranges = [
        { id: 'calc-mileage', bubble: 'calc-mileage-bubble', suffix: ' km', formatter: v => Number(v).toLocaleString() },
        { id: 'calc-flights', bubble: 'calc-flights-bubble', suffix: ' hours', formatter: v => v },
        { id: 'calc-electricity', bubble: 'calc-electricity-bubble', prefix: '$', formatter: v => v },
        { id: 'calc-green-pct', bubble: 'calc-green-pct-bubble', suffix: '%', formatter: v => v },
        { id: 'calc-waste', bubble: 'calc-waste-bubble', suffix: ' bag(s)', formatter: v => v }
    ];
    
    ranges.forEach(item => {
        const input = document.getElementById(item.id);
        const bubble = document.getElementById(item.bubble);
        if (input && bubble) {
            const updateBubble = () => {
                let text = '';
                if (item.prefix) text += item.prefix;
                text += item.formatter(input.value);
                if (item.suffix) text += item.suffix;
                bubble.textContent = text;
            };
            input.addEventListener('input', updateBubble);
            updateBubble(); // Init
        }
    });

    // Special trigger: show/hide mileage slider based on vehicle choice
    const vehicleChoice = document.getElementById('calc-vehicle-type');
    const mileageGroup = document.getElementById('calc-mileage-group');
    if (vehicleChoice && mileageGroup) {
        const toggleMileage = () => {
            if (vehicleChoice.value === 'none') {
                mileageGroup.style.display = 'none';
            } else {
                mileageGroup.style.display = 'block';
            }
        };
        vehicleChoice.addEventListener('change', toggleMileage);
        toggleMileage();
    }
}

// Authentication Overlay Logic
function showAuthOverlay() {
    document.getElementById('auth-overlay').classList.add('active');
    document.getElementById('login-card').style.display = 'block';
    document.getElementById('register-card').style.display = 'none';
}

function hideAuthOverlay() {
    document.getElementById('auth-overlay').classList.remove('active');
}

function initAuthSystem() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    const loginCard = document.getElementById('login-card');
    const registerCard = document.getElementById('register-card');
    
    const showRegisterLink = document.getElementById('link-show-register');
    const showLoginLink = document.getElementById('link-show-login');
    
    const loginError = document.getElementById('login-error-msg');
    const registerError = document.getElementById('register-error-msg');
    
    const logoutBtn = document.getElementById('btn-logout');

    // Toggle to Register card
    showRegisterLink.addEventListener('click', (e) => {
        e.preventDefault();
        loginCard.style.display = 'none';
        registerCard.style.display = 'block';
        loginError.style.display = 'none';
        registerError.style.display = 'none';
    });

    // Toggle to Login card
    showLoginLink.addEventListener('click', (e) => {
        e.preventDefault();
        registerCard.style.display = 'none';
        loginCard.style.display = 'block';
        loginError.style.display = 'none';
        registerError.style.display = 'none';
    });

    // Handle Login Form Submit
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim().toLowerCase();
        const password = document.getElementById('login-password').value;
        
        if (!authStore.users[username]) {
            loginError.textContent = "Username does not exist. Please register first.";
            loginError.style.display = 'block';
            return;
        }
        
        if (authStore.users[username].password !== password) {
            loginError.textContent = "Incorrect password. Please try again.";
            loginError.style.display = 'block';
            return;
        }
        
        // Success
        authStore.currentUser = username;
        
        // Copy user data to active state
        const user = authStore.users[username];
        state.userProfile = {
            name: user.profile.name,
            region: user.profile.region,
            goal: user.profile.goal
        };
        state.baseFootprint = { ...user.baseFootprint };
        state.logs = [ ...user.logs ];
        state.activePledges = [ ...user.activePledges ];
        
        saveStateToLocalStorage();
        
        hideAuthOverlay();
        loginForm.reset();
        switchTab('dashboard');
        renderAll();
    });

    // Handle Register Form Submit
    registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('register-username').value.trim().toLowerCase();
        const password = document.getElementById('register-password').value;
        const name = document.getElementById('register-name').value.trim();
        const region = document.getElementById('register-region').value;
        const goal = registerForm.querySelector('input[name="register-goal"]:checked').value;
        
        if (authStore.users[username]) {
            registerError.textContent = "Username is already taken.";
            registerError.style.display = 'block';
            return;
        }
        
        // Create new account
        authStore.users[username] = {
            password: password,
            profile: { name, region, goal },
            baseFootprint: {},
            logs: [],
            activePledges: []
        };
        
        // Setup initial regional baseline
        const regionAvgKg = REGION_AVERAGES[region] * 1000;
        authStore.users[username].baseFootprint = {
            transport: Math.round(regionAvgKg * 0.35),
            energy: Math.round(regionAvgKg * 0.30),
            food: Math.round(regionAvgKg * 0.20),
            waste: Math.round(regionAvgKg * 0.15)
        };

        // Populate mock logs for trend charts
        authStore.users[username].logs = generateMockLogs();
        
        // Sign in automatically
        authStore.currentUser = username;
        
        // Copy user data to active state
        const user = authStore.users[username];
        state.userProfile = {
            name: user.profile.name,
            region: user.profile.region,
            goal: user.profile.goal
        };
        state.baseFootprint = { ...user.baseFootprint };
        state.logs = [ ...user.logs ];
        state.activePledges = [ ...user.activePledges ];
        
        saveStateToLocalStorage();
        
        hideAuthOverlay();
        registerForm.reset();
        switchTab('dashboard');
        renderAll();
    });

    // Handle Logout
    logoutBtn.addEventListener('click', () => {
        // Save current active state before resetting session
        saveStateToLocalStorage();
        
        authStore.currentUser = null;
        localStorage.setItem('eco_auth_store', JSON.stringify(authStore));
        
        // Reset active state parameters
        state = {
            userProfile: { name: '', region: 'North America', goal: 'learn' },
            baseFootprint: { transport: 0, energy: 0, food: 0, waste: 0 },
            logs: [],
            activePledges: []
        };
        
        showAuthOverlay();
        switchTab('dashboard');
    });
}

function generateMockLogs() {
    const now = new Date();
    const mockLogs = [];
    const categories = ['transport', 'energy', 'food', 'waste'];
    const descriptions = {
        'transport': ['Used carpool instead of driving solo', 'Took public transit to commute'],
        'energy': ['Turned thermostat down 2 degrees', 'Line-dried laundry loads'],
        'food': ['Had a fully vegetarian week', 'Purchased local farmers market produce'],
        'waste': ['Recycled pile of electronics', 'Composted garden and organic wastes']
    };
    
    for (let i = 5; i > 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
        categories.forEach(cat => {
            const descs = descriptions[cat];
            const amount = -Math.round(20 + Math.random() * 40); // 20 to 60 kg savings
            mockLogs.push({
                id: 'mock-' + cat + '-' + i,
                date: d.toISOString().split('T')[0],
                category: cat,
                desc: descs[Math.floor(Math.random() * descs.length)],
                amount: amount
            });
        });
    }
    return mockLogs;
}

// Calculator Wizard Logic
let currentStep = 1;
function initCalculatorWizard() {
    const nextBtn = document.getElementById('btn-wizard-next');
    const prevBtn = document.getElementById('btn-wizard-prev');
    const submitBtn = document.getElementById('btn-wizard-submit');
    const form = document.getElementById('calculator-wizard-form');
    
    const setStep = (step) => {
        currentStep = step;
        
        // Update Step Containers
        document.querySelectorAll('.wizard-step').forEach(el => el.classList.remove('active'));
        document.getElementById(`wizard-step-${step}`).classList.add('active');
        
        // Update Step Indicator Dots
        document.querySelectorAll('.step-dot').forEach((dot, index) => {
            const dotStep = index + 1;
            dot.classList.remove('active', 'completed');
            if (dotStep === step) {
                dot.classList.add('active');
            } else if (dotStep < step) {
                dot.classList.add('completed');
            }
        });
        
        // Toggle buttons
        if (step === 1) {
            prevBtn.style.display = 'none';
        } else {
            prevBtn.style.display = 'inline-flex';
        }
        
        if (step === 4) {
            nextBtn.style.display = 'none';
            submitBtn.style.display = 'inline-flex';
        } else {
            nextBtn.style.display = 'inline-flex';
            submitBtn.style.display = 'none';
        }
    };

    nextBtn.addEventListener('click', () => {
        if (currentStep < 4) setStep(currentStep + 1);
    });

    prevBtn.addEventListener('click', () => {
        if (currentStep > 1) setStep(currentStep - 1);
    });
    
    // Load existing values into calculator elements when opening the tab
    const loadFormValues = () => {
        // We can pre-fill sliders/choices if needed, but defaults in HTML are reasonable.
        // For simplicity, we just reset to step 1.
        setStep(1);
    };

    document.querySelector('.nav-tab[data-tab="calculator"]').addEventListener('click', loadFormValues);

    // Calculate baseline
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        // 1. Transport Calculation
        const vehicle = document.getElementById('calc-vehicle-type').value;
        const mileage = parseFloat(document.getElementById('calc-mileage').value);
        const transit = document.getElementById('calc-transit').value;
        const flights = parseFloat(document.getElementById('calc-flights').value);
        
        const vehicleCoef = COEFFICIENTS.vehicle[vehicle] || 0;
        let transportScore = mileage * vehicleCoef;
        transportScore += COEFFICIENTS.transit[transit] || 0;
        transportScore += flights * 90; // 90 kg CO2 per hour of flight

        // 2. Energy Calculation
        const electricBill = parseFloat(document.getElementById('calc-electricity').value);
        const greenPct = parseFloat(document.getElementById('calc-green-pct').value);
        const heating = document.getElementById('calc-heating-fuel').value;
        
        let electricityScore = electricBill * 12 * 0.45; // $bill * 12 months * 0.45 kg CO2/$ avg
        electricityScore = electricityScore * (1 - (greenPct / 100)); // reduce by green energy percent
        const heatingScore = COEFFICIENTS.heating[heating] || 0;
        const energyScore = electricityScore + heatingScore;

        // 3. Food Calculation
        const diet = document.getElementById('calc-diet').value;
        const localFood = document.getElementById('calc-local-food').value;
        
        let foodScore = COEFFICIENTS.diet[diet] || 1500;
        foodScore += COEFFICIENTS.localFood[localFood] || 0;

        // 4. Waste & Consumption Calculation
        const trashBags = parseFloat(document.getElementById('calc-waste').value);
        const purchaseHabits = document.getElementById('calc-purchases').value;
        
        // Recycle factors
        let recycleReductionRate = 0;
        if (document.getElementById('calc-recycle-paper').checked) recycleReductionRate += COEFFICIENTS.recycleReductions.paper;
        if (document.getElementById('calc-recycle-plastic').checked) recycleReductionRate += COEFFICIENTS.recycleReductions.plastic;
        if (document.getElementById('calc-recycle-glass').checked) recycleReductionRate += COEFFICIENTS.recycleReductions.glass;
        if (document.getElementById('calc-recycle-metal').checked) recycleReductionRate += COEFFICIENTS.recycleReductions.metal;
        
        let wasteScore = trashBags * COEFFICIENTS.wastePerBag;
        wasteScore = wasteScore * (1 - recycleReductionRate);
        
        const purchasesScore = COEFFICIENTS.purchases[purchaseHabits] || 600;
        const totalWasteScore = wasteScore + purchasesScore;

        // Update Base Footprint
        state.baseFootprint = {
            transport: Math.round(transportScore),
            energy: Math.round(energyScore),
            food: Math.round(foodScore),
            waste: Math.round(totalWasteScore)
        };
        
        saveStateToLocalStorage();
        switchTab('dashboard');
        renderAll();
    });
}

// Daily Logs Tracker Logic
function initTrackerForm() {
    const form = document.getElementById('custom-log-form');
    const clearBtn = document.getElementById('btn-clear-logs');
    
    // Set default date to today
    document.getElementById('log-date').value = new Date().toISOString().split('T')[0];
    
    // Quick Preset buttons
    const presets = document.querySelectorAll('.preset-btn');
    presets.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const button = e.currentTarget;
            const category = button.getAttribute('data-category');
            const desc = button.getAttribute('data-desc');
            const amount = parseFloat(button.getAttribute('data-co2'));
            
            addLogEntry(category, desc, amount);
            
            // Visual trigger class for click feedback
            button.style.transform = 'scale(0.95)';
            setTimeout(() => { button.style.transform = 'translateY(-2px)'; }, 150);
        });
    });

    // Custom Log submit
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const category = document.getElementById('log-category').value;
        const date = document.getElementById('log-date').value;
        const desc = document.getElementById('log-desc').value.trim();
        const amount = parseFloat(document.getElementById('log-amount').value);
        
        addLogEntry(category, desc, amount, date);
        form.reset();
        document.getElementById('log-date').value = new Date().toISOString().split('T')[0];
    });

    // Clear all logs
    clearBtn.addEventListener('click', () => {
        if (confirm("Are you sure you want to clear your entire activity log? Historical mock logs will also be lost.")) {
            state.logs = [];
            saveStateToLocalStorage();
            renderAll();
        }
    });
}

function addLogEntry(category, desc, amount, dateStr = null) {
    const date = dateStr || new Date().toISOString().split('T')[0];
    const newEntry = {
        id: 'log-' + Date.now() + '-' + Math.round(Math.random()*1000),
        date,
        category,
        desc,
        amount
    };
    
    state.logs.unshift(newEntry);
    saveStateToLocalStorage();
    renderAll();
}

function deleteLogEntry(id) {
    state.logs = state.logs.filter(log => log.id !== id);
    saveStateToLocalStorage();
    renderAll();
}

// Render Engine: Coordinates UI elements updating
function renderAll() {
    updateUserDataHeaders();
    renderScoreAndProgress();
    renderDonutChart();
    renderLineChart();
    renderRecommendations();
    renderActivePledgesDashboard();
    renderLogsTable();
}

function updateUserDataHeaders() {
    const name = state.userProfile.name || 'Explorer';
    document.getElementById('nav-user-name').textContent = name;
    document.getElementById('dashboard-user-name').textContent = name;
}

// Score, Points, Badges, comparison gauge
function renderScoreAndProgress() {
    // 1. Calculate Active Pledges Reduction
    let pledgesReduction = 0;
    state.activePledges.forEach(pledgeId => {
        const pledge = PLEDGES.find(p => p.id === pledgeId);
        if (pledge) pledgesReduction += pledge.savings;
    });
    
    // 2. Base Footprint total
    const baseTotal = state.baseFootprint.transport + 
                      state.baseFootprint.energy + 
                      state.baseFootprint.food + 
                      state.baseFootprint.waste;
                      
    // 3. Current Rolling Log adjustments (last 30 days)
    // We add all positive/negative logs from the last 30 days and project to annual rate (* 12)
    // This allows active day-to-day choices to impact the speedometer immediately.
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
    
    let recentLogSum = 0;
    state.logs.forEach(log => {
        const logDate = new Date(log.date);
        if (logDate >= thirtyDaysAgo) {
            recentLogSum += log.amount;
        }
    });
    
    // Project recent monthly logs to a yearly rate
    const annualizedLogImpact = recentLogSum * 12;
    
    // Calculate final Net Annual emissions (in kg)
    let netAnnualEmissions = baseTotal - pledgesReduction + annualizedLogImpact;
    // Don't let carbon footprint go negative, though carbon positive offsets can drop it close to zero
    if (netAnnualEmissions < 100) netAnnualEmissions = 100;
    
    const netTonnes = (netAnnualEmissions / 1000).toFixed(1);
    
    // Update dashboard text and gauge
    document.getElementById('dashboard-total-value').textContent = netTonnes;
    
    // Speedometer Gauge Circle stroke math
    // Dasharray is 502.4. 
    // We map footprint from 0 to 20 tonnes (where 20 tonnes is fully red/offset maxed out).
    const maxScaleTonnes = 20.0;
    const fraction = Math.min(parseFloat(netTonnes) / maxScaleTonnes, 1.0);
    const dashoffset = 502.4 * (1 - fraction);
    
    const gaugeFill = document.getElementById('dashboard-gauge-fill');
    gaugeFill.setAttribute('stroke-dashoffset', dashoffset);
    
    // Change gauge color based on intensity
    if (netTonnes < 4.0) {
        gaugeFill.setAttribute('stroke', '#10B981'); // Emerald
    } else if (netTonnes < 10.0) {
        gaugeFill.setAttribute('stroke', '#38BDF8'); // Accent Blue
    } else if (netTonnes < 15.0) {
        gaugeFill.setAttribute('stroke', '#F59E0B'); // Amber
    } else {
        gaugeFill.setAttribute('stroke', '#EF4444'); // Red
    }
    
    // Update comparison text
    const regionAvg = REGION_AVERAGES[state.userProfile.region] || 6.4;
    const diffPct = Math.round(Math.abs((netTonnes - regionAvg) / regionAvg) * 100);
    
    let compText = "";
    if (netTonnes < regionAvg) {
        compText = `✨ That's ${diffPct}% lower than the ${state.userProfile.region} average (${regionAvg} tonnes/yr)!`;
    } else if (Math.abs(netTonnes - regionAvg) < 0.2) {
        compText = `🌱 You are exactly on par with the ${state.userProfile.region} average.`;
    } else {
        compText = `⚠️ Your footprint is ${diffPct}% higher than the ${state.userProfile.region} average (${regionAvg} tonnes/yr).`;
    }
    document.getElementById('dashboard-comparison-text').textContent = compText;

    // 4. Calculate Pledges Summary Info
    document.getElementById('pledge-total-reduction').textContent = `${pledgesReduction.toLocaleString()} kg CO₂e/yr`;
    
    // 5. Compute Points & Levels
    // Level Math: 
    // - Every active pledge is 50 points
    // - Every logged activity is 15 points
    // - Staying below region average is 100 points
    // - Achieving under 4 tonnes is 150 points
    let points = state.activePledges.length * 50 + state.logs.length * 15;
    if (netTonnes < regionAvg) points += 100;
    if (netTonnes < 4.0) points += 150;
    
    let rank = "Seedling";
    let nextRank = "Sapling";
    let nextThreshold = 100;
    let baseThreshold = 0;
    let badgeClass = "badge-seedling";
    
    if (points >= 500) {
        rank = "Eco-Champion";
        nextRank = "Max Level Reached";
        nextThreshold = 500;
        baseThreshold = 250;
        badgeClass = "badge-eco-champion";
    } else if (points >= 250) {
        rank = "Tree";
        nextRank = "Eco-Champion";
        nextThreshold = 500;
        baseThreshold = 250;
        badgeClass = "badge-tree";
    } else if (points >= 100) {
        rank = "Sapling";
        nextRank = "Tree";
        nextThreshold = 250;
        baseThreshold = 100;
        badgeClass = "badge-sapling";
    }
    
    // Update Badge widgets
    const badgeEl = document.getElementById('user-badge');
    badgeEl.textContent = rank;
    badgeEl.className = `badge ${badgeClass}`;
    
    document.getElementById('current-rank').textContent = rank;
    
    // Points progress calculation
    let progressPct = 100;
    if (rank !== "Eco-Champion") {
        const currentLevelRange = nextThreshold - baseThreshold;
        const currentPointsEarned = points - baseThreshold;
        progressPct = Math.round((currentPointsEarned / currentLevelRange) * 100);
        document.getElementById('points-to-next').textContent = nextThreshold - points;
        document.querySelector('.rank-subtext').style.display = 'block';
    } else {
        progressPct = 100;
        document.querySelector('.rank-subtext').style.display = 'none';
    }
    document.getElementById('rank-progress').style.width = `${progressPct}%`;
}

// Donut Chart logic
function renderDonutChart() {
    const donut = document.getElementById('donut-chart');
    const legend = document.getElementById('donut-legend');
    
    // Base footprint categories
    const categories = [
        { name: 'Transport', value: state.baseFootprint.transport, color: '#38BDF8' },
        { name: 'Energy', value: state.baseFootprint.energy, color: '#F59E0B' },
        { name: 'Food', value: state.baseFootprint.food, color: '#10B981' },
        { name: 'Waste', value: state.baseFootprint.waste, color: '#EF4444' }
    ];
    
    const total = categories.reduce((sum, c) => sum + c.value, 0);
    
    if (total === 0) {
        donut.innerHTML = `<circle cx="100" cy="100" r="70" stroke="rgba(255,255,255,0.05)" stroke-width="18" fill="none"></circle>`;
        legend.innerHTML = '<div class="text-center w-full">Complete calculator to view!</div>';
        return;
    }
    
    // Draw SVG Donut segments
    // Circumference = 2 * Math.PI * 70 = 439.82 -> round to 440
    const circumference = 440;
    let currentOffset = 0;
    let donutHtml = '';
    let legendHtml = '';
    
    categories.forEach(cat => {
        const pct = cat.value / total;
        const pctText = Math.round(pct * 100);
        const dash = pct * circumference;
        const space = circumference - dash;
        
        donutHtml += `<circle class="donut-segment" 
                             cx="100" cy="100" r="70" 
                             stroke="${cat.color}" 
                             stroke-dasharray="${dash} ${space}" 
                             stroke-dashoffset="${currentOffset}" 
                             fill="none" 
                             stroke-width="18">
                         <title>${cat.name}: ${(cat.value/1000).toFixed(1)} tonnes (${pctText}%)</title>
                      </circle>`;
                      
        // Update offset
        currentOffset -= dash;
        
        // Build Legend
        legendHtml += `
            <div class="legend-item">
                <span class="legend-color" style="background-color: ${cat.color};"></span>
                <span class="legend-label">${cat.name}</span>
                <span class="legend-value">${pctText}%</span>
            </div>
        `;
    });
    
    donut.innerHTML = donutHtml;
    legend.innerHTML = legendHtml;
}

// Line Chart trend of emissions over time (last 6 months)
function renderLineChart() {
    const svg = document.getElementById('line-chart');
    const labelsContainer = document.getElementById('line-chart-labels');
    
    // 1. Determine the last 6 months chronologically
    const months = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({
            monthIndex: d.getMonth(),
            year: d.getFullYear(),
            label: monthNames[d.getMonth()],
            totalSavings: 0
        });
    }
    
    // 2. Sum up logged reductions per month
    state.logs.forEach(log => {
        const logDate = new Date(log.date);
        const logMonth = logDate.getMonth();
        const logYear = logDate.getFullYear();
        
        const matchingMonth = months.find(m => m.monthIndex === logMonth && m.year === logYear);
        if (matchingMonth) {
            // Logs usually contain negative values for reductions
            matchingMonth.totalSavings += Math.abs(log.amount);
        }
    });
    
    // 3. Compute baseline monthly emissions
    const baseTotal = state.baseFootprint.transport + 
                      state.baseFootprint.energy + 
                      state.baseFootprint.food + 
                      state.baseFootprint.waste;
                      
    const baseMonthlyEmissions = baseTotal / 12; // in kg
    
    // 4. Calculate Net Monthly emissions for each month
    const pointsData = months.map(m => {
        // Net Monthly = Baseline - Savings
        let net = baseMonthlyEmissions - m.totalSavings;
        if (net < 10) net = 10; // floor at 10kg
        return {
            label: m.label,
            value: Math.round(net)
        };
    });
    
    // Render Labels
    labelsContainer.innerHTML = pointsData.map(p => `<span>${p.label}</span>`).join('');
    
    // 5. Draw SVG line chart
    // SVG width: 300, height: 150
    // Margin boundaries: padding left: 35, padding right: 15, padding top: 15, padding bottom: 15
    const width = 300;
    const height = 150;
    const paddingLeft = 35;
    const paddingRight = 15;
    const paddingTop = 15;
    const paddingBottom = 20;
    
    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    
    // Find min and max for scaling
    const values = pointsData.map(p => p.value);
    let maxVal = Math.max(...values, 500); // minimum scale limit
    let minVal = Math.min(...values, 0);
    // Give some headroom
    maxVal = maxVal * 1.15;
    const valRange = maxVal - minVal;
    
    // Map points to SVG coordinates
    const coordinates = pointsData.map((p, index) => {
        const x = paddingLeft + (index / 5) * chartWidth;
        const pctY = (p.value - minVal) / valRange;
        const y = height - paddingBottom - (pctY * chartHeight);
        return { x, y, value: p.value };
    });
    
    // Generate Path
    let pathD = `M ${coordinates[0].x} ${coordinates[0].y}`;
    for (let i = 1; i < coordinates.length; i++) {
        pathD += ` L ${coordinates[i].x} ${coordinates[i].y}`;
    }
    
    // Area Path (for gradient fill under the line)
    const areaD = `${pathD} L ${coordinates[coordinates.length - 1].x} ${height - paddingBottom} L ${coordinates[0].x} ${height - paddingBottom} Z`;
    
    // Render Grid lines & Chart Elements
    let svgContent = `
        <defs>
            <linearGradient id="line-chart-gradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.4"/>
                <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.0"/>
            </linearGradient>
        </defs>
    `;
    
    // Draw 3 horizontal grid lines
    for (let i = 0; i <= 3; i++) {
        const gridY = paddingTop + (i / 3) * chartHeight;
        const gridVal = Math.round(maxVal - (i / 3) * valRange);
        svgContent += `
            <line class="chart-grid-line" x1="${paddingLeft}" y1="${gridY}" x2="${width - paddingRight}" y2="${gridY}"></line>
            <text x="${paddingLeft - 5}" y="${gridY + 4}" fill="#94A3B8" font-size="8" text-anchor="end">${Math.round(gridVal)}</text>
        `;
    }
    
    // Draw Area Fill
    svgContent += `<path class="chart-area" d="${areaD}"></path>`;
    
    // Draw Trend Line
    svgContent += `<path class="chart-line" d="${pathD}"></path>`;
    
    // Draw Circles & Tooltips
    coordinates.forEach(c => {
        svgContent += `
            <circle class="chart-dot" cx="${c.x}" cy="${c.y}" r="4">
                <title>${c.value} kg CO₂e</title>
            </circle>
        `;
    });
    
    svg.innerHTML = svgContent;
}

// Recommendations engine based on user footprint distribution
function renderRecommendations() {
    const container = document.getElementById('recommendations-container');
    
    // Find category with highest emissions
    const cats = [
        { key: 'transport', name: 'Transportation', value: state.baseFootprint.transport, icon: '🚗' },
        { key: 'energy', name: 'Home Utilities', value: state.baseFootprint.energy, icon: '🔌' },
        { key: 'food', name: 'Dietary Choices', value: state.baseFootprint.food, icon: '🥗' },
        { key: 'waste', name: 'Shopping & Waste', value: state.baseFootprint.waste, icon: '🗑️' }
    ];
    
    // Sort descending
    cats.sort((a,b) => b.value - a.value);
    
    const primaryHigh = cats[0];
    const secondaryHigh = cats[1];
    
    const tipsDb = {
        transport: [
            { title: "Carpooling and Public Transit", desc: "Reducing lone car commutes saves major emissions. Try carpooling once a week or take the bus.", icon: "🚌" },
            { title: "Eco-Driving Techniques", desc: "Gentle acceleration, maintaining steady speed, and reducing idle times can cut car emissions by 15%.", icon: "🌱" }
        ],
        energy: [
            { title: "LED Bulbs switchover", desc: "LEDs consume 80% less energy than halogen bulbs and last 25 times longer. Swap them out!", icon: "💡" },
            { title: "Optimize Heating & Cooling", desc: "Adjusting your thermostat just 1-2 degrees lower in winter or higher in summer saves ~300kg CO₂ annually.", icon: "🌡️" }
        ],
        food: [
            { title: "Introduce Meatless Mondays", desc: "Cutting chicken from diet one day a week saves roughly 100kg of greenhouse gases annually.", icon: "🥗" },
            { title: "Avoid Food Waste", desc: "Food waste decomposing in landfills generates powerful methane. Plan meals to buy only what you consume.", icon: "🍎" }
        ],
        waste: [
            { title: "Embrace the Secondhand economy", desc: "Pre-owned shopping reduces the enormous manufacturing energy footprint of clothes and consumer tech.", icon: "🛍️" },
            { title: "Recycle Paper, Cans, & Bottles", desc: "Separate recycling avoids raw extraction energy. Cardboard recycling saves 40% energy vs virgin production.", icon: "♻️" }
        ]
    };
    
    // Get recommendations
    const firstTips = tipsDb[primaryHigh.key];
    const secondTips = tipsDb[secondaryHigh.key];
    
    // Mix two primary tips and one secondary tip
    const selectedTips = [firstTips[0], firstTips[1], secondTips[0]];
    
    container.innerHTML = selectedTips.map(tip => `
        <div class="recommendation-item">
            <span class="recom-icon">${tip.icon}</span>
            <div class="recom-body">
                <h4 class="recom-title">${tip.title}</h4>
                <p class="recom-desc">${tip.desc}</p>
            </div>
        </div>
    `).join('');
}

// Active Pledges dashboard widget list
function renderActivePledgesDashboard() {
    const list = document.getElementById('active-pledges-list');
    
    if (state.activePledges.length === 0) {
        list.innerHTML = `
            <div class="text-center subtitle" style="padding: 1.5rem 0;">
                No active pledges yet! Go to the <a href="#" onclick="switchTab('pledges'); return false;" style="color: var(--primary); font-weight:600; text-decoration:none;">Pledges</a> tab to make commitments.
            </div>
        `;
        return;
    }
    
    let html = '';
    state.activePledges.forEach(pledgeId => {
        const pledge = PLEDGES.find(p => p.id === pledgeId);
        if (pledge) {
            html += `
                <div class="pledge-summary-row">
                    <span class="pledge-summary-name">${pledge.icon} ${pledge.title}</span>
                    <span class="pledge-summary-saving">-${pledge.savings} kg CO₂e/yr</span>
                </div>
            `;
        }
    });
    
    list.innerHTML = html;
}

// Pledges Tab Card Grid populator
function renderPledgesTab() {
    const grid = document.getElementById('pledges-grid');
    
    let html = '';
    PLEDGES.forEach(pledge => {
        const isActive = state.activePledges.includes(pledge.id);
        const cardClass = isActive ? 'pledge-card glass-card active-pledge' : 'pledge-card glass-card';
        const buttonText = isActive ? 'Cancel Pledge' : 'Pledge Now';
        const buttonClass = isActive ? 'btn btn-secondary' : 'btn btn-primary';
        
        html += `
            <div class="${cardClass}" id="pledge-card-${pledge.id}">
                <div class="pledge-badge">${pledge.category.toUpperCase()}</div>
                <h3>${pledge.icon} ${pledge.title}</h3>
                <p>${pledge.desc}</p>
                <div class="pledge-savings-factor">
                    <span>Yearly reduction:</span>
                    <strong>-${pledge.savings} kg CO₂e</strong>
                </div>
                <button class="${buttonClass}" onclick="togglePledge('${pledge.id}')">${buttonText}</button>
            </div>
        `;
    });
    
    grid.innerHTML = html;
}

window.togglePledge = function(pledgeId) {
    if (state.activePledges.includes(pledgeId)) {
        state.activePledges = state.activePledges.filter(id => id !== pledgeId);
    } else {
        state.activePledges.push(pledgeId);
    }
    saveStateToLocalStorage();
    renderPledgesTab();
    renderAll();
};

// Activity log table
function renderLogsTable() {
    const tbody = document.getElementById('log-table-body');
    const emptyState = document.getElementById('log-empty-state');
    
    if (state.logs.length === 0) {
        tbody.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }
    
    emptyState.style.display = 'none';
    
    let html = '';
    state.logs.forEach(log => {
        const isSavings = log.amount < 0;
        const effectClass = isSavings ? 'log-effect-savings' : 'log-effect-emissions';
        const amountText = isSavings ? `${log.amount} kg` : `+${log.amount} kg`;
        
        // Format Date
        const d = new Date(log.date);
        const formattedDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        html += `
            <tr>
                <td>${formattedDate}</td>
                <td><span class="log-category-pill pill-${log.category}">${log.category}</span></td>
                <td>${log.desc}</td>
                <td class="text-right ${effectClass}">${amountText}</td>
                <td class="text-center">
                    <button class="btn-delete" onclick="deleteLogEntry('${log.id}')" title="Delete entry">
                        <svg class="delete-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </button>
                </td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
}

window.deleteLogEntry = function(id) {
    deleteLogEntry(id);
};
