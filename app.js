// 1. Initialize Dexie Database
const db = new Dexie('ShiftDatabase');
db.version(2).stores({
    shifts: '++id, date, startTime, endTime, hourlyRate, breakTime, totalHours, totalEarnings',
    users: 'id, username, password'
});

// Initialize default admin user if not exists
db.on('ready', async function() {
    const userCount = await db.users.count();
    if (userCount === 0) {
        await db.users.add({ id: 1, username: 'admin', password: '123' });
    }
});

// 2. DOM Elements & State
let currentChart = null;
let currentEditId = null;

// Views
const viewLogin = document.getElementById('view-login');
const viewApp = document.getElementById('view-app');
const viewDashboard = document.getElementById('view-dashboard');
const viewReports = document.getElementById('view-reports');

// Nav
const navDashboard = document.getElementById('navDashboard');
const navReports = document.getElementById('navReports');

// Dashboard Form
const form = document.getElementById('shiftForm');
const inputs = {
    date: document.getElementById('shiftDate'),
    start: document.getElementById('startTime'),
    end: document.getElementById('endTime'),
    rate: document.getElementById('hourlyRate'),
    break: document.getElementById('breakTime')
};
const preview = {
    hours: document.getElementById('previewHours'),
    earnings: document.getElementById('previewEarnings')
};
const summary = {
    hours: document.getElementById('summaryHours'),
    earnings: document.getElementById('summaryEarnings'),
    shifts: document.getElementById('summaryShifts')
};

const dashboardMonthInput = document.getElementById('dashboardMonth');
const shiftTableBody = document.getElementById('shiftTableBody');
const emptyState = document.getElementById('emptyState');

// 3. Authentication & Routing
const loginForm = document.getElementById('loginForm');
const logoutBtn = document.getElementById('logoutBtn');

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = document.getElementById('loginUsername').value;
    const p = document.getElementById('loginPassword').value;
    
    const user = await db.users.get(1);
    if (user && user.username === u && user.password === p) {
        sessionStorage.setItem('isLoggedIn', 'true');
        document.getElementById('loginUsername').value = '';
        document.getElementById('loginPassword').value = '';
        window.location.hash = '#dashboard';
        handleRoute();
    } else {
        Swal.fire({
            icon: 'error',
            title: 'Login Failed',
            text: 'Invalid username or password',
            customClass: { popup: htmlElement.classList.contains('dark') ? 'dark-swal' : '' }
        });
    }
});

logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem('isLoggedIn');
    window.location.hash = '';
    handleRoute();
});

function handleRoute() {
    const isLoggedIn = sessionStorage.getItem('isLoggedIn') === 'true';
    const hash = window.location.hash || '#login';

    if (!isLoggedIn) {
        // Force login view
        viewLogin.classList.remove('hidden');
        viewApp.classList.add('hidden');
        return;
    }

    // Authenticated
    viewLogin.classList.add('hidden');
    viewApp.classList.remove('hidden');

    if (hash === '#reports') {
        viewDashboard.classList.add('hidden');
        viewReports.classList.remove('hidden');
        navReports.classList.add('bg-gray-100', 'dark:bg-gray-800', 'text-indigo-600', 'dark:text-indigo-400');
        navDashboard.classList.remove('bg-indigo-50', 'dark:bg-indigo-900/30', 'text-indigo-600', 'dark:text-indigo-400');
        loadReportView();
    } else {
        // Default to dashboard
        window.location.hash = '#dashboard';
        viewReports.classList.add('hidden');
        viewDashboard.classList.remove('hidden');
        navDashboard.classList.add('bg-indigo-50', 'dark:bg-indigo-900/30', 'text-indigo-600', 'dark:text-indigo-400');
        navReports.classList.remove('bg-gray-100', 'dark:bg-gray-800', 'text-indigo-600', 'dark:text-indigo-400');
        loadDashboard();
    }
}

window.addEventListener('hashchange', handleRoute);

// 4. Theme Management
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const htmlElement = document.documentElement;

function initTheme() {
    if (localStorage.getItem('theme') === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        htmlElement.classList.add('dark');
        themeIcon.classList.replace('fa-moon', 'fa-sun');
    } else {
        htmlElement.classList.remove('dark');
        themeIcon.classList.replace('fa-sun', 'fa-moon');
    }
}

themeToggle.addEventListener('click', () => {
    htmlElement.classList.toggle('dark');
    if (htmlElement.classList.contains('dark')) {
        localStorage.setItem('theme', 'dark');
        themeIcon.classList.replace('fa-moon', 'fa-sun');
    } else {
        localStorage.setItem('theme', 'light');
        themeIcon.classList.replace('fa-sun', 'fa-moon');
    }
    updateChartTheme();
});

// 5. Settings / Profile
const settingsModal = document.getElementById('settingsModal');
const settingsForm = document.getElementById('settingsForm');

window.openSettingsModal = async () => {
    const user = await db.users.get(1);
    document.getElementById('settingUsername').value = user.username;
    document.getElementById('settingPassword').value = user.password;
    settingsModal.classList.remove('hidden');
};

window.closeSettingsModal = () => {
    settingsModal.classList.add('hidden');
};

settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = document.getElementById('settingUsername').value;
    const p = document.getElementById('settingPassword').value;
    
    await db.users.update(1, { username: u, password: p });
    closeSettingsModal();
    Swal.fire({
        icon: 'success',
        title: 'Profile Updated',
        text: 'Your credentials have been updated successfully.',
        timer: 1500,
        showConfirmButton: false,
        customClass: { popup: htmlElement.classList.contains('dark') ? 'dark-swal' : '' }
    });
});

// 6. Core Logic
function calculateShift(start, end, rate, breakMins) {
    if (!start || !end || !rate) return { hours: 0, earnings: 0 };
    const startDate = new Date(`2000-01-01T${start}`);
    let endDate = new Date(`2000-01-01T${end}`);
    if (endDate < startDate) endDate.setDate(endDate.getDate() + 1);

    let diffMs = endDate - startDate;
    let diffMins = Math.max(0, (diffMs / 1000 / 60) - (breakMins || 0));
    let totalHours = diffMins / 60;
    let totalEarnings = totalHours * rate;

    return { hours: totalHours.toFixed(2), earnings: totalEarnings.toFixed(2) };
}

function updatePreview() {
    const res = calculateShift(
        inputs.start.value, inputs.end.value, parseFloat(inputs.rate.value) || 0, parseInt(inputs.break.value) || 0
    );
    preview.hours.innerText = `${res.hours}h`;
    preview.earnings.innerText = `$${res.earnings}`;
    if (res.hours > 0) {
        preview.hours.classList.add('text-indigo-600', 'dark:text-indigo-400');
    } else {
        preview.hours.classList.remove('text-indigo-600', 'dark:text-indigo-400');
    }
}
Object.values(inputs).forEach(input => input.addEventListener('input', updatePreview));

// 7. Save / Edit Shift
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = calculateShift(inputs.start.value, inputs.end.value, parseFloat(inputs.rate.value), parseInt(inputs.break.value) || 0);

    if (res.hours <= 0) {
        Swal.fire('Error', 'Invalid Time setup.', 'error');
        return;
    }

    const shiftData = {
        date: inputs.date.value,
        startTime: inputs.start.value,
        endTime: inputs.end.value,
        hourlyRate: parseFloat(inputs.rate.value),
        breakTime: parseInt(inputs.break.value) || 0,
        totalHours: parseFloat(res.hours),
        totalEarnings: parseFloat(res.earnings)
    };

    try {
        if (currentEditId) {
            await db.shifts.update(currentEditId, shiftData);
            Swal.fire({ icon: 'success', title: 'Updated!', timer: 1500, showConfirmButton: false });
            cancelEdit();
        } else {
            await db.shifts.add(shiftData);
            Swal.fire({ icon: 'success', title: 'Saved!', timer: 1500, showConfirmButton: false });
            inputs.start.value = ''; inputs.end.value = '';
        }
        updatePreview();
        loadDashboard();
    } catch (err) {
        Swal.fire('Error', 'Failed to save.', 'error');
    }
});

// Edit Mode
window.editShift = async (id) => {
    const shift = await db.shifts.get(id);
    if(shift) {
        currentEditId = id;
        inputs.date.value = shift.date;
        inputs.start.value = shift.startTime;
        inputs.end.value = shift.endTime;
        inputs.rate.value = shift.hourlyRate;
        inputs.break.value = shift.breakTime;
        
        document.getElementById('formTitle').innerHTML = '<div class="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 flex items-center justify-center"><i class="fa-solid fa-pen text-sm"></i></div><span>Edit Shift</span>';
        document.getElementById('submitBtn').innerHTML = '<i class="fa-solid fa-check"></i> <span>Update Shift</span>';
        document.getElementById('submitBtn').classList.replace('from-indigo-600', 'from-amber-500');
        document.getElementById('submitBtn').classList.replace('to-purple-600', 'to-orange-500');
        document.getElementById('cancelEditBtn').classList.remove('hidden');
        
        updatePreview();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
};

function cancelEdit() {
    currentEditId = null;
    document.getElementById('formTitle').innerHTML = '<div class="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center"><i class="fa-solid fa-plus text-sm"></i></div><span>Add New Shift</span>';
    document.getElementById('submitBtn').innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> <span>Save Shift Entry</span>';
    document.getElementById('submitBtn').classList.replace('from-amber-500', 'from-indigo-600');
    document.getElementById('submitBtn').classList.replace('to-orange-500', 'to-purple-600');
    document.getElementById('cancelEditBtn').classList.add('hidden');
    inputs.start.value = ''; inputs.end.value = '';
    updatePreview();
}
document.getElementById('cancelEditBtn').addEventListener('click', (e) => { e.preventDefault(); cancelEdit(); });

window.deleteShift = async (id) => {
    const isDark = htmlElement.classList.contains('dark');
    const result = await Swal.fire({
        title: 'Delete Shift?', icon: 'warning', showCancelButton: true, confirmButtonColor: '#ef4444', confirmButtonText: 'Yes, delete!',
        customClass: { popup: isDark ? 'dark-swal' : '' }
    });
    if (result.isConfirmed) {
        await db.shifts.delete(id);
        Swal.fire({ icon: 'success', title: 'Deleted', timer: 1500, showConfirmButton: false, customClass: { popup: isDark ? 'dark-swal' : '' }});
        loadDashboard();
        loadReportView(); // Refresh report table if it's active
    }
}

// 8. Load Dashboard
async function loadDashboard() {
    const selectedMonth = dashboardMonthInput.value;
    const allShifts = await db.shifts.orderBy('date').reverse().toArray();
    const filteredShifts = allShifts.filter(s => s.date.startsWith(selectedMonth));
    
    const totalH = filteredShifts.reduce((sum, s) => sum + s.totalHours, 0);
    const totalE = filteredShifts.reduce((sum, s) => sum + s.totalEarnings, 0);
    
    summary.hours.innerText = totalH.toFixed(2);
    summary.earnings.innerText = `$${totalE.toFixed(2)}`;
    summary.shifts.innerText = filteredShifts.length;
    
    shiftTableBody.innerHTML = '';
    if (filteredShifts.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        filteredShifts.forEach((s) => {
            const tr = document.createElement('tr');
            tr.className = `hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group`;
            tr.innerHTML = `
                <td class="p-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-gray-200">${s.date}</td>
                <td class="p-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-300 font-medium">${formatTime(s.startTime)} - ${formatTime(s.endTime)}</td>
                <td class="p-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-300"><span class="bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 px-2.5 py-1 rounded-md text-xs font-bold">${s.breakTime}m</span></td>
                <td class="p-4 whitespace-nowrap text-sm font-bold text-indigo-600 dark:text-indigo-400">${s.totalHours.toFixed(2)}h</td>
                <td class="p-4 whitespace-nowrap text-sm font-black text-emerald-600 dark:text-emerald-400">$${s.totalEarnings.toFixed(2)}</td>
                <td class="p-4 whitespace-nowrap text-sm text-center">
                    <button onclick="editShift(${s.id})" class="text-gray-400 hover:text-amber-500 transition-all p-2 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/30 opacity-0 group-hover:opacity-100">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button onclick="deleteShift(${s.id})" class="text-gray-400 hover:text-red-500 transition-all p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 opacity-0 group-hover:opacity-100">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            `;
            shiftTableBody.appendChild(tr);
        });
    }
    updateChart(filteredShifts);
}

function formatTime(time24) {
    const [h, m] = time24.split(':');
    let hours = parseInt(h);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    return `${hours % 12 || 12}:${m} ${ampm}`;
}

// 9. Chart
function updateChart(shifts) {
    const ctx = document.getElementById('earningsChart').getContext('2d');
    const dailyEarnings = {};
    [...shifts].reverse().forEach(s => dailyEarnings[s.date] = (dailyEarnings[s.date] || 0) + s.totalEarnings);
    
    const labels = Object.keys(dailyEarnings).map(d => `${d.split('-')[1]}/${d.split('-')[2]}`);
    const data = Object.values(dailyEarnings);
    
    if (currentChart) currentChart.destroy();
    
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(124, 58, 237, 0.5)'); gradient.addColorStop(1, 'rgba(124, 58, 237, 0.0)');
    
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Earnings', data: data, borderColor: '#7c3aed', backgroundColor: gradient,
                borderWidth: 3, pointBackgroundColor: '#10b981', pointBorderColor: '#fff',
                fill: true, tension: 0.4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                x: { grid: { display: false } }
            }
        }
    });
    updateChartTheme();
}

function updateChartTheme() {
    if(!currentChart) return;
    const isDark = htmlElement.classList.contains('dark');
    currentChart.options.scales.x.ticks.color = isDark ? '#9ca3af' : '#4b5563';
    currentChart.options.scales.y.ticks.color = isDark ? '#9ca3af' : '#4b5563';
    currentChart.options.scales.y.grid.color = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    currentChart.update();
}

// 10. Reports View
let currentReportData = [];

async function loadReportView() {
    const start = document.getElementById('reportStartDate').value;
    const end = document.getElementById('reportEndDate').value;
    
    let shifts = await db.shifts.orderBy('date').reverse().toArray();
    
    if(start && end) {
        shifts = shifts.filter(s => s.date >= start && s.date <= end);
        document.getElementById('reportDateRange').innerText = `From ${start} to ${end}`;
    } else {
        document.getElementById('reportDateRange').innerText = `Showing all records`;
    }
    
    currentReportData = shifts;
    
    const totalH = shifts.reduce((sum, s) => sum + s.totalHours, 0);
    const totalE = shifts.reduce((sum, s) => sum + s.totalEarnings, 0);
    const avgR = shifts.length ? (shifts.reduce((sum, s) => sum + s.hourlyRate, 0) / shifts.length) : 0;
    
    document.getElementById('reportTotalShifts').innerText = shifts.length;
    document.getElementById('reportTotalHours').innerText = `${totalH.toFixed(2)}h`;
    document.getElementById('reportTotalEarnings').innerText = `$${totalE.toFixed(2)}`;
    document.getElementById('reportAvgRate').innerText = `$${avgR.toFixed(2)}`;
    
    const tbody = document.getElementById('reportTableBody');
    tbody.innerHTML = '';
    shifts.forEach(s => {
        const tr = document.createElement('tr');
        tr.className = `hover:bg-gray-50 dark:hover:bg-gray-700/50`;
        tr.innerHTML = `
            <td class="p-4 text-sm">${s.date}</td>
            <td class="p-4 text-sm">${formatTime(s.startTime)}</td>
            <td class="p-4 text-sm">${formatTime(s.endTime)}</td>
            <td class="p-4 text-sm">${s.breakTime}m</td>
            <td class="p-4 text-sm">$${s.hourlyRate.toFixed(2)}</td>
            <td class="p-4 text-sm font-bold text-indigo-600 dark:text-indigo-400">${s.totalHours.toFixed(2)}h</td>
            <td class="p-4 text-sm font-bold text-emerald-600 dark:text-emerald-400">$${s.totalEarnings.toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    });
}

document.getElementById('generateReportBtn').addEventListener('click', loadReportView);

// 11. Export Functions
window.exportToExcel = () => {
    if(!currentReportData.length) return Swal.fire('Info', 'No data to export', 'info');
    
    const totalEarnings = currentReportData.reduce((sum, s) => sum + s.totalEarnings, 0);

    const ws_data = [
        ["Date", "Start Time", "End Time", "Break (Mins)", "Rate ($/h)", "Net Hours", "Total Earnings ($)"],
        ...currentReportData.map(s => [s.date, s.startTime, s.endTime, s.breakTime, s.hourlyRate, s.totalHours, s.totalEarnings]),
        [], // empty row
        ["", "", "", "", "", "TOTAL EARNINGS:", `$${totalEarnings.toFixed(2)}`]
    ];
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Shifts");
    XLSX.writeFile(wb, "ShiftSync_Report.xlsx");
};

window.exportToPDF = () => {
    if(!currentReportData.length) return Swal.fire('Info', 'No data to export', 'info');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    const totalEarnings = currentReportData.reduce((sum, s) => sum + s.totalEarnings, 0);
    const dateRange = document.getElementById('reportDateRange').innerText;
    
    doc.setFontSize(18);
    doc.setTextColor(79, 70, 229);
    doc.text('ShiftSync Report', 14, 22);
    
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(dateRange, 14, 30);
    
    // Highlighted Total Earnings Box
    doc.setFillColor(240, 253, 244); // bg-green-50
    doc.setDrawColor(16, 185, 129); // border emerald-500
    doc.setLineWidth(0.5);
    doc.roundedRect(14, 35, 182, 16, 3, 3, 'FD'); 
    
    doc.setFontSize(13);
    doc.setTextColor(6, 78, 59); // text-green-900
    doc.text(`Total Period Earnings: $${totalEarnings.toFixed(2)}`, 20, 45);
    
    const tableData = currentReportData.map(s => [
        s.date, formatTime(s.startTime), formatTime(s.endTime), `${s.breakTime}m`, `$${s.hourlyRate}`, `${s.totalHours}h`, `$${s.totalEarnings}`
    ]);
    
    doc.autoTable({
        startY: 58,
        head: [['Date', 'Start', 'End', 'Break', 'Rate', 'Hours', 'Earnings']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [79, 70, 229] }
    });
    
    doc.save('ShiftSync_Report.pdf');
};

window.exportToJPEG = () => {
    const el = document.getElementById('reportPrintArea');
    html2canvas(el, {
        backgroundColor: htmlElement.classList.contains('dark') ? '#1f2937' : '#ffffff',
        scale: 2
    }).then(canvas => {
        const link = document.createElement('a');
        link.download = 'ShiftSync_Report.jpeg';
        link.href = canvas.toDataURL('image/jpeg', 0.9);
        link.click();
    });
};

// 12. Initialization
function setInitialDates() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    dashboardMonthInput.value = `${yyyy}-${mm}`;
    inputs.date.value = today.toISOString().split('T')[0];
}

dashboardMonthInput.addEventListener('change', loadDashboard);

document.addEventListener('DOMContentLoaded', async () => {
    initTheme();
    setInitialDates();
    // Wait for Dexie to be ready
    await db.open(); 
    handleRoute();
});
