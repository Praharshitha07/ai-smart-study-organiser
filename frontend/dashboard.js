// Base Setup
const userStr = localStorage.getItem('currentUser');
if (!userStr) window.location.href = 'index.html';
const user = JSON.parse(userStr);

function updateGreeting() {
    const hour = new Date().getHours();
    let timeOfDay = 'Night';
    if (hour >= 5 && hour < 12) timeOfDay = 'Morning';
    else if (hour >= 12 && hour < 17) timeOfDay = 'Afternoon';
    else if (hour >= 17 && hour < 21) timeOfDay = 'Evening';

    const greetings = [
        `Good ${timeOfDay}, ${user.name}!`,
        `Hope you're having a great ${timeOfDay}, ${user.name}!`,
        `Welcome back, ${user.name}!`
    ];
    
    const subtitles = [
        "Ready to conquer your tasks?",
        "Let's make today productive!",
        "Every small step counts.",
        "Your future self will thank you.",
        "Focus, study, succeed."
    ];

    const randomGreeting = greetings[Math.floor(Math.random() * greetings.length)];
    const randomSubtitle = subtitles[Math.floor(Math.random() * subtitles.length)];

    document.getElementById('greetingMsg').textContent = randomGreeting;
    const subtitleEl = document.getElementById('greetingSubtitle');
    if(subtitleEl) subtitleEl.textContent = randomSubtitle;
}

updateGreeting();

document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('currentUser');
    window.location.href = 'index.html';
});

// App State
let currentFilter = 'ongoing';
let currentDate = new Date();

// DB Helpers
const getDB = (key) => JSON.parse(localStorage.getItem(key)) || [];
const saveDB = (key, data) => localStorage.setItem(key, JSON.stringify(data));
const generateId = () => Math.random().toString(36).substr(2, 9);

// Data structures
// ls_subjects: { id, name, description }
// ls_todos: { id, subjectId (optional), task, isCompleted, dateContext (optional), isMissed }
// ls_schedules: { id, timeStart, timeEnd, topic }

// SPA Tab Logic
const navLinks = document.querySelectorAll('.nav-link');
const views = document.querySelectorAll('.view-container');

navLinks.forEach(link => {
    link.addEventListener('click', () => {
        // Toggle Active Class
        navLinks.forEach(n => n.classList.remove('active'));
        link.classList.add('active');
        
        // Render View
        const target = link.dataset.target;
        views.forEach(v => v.classList.remove('active'));
        document.getElementById(target).classList.add('active');
        
        refreshViews();
    });
});

function refreshViews() {
    renderTodos();
    renderSubjects();
    renderSchedule();
    renderCalendar();
    renderProfile();
    renderFocusMode();
}

// ------ MODAL LOGIC ------
const dynamicModal = document.getElementById('dynamicModal');
const dynamicForm = document.getElementById('dynamicForm');
const modalTitle = document.getElementById('modalTitle');
const modalFormFields = document.getElementById('modalFormFields');
let currentModalContext = null;

function openModal(title, fieldsHtml, onSubmit) {
    modalTitle.textContent = title;
    modalFormFields.innerHTML = fieldsHtml;
    dynamicModal.style.display = 'flex';
    currentModalContext = onSubmit;
}

function closeModal() {
    dynamicModal.style.display = 'none';
    dynamicForm.reset();
    currentModalContext = null;
}

dynamicForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if(currentModalContext) currentModalContext();
});

// ------ TO-DO LOGIC ------
const pills = document.querySelectorAll('.filter-pill');
pills.forEach(pill => {
    pill.addEventListener('click', () => {
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        currentFilter = pill.dataset.filter;
        renderTodos();
    });
});

document.getElementById('btnNewGlobalTask').addEventListener('click', () => {
    // Collect specific date if calendar was active, otherwise unassigned date
    openModal('New Task', `
        <div class="form-group">
            <label>Task Description</label>
            <input type="text" id="mtask" required>
        </div>
        <div class="form-group">
            <label>Deadline (Optional)</label>
            <input type="date" id="mDate">
        </div>
    `, () => {
        const task = document.getElementById('mtask').value;
        const deadline = document.getElementById('mDate').value;
        const todos = getDB('ls_todos');
        todos.push({ id: generateId(), task, deadline, isCompleted: false, isMissed: false });
        saveDB('ls_todos', todos);
        closeModal();
        renderTodos();
    });
});

function renderTodos() {
    const grid = document.getElementById('globalTasksGrid');
    let todos = getDB('ls_todos');
    
    // Dynamically update missed statuses based on current date
    const today = new Date().toISOString().split('T')[0];
    let changed = false;
    todos.forEach(t => {
        if (!t.isCompleted && t.deadline && t.deadline < today && !t.isMissed) {
            t.isMissed = true; changed = true;
        } else if ((t.isCompleted || !t.deadline || t.deadline >= today) && t.isMissed) {
            t.isMissed = false; changed = true;
        }
    });
    if (changed) saveDB('ls_todos', todos);

    // Filter logic
    let filtered = todos;
    if (currentFilter === 'ongoing') filtered = todos.filter(t => !t.isCompleted && !t.isMissed);
    else if (currentFilter === 'missed') filtered = todos.filter(t => t.isMissed && !t.isCompleted);
    else if (currentFilter === 'completed') filtered = todos.filter(t => t.isCompleted);

    grid.innerHTML = '';
    if (filtered.length === 0) {
        grid.innerHTML = `<p style="color:var(--text-muted);">No ${currentFilter} tasks.</p>`;
        return;
    }

    filtered.forEach(t => {
        const card = document.createElement('div');
        const statusClass = t.isCompleted ? 'completed' : (t.isMissed ? 'missed' : 'ongoing');
        card.className = `card task-card ${statusClass}`;
        
        const deadlineHtml = t.deadline ? `<span style="font-size:0.75rem; color:var(--text-muted); display:block; margin-top:0.4rem;">📅 Due: ${t.deadline}</span>` : '';

        card.innerHTML = `
            <div style="flex:1;">
                <h4 style="font-size:1rem; margin-bottom:0.2rem; ${t.isCompleted?'text-decoration:line-through':''}">${escapeHTML(t.task)}</h4>
                ${deadlineHtml}
            </div>
            <div style="display:flex; flex-direction:column; gap:0.5rem;">
                ${!t.isCompleted ? `<button class="btn btn-sm" onclick="completeTodo('${t.id}')">✓</button>` : ''}
                <button class="delete-btn" onclick="deleteTodo('${t.id}')" style="padding:0">Del</button>
            </div>
        `;
        grid.appendChild(card);
    });
}

window.completeTodo = (id) => {
    let todos = getDB('ls_todos');
    let t = todos.find(x => x.id === id);
    if(t) {
        t.isCompleted = true;
        t.completedDate = new Date().toISOString().split('T')[0];
    }
    saveDB('ls_todos', todos);
    refreshViews();
};

window.deleteTodo = (id) => {
    let todos = getDB('ls_todos').filter(x => x.id !== id);
    saveDB('ls_todos', todos);
    refreshViews();
};

// ------ SUBJECTS LOGIC ------
document.getElementById('btnNewSubject').addEventListener('click', () => {
    openModal('Add Subject', `
        <div class="form-group"><label>Subject Name</label><input type="text" id="sname" required></div>
        <div class="form-group"><label>Description</label><input type="text" id="sdesc"></div>
    `, () => {
        const name = document.getElementById('sname').value;
        const description = document.getElementById('sdesc').value;
        const subjects = getDB('ls_subjects');
        subjects.push({ id: generateId(), name, description });
        saveDB('ls_subjects', subjects);
        closeModal();
        renderSubjects();
    });
});

function renderSubjects() {
    const grid = document.getElementById('subjectsGrid');
    const subjects = getDB('ls_subjects');
    
    grid.innerHTML = '';
    if (subjects.length === 0) {
        grid.innerHTML = '<p style="color:var(--text-muted)">No subjects defined. Add one!</p>';
        return;
    }
    
    subjects.forEach(sub => {
        const card = document.createElement('div');
        card.className = 'card clickable';
        card.onclick = () => { window.location.href = `subject.html?id=${sub.id}&name=${encodeURIComponent(sub.name)}`; };
        card.innerHTML = `
            <h3>${escapeHTML(sub.name)}</h3>
            <p style="color:var(--text-muted); font-size:0.875rem; margin-top:0.5rem; flex-grow:1;">${escapeHTML(sub.description)}</p>
            <div style="text-align:right; margin-top:1rem;">
                <button class="delete-btn" style="padding:0;" onclick="deleteSubject(event, '${sub.id}')">Delete</button>
            </div>
        `;
        grid.appendChild(card);
    });
}

window.deleteSubject = (e, id) => {
    e.stopPropagation();
    if(!confirm("Delete this subject?")) return;
    let subjects = getDB('ls_subjects').filter(s => s.id !== id);
    saveDB('ls_subjects', subjects);
    
    // Clean up relations
    saveDB('ls_todos', getDB('ls_todos').filter(t => t.subjectId !== id));
    saveDB('ls_notes', getDB('ls_notes').filter(t => t.subjectId !== id));
    saveDB('ls_resources', getDB('ls_resources').filter(t => t.subjectId !== id));
    saveDB('ls_pdfs', getDB('ls_pdfs').filter(t => t.subjectId !== id));
    
    refreshViews();
}

// ------ SCHEDULE LOGIC ------
document.getElementById('btnNewSchedule').addEventListener('click', () => {
    openModal('Block Time Slot', `
        <div class="form-group"><label>Topic / Activity</label><input type="text" id="schTopic" required></div>
        <div style="display:flex; gap:1rem;">
            <div class="form-group" style="flex:1;"><label>Start Time</label><input type="time" id="schStart" required></div>
            <div class="form-group" style="flex:1;"><label>End Time</label><input type="time" id="schEnd" required></div>
        </div>
    `, () => {
        const topic = document.getElementById('schTopic').value;
        const timeStart = document.getElementById('schStart').value;
        const timeEnd = document.getElementById('schEnd').value;
        
        const schedules = getDB('ls_schedules');
        schedules.push({ id: generateId(), topic, timeStart, timeEnd });
        // sort by start time
        schedules.sort((a,b) => a.timeStart.localeCompare(b.timeStart));
        saveDB('ls_schedules', schedules);
        closeModal();
        renderSchedule();
    });
});

function renderSchedule() {
    const timeline = document.getElementById('scheduleTimeline');
    const sch = getDB('ls_schedules');
    timeline.innerHTML = '';
    
    if(sch.length === 0) {
        timeline.innerHTML = '<p style="color:var(--text-muted)">Your schedule is clear. Plan your day!</p>';
        return;
    }
    
    sch.forEach(s => {
        const div = document.createElement('div');
        div.style.display = 'flex';
        div.style.padding = '0.75rem 0';
        div.style.borderBottom = '1px solid var(--border-color)';
        div.innerHTML = `
            <div style="width: 120px; font-weight:600; color:var(--primary-color);">
                ${s.timeStart} - ${s.timeEnd}
            </div>
            <div style="flex:1; padding-left: 1rem;">
                ${escapeHTML(s.topic)}
            </div>
            <button class="delete-btn" onclick="deleteSchedule('${s.id}')" style="padding:0;">Del</button>
        `;
        timeline.appendChild(div);
    });
}
window.deleteSchedule = (id) => {
    saveDB('ls_schedules', getDB('ls_schedules').filter(x => x.id !== id));
    renderSchedule();
}

// ------ AI SCHEDULER LOGIC ------
document.getElementById('btnConfigureAI').addEventListener('click', () => {
    const section = document.getElementById('aiConfigSection');
    section.style.display = section.style.display === 'none' ? 'block' : 'none';
});

document.getElementById('btnGenerateAI').addEventListener('click', () => {
    const wakeTime = document.getElementById('aiWake').value;
    const sleepTime = document.getElementById('aiSleep').value;
    const maxStudyHours = parseInt(document.getElementById('aiHours').value);

    const todos = getDB('ls_todos').filter(t => !t.isCompleted);
    if(todos.length === 0) {
        alert("No pending tasks to schedule!");
        return;
    }

    // Convert times to minutes from midnight
    const toMin = (t) => {
        const [h, m] = t.split(':').map(Number);
        return h * 60 + m;
    };
    
    let currentMin = toMin(wakeTime) + 60; // Start 1 hour after wake up
    const endMin = toMin(sleepTime);
    const maxMin = maxStudyHours * 60;
    let allocatedMin = 0;

    const newSchedules = [];
    
    // Sort todos: prioritize those with deadlines soonest or just by list order
    const sortedTodos = [...todos].sort((a,b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));

    for(const task of sortedTodos) {
        if(allocatedMin >= maxMin || currentMin >= endMin) break;

        // Assign duration: 45, 60, or 90 mins based on some logic (e.g. name length for complexity)
        const durations = [45, 60, 90];
        let duration = durations[task.task.length % 3];
        
        // Ensure it fits
        if(currentMin + duration > endMin) duration = endMin - currentMin;
        if(duration < 15) break;

        const formatTime = (m) => {
            const hh = Math.floor(m / 60).toString().padStart(2, '0');
            const mm = (m % 60).toString().padStart(2, '0');
            return `${hh}:${mm}`;
        };

        const startTime = formatTime(currentMin);
        currentMin += duration;
        const endTime = formatTime(currentMin);

        newSchedules.push({
            id: generateId(),
            topic: `Study: ${task.task}`,
            timeStart: startTime,
            timeEnd: endTime
        });

        allocatedMin += duration;
        currentMin += 15; // 15 min break
    }

    if(newSchedules.length > 0) {
        const existing = getDB('ls_schedules');
        saveDB('ls_schedules', [...existing, ...newSchedules].sort((a,b) => a.timeStart.localeCompare(b.timeStart)));
        alert(`AI generated ${newSchedules.length} study blocks for you!`);
        document.getElementById('aiConfigSection').style.display = 'none';
        renderSchedule();
    }
});

// ------ CALENDAR LOGIC ------
document.getElementById('calPrev').addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    renderCalendar();
});
document.getElementById('calNext').addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    renderCalendar();
});

function renderCalendar() {
    const grid = document.getElementById('calendarGrid');
    const header = document.getElementById('calMonthYear');
    
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    header.textContent = `${monthNames[month]} ${year}`;
    
    grid.innerHTML = '';
    
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    // Load reminders to highlight (we map them by YYYY-MM-DD string)
    const reminders = getDB('ls_reminders'); // { id, dateContext, title }
    
    for(let i=0; i<firstDay; i++) {
        grid.innerHTML += `<div class="calendar-cell empty"></div>`;
    }
    
    const today = new Date();
    
    for(let i=1; i<=daysInMonth; i++) {
        const dateStr = `${year}-${(month+1).toString().padStart(2,'0')}-${i.toString().padStart(2,'0')}`;
        
        let isToday = false;
        if(i === today.getDate() && month === today.getMonth() && year === today.getFullYear()) isToday = true;
        
        let hasTask = reminders.some(r => r.dateContext === dateStr);
        const dayReminders = reminders.filter(r => r.dateContext === dateStr).sort((a,b) => (a.time || '').localeCompare(b.time || ''));
        
        const cell = document.createElement('div');
        cell.className = `calendar-cell ${isToday ? 'today' : ''} ${hasTask ? 'has-task' : ''}`;
        cell.style.display = 'flex';
        cell.style.flexDirection = 'column';
        cell.style.alignItems = 'center';
        cell.innerHTML = `<strong>${i}</strong>`;
        
        // Add reminder snippets
        dayReminders.slice(0, 2).forEach(rem => {
            const timeStr = rem.time ? `<span style="font-weight:700;">${rem.time}</span> ` : '';
            cell.innerHTML += `<div class="reminder-snippet" title="${escapeHTML(rem.title)}">${timeStr}${escapeHTML(rem.title)}</div>`;
        });
        if(dayReminders.length > 2) {
            cell.innerHTML += `<div style="font-size:0.6rem; color:var(--text-muted); margin-top:2px;">+${dayReminders.length - 2} more</div>`;
        }

        cell.onclick = () => {
            promptAddReminder(dateStr);
        };
        grid.appendChild(cell);
    }
}

function promptAddReminder(dateStr) {
    // Show what's existing
    const ex = getDB('ls_reminders').filter(r => r.dateContext === dateStr).sort((a,b) => (a.time || '').localeCompare(b.time || ''));
    let existingHtml = ex.map(e => `<div style="font-size:0.875rem; margin-bottom:0.5rem; display:flex; justify-content:space-between;"><span>${e.time ? `<b>${e.time}</b> ` : ''}${escapeHTML(e.title)}</span> <button class="delete-btn" style="padding:0" onclick="deleteReminder('${e.id}')">Del</button></div>`).join('');
    
    openModal(`Reminders for ${dateStr}`, `
        ${existingHtml}
        <hr style="margin: 1rem 0; border: none; border-top:1px solid var(--border-color);">
        <div class="form-group"><label>New Reminder</label><input type="text" id="calRem" required></div>
        <div class="form-group"><label>Time (Optional)</label><input type="time" id="calTime"></div>
    `, () => {
        const title = document.getElementById('calRem').value;
        const time = document.getElementById('calTime').value;
        const rems = getDB('ls_reminders');
        rems.push({ id: generateId(), dateContext: dateStr, title, time });
        saveDB('ls_reminders', rems);
        closeModal();
        renderCalendar();
    });
}
window.deleteReminder = (id) => {
    saveDB('ls_reminders', getDB('ls_reminders').filter(x => x.id !== id));
    closeModal();
    renderCalendar();
}

// ------ PROFILE LOGIC ------
function renderProfile() {
    // Basic ID Card Info
    document.getElementById('profileInitials').textContent = user.name ? user.name.substring(0,2).toUpperCase() : 'ST';
    document.getElementById('profileName').textContent = user.name;
    
    // DB Fetches
    const todos = getDB('ls_todos');
    const subjects = getDB('ls_subjects');
    const todayStr = new Date().toISOString().split('T')[0];

    // Stats Math
    const totalSubs = subjects.length;
    const totalTasks = todos.length;
    const completedTasks = todos.filter(t => t.isCompleted).length;
    const pendingTasks = todos.filter(t => !t.isCompleted).length;
    
    // Derived stats
    const tasksDueToday = todos.filter(t => t.deadline === todayStr);
    const tasksDoneToday = tasksDueToday.filter(t => t.isCompleted).length;

    // Output basic stats
    document.getElementById('statTotalSubjects').textContent = totalSubs;
    document.getElementById('statTotalTasks').textContent = totalTasks;
    document.getElementById('statCompletedTasks').textContent = completedTasks;
    document.getElementById('statPendingTasks').textContent = pendingTasks;
    document.getElementById('badgeTasksToday').textContent = tasksDoneToday;

    // Daily Focus Logic
    const focusContainer = document.getElementById('dailyFocusContent');
    let nextTask = todos.find(t => !t.isCompleted && t.deadline === todayStr);
    
    // Check for reminders today
    const reminders = getDB('ls_reminders');
    const todayRem = reminders.find(r => r.dateContext === todayStr);

    if (nextTask || todayRem) {
        let contentHtml = '';
        
        if (todayRem) {
            contentHtml += `
                <div style="background:var(--bg-color); padding:1rem; border-radius:12px; border-left:4px solid #f59e0b; margin-bottom:1rem;">
                    <span style="font-size:0.7rem; text-transform:uppercase; font-weight:700; color:#f59e0b;">Today's Reminder</span>
                    <h4 style="margin-top:0.2rem; font-size:1rem; color:var(--text-main);">${escapeHTML(todayRem.title)} ${todayRem.time ? `<span style="opacity:0.6; font-size:0.8rem;">at ${todayRem.time}</span>` : ''}</h4>
                </div>
            `;
        }

        if (nextTask) {
            let subName = "General Task";
            if (nextTask.subjectId) {
                const linkedSub = subjects.find(s => s.id === nextTask.subjectId);
                if(linkedSub) subName = linkedSub.name;
            }
            contentHtml += `
                <div style="background:white; padding:1.25rem; border-radius:12px; border-left:4px solid var(--primary-color); box-shadow:var(--shadow-sm);">
                    <span style="font-size:0.75rem; text-transform:uppercase; font-weight:700; color:var(--primary-color); letter-spacing:0.5px;">${escapeHTML(subName)}</span>
                    <h4 style="margin-top:0.4rem; font-size:1.1rem; color:var(--text-main);">${escapeHTML(nextTask.task)}</h4>
                    <p style="font-size:0.85rem; color:var(--text-muted); margin-top:0.6rem; font-weight:500;">
                        ${nextTask.deadline ? `📅 Due: ${nextTask.deadline}` : '⚠️ No deadline set'}
                    </p>
                </div>
            `;
        }
        
        focusContainer.innerHTML = contentHtml;
    } else {
        focusContainer.innerHTML = '<p style="color:var(--text-muted); font-size:0.95rem; text-align:center; margin-top:1rem;">🎉 No immediate tasks pending! Take a break.</p>';
    }

    // --- Productivity Chart ---
    const chart = document.getElementById('productivityChart');
    if(!chart) return;
    chart.innerHTML = '';

    const last7Days = [];
    for(let i=6; i>=0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        last7Days.push(d.toISOString().split('T')[0]);
    }

    const counts = last7Days.map(date => {
        return todos.filter(t => t.isCompleted && t.completedDate === date).length;
    });

    const maxTasks = Math.max(...counts, 1); // Avoid division by zero

    last7Days.forEach((date, index) => {
        const count = counts[index];
        const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'short' });
        const heightPercent = (count / maxTasks) * 100;

        const wrapper = document.createElement('div');
        wrapper.className = 'chart-bar-wrapper';
        wrapper.innerHTML = `
            <div class="chart-bar" style="height: ${heightPercent}%" data-value="${count}"></div>
            <span class="chart-label">${dayName}</span>
        `;
        chart.appendChild(wrapper);
    });
}

// ------ FOCUS MODE LOGIC ------
let timerInterval = null;
let timerSeconds = 25 * 60;
let isBreak = false;
let sessionsCompleted = 0;

function renderFocusMode() {
    const select = document.getElementById('focusTaskSelect');
    const todos = getDB('ls_todos').filter(t => !t.isCompleted);
    
    const currentVal = select.value;
    select.innerHTML = '<option value="">-- Select a Task --</option>';
    todos.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.task;
        if(t.id === currentVal) opt.selected = true;
        select.appendChild(opt);
    });

    updateTimerDisplay();
}

function updateTimerDisplay() {
    const m = Math.floor(timerSeconds / 60).toString().padStart(2, '0');
    const s = (timerSeconds % 60).toString().padStart(2, '0');
    document.getElementById('timerDisplay').textContent = `${m}:${s}`;
}

document.getElementById('btnToggleTimer').addEventListener('click', () => {
    const btn = document.getElementById('btnToggleTimer');
    if(timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
        btn.textContent = 'Resume';
    } else {
        btn.textContent = 'Pause';
        timerInterval = setInterval(() => {
            timerSeconds--;
            if(timerSeconds < 0) {
                handleTimerComplete();
            }
            updateTimerDisplay();
        }, 1000);
    }
});

document.getElementById('btnResetTimer').addEventListener('click', () => {
    clearInterval(timerInterval);
    timerInterval = null;
    isBreak = false;
    timerSeconds = 25 * 60;
    document.getElementById('btnToggleTimer').textContent = 'Start';
    document.getElementById('timerLabel').textContent = 'Focus Session';
    updateTimerDisplay();
});

document.getElementById('btnCustomTimer').addEventListener('click', () => {
    const mins = prompt("Enter focus duration in minutes:", "25");
    if(mins && !isNaN(mins)) {
        clearInterval(timerInterval);
        timerInterval = null;
        isBreak = false;
        timerSeconds = parseInt(mins) * 60;
        document.getElementById('btnToggleTimer').textContent = 'Start';
        document.getElementById('timerLabel').textContent = 'Custom Session';
        updateTimerDisplay();
    }
});

function handleTimerComplete() {
    clearInterval(timerInterval);
    timerInterval = null;
    document.getElementById('btnToggleTimer').textContent = 'Start';

    if(!isBreak) {
        sessionsCompleted++;
        const dots = document.querySelectorAll('.session-dot');
        if(sessionsCompleted <= 4) {
            dots[sessionsCompleted-1].classList.add('filled');
        }

        if(sessionsCompleted % 4 === 0) {
            alert("Great job! Time for a long break (15 mins).");
            timerSeconds = 15 * 60;
            document.getElementById('timerLabel').textContent = 'Long Break';
        } else {
            alert("Session complete! Short break (5 mins).");
            timerSeconds = 5 * 60;
            document.getElementById('timerLabel').textContent = 'Short Break';
        }
        isBreak = true;
    } else {
        alert("Break over! Ready to focus?");
        timerSeconds = 25 * 60;
        document.getElementById('timerLabel').textContent = 'Focus Session';
        isBreak = false;
    }
    updateTimerDisplay();
}

document.getElementById('focusTaskSelect').addEventListener('change', (e) => {
    const id = e.target.value;
    const activeDiv = document.getElementById('activeFocusTask');
    const titleEl = document.getElementById('activeFocusTaskTitle');
    
    if(id) {
        const todos = getDB('ls_todos');
        const task = todos.find(t => t.id === id);
        activeDiv.style.display = 'block';
        titleEl.textContent = task ? task.task : 'Unknown Task';
    } else {
        activeDiv.style.display = 'none';
    }
});

// Security Util
function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
}

// Initial Kickoff
refreshViews();
