document.addEventListener('DOMContentLoaded', function() {
    const loginSection = document.getElementById('login-section');
    const dashboard = document.getElementById('dashboard');
    const loginForm = document.getElementById('login-form');
    const checkInBtn = document.getElementById('check-in-btn');
    const viewRecordsBtn = document.getElementById('view-records-btn');
    const recordsList = document.getElementById('records-list');
    const userNameSpan = document.getElementById('user-name');
    const loginMessage = document.getElementById('login-message');
    const checkInMessage = document.getElementById('check-in-message');

    let currentUser = null;
    let isCheckedIn = false;
    let currentCheckInRecord = null;

    // Load users and attendance from localStorage
    let users = JSON.parse(localStorage.getItem('users')) || [];
    let attendance = JSON.parse(localStorage.getItem('attendance')) || [];

    // Check if user is logged in
    const loggedInUser = localStorage.getItem('currentUser');
    if (loggedInUser) {
        currentUser = loggedInUser;
        showDashboard();
        checkDailyReminder();
    }

    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        // Login: check user exists, password matches, and is verified
        let user = users.find(u => u.username === username);
        if (!user) {
            loginMessage.textContent = 'User not found. Please sign up.';
            return;
        }
        if (user.password !== password) {
            loginMessage.textContent = 'Invalid password';
            return;
        }
        if (user.verified === false || user.verified === undefined) {
            loginMessage.textContent = 'Your account is pending admin verification.';
            return;
        }

        currentUser = username;
        localStorage.setItem('currentUser', currentUser);
        showDashboard();
        checkDailyReminder();
    });

    checkInBtn.addEventListener('click', function() {
        if (isCheckedIn) {
            // Check out
            checkOut();
        } else {
            // Check in
            checkIn();
        }
    });

    viewRecordsBtn.addEventListener('click', function() {
        displayRecords();
    });

    // Forgot password link click handler
    const forgotPasswordLink = document.getElementById('forgot-password-link');
    forgotPasswordLink.addEventListener('click', function(e) {
        e.preventDefault();
        const username = prompt('Please enter your username for password reset:');
        if (!username) {
            alert('Username is required for password reset.');
            return;
        }
        let users = JSON.parse(localStorage.getItem('users')) || [];
        let user = users.find(u => u.username === username);
        if (!user) {
            alert('User not found.');
            return;
        }
        // For simplicity, allow user to reset password directly here
        const newPassword = prompt('Enter your new password:');
        if (!newPassword) {
            alert('Password reset cancelled.');
            return;
        }
        user.password = newPassword;
        localStorage.setItem('users', JSON.stringify(users));
        alert('Password has been reset successfully. You can now login with your new password.');
    });

    function showDashboard() {
        loginSection.style.display = 'none';
        dashboard.style.display = 'block';
        userNameSpan.textContent = currentUser;

        // Check if already checked in today
        const today = new Date().toDateString();
        const lastRecord = attendance.filter(r => r.username === currentUser && new Date(r.timestamp).toDateString() === today).pop();
        if (lastRecord && !lastRecord.checkOutTime) {
            isCheckedIn = true;
            currentCheckInRecord = lastRecord;
            checkInBtn.textContent = 'Check Out';
            checkInMessage.textContent = `Checked in at ${new Date(lastRecord.timestamp).toLocaleString()}`;
        } else {
            checkInBtn.textContent = 'Check In';
        }

        // Add admin link if user is admin
        if (currentUser === 'admin') {
            const adminLink = document.createElement('a');
            adminLink.href = 'admin.html';
            adminLink.textContent = 'Admin Panel';
            adminLink.style.cssText = 'color: #2c5aa0; font-weight: 600; margin-left: 1rem;';
            dashboard.insertBefore(adminLink, document.getElementById('logout-btn'));
        }

        // Add logout button event
        const logoutBtn = document.getElementById('logout-btn');
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('currentUser');
            currentUser = null;
            dashboard.style.display = 'none';
            loginSection.style.display = 'block';
            loginMessage.textContent = '';
            checkInMessage.textContent = '';
            recordsList.innerHTML = '';
        });

        // Add search input for records
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = 'Search records by date (YYYY-MM-DD)';
        searchInput.id = 'search-records';
        searchInput.style.cssText = 'width: 100%; padding: 0.5rem; margin-top: 1rem; border: 2px solid #b3d9ff; border-radius: 8px;';
        dashboard.insertBefore(searchInput, recordsList);
        searchInput.addEventListener('input', displayRecords);

        // Add summary button
        const summaryBtn = document.createElement('button');
        summaryBtn.textContent = 'View Summary';
        summaryBtn.id = 'summary-btn';
        summaryBtn.style.cssText = 'margin-top: 1rem; margin-left: 1rem;';
        dashboard.insertBefore(summaryBtn, viewRecordsBtn);
        summaryBtn.addEventListener('click', displaySummary);
    }

    function checkIn() {
        const now = new Date();
        const timestamp = now.toISOString();

        // Get location
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(function(position) {
                const location = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                };
                recordCheckIn(timestamp, location);
            }, function() {
                recordCheckIn(timestamp, null);
            });
        } else {
            recordCheckIn(timestamp, null);
        }
    }

    function recordCheckIn(timestamp, location) {
        const record = {
            username: currentUser,
            timestamp,
            location,
            checkOutTime: null
        };
        attendance.push(record);
        localStorage.setItem('attendance', JSON.stringify(attendance));
        isCheckedIn = true;
        currentCheckInRecord = record;
        checkInBtn.textContent = 'Check Out';
        checkInMessage.textContent = 'Checked in at ' + new Date(timestamp).toLocaleString();
        showNotification('Check-in successful!', 'success');
    }

    function checkOut() {
        const now = new Date();
        const checkOutTime = now.toISOString();
        currentCheckInRecord.checkOutTime = checkOutTime;
        localStorage.setItem('attendance', JSON.stringify(attendance));
        isCheckedIn = false;
        checkInBtn.textContent = 'Check In';
        const duration = (new Date(checkOutTime) - new Date(currentCheckInRecord.timestamp)) / 1000 / 60 / 60;
        checkInMessage.textContent = `Checked out at ${new Date(checkOutTime).toLocaleString()}. Duration: ${duration.toFixed(2)} hours.`;
        showNotification('Check-out successful!', 'success');
        currentCheckInRecord = null;
    }

    function displayRecords() {
        const searchTerm = document.getElementById('search-records') ? document.getElementById('search-records').value : '';
        recordsList.innerHTML = '';
        let userRecords = attendance.filter(r => r.username === currentUser);
        if (searchTerm) {
            userRecords = userRecords.filter(r => new Date(r.timestamp).toISOString().split('T')[0].includes(searchTerm));
        }
        if (userRecords.length === 0) {
            recordsList.innerHTML = '<p style="text-align: center; color: #1e3a5f;">No records found.</p>';
            return;
        }
        userRecords.forEach(record => {
            const item = document.createElement('div');
            item.className = 'record-item';
            const checkInTime = new Date(record.timestamp).toLocaleString();
            const checkOutTime = record.checkOutTime ? new Date(record.checkOutTime).toLocaleString() : 'Not checked out';
            const duration = record.checkOutTime ? ((new Date(record.checkOutTime) - new Date(record.timestamp)) / 1000 / 60 / 60).toFixed(2) + ' hours' : 'Ongoing';
            item.innerHTML = `
                <div style="flex-grow: 1;">
                    <strong>Check-in: ${checkInTime}</strong><br>
                    Check-out: ${checkOutTime}<br>
                    Duration: ${duration}<br>
                    Location: ${record.location ? `Lat: ${record.location.latitude.toFixed(4)}, Lon: ${record.location.longitude.toFixed(4)}` : 'Not available'}
                </div>
            `;
            recordsList.appendChild(item);
        });
    }

    function displaySummary() {
        const userRecords = attendance.filter(r => r.username === currentUser && r.checkOutTime);
        const totalDays = new Set(userRecords.map(r => new Date(r.timestamp).toDateString())).size;
        const totalHours = userRecords.reduce((sum, r) => sum + (new Date(r.checkOutTime) - new Date(r.timestamp)) / 1000 / 60 / 60, 0);
        recordsList.innerHTML = `
            <div style="text-align: center; padding: 2rem;">
                <h3>Attendance Summary</h3>
                <p><strong>Total Days Attended:</strong> ${totalDays}</p>
                <p><strong>Total Hours:</strong> ${totalHours.toFixed(2)}</p>
                <p><strong>Average Hours per Day:</strong> ${totalDays > 0 ? (totalHours / totalDays).toFixed(2) : 0}</p>
            </div>
        `;
    }

    function checkDailyReminder() {
        const today = new Date().toDateString();
        const hasCheckedInToday = attendance.some(r => r.username === currentUser && new Date(r.timestamp).toDateString() === today);
        if (!hasCheckedInToday) {
            setTimeout(() => {
                if (confirm('Reminder: Have you checked in today?')) {
                    checkIn();
                }
            }, 2000); // 2 seconds after login
        }
    }

    function showNotification(message, type) {
        // Simple notification using alert for now
        alert(message);
        // Could be enhanced with custom toast notifications
    }
});
