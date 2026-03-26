document.addEventListener('DOMContentLoaded', () => {
    // If already logged in, redirect
    if (localStorage.getItem('currentUser')) {
        window.location.href = 'dashboard.html';
    }
});

const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const registerBtn = document.getElementById('registerBtn');

function mockAuth(email) {
    const user = {
        uid: btoa(email), // Mock unique ID
        email: email,
        name: email.split('@')[0]
    };
    localStorage.setItem('currentUser', JSON.stringify(user));
    window.location.href = 'dashboard.html';
}

loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = emailInput.value;
    const password = passwordInput.value;
    
    if (password.length < 6) {
        alert("Password must be at least 6 characters.");
        return;
    }
    
    mockAuth(email);
});

registerBtn.addEventListener('click', () => {
    const email = emailInput.value;
    const password = passwordInput.value;
    
    if (!email || password.length < 6) {
        alert("Please enter a valid email and password (min 6 chars) to register.");
        return;
    }
    
    // In a real app we'd save the account. Here we just log them in locally.
    mockAuth(email);
});
