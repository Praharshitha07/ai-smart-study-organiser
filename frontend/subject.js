const params = new URLSearchParams(window.location.search);
const subjectId = params.get('id');
const subjectName = params.get('name');

// Base Setup
const userStr = localStorage.getItem('currentUser');
if (!userStr || !subjectId) window.location.href = 'dashboard.html';

document.getElementById('subjectTitle').textContent = subjectName ? decodeURIComponent(subjectName) : 'Subject Overview';

// DB Helpers
const getDB = (key) => JSON.parse(localStorage.getItem(key)) || [];
const saveDB = (key, data) => localStorage.setItem(key, JSON.stringify(data));
const generateId = () => Math.random().toString(36).substr(2, 9);

// DOM Elements
const notesContainer = document.getElementById('notesContainer');
const resourcesContainer = document.getElementById('resourcesContainer');
const todosContainer = document.getElementById('todosContainer');
const pdfsContainer = document.getElementById('pdfsContainer');

// Modal Logic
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

window.closeModal = function() {
    dynamicModal.style.display = 'none';
    dynamicForm.reset();
    currentModalContext = null;
}

dynamicForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if(currentModalContext) currentModalContext();
});

// Loaders
function loadData() {
    loadNotes();
    loadResources();
    loadTodos();
    loadPdfs();
}

// Global delete helper
window.deleteItem = function(dbKey, id) {
    if(!confirm("Are you sure you want to delete this item?")) return;
    saveDB(dbKey, getDB(dbKey).filter(x => x.id !== id));
    loadData();
}

// NOTES
function loadNotes() {
    const notes = getDB('ls_notes').filter(n => n.subjectId === subjectId);
    notesContainer.innerHTML = notes.length === 0 ? '<p style="color:var(--text-muted);font-size:0.875rem;">No notes exist for this subject.</p>' : '';
    
    notes.forEach(note => {
        const div = document.createElement('div');
        div.className = 'list-item';
        div.innerHTML = `
            <div style="flex:1;">${escapeHTML(note.content).replace(/\n/g, '<br>')}</div>
            <button class="delete-btn" onclick="deleteItem('ls_notes', '${note.id}')">Del</button>
        `;
        notesContainer.appendChild(div);
    });
}
document.getElementById('btnNewNote').addEventListener('click', () => {
    openModal('New Note', `
        <div class="form-group">
            <label>Note Content</label>
            <textarea id="nContent" rows="4" required></textarea>
        </div>
    `, () => {
        const content = document.getElementById('nContent').value;
        const notes = getDB('ls_notes');
        notes.push({ id: generateId(), subjectId, content });
        saveDB('ls_notes', notes);
        closeModal();
        loadNotes();
    });
});

// RESOURCES
function loadResources() {
    const res = getDB('ls_resources').filter(r => r.subjectId === subjectId);
    resourcesContainer.innerHTML = res.length === 0 ? '<p style="color:var(--text-muted);font-size:0.875rem;">No linked resources.</p>' : '';
    
    res.forEach(r => {
        const div = document.createElement('div');
        div.className = 'list-item';
        div.innerHTML = `
            <div style="flex:1;">
                <a href="${escapeHTML(r.url)}" target="_blank" style="color:var(--primary-color);font-weight:500;text-decoration:none;">${escapeHTML(r.title)}</a>
            </div>
            <button class="delete-btn" onclick="deleteItem('ls_resources', '${r.id}')">Del</button>
        `;
        resourcesContainer.appendChild(div);
    });
}
document.getElementById('btnNewResource').addEventListener('click', () => {
    openModal('New Resource Link', `
        <div class="form-group"><label>Title</label><input type="text" id="rTitle" required></div>
        <div class="form-group"><label>URL Web Address</label><input type="url" id="rUrl" placeholder="https://" required></div>
    `, () => {
        const title = document.getElementById('rTitle').value;
        const url = document.getElementById('rUrl').value;
        const resources = getDB('ls_resources');
        resources.push({ id: generateId(), subjectId, title, url });
        saveDB('ls_resources', resources);
        closeModal();
        loadResources();
    });
});

// TODOS
window.toggleTodo = (id) => {
    let todos = getDB('ls_todos');
    let t = todos.find(x => x.id === id);
    if(t) t.isCompleted = !t.isCompleted;
    saveDB('ls_todos', todos);
    loadTodos();
}

function loadTodos() {
    let allTodos = getDB('ls_todos');
    const today = new Date().toISOString().split('T')[0];
    let changed = false;
    allTodos.forEach(t => {
        if(!t.isCompleted && t.deadline && t.deadline < today && !t.isMissed) {
             t.isMissed = true; changed = true;
        } else if ((t.isCompleted || !t.deadline || t.deadline >= today) && t.isMissed) {
             t.isMissed = false; changed = true;
        }
    });
    if (changed) saveDB('ls_todos', allTodos);

    const todos = allTodos.filter(t => t.subjectId === subjectId);
    todosContainer.innerHTML = todos.length === 0 ? '<p style="color:var(--text-muted);font-size:0.875rem;">No pending tasks for this class.</p>' : '';
    
    todos.forEach(t => {
        const div = document.createElement('div');
        div.className = 'list-item';
        
        const deadlineTxt = t.deadline ? `<span style="font-size:0.75rem; color: ${t.isMissed ? 'var(--status-missed)' : 'var(--text-muted)'}; display:block; margin-top:0.2rem; margin-left:1.5rem;">📅 Due: ${t.deadline}</span>` : '';

        div.innerHTML = `
            <div style="flex:1; display:flex; flex-direction:column; justify-content:center;">
                <div style="display:flex; gap:0.5rem; align-items:center; ${t.isCompleted?'text-decoration:line-through; opacity:0.7;':''}">
                    <input type="checkbox" ${t.isCompleted?'checked':''} onchange="toggleTodo('${t.id}')">
                    <span>${escapeHTML(t.task)}</span>
                </div>
                ${deadlineTxt}
            </div>
            <button class="delete-btn" onclick="deleteItem('ls_todos', '${t.id}')">Del</button>
        `;
        todosContainer.appendChild(div);
    });
}
document.getElementById('btnNewTodo').addEventListener('click', () => {
    openModal('New Subject To-Do', `
        <div class="form-group"><label>Task Description</label><input type="text" id="tTask" required></div>
        <div class="form-group"><label>Deadline (Optional)</label><input type="date" id="tDate"></div>
    `, () => {
        const task = document.getElementById('tTask').value;
        const deadline = document.getElementById('tDate').value;
        const todos = getDB('ls_todos');
        // We push this to the GLOBAL ls_todos table, mapped by subjectId!
        todos.push({ id: generateId(), subjectId, task, deadline, isCompleted: false, isMissed: false });
        saveDB('ls_todos', todos);
        closeModal();
        loadTodos();
    });
});

// PDFs
function loadPdfs() {
    const pdfs = getDB('ls_pdfs').filter(p => p.subjectId === subjectId);
    pdfsContainer.innerHTML = pdfs.length === 0 ? '<p style="color:var(--text-muted);font-size:0.875rem;">No PDFs uploaded.</p>' : '';
    
    pdfs.forEach(pdf => {
        const div = document.createElement('div');
        div.className = 'list-item';
        div.innerHTML = `
            <div style="flex:1;">
                <a href="#" onclick="viewPdf('${pdf.id}')" style="color:var(--primary-color);font-weight:500;text-decoration:none;">📄 ${escapeHTML(pdf.name)}</a>
            </div>
            <button class="delete-btn" onclick="deleteItem('ls_pdfs', '${pdf.id}')">Del</button>
        `;
        pdfsContainer.appendChild(div);
    });
}

window.viewPdf = function(id) {
    const pdfs = getDB('ls_pdfs');
    const pdf = pdfs.find(p => p.id === id);
    if(pdf && pdf.data) {
        const win = window.open();
        win.document.write('<iframe src="' + pdf.data + '" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>');
    }
}

document.getElementById('btnNewPdf').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf';
    input.onchange = e => {
        const file = e.target.files[0];
        if(!file) return;

        if(file.size > 2 * 1024 * 1024) { // 2MB Limit for safety
            alert("File too large. Please keep PDFs under 2MB due to storage limits.");
            return;
        }

        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const pdfs = getDB('ls_pdfs');
                pdfs.push({ 
                    id: generateId(), 
                    subjectId, 
                    name: file.name, 
                    data: event.target.result 
                });
                saveDB('ls_pdfs', pdfs);
                loadPdfs();
            } catch (err) {
                if(err.name === 'QuotaExceededError') {
                    alert("Storage limit reached! Please delete some items before adding more.");
                } else {
                    alert("Export failed: " + err.message);
                }
            }
        };
        reader.readAsDataURL(file);
    };
    input.click();
});

function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
}

// Initial Data Pull
loadData();
