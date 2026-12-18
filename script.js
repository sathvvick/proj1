let tasks = [];
let currentActiveCategory = '';
const API_URL = 'http://localhost:3000/tasks';

// 1. Fetch tasks from MongoDB when page loads
async function fetchTasks() {
    try {
        const response = await fetch(API_URL);
        tasks = await response.json();
        
        if (currentActiveCategory === '') {
            renderDashboard();
        } else {
            renderCategoryTasks();
        }
    } catch (error) {
        console.error("Error fetching tasks:", error);
    }
}

// 2. Navigation Logic
function openCategory(categoryName) {
    currentActiveCategory = categoryName;
    document.getElementById('dashboard-view').style.display = 'none';
    document.getElementById('category-view').style.display = 'block';
    document.getElementById('categoryTitle').innerText = categoryName + ' Tasks';
    renderCategoryTasks();
}

function goHome() {
    currentActiveCategory = '';
    document.getElementById('category-view').style.display = 'none';
    document.getElementById('dashboard-view').style.display = 'block';
    renderDashboard();
}

// Helper: Calculate total XP based on category weighting
function calculateUserXP() {
    let totalXP = 0;
    tasks.forEach(t => {
        if (t.completed) {
            if (t.category === 'Project') {
                totalXP += 40;     // Projects give the most XP
            } else if (t.category === 'Study') {
                totalXP += 25;     // Study gives moderate-high XP
            } else if (t.category === 'Extracurricular') {
                totalXP += 15;     // Extracurricular gives standard XP
            } else if (t.category === 'Personal') {
                totalXP += 10;     // Personal gives the least XP
            } else {
                totalXP += 15;
            }
        }
    });
    return totalXP;
}

// Helper: Custom progression curve (Levels 1-3 are fast, Level 10 requires high XP)
function getLevelFromXP(xp) {
    // Thresholds required for each level
    // Level 1: 0+, Level 2: 20+, Level 3: 50+, Level 4: 90+, Level 5: 140+ ... Level 10: 600+
    const thresholds = [0, 20, 50, 90, 140, 210, 300, 410, 540, 700];
    let currentLevel = 1;

    for (let i = 0; i < thresholds.length; i++) {
        if (xp >= thresholds[i]) {
            currentLevel = i + 1;
        }
    }
    return Math.min(currentLevel, 10);
}

// 3. Dashboard Logic (Includes XP, Levels, and Theme Shifting)
function renderDashboard() {
    const categories = ['Study', 'Project', 'Extracurricular', 'Personal'];
    
    // Calculate XP and Level using category rules
    const totalXP = calculateUserXP();
    const currentLevel = getLevelFromXP(totalXP);

    // Apply level theme background class to container
    const container = document.querySelector('.container');
    if (container) {
        container.className = `container level-${currentLevel}`;
    }

    // Update Level Banner text
    const levelDisplay = document.getElementById('levelDisplay');
    if (levelDisplay) {
        levelDisplay.innerText = `⭐ Level ${currentLevel} Scholar — ${totalXP} Total XP`;
    }

    categories.forEach(cat => {
        const count = tasks.filter(t => t.category === cat && !t.completed).length;
        const countElement = document.getElementById(`count-${cat}`);
        if (countElement) {
            countElement.innerText = `${count} Active Tasks`;
        }
    });

    const remindersBox = document.getElementById('remindersBox');
    if (!remindersBox) return;

    let urgentTasksHTML = '<h3>⚠️ Urgent: Due within 24 Hours</h3>';
    let hasUrgent = false;
    const now = new Date();

    tasks.forEach((task) => {
        if (task.deadline && !task.completed) {
            const dueDate = new Date(task.deadline);
            const timeDiff = dueDate.getTime() - now.getTime();
            const daysDiff = timeDiff / (1000 * 3600 * 24);
            
            if (daysDiff >= 0 && daysDiff <= 1) {
                hasUrgent = true;
                urgentTasksHTML += `<div class="reminder-item">• [${task.category}] ${task.name}</div>`;
            } else if (daysDiff < 0) {
                hasUrgent = true;
                urgentTasksHTML += `<div class="reminder-item" style="color: #c53030;">• [${task.category}] ${task.name} (OVERDUE)</div>`;
            }
        }
    });

    if (hasUrgent) {
        remindersBox.innerHTML = urgentTasksHTML;
        remindersBox.style.display = 'block';
    } else {
        remindersBox.style.display = 'none';
    }
}

// 4. Category View Logic
function renderCategoryTasks() {
    const list = document.getElementById('taskList');
    if (!list) return;
    list.innerHTML = '';
    const now = new Date();

    const filteredTasks = tasks.filter(t => t.category === currentActiveCategory);

    filteredTasks.forEach((task) => {
        let dateBadgeClass = 'date-badge';
        let dueText = task.deadline ? task.deadline : 'No Deadline';
        
        if (task.deadline && !task.completed) {
            const dueDate = new Date(task.deadline);
            const daysDiff = (dueDate.getTime() - now.getTime()) / (1000 * 3600 * 24);
            
            if (daysDiff >= 0 && daysDiff <= 1) {
                dateBadgeClass += ' urgent';
            } else if (daysDiff < 0) {
                dateBadgeClass += ' urgent';
                dueText += ' (OVERDUE)';
            }
        }

        list.innerHTML += `
            <div class="task ${task.completed ? 'completed' : ''}">
                <div class="task-info">
                    <span class="task-name" onclick="toggleTask('${task._id}')">${task.name}</span>
                    <div class="task-dates">
                        <span class="date-badge">Added: ${task.addedDate}</span>
                        <span class="${dateBadgeClass}">Due: ${dueText}</span>
                    </div>
                </div>
                <button class="delete-btn" onclick="deleteTask('${task._id}')">Delete</button>
            </div>
        `;
    });
}

// 5. Database CRUD Operations (Talking to Node Server)
async function addTask(event) {
    if (event) event.preventDefault(); 

    const nameInput = document.getElementById('taskName');
    const deadlineInput = document.getElementById('taskDeadline');
    
    if (nameInput.value.trim() === '') {
        alert('Please enter a task name!');
        return;
    }
    
    const newTask = { 
        name: nameInput.value, 
        category: currentActiveCategory,
        deadline: deadlineInput.value, 
        addedDate: new Date().toISOString().split('T')[0],              
        completed: false 
    };

    try {
        await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newTask)
        });
        
        nameInput.value = '';
        deadlineInput.value = ''; 
        
        fetchTasks(); 
    } catch (error) {
        console.error('Error adding task:', error);
    }
}

async function deleteTask(id) {
    try {
        await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        fetchTasks();
    } catch (error) {
        console.error('Error deleting task:', error);
    }
}

async function toggleTask(id) {
    const task = tasks.find(t => t._id === id);
    try {
        await fetch(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ completed: !task.completed })
        });
        fetchTasks();
    } catch (error) {
        console.error('Error toggling task:', error);
    }
}

// Ensure HTML loads completely before running scripts
window.onload = fetchTasks;// second update
