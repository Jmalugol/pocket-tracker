const categories = {
  expense: [['🍜', 'Food & dining'], ['🛍️', 'Shopping'], ['🚗', 'Transport'], ['🏠', 'Home & bills'], ['💊', 'Health'], ['🎬', 'Entertainment'], ['📚', 'Education'], ['✦', 'Other']],
  income: [['💼', 'Salary'], ['🧾', 'Freelance'], ['📈', 'Investment'], ['🎁', 'Gift'], ['✦', 'Other']]
};
const icons = Object.fromEntries([...categories.expense, ...categories.income].map(([icon, name]) => [name, icon]));
const $ = selector => document.querySelector(selector);
const money = amount => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
const fmtdate = value => new Date(value + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const today = () => new Date().toISOString().slice(0, 10);
const monthNow = today().slice(0, 7);
let records = [];
let selectedMonth = monthNow;
let selectedType = 'expense';
let supabaseClient = null;
let currentUser = null;
let liveChannel = null;
let busy = false;

try { records = JSON.parse(localStorage.getItem('pocket-entries-v1') || '[]'); } catch { records = []; }
const cloudConfig = window.POCKET_CONFIG || {};
const cloudReady = Boolean(cloudConfig.url && cloudConfig.anonKey && !cloudConfig.url.includes('YOUR_') && !cloudConfig.anonKey.includes('YOUR_'));
if (cloudReady && window.supabase) supabaseClient = window.supabase.createClient(cloudConfig.url, cloudConfig.anonKey);

function saveLocal() { localStorage.setItem('pocket-entries-v1', JSON.stringify(records)); }
function setSyncStatus(text, color) { $('#syncStatus').textContent = text; $('#syncStatus').style.color = color || ''; }
function setupMonths() {
  const select = $('#monthSelect');
  const months = new Set([monthNow, ...records.map(record => record.date.slice(0, 7))]);
  select.innerHTML = [...months].sort().reverse().map(month => `<option value="${month}">${new Date(month + '-01T12:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</option>`).join('');
  if (!months.has(selectedMonth)) selectedMonth = monthNow;
  select.value = selectedMonth;
}
function renderChart(node, type) {
  const values = Array(6).fill(0);
  for (const record of records) {
    if (record.type !== type) continue;
    const date = new Date(record.date + 'T12:00:00');
    const current = new Date(selectedMonth + '-01T12:00:00');
    const diff = (current.getFullYear() - date.getFullYear()) * 12 + current.getMonth() - date.getMonth();
    if (diff >= 0 && diff < 6) values[5 - diff] += Number(record.amount);
  }
  const max = Math.max(...values, 1);
  node.innerHTML = '';
  values.forEach((value, index) => {
    const month = new Date(selectedMonth + '-01T12:00:00');
    month.setMonth(month.getMonth() - (5 - index));
    const wrap = document.createElement('div'); wrap.className = 'barwrap';
    const bar = document.createElement('div'); bar.className = 'bar' + (index === 5 ? ' current' : ''); bar.style.height = Math.max(3, value / max * 48) + 'px';
    const label = document.createElement('div'); label.className = 'barlabel'; label.textContent = month.toLocaleDateString('en-IN', { month: 'short' });
    wrap.append(bar, label); node.append(wrap);
  });
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function render() {
  setupMonths();
  const monthRecords = records.filter(record => record.date.startsWith(selectedMonth));
  const income = monthRecords.filter(record => record.type === 'income').reduce((sum, record) => sum + Number(record.amount), 0);
  const expense = monthRecords.filter(record => record.type === 'expense').reduce((sum, record) => sum + Number(record.amount), 0);
  $('#income').textContent = money(income); $('#expense').textContent = money(expense); $('#balance').textContent = money(income - expense);
  $('#count').textContent = monthRecords.length; $('#savings').textContent = income ? Math.round((income - expense) / income * 100) + '%' : '—';
  renderChart($('#incomeChart'), 'income'); renderChart($('#expenseChart'), 'expense');
  const categoriesFound = [...new Set(records.map(record => record.category))].sort();
  const categoryFilter = $('#categoryFilter'); const oldCategory = categoryFilter.value;
  categoryFilter.innerHTML = '<option value="all">All categories</option>' + categoriesFound.map(category => `<option>${escapeHtml(category)}</option>`).join('');
  categoryFilter.value = categoriesFound.includes(oldCategory) ? oldCategory : 'all';
  const filtered = monthRecords.filter(record => ($('#typeFilter').value === 'all' || record.type === $('#typeFilter').value) && (categoryFilter.value === 'all' || record.category === categoryFilter.value)).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
  $('#entryCount').textContent = `${filtered.length} ${filtered.length === 1 ? 'entry' : 'entries'} · ${new Date(selectedMonth + '-01T12:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`;
  const root = $('#entries');
  if (!filtered.length) {
    root.innerHTML = '<div class="empty"><div class="emptyicon">◌</div><strong>Nothing here just yet</strong><div style="font-size:12px;margin-top:4px">Add your first entry to start tracking.</div></div>';
    return;
  }
  root.innerHTML = filtered.map(record => `<div class="entry"><div class="entry-icon">${icons[record.category] || '✦'}</div><div><div class="entry-name">${escapeHtml(record.description)}</div><div class="entry-note">${record.note ? escapeHtml(record.note) : record.type === 'income' ? 'Income' : 'Expense'}</div></div><div class="entry-date">${fmtdate(record.date)}</div><div class="entry-cat">${escapeHtml(record.category)}</div><div class="amount ${record.type}">${record.type === 'income' ? '+' : '−'}${money(record.amount)}</div><button class="del" data-id="${escapeHtml(record.id)}" title="Delete entry" aria-label="Delete ${escapeHtml(record.description)}">×</button></div>`).join('');
  root.querySelectorAll('.del').forEach(button => button.onclick = () => deleteEntry(button.dataset.id));
}
function toast(message) { const node = $('#toast'); node.textContent = message; node.classList.add('show'); setTimeout(() => node.classList.remove('show'), 2200); }
function setCategories() { $('#entryCategory').innerHTML = categories[selectedType].map(([icon, category]) => `<option value="${category}">${icon} &nbsp; ${category}</option>`).join(''); }
function openModal() {
  selectedType = 'expense'; $('#entryType').value = selectedType;
  document.querySelectorAll('.type-toggle button').forEach(button => button.classList.toggle('active', button.dataset.type === selectedType));
  setCategories(); $('#entryDate').value = today(); $('#modalback').classList.add('open'); setTimeout(() => $('#description').focus(), 50);
}
function closeModal() { $('#modalback').classList.remove('open'); }
function openAccountModal() {
  if (!cloudReady) { toast('Cloud sync setup is needed first'); return; }
  $('#accountModal').classList.add('open'); $('#authMessage').textContent = ''; $('#authEmail').focus();
}
function closeAccountModal() { $('#accountModal').classList.remove('open'); }
async function refreshCloudEntries() {
  if (!currentUser) return;
  const { data, error } = await supabaseClient.from('entries').select('*').eq('user_id', currentUser.id).order('date', { ascending: false });
  if (error) { setSyncStatus('Sync error', '#a24f41'); toast(error.message); return; }
  records = data.map(row => ({ id: row.id, type: row.type, description: row.description, amount: Number(row.amount), date: row.date, category: row.category, note: row.note || '', created: new Date(row.created_at).getTime() }));
  saveLocal(); render(); setSyncStatus('Synced live', '#245c43');
}
async function migrateLocalEntries() {
  if (!records.length) return;
  const { data, error } = await supabaseClient.from('entries').select('id').eq('user_id', currentUser.id);
  if (error) throw error;
  const knownIds = new Set(data.map(row => row.id));
  const missing = records.filter(record => !knownIds.has(record.id)).map(record => ({ ...record, user_id: currentUser.id }));
  if (!missing.length) return;
  const { error: insertError } = await supabaseClient.from('entries').upsert(missing.map(record => ({ id: record.id, user_id: currentUser.id, type: record.type, description: record.description, amount: record.amount, date: record.date, category: record.category, note: record.note || '', created_at: new Date(record.created || Date.now()).toISOString() })), { onConflict: 'id' });
  if (insertError) throw insertError;
}
async function activateSession(user) {
  if (currentUser?.id === user.id) return;
  currentUser = user;
  $('#accountBtn').textContent = 'Sign out';
  $('#accountBtn').title = user.email;
  $('#topEmail').textContent = user.email;
  setSyncStatus('Syncing…', '#777d75');
  try {
    await migrateLocalEntries();
    await refreshCloudEntries();
    if (liveChannel) await supabaseClient.removeChannel(liveChannel);
    liveChannel = supabaseClient.channel('pocket-entries-' + user.id).on('postgres_changes', { event: '*', schema: 'public', table: 'entries', filter: 'user_id=eq.' + user.id }, () => refreshCloudEntries()).subscribe(status => {
      if (status === 'SUBSCRIBED') setSyncStatus('Synced live', '#245c43');
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setSyncStatus('Reconnecting…', '#a24f41');
    });
  } catch (error) { setSyncStatus('Sync error', '#a24f41'); toast(error.message); }
}
async function signOut() {
  if (liveChannel) { await supabaseClient.removeChannel(liveChannel); liveChannel = null; }
  await supabaseClient.auth.signOut(); currentUser = null; records = [];
  $('#accountBtn').textContent = 'Connect account'; $('#topEmail').textContent = 'Sign in to sync across devices';
  setSyncStatus('Signed out'); saveLocal(); render();
}
async function saveEntry(event) {
  event.preventDefault();
  const record = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), type: selectedType, description: $('#description').value.trim(), amount: Number($('#entryAmount').value), date: $('#entryDate').value, category: $('#entryCategory').value, note: $('#entryNote').value.trim(), created: Date.now() };
  if (currentUser) {
    const { error } = await supabaseClient.from('entries').insert({ id: record.id, user_id: currentUser.id, type: record.type, description: record.description, amount: record.amount, date: record.date, category: record.category, note: record.note, created_at: new Date(record.created).toISOString() });
    if (error) { toast('Could not sync entry: ' + error.message); return; }
  } else { records.push(record); saveLocal(); }
  selectedMonth = record.date.slice(0, 7); render(); closeModal(); $('#entryForm').reset(); toast(currentUser ? 'Entry saved and syncing' : 'Entry saved locally');
}
async function deleteEntry(id) {
  if (currentUser) {
    const { error } = await supabaseClient.from('entries').delete().eq('id', id).eq('user_id', currentUser.id);
    if (error) { toast('Could not delete: ' + error.message); return; }
  } else { records = records.filter(record => record.id !== id); saveLocal(); render(); }
  toast('Entry deleted');
}
async function handleAuth(event) {
  event.preventDefault(); if (busy) return;
  busy = true; $('#authSubmit').disabled = true; $('#authMessage').textContent = 'Connecting…';
  const email = $('#authEmail').value.trim(); const password = $('#authPassword').value;
  const action = $('#authMode').value;
  const result = action === 'signup' ? await supabaseClient.auth.signUp({ email, password }) : await supabaseClient.auth.signInWithPassword({ email, password });
  busy = false; $('#authSubmit').disabled = false;
  if (result.error) { $('#authMessage').textContent = result.error.message; return; }
  if (action === 'signup' && !result.data.session) { $('#authMessage').textContent = 'Check your email to confirm the account, then sign in here.'; return; }
  closeAccountModal(); $('#authForm').reset(); if (result.data.user) await activateSession(result.data.user); toast(action === 'signup' ? 'Account created' : 'Signed in');
}
function exportCsv() {
  if (!records.length) { toast('No entries to export'); return; }
  const csv = [['date', 'type', 'description', 'category', 'amount', 'note'], ...records.map(record => [record.date, record.type, record.description, record.category, record.amount, record.note || ''])].map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\n');
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = 'pocket-transactions.csv'; link.click(); URL.revokeObjectURL(link.href); toast('CSV exported');
}

$('#addBtn').onclick = openModal; $('#closeModal').onclick = closeModal; $('#cancelModal').onclick = closeModal;
$('#modalback').onclick = event => { if (event.target === $('#modalback')) closeModal(); };
$('#accountBtn').onclick = () => currentUser ? signOut() : openAccountModal();
$('#closeAccountModal').onclick = closeAccountModal; $('#cancelAccount').onclick = closeAccountModal;
$('#accountModal').onclick = event => { if (event.target === $('#accountModal')) closeAccountModal(); };
$('#authForm').onsubmit = handleAuth;
$('#authMode').onchange = () => { const creating = $('#authMode').value === 'signup'; $('#authSubmit').textContent = creating ? 'Create account' : 'Sign in'; $('#authMessage').textContent = creating ? 'Use the same account on each device.' : ''; };
$('#entryForm').onsubmit = saveEntry;
$('#monthSelect').onchange = event => { selectedMonth = event.target.value; render(); };
$('#typeFilter').onchange = render; $('#categoryFilter').onchange = render; $('#exportBtn').onclick = exportCsv;
document.querySelectorAll('.type-toggle button').forEach(button => button.onclick = () => { selectedType = button.dataset.type; $('#entryType').value = selectedType; document.querySelectorAll('.type-toggle button').forEach(item => item.classList.toggle('active', item === button)); setCategories(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeModal(); closeAccountModal(); } });
$('#entryDate').value = today(); setCategories(); render();
if (!cloudReady) { setSyncStatus('Local only'); $('#accountBtn').textContent = 'Set up sync'; $('#topEmail').textContent = 'Cloud project not configured'; }
else if (!supabaseClient) { setSyncStatus('Cloud unavailable', '#a24f41'); }
else {
  $('#topEmail').textContent = 'Sign in to sync across devices';
  supabaseClient.auth.getSession().then(({ data: { session } }) => { if (session) activateSession(session.user); });
  supabaseClient.auth.onAuthStateChange((event, session) => { if (event === 'SIGNED_IN' && session && session.user.id !== currentUser?.id) setTimeout(() => activateSession(session.user), 0); });
}
