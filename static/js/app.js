'use strict';

const API_BASE = '';

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

const elForm = $('#destForm');
const elId = $('#destId');
const elDestination = $('#destination');
const elCountry = $('#country');
const elRating = $('#rating');
const elSubmit = $('#submitBtn');
const elCancelEdit = $('#cancelEditBtn');
const elReset = $('#resetBtn');
const elReload = $('#reloadBtn');
const elSearch = $('#search');
const elTbody = $('#tbody');
const elCount = $('#countPill');
const elToast = $('#toast');
const elLoader = $('#loader');
const elModeTag = $('#modeTag');
const elFormTitle = $('#formTitle');

let allRows = [];

function showToast(msg, type = 'info') { // type: info|ok|warn|error
    elToast.textContent = msg;
    elToast.style.borderColor = {
        ok: 'rgba(81,207,102,.6)',
        warn: 'rgba(245,159,0,.6)',
        error: 'rgba(255,107,107,.6)'
    }[type] || 'rgba(255,255,255,.12)';
    elToast.classList.add('show');
    setTimeout(() => elToast.classList.remove('show'), 2300);
}

function setLoading(is) {
    elLoader.classList.toggle('show', !!is);
}

// API helpers
async function api(path, options = {}) {
    const url = API_BASE + path;
    const opts = Object.assign({ headers: { 'Content-Type': 'application/json' } }, options);
    const res = await fetch(url, opts);
    if (!res.ok) {
        let msg = 'Request failed';
        try { const data = await res.json(); msg = data.error || JSON.stringify(data); } catch { }
        const err = new Error(msg); err.status = res.status; throw err;
    }
    const text = await res.text();
    try { return text ? JSON.parse(text) : null; } catch { return text; }
}

// CRUD
async function loadAll() {
    setLoading(true);
    try {
        const rows = await api('/destinations');
        allRows = rows || [];
        render();
    } catch (e) {
        showToast(e.message || 'Failed to load', 'error');
    } finally { setLoading(false); }
}

async function createRow(payload) {
    return api('/destinations', { method: 'POST', body: JSON.stringify(payload) });
}
async function updateRow(id, payload) {
    return api(`/destinations/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
}
async function deleteRow(id) {
    return api(`/destinations/${id}`, { method: 'DELETE' });
}

// UI
function render() {
    const q = (elSearch.value || '').trim().toLowerCase();
    const filtered = !q ? allRows : allRows.filter(r =>
        (r.destination || '').toLowerCase().includes(q) ||
        (r.country || '').toLowerCase().includes(q)
    );
    elCount.textContent = `${filtered.length} item${filtered.length === 1 ? '' : 's'}`;

    // Clear existing rows
    elTbody.innerHTML = '';

    if (filtered.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5; td.className = 'muted'; td.textContent = 'No destinations found.';
        tr.appendChild(td); elTbody.appendChild(tr);
        return;
    }

    // Sort by id asc
    filtered.sort((a, b) => (a.id || 0) - (b.id || 0));

    for (const r of filtered) {
        const tr = document.createElement('tr');

        const tdId = document.createElement('td'); tdId.textContent = r.id; tr.appendChild(tdId);

        const tdDest = document.createElement('td'); tdDest.textContent = r.destination; tr.appendChild(tdDest);

        const tdCountry = document.createElement('td'); tdCountry.textContent = r.country; tr.appendChild(tdCountry);

        const tdRating = document.createElement('td');
        const span = document.createElement('span'); span.className = 'rating'; span.textContent = Number(r.rating).toFixed(1);
        const stars = document.createElement('span'); stars.style.marginLeft = '8px'; stars.setAttribute('aria-hidden', 'true'); stars.textContent = '⭐'.repeat(Math.round(Math.max(0, Math.min(5, Number(r.rating)))));
        tdRating.appendChild(span); tdRating.appendChild(stars);
        tr.appendChild(tdRating);

        const tdActions = document.createElement('td');
        tdActions.className = 'actions';
        const btnEdit = document.createElement('button'); btnEdit.className = 'outline'; btnEdit.textContent = 'Edit'; btnEdit.title = 'Edit row';
        btnEdit.addEventListener('click', () => startEdit(r));
        const btnDelete = document.createElement('button'); btnDelete.className = 'danger'; btnDelete.textContent = 'Delete'; btnDelete.title = 'Delete row';
        btnDelete.addEventListener('click', () => onDelete(r));
        tdActions.append(btnEdit, btnDelete); tr.appendChild(tdActions);

        elTbody.appendChild(tr);
    }
}

function resetForm() {
    elId.value = '';
    elDestination.value = '';
    elCountry.value = '';
    elRating.value = '';
    elCancelEdit.style.display = 'none';
    elModeTag.textContent = 'Add Mode';
    elFormTitle.textContent = 'Add Destination';
    elSubmit.textContent = 'Save';
}

function startEdit(r) {
    elId.value = r.id;
    elDestination.value = r.destination || '';
    elCountry.value = r.country || '';
    elRating.value = r.rating != null ? r.rating : '';
    elCancelEdit.style.display = 'inline-flex';
    elModeTag.textContent = 'Edit Mode';
    elFormTitle.textContent = `Edit #${r.id}`;
    elSubmit.textContent = 'Update';
    elDestination.focus();
    showToast(`Editing row #${r.id}`);
}

async function onDelete(r) {
    const ok = confirm(`Delete destination #${r.id} ("${r.destination}")?`);
    if (!ok) return;
    setLoading(true);
    try {
        await deleteRow(r.id);
        showToast('Deleted', 'ok');
        // remove from local state for snappier UI
        allRows = allRows.filter(x => x.id !== r.id);
        render();
    } catch (e) {
        showToast(e.message || 'Delete failed', 'error');
    } finally { setLoading(false); }
}

elForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    // basic validation
    const payload = {
        destination: elDestination.value.trim(),
        country: elCountry.value.trim(),
        rating: parseFloat(elRating.value)
    };
    if (!payload.destination || !payload.country || Number.isNaN(payload.rating)) {
        showToast('Please complete all fields', 'warn');
        return;
    }
    if (payload.rating < 0 || payload.rating > 5) {
        showToast('Rating must be between 0 and 5', 'warn');
        return;
    }

    setLoading(true);
    elSubmit.disabled = true;
    try {
        const id = elId.value;
        if (id) {
            const updated = await updateRow(id, payload);
            // update local cache
            const idx = allRows.findIndex(r => r.id == id);
            if (idx >= 0) allRows[idx] = updated;
            showToast('Updated', 'ok');
        } else {
            const created = await createRow(payload);
            allRows.push(created);
            showToast('Created', 'ok');
        }
        resetForm();
        render();
    } catch (e) {
        showToast(e.message || 'Save failed', 'error');
    } finally {
        elSubmit.disabled = false; setLoading(false);
    }
});

elCancelEdit.addEventListener('click', () => { resetForm(); showToast('Cancelled edit'); });
elReset.addEventListener('click', () => { elForm.reset(); });
elReload.addEventListener('click', () => loadAll());
elSearch.addEventListener('input', () => render());

// Initial load
loadAll();
