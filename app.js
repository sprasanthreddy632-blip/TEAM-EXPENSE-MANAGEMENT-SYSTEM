const defaultExpenses = [
  { title: 'Client Lunch', amount: 1200, category: 'Food', date: '2026-06-15', description: 'Team lunch with client meeting' },
  { title: 'Uber to office', amount: 850, category: 'Travel', date: '2026-06-18', description: 'Morning commute reimbursement' },
  { title: 'Printer Ink', amount: 2200, category: 'Office', date: '2026-06-09', description: 'New ink cartridges for reports' },
  { title: 'Internet bill', amount: 1500, category: 'Utilities', date: '2026-06-22', description: 'Office internet and utilities' }
];

const storageKey = 'emsExpenses';
const profileKey = 'emsProfile';
const teamKey = 'emsTeamMembers';
const budgetTarget = 25000;

function getExpenses() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    localStorage.setItem(storageKey, JSON.stringify(defaultExpenses));
    return [...defaultExpenses];
  }
  try {
    return JSON.parse(raw) || [];
  } catch (error) {
    return [];
  }
}

function saveExpenses(expenses) {
  localStorage.setItem(storageKey, JSON.stringify(expenses));
}

function formatCurrency(value) {
  return `₹${value.toLocaleString('en-IN')}`;
}

function calculateStats(expenses) {
  const total = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const monthly = expenses.filter(item => item.date.startsWith(new Date().toISOString().slice(0, 7))).reduce((sum, item) => sum + Number(item.amount), 0);
  const weekly = expenses.reduce((sum, item) => {
    const expenseDate = new Date(item.date);
    const today = new Date();
    const diffDays = (today - expenseDate) / (1000 * 60 * 60 * 24);
    return diffDays <= 7 ? sum + Number(item.amount) : sum;
  }, 0);
  return { total, monthly, weekly };
}

function loadDashboard() {
  const expenses = getExpenses();
  const stats = calculateStats(expenses);
  document.getElementById('totalExpense').textContent = formatCurrency(stats.total);
  document.getElementById('monthlyExpense').textContent = formatCurrency(stats.monthly);
  document.getElementById('reportTotal').textContent = formatCurrency(stats.total);
  document.getElementById('reportMonthly').textContent = formatCurrency(stats.monthly);
  document.getElementById('reportWeekly').textContent = formatCurrency(stats.weekly);
  document.getElementById('budgetRemaining').textContent = formatCurrency(Math.max(0, budgetTarget - stats.total));
  populateRecent(expenses);
}

function getPeriodExpenses(expenses, period) {
  const today = new Date();
  if (period === 'weekly') {
    const start = new Date(today);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    return expenses.filter(item => {
      const date = new Date(item.date);
      return !Number.isNaN(date.getTime()) && date >= start && date <= today;
    });
  }
  if (period === 'monthly') {
    const monthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    return expenses.filter(item => item.date.startsWith(monthKey));
  }
  return expenses;
}

function getReportSummary(expenses, period) {
  const periodExpenses = getPeriodExpenses(expenses, period);
  const total = periodExpenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const categories = ['Food', 'Travel', 'Office', 'Utilities', 'Others'];
  const categoryTotals = categories.map(category => ({
    category,
    total: periodExpenses.filter(item => item.category === category).reduce((sum, item) => sum + Number(item.amount), 0)
  }));

  const breakdown = [];
  if (period === 'weekly') {
    const today = new Date();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const day = new Date(today);
      day.setHours(0, 0, 0, 0);
      day.setDate(today.getDate() - offset);
      const label = day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
      const dayTotal = periodExpenses.filter(item => {
        const date = new Date(item.date);
        return date.getFullYear() === day.getFullYear() && date.getMonth() === day.getMonth() && date.getDate() === day.getDate();
      }).reduce((sum, item) => sum + Number(item.amount), 0);
      breakdown.push({ label, total: dayTotal });
    }
  }

  return {
    total,
    categoryTotals,
    breakdown,
    averageDaily: period === 'weekly' ? total / 7 : total / new Date().getDate()
  };
}

function renderReportDetails() {
  const filter = document.getElementById('reportFilter')?.value || 'monthly';
  const reportDetailTitle = document.getElementById('reportDetailTitle');
  const reportDetailText = document.getElementById('reportDetailText');
  const expenses = getExpenses();
  const summary = getReportSummary(expenses, filter);

  const periodLabel = filter === 'weekly' ? 'last 7 days' : 'this month';
  const averageLabel = filter === 'weekly' ? 'daily average' : 'average per day this month';

  reportDetailTitle.textContent = filter === 'weekly' ? 'Weekly Expense Insight' : 'Monthly Expense Insight';
  reportDetailText.innerHTML = `Total for ${periodLabel}: <strong>${formatCurrency(summary.total)}</strong><br>
    ${averageLabel}: <strong>${formatCurrency(Math.round(summary.averageDaily))}</strong><br>
    ${summary.categoryTotals.map(item => `${item.category}: <strong>${formatCurrency(item.total)}</strong>`).join(' · ')}`;

  if (filter === 'weekly' && summary.breakdown.length) {
    const breakdownText = summary.breakdown.map(item => `${item.label}: ${formatCurrency(item.total)}`).join(' · ');
    reportDetailText.innerHTML += `<br>Daily breakdown: ${breakdownText}`;
  }
}

function downloadReportFile(period) {
  const expenses = getExpenses();
  const summary = getReportSummary(expenses, period);
  const lines = [
    `Expense report (${period})`,
    `Total: ${formatCurrency(summary.total)}`,
    `Average per day: ${formatCurrency(Math.round(summary.averageDaily))}`,
    '',
    'Category totals:'
  ];
  summary.categoryTotals.forEach(item => {
    lines.push(`${item.category}: ${formatCurrency(item.total)}`);
  });
  if (period === 'weekly') {
    lines.push('', 'Daily breakdown:');
    summary.breakdown.forEach(item => {
      lines.push(`${item.label}: ${formatCurrency(item.total)}`);
    });
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `expense-report-${period}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function populateRecent(expenses) {
  const recent = expenses.slice(-4).reverse();
  const container = document.getElementById('recentExpenses');
  if (!container) return;
  container.innerHTML = recent.map(item => `
    <tr>
      <td>${item.date}</td>
      <td>${item.category}</td>
      <td>${formatCurrency(Number(item.amount))}</td>
      <td><span class="status-badge">${item.category}</span></td>
    </tr>
  `).join('');
}

function updateExpenseTable() {
  const expenses = getExpenses();
  const table = document.getElementById('expenseTable');
  const searchQuery = document.getElementById('searchExpense')?.value.toLowerCase() || '';
  const categoryFilter = document.getElementById('filterCategory')?.value || 'All';
  if (!table) return;
  const filtered = expenses.filter(item => {
    const matchesSearch = [item.title, item.category, item.description].some(text => text.toLowerCase().includes(searchQuery));
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });
  table.innerHTML = filtered.map((item, index) => `
    <tr>
      <td>${item.date}</td>
      <td><span class="status-badge">${item.category}</span></td>
      <td>${item.title}</td>
      <td>${formatCurrency(Number(item.amount))}</td>
      <td>
        <button class="button button-secondary" onclick="editExpense(${index})">Edit</button>
        <button class="button button-secondary" onclick="deleteExpense(${index})">Delete</button>
      </td>
    </tr>
  `).join('');
}

function editExpense(index) {
  const expenses = getExpenses();
  const item = expenses[index];
  if (!item) return;
  const title = prompt('Update expense title', item.title);
  if (title === null) return;
  const amount = prompt('Update amount', item.amount);
  if (amount === null || Number(amount) <= 0) return;
  const category = prompt('Update category (Food, Travel, Office, Utilities, Others)', item.category);
  if (category === null) return;
  const date = prompt('Update date', item.date);
  if (date === null) return;
  const description = prompt('Update description', item.description);
  expenses[index] = { title, amount: Number(amount), category, date, description };
  saveExpenses(expenses);
  refreshPageData();
}

function deleteExpense(index) {
  const expenses = getExpenses();
  if (!confirm('Delete this expense permanently?')) return;
  expenses.splice(index, 1);
  saveExpenses(expenses);
  refreshPageData();
}

function populateExpenseForm() {
  const form = document.getElementById('expenseForm');
  if (!form) return;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = document.getElementById('expenseTitle').value.trim();
    const amount = Number(document.getElementById('expenseAmount').value);
    const category = document.getElementById('expenseCategory').value;
    const date = document.getElementById('expenseDate').value;
    const description = document.getElementById('expenseDesc').value.trim();
    const message = document.getElementById('formMessage');
    if (!title || amount <= 0 || !category || !date) {
      message.textContent = 'Please complete all required fields.';
      message.style.color = 'var(--danger)';
      return;
    }
    const expenses = getExpenses();
    expenses.push({ title, amount, category, date, description });
    saveExpenses(expenses);
    message.textContent = 'Expense added successfully!';
    message.style.color = 'var(--success)';
    form.reset();
    refreshPageData();
  });
}

function setupCharts() {
  const pieCtx = document.getElementById('pieChart')?.getContext('2d');
  const barCtx = document.getElementById('barChart')?.getContext('2d');
  const expenseCtx = document.getElementById('expenseChart')?.getContext('2d');
  if (!pieCtx || !barCtx || !expenseCtx) return;

  const categoryLabels = ['Food', 'Travel', 'Office', 'Utilities', 'Others'];
  const categoryColors = ['#2563eb', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6'];

  window.pieChart = new Chart(pieCtx, {
    type: 'doughnut',
    data: {
      labels: categoryLabels,
      datasets: [{ data: [40, 30, 20, 5, 5], backgroundColor: categoryColors, borderWidth: 0 }]
    },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });

  window.barChart = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels: ['January', 'February', 'March', 'April', 'May', 'June'],
      datasets: [{ label: 'Expenses', data: [6000, 7200, 5400, 8600, 9000, 7600], backgroundColor: '#2563eb' }]
    },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  });

  window.expenseChart = new Chart(expenseCtx, {
    type: 'line',
    data: {
      labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
      datasets: [{ label: 'Expense Trend', data: [4200, 5600, 4800, 7200, 8100, 9300], borderColor: '#0ea5e9', backgroundColor: 'rgba(14,165,233,0.18)', tension: 0.35, fill: true, pointRadius: 4 }]
    },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  });
}

function updateCharts() {
  const expenses = getExpenses();
  const categoryData = ['Food', 'Travel', 'Office', 'Utilities', 'Others'].map(category => expenses.filter(item => item.category === category).reduce((sum, item) => sum + Number(item.amount), 0));
  if (window.pieChart) {
    window.pieChart.data.datasets[0].data = categoryData;
    window.pieChart.update();
  }
  if (window.expenseChart) {
    const monthlyTotals = [0, 0, 0, 0, 0, 0];
    expenses.forEach(item => {
      const month = new Date(item.date).getMonth();
      if (month >= 0 && month < 6) monthlyTotals[month] += Number(item.amount);
    });
    window.expenseChart.data.datasets[0].data = monthlyTotals;
    window.expenseChart.update();
  }
}

function getTeamMembers() {
  const raw = localStorage.getItem(teamKey);
  if (!raw) {
    const defaultMembers = [
      { name: 'Prashanth', email: 'prashanth@example.com', role: 'Admin', expense: 5000, status: 'Active', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80' },
      { name: 'Rahul', email: 'rahul@example.com', role: 'Member', expense: 3000, status: 'Active', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80' },
      { name: 'Sai', email: 'sai@example.com', role: 'Member', expense: 2500, status: 'Pending', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80' }
    ];
    localStorage.setItem(teamKey, JSON.stringify(defaultMembers));
    return [...defaultMembers];
  }
  try {
    return JSON.parse(raw) || [];
  } catch (error) {
    return [];
  }
}

function saveTeamMembers(members) {
  localStorage.setItem(teamKey, JSON.stringify(members));
}

function getCurrentUserRole() {
  const profile = JSON.parse(localStorage.getItem(profileKey) || '{}');
  return profile.role || 'Admin';
}

function isUserAdmin() {
  return getCurrentUserRole() === 'Admin';
}

function populateTeamMembers() {
  const members = getTeamMembers();
  const table = document.getElementById('teamTable');
  if (!table) return;
  table.innerHTML = members.map(member => `
    <tr>
      <td class="member-cell"><img src="${member.avatar}" alt="${member.name}" /> <div><strong>${member.name}</strong><span>${member.role}</span></div></td>
      <td>${member.role}</td>
      <td>${formatCurrency(member.expense || 0)}</td>
      <td><span class="status-badge">${member.status}</span></td>
    </tr>
  `).join('');

  const searchInput = document.getElementById('searchMember');
  searchInput?.addEventListener('input', () => {
    const term = searchInput.value.toLowerCase();
    const rows = table.querySelectorAll('tbody tr');
    rows.forEach(row => {
      const name = row.querySelector('strong')?.textContent?.toLowerCase() || '';
      row.style.display = name.includes(term) ? '' : 'none';
    });
  });
}

function setupTeamPermissions() {
  const addMemberButton = document.getElementById('addTeamMemberButton');
  const permissionNote = document.getElementById('teamPermissionNote');
  const addMemberModal = document.getElementById('addMemberModal');
  const addMemberForm = document.getElementById('addMemberForm');
  const cancelAddMember = document.getElementById('cancelAddMember');

  const admin = isUserAdmin();
  if (addMemberButton) {
    addMemberButton.disabled = !admin;
    if (!admin) {
      addMemberButton.classList.add('button-disabled');
      addMemberButton.title = 'Only Admin users can add team members';
    }
    addMemberButton.addEventListener('click', () => {
      if (!admin) return;
      addMemberModal?.classList.add('active');
    });
  }

  if (permissionNote) {
    permissionNote.textContent = admin ? 'You can invite and manage team members.' : 'Only Admin users can add new team members.';
  }

  cancelAddMember?.addEventListener('click', () => {
    addMemberModal?.classList.remove('active');
  });

  addMemberForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!admin) return;
    const name = document.getElementById('newMemberName')?.value.trim();
    const email = document.getElementById('newMemberEmail')?.value.trim();
    const avatarInput = document.getElementById('newMemberAvatar');
    const avatarPreview = document.getElementById('newMemberAvatarPreview');
    const role = document.getElementById('newMemberRole')?.value || 'Member';
    const status = document.getElementById('newMemberStatus')?.value || 'Pending';
    if (!name || !email) {
      alert('Please fill in both name and email.');
      return;
    }

    const members = getTeamMembers();
    const newMember = {
      name,
      email,
      role,
      status,
      expense: 0,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=2563eb&color=fff`
    };

    if (avatarInput && avatarInput.files && avatarInput.files[0]) {
      const file = avatarInput.files[0];
      const reader = new FileReader();
      reader.onload = (e) => {
        newMember.avatar = e.target.result;
        members.push(newMember);
        saveTeamMembers(members);
        addMemberModal?.classList.remove('active');
        addMemberForm.reset();
        if (avatarPreview) avatarPreview.style.backgroundImage = '';
        populateTeamMembers();
      };
      reader.readAsDataURL(file);
    } else {
      members.push(newMember);
      saveTeamMembers(members);
      addMemberModal?.classList.remove('active');
      addMemberForm.reset();
      if (avatarPreview) avatarPreview.style.backgroundImage = '';
      populateTeamMembers();
    }
  });

  // live preview for avatar
  const avatarInputElem = document.getElementById('newMemberAvatar');
  const avatarPreviewElem = document.getElementById('newMemberAvatarPreview');
  avatarInputElem?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      if (avatarPreviewElem) avatarPreviewElem.style.backgroundImage = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (avatarPreviewElem) avatarPreviewElem.style.backgroundImage = `url(${ev.target.result})`;
    };
    reader.readAsDataURL(file);
  });
}

function setupProfile() {
  const profile = JSON.parse(localStorage.getItem(profileKey) || '{}');
  const name = profile.name || 'Prashanth';
  const email = profile.email || 'prashanth@example.com';
  const role = profile.role || 'Admin';
  document.querySelectorAll('#profileName, #detailName, #profileName, #detailName').forEach(el => { if (el) el.textContent = name; });
  document.querySelectorAll('#profileEmail, #detailEmail').forEach(el => { if (el) el.textContent = email; });
  document.querySelectorAll('#profileRole, #detailRole').forEach(el => { if (el) el.textContent = role; });

  document.getElementById('editProfileButton')?.addEventListener('click', () => {
    const updatedName = prompt('Update your name', name);
    if (!updatedName) return;
    const updatedEmail = prompt('Update your email', email);
    if (!updatedEmail) return;
    localStorage.setItem(profileKey, JSON.stringify({ name: updatedName, email: updatedEmail, role }));
    setupProfile();
  });
}

function setupSettings() {
  const darkToggle = document.getElementById('darkModeToggle');
  const notificationToggle = document.getElementById('notificationToggle');
  const darkModeEnabled = localStorage.getItem('emsDarkMode') === 'true';
  if (darkToggle) {
    darkToggle.checked = darkModeEnabled;
    toggleDarkMode(darkModeEnabled);
    darkToggle.addEventListener('change', () => toggleDarkMode(darkToggle.checked));
  }
  if (notificationToggle) {
    notificationToggle.addEventListener('change', () => {
      localStorage.setItem('emsNotifications', notificationToggle.checked);
    });
  }
  document.getElementById('saveSettings')?.addEventListener('click', () => {
    alert('Settings saved successfully.');
  });
}

function toggleDarkMode(enabled) {
  document.body.classList.toggle('dark', enabled);
  localStorage.setItem('emsDarkMode', enabled);
}

function setupNavigation() {
  const links = document.querySelectorAll('.sidebar-nav .nav-link');
  links.forEach(link => link.addEventListener('click', () => {
    links.forEach(item => item.classList.remove('active'));
    link.classList.add('active');
    const pageId = link.dataset.page;
    document.querySelectorAll('.page-section').forEach(section => section.classList.remove('page-active'));
    document.getElementById(pageId)?.classList.add('page-active');
  }));

  document.getElementById('logoutButton')?.addEventListener('click', () => {
    document.getElementById('logoutModal')?.classList.add('active');
  });
  document.getElementById('cancelLogout')?.addEventListener('click', () => {
    document.getElementById('logoutModal')?.classList.remove('active');
  });
  document.getElementById('confirmLogout')?.addEventListener('click', () => {
    localStorage.removeItem('emsUser');
    window.location.href = 'login.html';
  });

  document.getElementById('topSearch')?.addEventListener('input', (event) => {
    const query = event.target.value.toLowerCase();
    document.querySelectorAll('#expenseTable tr').forEach(row => {
      const rowText = row.textContent.toLowerCase();
      row.style.display = rowText.includes(query) ? '' : 'none';
    });
  });
}

function refreshPageData() {
  loadDashboard();
  updateExpenseTable();
  updateCharts();
}

function initReports() {
  document.getElementById('downloadReport')?.addEventListener('click', () => {
    const period = document.getElementById('reportFilter')?.value || 'monthly';
    downloadReportFile(period);
  });

  document.getElementById('reportFilter')?.addEventListener('change', () => {
    renderReportDetails();
  });
  renderReportDetails();
}

function initExpenseFilters() {
  document.getElementById('searchExpense')?.addEventListener('input', updateExpenseTable);
  document.getElementById('filterCategory')?.addEventListener('change', updateExpenseTable);
}

window.addEventListener('DOMContentLoaded', () => {
  loadDashboard();
  populateExpenseForm();
  updateExpenseTable();
  setupCharts();
  updateCharts();
  populateTeamMembers();
  setupTeamPermissions();
  setupProfile();
  setupSettings();
  setupNavigation();
  initReports();
  initExpenseFilters();

  const user = JSON.parse(localStorage.getItem('emsUser') || 'null');
  if (!user) {
    window.location.href = 'login.html';
  }
});

globalThis.editExpense = editExpense;
globalThis.deleteExpense = deleteExpense;
