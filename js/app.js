// ===== API CONFIG =====
const API_BASE = 'api/index.php';

async function api(module, action, method = 'GET', body = null, params = {}) {
    const token = localStorage.getItem('gmi_token');
    const url = new URL(API_BASE, window.location.href);
    url.searchParams.set('module', module);
    url.searchParams.set('action', action);
    Object.entries(params).forEach(([k,v]) => url.searchParams.set(k, v));

    const opts = {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? {'Authorization': 'Bearer '+token} : {}),
        },
        ...(body ? {body: JSON.stringify(body)} : {}),
    };
    try {
        const res = await fetch(url.toString(), opts);
        const json = await res.json();
        if (!json.success && res.status === 401) {
            localStorage.removeItem('gmi_token');
            showToast('Sesi habis, silakan login kembali', 'danger');
        }
        return json;
    } catch(e) {
        console.error('API Error:', e);
        return {success: false, message: 'Koneksi ke server gagal'};
    }
}

async function loadDashboard() {
    const res = await api('dashboard', 'summary');
    if (!res.success) return;
    const d = res.data;
    // Update counter targets berdasarkan data API
    const map = {
        '[data-target="1520"]': d.pelanggan?.aktif ?? 1520,
        '[data-target="34"]':   d.pelanggan?.non_aktif ?? 34,
        '[data-target="12"]':   d.pelanggan?.menunggu ?? 12,
        '[data-target="5"]':    d.pelanggan?.free ?? 5,
        '[data-target="45"]':   d.pelanggan?.jatuh_tempo ?? 45,
        '[data-target="128"]':  d.pelanggan?.isolir ?? 128,
        '[data-target="145800000"]': d.pemasukan?.bulan_ini ?? 145800000,
        '[data-target="47800000"]':  d.pengeluaran?.bulan_ini ?? 47800000,
        '[data-target="145"]':       d.menunggu_bayar?.jumlah ?? 145,
        '[data-target="21500000"]':  d.menunggu_bayar?.total ?? 21500000,
        '[data-target="15"]':        d.coverage ?? 15,
    };
    Object.entries(map).forEach(([sel, val]) => {
        const el = document.querySelector('.counter'+sel);
        if (el) el.setAttribute('data-target', val);
    });
}


function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  html.setAttribute('data-theme', isDark ? 'light' : 'dark');
  document.getElementById('themeBtn').innerHTML = isDark
    ? '<i class="fa-solid fa-moon"></i>'
    : '<i class="fa-solid fa-sun"></i>';
  localStorage.setItem('theme', isDark ? 'light' : 'dark');
  if (window.yearlyChartInst) updateChartColors();
}
function loadTheme() {
  const saved = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  document.getElementById('themeBtn').innerHTML = saved === 'dark'
    ? '<i class="fa-solid fa-sun"></i>'
    : '<i class="fa-solid fa-moon"></i>';
}

// ===== SIDEBAR =====
function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const mc = document.getElementById('mainContent');
  const isMobile = window.innerWidth <= 768;
  if (isMobile) {
    sb.classList.toggle('mobile-open');
    document.getElementById('overlay').classList.toggle('active');
  } else {
    sb.classList.toggle('collapsed');
    mc.classList.toggle('expanded');
    // Rotate collapse icon
    const icon = document.getElementById('collapseIcon');
    if (icon) {
      icon.style.transform = sb.classList.contains('collapsed') ? 'rotate(180deg)' : '';
    }
  }
}
function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('mobile-open');
  document.getElementById('overlay').classList.remove('active');
}

// ===== SUBMENU TOGGLE =====
function toggleSub(el) {
  const li = el.parentElement;
  const sub = li.querySelector('.submenu');
  const isOpen = li.classList.contains('open');
  // Close others
  document.querySelectorAll('.nav-item.open').forEach(item => {
    if (item !== li) {
      item.classList.remove('open');
      item.querySelector('.submenu')?.classList.remove('open');
    }
  });
  li.classList.toggle('open', !isOpen);
  if (sub) sub.classList.toggle('open', !isOpen);
}

// ===== COUNTER ANIMATION =====
function animateCounters() {
  document.querySelectorAll('.counter').forEach(el => {
    const target = parseInt(el.getAttribute('data-target'));
    const isCurrency = el.hasAttribute('data-currency');
    const duration = 1400;
    const step = target / (duration / 16);
    let current = 0;
    const timer = setInterval(() => {
      current += step;
      if (current >= target) {
        current = target;
        clearInterval(timer);
      }
      el.textContent = isCurrency
        ? formatRupiah(Math.floor(current))
        : Math.floor(current).toLocaleString('id-ID');
    }, 16);
  });
}
function formatRupiah(num) {
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1).replace('.0','') + 'M';
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1).replace('.0','') + 'Jt';
  return num.toLocaleString('id-ID');
}

// ===== PROGRESS BARS =====
function animateProgress() {
  document.querySelectorAll('.progress-fill[data-width]').forEach(el => {
    setTimeout(() => { el.style.width = el.getAttribute('data-width'); }, 300);
  });
}

// ===== REVEAL TOGGLE =====
function toggleReveal(btn, bodyId) {
  const body = document.getElementById(bodyId);
  const hidden = body.style.display === 'none';
  body.style.display = hidden ? '' : 'none';
  btn.innerHTML = hidden
    ? '<i class="fa-regular fa-eye-slash"></i>'
    : '<i class="fa-regular fa-eye"></i>';
}

// ===== FILTER =====
function applyFilter() {
  const val = document.getElementById('serviceFilter').value;
  if (!val) { showToast('Pilih layanan terlebih dahulu', 'warning'); return; }
  showToast('Filter diterapkan', 'success');
}
function resetFilter() {
  document.getElementById('serviceFilter').value = '';
  showToast('Filter direset', 'info');
}

// ===== TOAST =====
function showToast(msg, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    Object.assign(container.style, {
      position:'fixed', top:'80px', right:'20px', zIndex:'9999',
      display:'flex', flexDirection:'column', gap:'8px'
    });
    document.body.appendChild(container);
  }
  const colors = { success:'#0ead69', warning:'#f77f00', danger:'#ef233c', info:'#4361ee' };
  const icons = { success:'fa-check-circle', warning:'fa-triangle-exclamation', danger:'fa-xmark-circle', info:'fa-info-circle' };
  const toast = document.createElement('div');
  Object.assign(toast.style, {
    background:'var(--card-bg)', border:`1px solid ${colors[type]}`,
    borderLeft:`4px solid ${colors[type]}`, borderRadius:'10px',
    padding:'10px 16px', display:'flex', alignItems:'center', gap:'10px',
    boxShadow:'0 4px 20px rgba(0,0,0,0.15)', animation:'slideDown 0.3s ease',
    minWidth:'240px', fontSize:'13px', color:'var(--text-primary)'
  });
  toast.innerHTML = `<i class="fa-solid ${icons[type]}" style="color:${colors[type]}"></i> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity='0'; toast.style.transform='translateX(20px)'; toast.style.transition='all 0.3s'; setTimeout(() => toast.remove(), 300); }, 2800);
}

// ===== DATETIME =====
function updateDateTime() {
  const now = new Date();
  const opts = { weekday:'long', year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit' };
  const el = document.getElementById('currentDateTime');
  if (el) el.textContent = now.toLocaleDateString('id-ID', opts);
}

// ===== CHARTS =====
let yearlyChartInst = null;

function initYearlyChart() {
  const ctx = document.getElementById('yearlyChart');
  if (!ctx) return;
  const labels = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agt','Sep','Okt','Nov','Des'];
  const data = [112, 125, 118, 132, 145, 138, 152, 160, 148, 155, 163, 171];
  const dataPrev = [98, 105, 110, 115, 120, 118, 128, 135, 130, 140, 145, 150];

  yearlyChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Pemasukan (Juta)',
          data,
          backgroundColor: 'rgba(67,97,238,0.8)',
          borderRadius: 6,
          borderSkipped: false,
        },
        {
          label: 'Tahun Lalu',
          data: dataPrev,
          type: 'line',
          borderColor: '#0ead69',
          backgroundColor: 'rgba(14,173,105,0.1)',
          borderWidth: 2,
          pointRadius: 4,
          pointBackgroundColor: '#0ead69',
          fill: true,
          tension: 0.4,
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { font:{ size:12 }, color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary') } },
        tooltip: { mode:'index', intersect:false }
      },
      scales: {
        x: { grid:{ display:false }, ticks:{ color:'#94a3b8' } },
        y: { grid:{ color:'rgba(148,163,184,0.12)' }, ticks:{ color:'#94a3b8', callback: v => v+'Jt' } }
      }
    }
  });
}

function initPaymentDonut() {
  const ctx = document.getElementById('paymentDonut');
  if (!ctx) return;
  new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Sudah Bayar','Belum Bayar','Jatuh Tempo'],
      datasets:[{ data:[1375,120,25], backgroundColor:['#0ead69','#ef233c','#f77f00'], borderWidth:0 }]
    },
    options: {
      responsive:true, cutout:'70%',
      plugins:{ legend:{ position:'bottom', labels:{ font:{size:10}, color:'#94a3b8', boxWidth:10 } } }
    }
  });
}

function updateChartColors() {
  // Rebuild chart on theme change if needed
}

// ===== TAB SWITCH =====
function switchTab(btn, tab) {
  document.querySelectorAll('.card-top-actions .btn-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

// ===== PAGE NAVIGATION =====
const PAGES = ['beranda','layanan','pelanggan','tagihan','website','keuangan','master','router','pengaturan'];
function showPage(pageId, subTab) {
  PAGES.forEach(p => {
    const el = document.getElementById('page-'+p);
    if (el) el.style.display = 'none';
  });
  const target = document.getElementById('page-'+pageId);
  if (target) target.style.display = '';

  // Update active nav
  document.querySelectorAll('.nav-item').forEach(li => li.classList.remove('active'));
  const navEl = document.getElementById('nav-'+pageId);
  if (navEl) navEl.classList.add('active');

  // Handle sub-tab
  if (pageId === 'layanan') {
    switchLayananTab(subTab || 'paket');
    renderPaketTable();
    renderKategoriTable();
  }
  if (pageId === 'pelanggan') {
    switchPelangganTab(subTab || 'semua');
  }
  if (pageId === 'tagihan') {
    switchTagihanTab(subTab || 'semua');
  }
  if (pageId === 'website')     { switchWebsiteTab(subTab || 'slideshow'); }
  if (pageId === 'keuangan')    { switchKeuanganTab(subTab || 'pemasukan'); }
  if (pageId === 'master')      { switchMasterTab(subTab || 'odc'); }
  if (pageId === 'router')      { switchRouterTab(subTab || 'routers'); }
  if (pageId === 'pengaturan')  { switchPengaturanTab(subTab || 'perusahaan'); }
  closeMobileSidebar();
}

// ===== LAYANAN SUB-TAB =====
function switchLayananTab(tab) {
  document.getElementById('layanan-paket').style.display    = tab==='paket'    ? '' : 'none';
  document.getElementById('layanan-kategori').style.display = tab==='kategori' ? '' : 'none';
  document.getElementById('tab-paket').classList.toggle('active', tab==='paket');
  document.getElementById('tab-kategori').classList.toggle('active', tab==='kategori');
}

// ===== DATA DUMMY LAYANAN =====
let dataPaket = [
  {id:1, nama:'LITE 10MB',    harga:100000, kategori:'LITE',      status:'aktif',    register:'Yes', ket:''},
  {id:2, nama:'LITE 12MB',    harga:120000, kategori:'LITE',      status:'aktif',    register:'Yes', ket:''},
  {id:3, nama:'LITE 15MB',    harga:150000, kategori:'LITE',      status:'aktif',    register:'Yes', ket:''},
  {id:4, nama:'LITE 20MB',    harga:175000, kategori:'LITE',      status:'aktif',    register:'Yes', ket:''},
  {id:5, nama:'GAMERS 40MB',  harga:285000, kategori:'GAMERS',    status:'aktif',    register:'Yes', ket:''},
  {id:6, nama:'GAMERS 100MB', harga:385000, kategori:'GAMERS',    status:'aktif',    register:'Yes', ket:''},
  {id:7, nama:'GAMERS 150MB', harga:585000, kategori:'GAMERS',    status:'aktif',    register:'Yes', ket:''},
  {id:8, nama:'LITE 25 MBPS', harga:200000, kategori:'LITE',      status:'aktif',    register:'Yes', ket:''},
  {id:9, nama:'LITE 27 MBPS', harga:250000, kategori:'LITE',      status:'aktif',    register:'Yes', ket:''},
  {id:10,nama:'GAMERS 40MB',  harga:185000, kategori:'GAMERS',    status:'aktif',    register:'Yes', ket:''},
  {id:11,nama:'Registrasi',   harga:50000,  kategori:'Registrasi',status:'aktif',    register:'No',  ket:'Biaya pemasangan'},
  {id:12,nama:'GAMERS 200MB', harga:750000, kategori:'GAMERS',    status:'non_aktif',register:'No',  ket:''},
];
let dataKategori = [
  {id:1, nama:'LITE',      ket:'PAKET 100K,120K,150K,175K (router pos1)'},
  {id:2, nama:'Registrasi',ket:''},
  {id:3, nama:'GAMERS',    ket:'PAKET, 285K, 385K, 585K (router gayuhnet)'},
];
let paketPage = 1, kategoriPage = 1;

// ===== RENDER PAKET TABLE =====
function renderPaketTable() {
  const search = (document.getElementById('paket-search')?.value || '').toLowerCase();
  const limit  = parseInt(document.getElementById('paket-limit')?.value || '10');
  const filtered = dataPaket.filter(r =>
    r.nama.toLowerCase().includes(search) ||
    r.kategori.toLowerCase().includes(search) ||
    r.status.toLowerCase().includes(search)
  );
  const total = filtered.length;
  const lastPage = Math.max(1, Math.ceil(total / limit));
  if (paketPage > lastPage) paketPage = lastPage;
  const paged = filtered.slice((paketPage-1)*limit, paketPage*limit);

  const tbody = document.getElementById('tbody-paket');
  if (!tbody) return;
  tbody.innerHTML = paged.map((r, i) => `
    <tr>
      <td><input type="checkbox" class="paket-chk" value="${r.id}"></td>
      <td style="color:var(--primary);font-weight:500;">${(paketPage-1)*limit+i+1}.</td>
      <td style="color:var(--primary);">${r.nama}</td>
      <td>${r.harga.toLocaleString('id-ID')}</td>
      <td>${r.kategori}</td>
      <td><span class="badge ${r.status==='aktif'?'aktif':'isolir'}">${r.status==='aktif'?'Aktif':'Non Aktif'}</span></td>
      <td style="text-align:center;">${r.register}</td>
      <td>${r.ket}</td>
      <td>
        <div class="acsi-group">
          <button class="acsi-btn edit" onclick="editPaket(${r.id})" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
          <button class="acsi-btn del" onclick="hapusPaket(${r.id},'${r.nama}')" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('') || `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">Tidak ada data</td></tr>`;

  // Footer
  renderDtFooter('dt-footer-paket', total, limit, paketPage, lastPage, paged.length, 'paket');
}

// ===== RENDER KATEGORI TABLE =====
function renderKategoriTable() {
  const search = (document.getElementById('kat-search')?.value || '').toLowerCase();
  const limit  = parseInt(document.getElementById('kat-limit')?.value || '10');
  const filtered = dataKategori.filter(r =>
    r.nama.toLowerCase().includes(search) || r.ket.toLowerCase().includes(search)
  );
  const total = filtered.length;
  const lastPage = Math.max(1, Math.ceil(total / limit));
  if (kategoriPage > lastPage) kategoriPage = lastPage;
  const paged = filtered.slice((kategoriPage-1)*limit, kategoriPage*limit);

  const tbody = document.getElementById('tbody-kategori');
  if (!tbody) return;
  tbody.innerHTML = paged.map((r, i) => `
    <tr>
      <td style="color:var(--primary);font-weight:500;">${(kategoriPage-1)*limit+i+1}.</td>
      <td style="color:var(--primary);">${r.nama}</td>
      <td>${r.ket}</td>
      <td>
        <div class="acsi-group">
          <button class="acsi-btn edit" onclick="editKategori(${r.id})" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
          <button class="acsi-btn del" onclick="hapusKategori(${r.id},'${r.nama}')" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('') || `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--text-muted);">Tidak ada data</td></tr>`;

  renderDtFooter('dt-footer-kategori', total, limit, kategoriPage, lastPage, paged.length, 'kategori');
}

function renderDtFooter(footerId, total, limit, page, lastPage, showing, type) {
  const start = total ? (page-1)*limit+1 : 0;
  const end   = Math.min(page*limit, total);
  const footer = document.getElementById(footerId);
  if (!footer) return;
  let pages = '';
  pages += `<button class="dt-page-btn" onclick="changePage('${type}',${page-1})" ${page<=1?'disabled':''}>Previous</button>`;
  for (let p=Math.max(1,page-2); p<=Math.min(lastPage,page+2); p++) {
    pages += `<button class="dt-page-btn ${p===page?'active':''}" onclick="changePage('${type}',${p})">${p}</button>`;
  }
  pages += `<button class="dt-page-btn" onclick="changePage('${type}',${page+1})" ${page>=lastPage?'disabled':''}>Next</button>`;
  footer.innerHTML = `<span>Showing ${start} to ${end} of ${total} entries</span><div class="dt-pagination">${pages}</div>`;
}

function changePage(type, page) {
  if (type==='paket') { paketPage = page; renderPaketTable(); }
  else { kategoriPage = page; renderKategoriTable(); }
}

// ===== TOGGLE CHECK ALL =====
function toggleCheckAll(masterId, className) {
  const checked = document.getElementById(masterId)?.checked;
  document.querySelectorAll('.'+className).forEach(cb => cb.checked = checked);
}

// ===== CRUD PAKET =====
let editPaketId = null;
function savePaket() {
  const nama = document.getElementById('f-paket-nama').value.trim();
  const harga = parseFloat(document.getElementById('f-paket-harga').value);
  const kat   = document.getElementById('f-paket-kategori').value;
  if (!nama || !harga || !kat) { showToast('Lengkapi data paket terlebih dahulu', 'warning'); return; }

  if (editPaketId) {
    const idx = dataPaket.findIndex(r => r.id===editPaketId);
    if (idx > -1) dataPaket[idx] = {...dataPaket[idx], nama, harga, kategori:kat,
      status:document.getElementById('f-paket-status').value,
      register:document.getElementById('f-paket-register').value==='yes'?'Yes':'No',
      ket:document.getElementById('f-paket-ket').value};
    showToast('Paket berhasil diupdate', 'success');
  } else {
    dataPaket.push({ id: Date.now(), nama, harga, kategori:kat,
      status:document.getElementById('f-paket-status').value,
      register:document.getElementById('f-paket-register').value==='yes'?'Yes':'No',
      ket:document.getElementById('f-paket-ket').value });
    showToast('Paket berhasil ditambahkan', 'success');
  }
  closeModal('modal-tambah-paket'); editPaketId=null; renderPaketTable();
}
function editPaket(id) {
  const r = dataPaket.find(x => x.id===id); if (!r) return;
  editPaketId = id;
  document.getElementById('f-paket-nama').value    = r.nama;
  document.getElementById('f-paket-harga').value   = r.harga;
  document.getElementById('f-paket-kategori').value= r.kategori;
  document.getElementById('f-paket-status').value  = r.status;
  document.getElementById('f-paket-register').value= r.register==='Yes'?'yes':'no';
  document.getElementById('f-paket-ket').value     = r.ket;
  openModal('modal-tambah-paket');
}
function hapusPaket(id, nama) {
  showConfirmHapus(`Hapus paket "<strong>${nama}</strong>"?`, () => {
    dataPaket = dataPaket.filter(r => r.id!==id);
    renderPaketTable(); showToast('Paket berhasil dihapus', 'success');
  });
}
function nonAktifSelectedPaket() {
  const ids = [...document.querySelectorAll('.paket-chk:checked')].map(cb => parseInt(cb.value));
  if (!ids.length) { showToast('Pilih paket yang akan di-non-aktifkan', 'warning'); return; }
  dataPaket = dataPaket.map(r => ids.includes(r.id) ? {...r, status:'non_aktif'} : r);
  renderPaketTable(); showToast(`${ids.length} paket berhasil di-non-aktifkan`, 'success');
}
function perbaharuiPaket() { showToast('Paket pelanggan berhasil diperbaharui', 'success'); }

// ===== CRUD KATEGORI =====
let editKategoriId = null;
function saveKategori() {
  const nama = document.getElementById('f-kat-nama').value.trim();
  if (!nama) { showToast('Nama kategori wajib diisi', 'warning'); return; }
  const ket = document.getElementById('f-kat-ket').value;
  if (editKategoriId) {
    const idx = dataKategori.findIndex(r => r.id===editKategoriId);
    if (idx > -1) dataKategori[idx] = {...dataKategori[idx], nama, ket};
    showToast('Kategori berhasil diupdate', 'success');
  } else {
    dataKategori.push({id: Date.now(), nama, ket});
    showToast('Kategori berhasil ditambahkan', 'success');
  }
  closeModal('modal-tambah-kategori'); editKategoriId=null; renderKategoriTable();
}
function editKategori(id) {
  const r = dataKategori.find(x => x.id===id); if (!r) return;
  editKategoriId = id;
  document.getElementById('f-kat-nama').value = r.nama;
  document.getElementById('f-kat-ket').value  = r.ket;
  openModal('modal-tambah-kategori');
}
function hapusKategori(id, nama) {
  showConfirmHapus(`Hapus kategori "<strong>${nama}</strong>"?`, () => {
    dataKategori = dataKategori.filter(r => r.id!==id);
    renderKategoriTable(); showToast('Kategori berhasil dihapus', 'success');
  });
}

// ===== MODAL HELPERS =====
function openModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.add('active'); document.body.style.overflow='hidden'; }
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.remove('active'); document.body.style.overflow=''; }
}
function closeModalOutside(e, id) {
  if (e.target.id === id) closeModal(id);
}
function showConfirmHapus(text, callback) {
  document.getElementById('confirm-hapus-text').innerHTML = text;
  const btn = document.getElementById('confirm-hapus-btn');
  btn.onclick = () => { callback(); closeModal('modal-confirm-hapus'); };
  openModal('modal-confirm-hapus');
}

// ===== DATA DUMMY PELANGGAN =====
let dataPelanggan = [
  {id:1, no:'LAY-0001', nama:'Budi Santoso',      hp:'08123456789', paket:'GAMERS 30MB', harga:280000, status:'aktif',    jatuh_tempo:'2026-05-20'},
  {id:2, no:'LAY-0002', nama:'Siti Rahayu',        hp:'08234567890', paket:'LITE 20MB',   harga:220000, status:'aktif',    jatuh_tempo:'2026-05-15'},
  {id:3, no:'LAY-0003', nama:'Ahmad Fauzi',         hp:'08345678901', paket:'GAMERS 30MB', harga:280000, status:'isolir',   jatuh_tempo:'2026-04-10'},
  {id:4, no:'LAY-0004', nama:'Dewi Lestari',        hp:'08456789012', paket:'LITE 10MB',   harga:150000, status:'menunggu', jatuh_tempo:'2026-05-25'},
  {id:5, no:'LAY-0005', nama:'Rizky Firmansyah',    hp:'08567890123', paket:'BISNIS 100M', harga:650000, status:'aktif',    jatuh_tempo:'2026-05-05'},
  {id:6, no:'LAY-0006', nama:'Nia Kurniawati',      hp:'08678901234', paket:'LITE 20MB',   harga:220000, status:'free',     jatuh_tempo:'2026-05-18'},
  {id:7, no:'LAY-0007', nama:'Doni Prabowo',        hp:'08789012345', paket:'GAMERS 40MB', harga:285000, status:'aktif',    jatuh_tempo:'2026-05-12'},
  {id:8, no:'LAY-0008', nama:'Ratna Sari',          hp:'08890123456', paket:'LITE 10MB',   harga:150000, status:'non_aktif',jatuh_tempo:'2026-03-20'},
  {id:9, no:'LAY-0009', nama:'Hendra Wijaya',       hp:'08901234567', paket:'GAMERS 100M', harga:385000, status:'aktif',    jatuh_tempo:'2026-05-08'},
  {id:10,no:'LAY-0010', nama:'Melati Putri',        hp:'08012345678', paket:'LITE 15MB',   harga:150000, status:'aktif',    jatuh_tempo:'2026-05-22'},
  {id:11,no:'LAY-0011', nama:'Surya Darma',         hp:'08123456780', paket:'GAMERS 150M', harga:585000, status:'isolir',   jatuh_tempo:'2026-04-05'},
  {id:12,no:'LAY-0012', nama:'Indah Permata',       hp:'08234567891', paket:'LITE 10MB',   harga:150000, status:'menunggu', jatuh_tempo:'2026-05-28'},
];

let pelangganFilter = 'semua';
let pelangganPage = 1;

const STATUS_LABELS = {
  aktif:'Aktif', non_aktif:'Non-Aktif',
  menunggu:'Menunggu', free:'Free', isolir:'Isolir'
};
const STATUS_CLASSES = {
  aktif:'aktif', non_aktif:'isolir',
  menunggu:'pending', free:'free', isolir:'isolir'
};

function switchPelangganTab(tab) {
  pelangganFilter = tab;
  pelangganPage = 1;

  // Update active tab button
  document.querySelectorAll('.status-tab').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.getElementById('stab-'+tab);
  if (activeBtn) activeBtn.classList.add('active');

  // Update subtitle
  const subtitleMap = {
    semua:'Menampilkan semua pelanggan', aktif:'Pelanggan dengan status Aktif',
    'non-aktif':'Pelanggan Non-Aktif', menunggu:'Pelanggan dalam antrian pemasangan',
    free:'Pelanggan dengan paket gratis', isolir:'Pelanggan yang diisolir',
    tambah:'Form tambah pelanggan baru', whatsapp:'Kirim pesan WhatsApp massal',
    maps:'Peta sebaran pelanggan',
  };
  const subtitle = document.getElementById('pelanggan-subtitle');
  if (subtitle) subtitle.textContent = subtitleMap[tab] || 'Data Pelanggan';

  // Update table title
  const titleEl = document.getElementById('pelanggan-table-title');
  const tabTitles = {
    semua:'Semua Pelanggan', aktif:'Pelanggan Aktif', 'non-aktif':'Pelanggan Non-Aktif',
    menunggu:'Menunggu Aktivasi', free:'Pelanggan Free', isolir:'Pelanggan Isolir',
  };
  if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-users" style="color:var(--primary);margin-right:8px;"></i>${tabTitles[tab] || 'Data Pelanggan'}`;

  updatePelangganCountBadges();
  renderPelangganTable();
}

function updatePelangganCountBadges() {
  const counts = { semua: dataPelanggan.length };
  ['aktif','non_aktif','menunggu','free','isolir'].forEach(s => {
    counts[s] = dataPelanggan.filter(r => r.status === s).length;
  });
  const set = (id, val) => { const el=document.getElementById(id); if(el) el.textContent=val; };
  set('cnt-semua',    counts.semua);
  set('cnt-aktif',    counts.aktif);
  set('cnt-non-aktif',counts.non_aktif);
  set('cnt-menunggu', counts.menunggu);
  set('cnt-free',     counts.free);
  set('cnt-isolir',   counts.isolir);
  set('hdr-aktif',    counts.aktif);
  set('hdr-isolir',   counts.isolir);
  set('hdr-menunggu', counts.menunggu);
}

function renderPelangganTable() {
  const search = (
    (document.getElementById('pelanggan-search')?.value  || '') +
    (document.getElementById('pelanggan-search2')?.value || '')
  ).toLowerCase();
  const limit  = parseInt(document.getElementById('pelanggan-limit')?.value || '10');

  const statusMap = { 'non-aktif':'non_aktif' };
  const filterStatus = statusMap[pelangganFilter] || pelangganFilter;

  let filtered = dataPelanggan.filter(r => {
    const matchStatus = filterStatus === 'semua' || r.status === filterStatus;
    const matchSearch = !search || r.nama.toLowerCase().includes(search) ||
                        r.no.toLowerCase().includes(search) || r.hp.includes(search);
    return matchStatus && matchSearch;
  });

  const total = filtered.length;
  const lastPage = Math.max(1, Math.ceil(total / limit));
  if (pelangganPage > lastPage) pelangganPage = lastPage;
  const paged = filtered.slice((pelangganPage-1)*limit, pelangganPage*limit);

  const tbody = document.getElementById('tbody-pelanggan');
  if (!tbody) return;

  // Check jatuh tempo (highlight merah jika kurang dari 7 hari)
  const now = new Date(); now.setHours(0,0,0,0);
  tbody.innerHTML = paged.map((r, i) => {
    const jt = new Date(r.jatuh_tempo);
    const diff = Math.floor((jt - now) / 86400000);
    const jtClass = diff <= 7 && diff >= 0 ? 'style="color:var(--danger);font-weight:600;"' : '';
    const jtIcon  = diff <= 0 ? '⚠️ ' : diff <= 7 ? '🔔 ' : '';
    return `<tr>
      <td><input type="checkbox" class="pel-chk" value="${r.id}"></td>
      <td style="color:var(--primary);font-weight:500;">${(pelangganPage-1)*limit+i+1}.</td>
      <td><span style="color:var(--primary);font-weight:600;">${r.no}</span></td>
      <td><span style="font-weight:500;">${r.nama}</span></td>
      <td>${r.hp}</td>
      <td>${r.paket}</td>
      <td>Rp ${r.harga.toLocaleString('id-ID')}</td>
      <td><span class="badge ${STATUS_CLASSES[r.status]}">${STATUS_LABELS[r.status]}</span></td>
      <td ${jtClass}>${jtIcon}${r.jatuh_tempo}</td>
      <td>
        <div class="acsi-group">
          <button class="acsi-btn edit" onclick="editPelanggan(${r.id})" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
          <button class="acsi-btn del"  onclick="hapusPelanggan(${r.id},'${r.nama}')" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('') || `<tr><td colspan="10" style="text-align:center;padding:30px;color:var(--text-muted);">Tidak ada pelanggan ditemukan</td></tr>`;

  renderDtFooter('dt-footer-pelanggan', total, limit, pelangganPage, lastPage, paged.length, 'pelanggan');
}

// Override changePage untuk pelanggan
const _changePage = changePage;
window.changePage = function(type, page) {
  if (type === 'pelanggan') { pelangganPage = page; renderPelangganTable(); }
  else _changePage(type, page);
};

function editPelanggan(id) { showToast('Fitur edit pelanggan akan segera hadir', 'info'); }
function hapusPelanggan(id, nama) {
  showConfirmHapus(`Hapus pelanggan "<strong>${nama}</strong>"?`, () => {
    dataPelanggan = dataPelanggan.filter(r => r.id !== id);
    updatePelangganCountBadges();
    renderPelangganTable();
    showToast('Pelanggan berhasil dihapus', 'success');
  });
}
function isolirMasal() {
  const ids = [...document.querySelectorAll('.pel-chk:checked')].map(cb => parseInt(cb.value));
  if (!ids.length) { showToast('Pilih pelanggan yang akan diisolir', 'warning'); return; }
  dataPelanggan = dataPelanggan.map(r => ids.includes(r.id) ? {...r, status:'isolir'} : r);
  updatePelangganCountBadges();
  renderPelangganTable();
  showToast(`${ids.length} pelanggan berhasil diisolir`, 'success');
}
function exportData() { showToast('Export data sedang diproses...', 'info'); }
function kirimWhatsapp() { showToast('Fitur kirim WhatsApp akan segera hadir', 'info'); }

// ===== DATA DUMMY TAGIHAN =====
const now2 = new Date();
const bln  = now2.getMonth() + 1;
const thn  = now2.getFullYear();

let dataTagihan = [
  {id:1, no:'INV-20260501-0001', nama:'Budi Santoso',      paket:'GAMERS 30MB', total:280000, status:'belum_lunas', jt:'2026-05-20', tgl_bayar:'-',          metode:'-',        bulan:bln, tahun:thn},
  {id:2, no:'INV-20260501-0002', nama:'Siti Rahayu',        paket:'LITE 20MB',   total:220000, status:'lunas',       jt:'2026-05-15', tgl_bayar:'2026-05-03', metode:'transfer', bulan:bln, tahun:thn},
  {id:3, no:'INV-20260501-0003', nama:'Ahmad Fauzi',         paket:'GAMERS 30MB', total:280000, status:'belum_lunas', jt:'2026-04-10', tgl_bayar:'-',          metode:'-',        bulan:bln-1, tahun:thn},
  {id:4, no:'INV-20260501-0004', nama:'Dewi Lestari',        paket:'LITE 10MB',   total:150000, status:'belum_lunas', jt:'2026-05-25', tgl_bayar:'-',          metode:'-',        bulan:bln, tahun:thn},
  {id:5, no:'INV-20260501-0005', nama:'Rizky Firmansyah',    paket:'BISNIS 100M', total:650000, status:'lunas',       jt:'2026-05-05', tgl_bayar:'2026-05-01', metode:'qris',     bulan:bln, tahun:thn},
  {id:6, no:'INV-20260501-0006', nama:'Nia Kurniawati',      paket:'LITE 20MB',   total:220000, status:'lunas',       jt:'2026-05-18', tgl_bayar:'2026-04-30', metode:'tunai',    bulan:bln, tahun:thn},
  {id:7, no:'INV-20260501-0007', nama:'Doni Prabowo',        paket:'GAMERS 40MB', total:285000, status:'belum_lunas', jt:'2026-05-12', tgl_bayar:'-',          metode:'-',        bulan:bln, tahun:thn},
  {id:8, no:'INV-20260501-0008', nama:'Ratna Sari',          paket:'LITE 10MB',   total:150000, status:'belum_lunas', jt:'2026-03-20', tgl_bayar:'-',          metode:'-',        bulan:bln-2, tahun:thn},
  {id:9, no:'INV-20260501-0009', nama:'Hendra Wijaya',       paket:'GAMERS 100M', total:385000, status:'menunggu_konfirmasi', jt:'2026-05-08', tgl_bayar:'-', metode:'transfer', bulan:bln, tahun:thn},
  {id:10,no:'INV-20260501-0010', nama:'Melati Putri',        paket:'LITE 15MB',   total:150000, status:'lunas',       jt:'2026-05-22', tgl_bayar:'2026-04-28', metode:'qris',     bulan:bln, tahun:thn},
  {id:11,no:'INV-20260501-0011', nama:'Surya Darma',         paket:'GAMERS 150M', total:585000, status:'belum_lunas', jt:'2026-04-05', tgl_bayar:'-',          metode:'-',        bulan:bln-1, tahun:thn},
  {id:12,no:'INV-20260501-0012', nama:'Indah Permata',       paket:'LITE 10MB',   total:150000, status:'menunggu_konfirmasi', jt:'2026-05-28', tgl_bayar:'-', metode:'va',       bulan:bln, tahun:thn},
];

let tagihanFilter = 'semua';
let tagihanPage = 1;

const TAG_STATUS_LABEL = {
  lunas:'Lunas', belum_lunas:'Belum Lunas',
  menunggu_konfirmasi:'Menunggu', dibatalkan:'Batal'
};
const TAG_STATUS_CLASS = {
  lunas:'aktif', belum_lunas:'isolir',
  menunggu_konfirmasi:'pending', dibatalkan:'isolir'
};

function switchTagihanTab(tab) {
  tagihanFilter = tab;
  tagihanPage   = 1;

  document.querySelectorAll('[id^="ttab-"]').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.getElementById('ttab-'+tab);
  if (activeBtn) activeBtn.classList.add('active');

  const subtitles = {
    semua:'Semua tagihan', 'belum-bayar':'Tagihan yang belum dilunasi',
    'sudah-bayar':'Tagihan yang sudah lunas', 'jatuh-tempo':'Tagihan mendekati/melewati jatuh tempo',
    'bulan-ini':`Tagihan bulan ${bln}/${thn}`, tunggakan:'Tunggakan lebih dari 1 bulan',
    konfirmasi:'Menunggu konfirmasi pembayaran', riwayat:'Riwayat semua transaksi',
    hapus:'Kelola penghapusan tagihan',
  };
  const sub = document.getElementById('tagihan-subtitle');
  if (sub) sub.textContent = subtitles[tab] || 'Data Tagihan';

  const titles = {
    semua:'Semua Tagihan', 'belum-bayar':'Belum Bayar', 'sudah-bayar':'Sudah Bayar',
    'jatuh-tempo':'Jatuh Tempo', 'bulan-ini':'Tagihan Bulan Ini',
    tunggakan:'Tunggakan', konfirmasi:'Konfirmasi Pembayaran',
    riwayat:'Riwayat Tagihan', hapus:'Hapus Tagihan',
  };
  const titleEl = document.getElementById('tagihan-table-title');
  if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-file-invoice-dollar" style="color:var(--primary);margin-right:8px;"></i>${titles[tab] || 'Tagihan'}`;

  updateTagihanCountBadges();
  renderTagihanTable();
}

function updateTagihanCountBadges() {
  const now3 = new Date(); now3.setHours(0,0,0,0);
  const c = {
    semua:      dataTagihan.length,
    belum:      dataTagihan.filter(r => r.status==='belum_lunas').length,
    lunas:      dataTagihan.filter(r => r.status==='lunas').length,
    jatuh:      dataTagihan.filter(r => {
                  const d = new Date(r.jt);
                  return r.status==='belum_lunas' && Math.floor((d-now3)/86400000) <= 7;
                }).length,
    bulan_ini:  dataTagihan.filter(r => r.bulan===bln && r.tahun===thn).length,
    tunggakan:  dataTagihan.filter(r => {
                  const d = new Date(r.jt);
                  return r.status==='belum_lunas' && d < now3;
                }).length,
    konfirmasi: dataTagihan.filter(r => r.status==='menunggu_konfirmasi').length,
  };
  const s = (id, v) => { const el=document.getElementById(id); if(el) el.textContent=v; };
  s('tcnt-semua', c.semua); s('tcnt-belum-bayar', c.belum);
  s('tcnt-sudah-bayar', c.lunas); s('tcnt-jatuh-tempo', c.jatuh);
  s('tcnt-bulan-ini', c.bulan_ini); s('tcnt-tunggakan', c.tunggakan);
  s('tcnt-konfirmasi', c.konfirmasi);
  s('hdr-belum', c.belum); s('hdr-lunas', c.lunas); s('hdr-tunggak', c.tunggakan);
}

function renderTagihanTable() {
  const search = (
    (document.getElementById('tagihan-search')?.value  || '') +
    (document.getElementById('tagihan-search2')?.value || '')
  ).toLowerCase();
  const limit = parseInt(document.getElementById('tagihan-limit')?.value || '10');
  const now3 = new Date(); now3.setHours(0,0,0,0);

  let filtered = dataTagihan.filter(r => {
    const matchSearch = !search || r.no.toLowerCase().includes(search) ||
                        r.nama.toLowerCase().includes(search) || r.paket.toLowerCase().includes(search);
    let matchFilter = true;
    const jt = new Date(r.jt);
    const diff = Math.floor((jt - now3) / 86400000);
    switch (tagihanFilter) {
      case 'belum-bayar':  matchFilter = r.status === 'belum_lunas'; break;
      case 'sudah-bayar':  matchFilter = r.status === 'lunas'; break;
      case 'jatuh-tempo':  matchFilter = r.status === 'belum_lunas' && diff <= 7; break;
      case 'bulan-ini':    matchFilter = r.bulan === bln && r.tahun === thn; break;
      case 'tunggakan':    matchFilter = r.status === 'belum_lunas' && jt < now3; break;
      case 'konfirmasi':   matchFilter = r.status === 'menunggu_konfirmasi'; break;
      case 'riwayat':      matchFilter = r.status === 'lunas'; break;
      case 'hapus':        matchFilter = r.status === 'dibatalkan' || r.status === 'belum_lunas'; break;
    }
    return matchSearch && matchFilter;
  });

  const total = filtered.length;
  const lastPage = Math.max(1, Math.ceil(total / limit));
  if (tagihanPage > lastPage) tagihanPage = lastPage;
  const paged = filtered.slice((tagihanPage-1)*limit, tagihanPage*limit);

  const tbody = document.getElementById('tbody-tagihan');
  if (!tbody) return;
  tbody.innerHTML = paged.map((r, i) => {
    const jt = new Date(r.jt); const diff = Math.floor((jt - now3) / 86400000);
    const jtClass = r.status==='belum_lunas' && diff<=7 && diff>=0 ? 'style="color:var(--danger);font-weight:600;"' : '';
    const jtWarn  = r.status==='belum_lunas' && diff<=0 ? '⚠️ ' : r.status==='belum_lunas' && diff<=7 ? '🔔 ' : '';
    const isKonfirmasi = r.status === 'menunggu_konfirmasi';
    return `<tr>
      <td><input type="checkbox" class="tag-chk" value="${r.id}"></td>
      <td style="color:var(--primary);font-weight:500;">${(tagihanPage-1)*limit+i+1}.</td>
      <td style="color:var(--primary);font-weight:600;font-size:12px;">${r.no}</td>
      <td>${r.nama}</td>
      <td>${r.paket}</td>
      <td style="font-weight:600;">Rp ${r.total.toLocaleString('id-ID')}</td>
      <td><span class="badge ${TAG_STATUS_CLASS[r.status]}">${TAG_STATUS_LABEL[r.status]}</span></td>
      <td ${jtClass}>${jtWarn}${r.jt}</td>
      <td style="font-size:12px;">${r.tgl_bayar}</td>
      <td>${r.metode !== '-' ? `<span class="metode-badge">${r.metode}</span>` : '-'}</td>
      <td>
        <div class="acsi-group">
          ${isKonfirmasi ? `<button class="acsi-btn" style="background:rgba(14,173,105,0.12);color:var(--success);" onclick="konfirmasiTagihan(${r.id})" title="Konfirmasi"><i class="fa-solid fa-check-double"></i></button>` : ''}
          ${r.status==='belum_lunas' ? `<button class="acsi-btn" style="background:rgba(67,97,238,0.12);color:var(--primary);" onclick="bayarTagihan(${r.id})" title="Bayar"><i class="fa-solid fa-money-bill-wave"></i></button>` : ''}
          <button class="acsi-btn edit" onclick="editTagihanFn(${r.id})" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
          <button class="acsi-btn del" onclick="hapusTagihanFn(${r.id},'${r.no}')" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('') || `<tr><td colspan="11" style="text-align:center;padding:30px;color:var(--text-muted);">Tidak ada tagihan ditemukan</td></tr>`;

  renderDtFooter('dt-footer-tagihan', total, limit, tagihanPage, lastPage, paged.length, 'tagihan_dt');
}

// Extend changePage
const _changePage2 = window.changePage;
window.changePage = function(type, page) {
  if (type === 'tagihan_dt') { tagihanPage = page; renderTagihanTable(); }
  else _changePage2(type, page);
};

function bayarTagihan(id) {
  showConfirmHapus(`Tandai tagihan <strong>#${id}</strong> sebagai <strong>Lunas</strong>?`, () => {
    const r = dataTagihan.find(x => x.id===id);
    if (r) { r.status='lunas'; r.tgl_bayar=new Date().toISOString().slice(0,10); r.metode='tunai'; }
    updateTagihanCountBadges(); renderTagihanTable();
    showToast('Tagihan berhasil ditandai Lunas', 'success');
  });
  document.getElementById('confirm-hapus-btn').innerHTML = '<i class="fa-solid fa-check"></i> Ya, Lunas';
  document.getElementById('confirm-hapus-btn').className = 'toolbar-btn btn-success';
}
function konfirmasiTagihan(id) {
  const r = dataTagihan.find(x => x.id===id);
  if (r) { r.status='lunas'; r.tgl_bayar=new Date().toISOString().slice(0,10); }
  updateTagihanCountBadges(); renderTagihanTable();
  showToast('Pembayaran berhasil dikonfirmasi', 'success');
}
function editTagihanFn(id) { showToast('Edit tagihan akan segera hadir', 'info'); }
function hapusTagihanFn(id, no) {
  showConfirmHapus(`Hapus tagihan <strong>${no}</strong>?`, () => {
    dataTagihan = dataTagihan.filter(r => r.id !== id);
    updateTagihanCountBadges(); renderTagihanTable();
    showToast('Tagihan berhasil dihapus', 'success');
  });
}
function generateTagihanMasal() { showToast('Generate tagihan masal sedang diproses...', 'info'); }
function exportTagihan() { showToast('Export tagihan sedang diproses...', 'info'); }
function cetakTagihan() { showToast('Menyiapkan dokumen cetak...', 'info'); }

// ===== KEUANGAN =====
let dataMasuk = [
  {id:1,tgl:'2026-05-01',ket:'Tagihan - Budi Santoso',   kat:'Tagihan',   jml:280000},
  {id:2,tgl:'2026-05-01',ket:'Tagihan - Siti Rahayu',    kat:'Tagihan',   jml:220000},
  {id:3,tgl:'2026-05-02',ket:'Tagihan - Rizky F.',        kat:'Tagihan',   jml:650000},
  {id:4,tgl:'2026-05-02',ket:'Tagihan - Nia K.',          kat:'Tagihan',   jml:220000},
  {id:5,tgl:'2026-05-03',ket:'Tagihan - Hendra W.',       kat:'Tagihan',   jml:385000},
];
let dataKeluar = [
  {id:1,tgl:'2026-05-01',ket:'Biaya Hosting Server',     kat:'Operasional',jml:500000},
  {id:2,tgl:'2026-05-02',ket:'Pembelian Kabel FO',        kat:'Infrastruktur',jml:1200000},
  {id:3,tgl:'2026-05-03',ket:'Gaji Teknisi',              kat:'Gaji',       jml:1500000},
];

function switchKeuanganTab(tab) {
  ['pemasukan','pengeluaran','laporan'].forEach(t => {
    document.getElementById('keu-'+t).style.display = t===tab ? '' : 'none';
    document.getElementById('ktab-'+t).classList.toggle('active', t===tab);
  });
  const subs = {pemasukan:'Data pemasukan dari tagihan & transaksi', pengeluaran:'Data pengeluaran operasional', laporan:'Ringkasan laporan keuangan'};
  const s = document.getElementById('keuangan-subtitle'); if(s) s.textContent = subs[tab]||'';
  if (tab==='pemasukan') renderKeuanganTable('masuk');
  if (tab==='pengeluaran') renderKeuanganTable('keluar');
  updateKeuanganHeader();
}

function updateKeuanganHeader() {
  const totalMasuk  = dataMasuk.reduce((a,r)=>a+r.jml,0);
  const totalKeluar = dataKeluar.reduce((a,r)=>a+r.jml,0);
  const m=document.getElementById('hdr-masuk'), k=document.getElementById('hdr-keluar');
  if(m) m.textContent = 'Rp '+totalMasuk.toLocaleString('id-ID');
  if(k) k.textContent = 'Rp '+totalKeluar.toLocaleString('id-ID');
}

function renderKeuanganTable(type) {
  const data = type==='masuk' ? dataMasuk : dataKeluar;
  const tbody = document.getElementById('tbody-'+type);
  if (!tbody) return;
  tbody.innerHTML = data.map((r,i) => `<tr>
    <td style="color:var(--primary);font-weight:500;">${i+1}.</td>
    <td>${r.tgl}</td>
    <td>${r.ket}</td>
    <td><span class="metode-badge">${r.kat}</span></td>
    <td style="font-weight:600;color:${type==='masuk'?'var(--success)':'var(--danger)'};">Rp ${r.jml.toLocaleString('id-ID')}</td>
    <td><div class="acsi-group">
      <button class="acsi-btn edit" onclick="showToast('Edit segera hadir','info')"><i class="fa-solid fa-pen-to-square"></i></button>
      <button class="acsi-btn del" onclick="showToast('Hapus segera hadir','info')"><i class="fa-solid fa-trash"></i></button>
    </div></td>
  </tr>`).join('') || `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-muted);">Tidak ada data</td></tr>`;
  const footer = document.getElementById('dt-footer-'+type);
  if (footer) footer.innerHTML = `<span>Showing 1 to ${data.length} of ${data.length} entries</span>`;
}

// ===== MASTER =====
let dataODC = [
  {id:1,nama:'ODC-POS1',  lokasi:'Jl. Merdeka No.1',    kap:32, terpakai:18, status:'aktif'},
  {id:2,nama:'ODC-GAYUH', lokasi:'Jl. Gayuh Raya No.5', kap:48, terpakai:31, status:'aktif'},
  {id:3,nama:'ODC-TIMUR', lokasi:'Jl. Timur Indah No.3',kap:32, terpakai:5,  status:'aktif'},
];
let dataODP = [
  {id:1,nama:'ODP-POS1-01', odc:'ODC-POS1',  lokasi:'Rumah Pak Budi',  port:8, terisi:6, status:'aktif'},
  {id:2,nama:'ODP-POS1-02', odc:'ODC-POS1',  lokasi:'Perumahan Indah', port:8, terisi:3, status:'aktif'},
  {id:3,nama:'ODP-GAYUH-01',odc:'ODC-GAYUH', lokasi:'Ruko Gayuh 1',    port:8, terisi:8, status:'penuh'},
];

function switchMasterTab(tab) {
  document.getElementById('master-odc').style.display = tab==='odc' ? '' : 'none';
  document.getElementById('master-odp').style.display = tab==='odp' ? '' : 'none';
  document.getElementById('mtab-odc').classList.toggle('active', tab==='odc');
  document.getElementById('mtab-odp').classList.toggle('active', tab==='odp');
  const s = document.getElementById('master-subtitle');
  if(s) s.textContent = tab==='odc' ? 'Data Optical Distribution Cabinet' : 'Data Optical Distribution Point';
  if (tab==='odc') renderODCTable();
  if (tab==='odp') renderODPTable();
}

function renderODCTable() {
  const tbody = document.getElementById('tbody-odc'); if(!tbody) return;
  tbody.innerHTML = dataODC.map((r,i) => `<tr>
    <td style="color:var(--primary);font-weight:500;">${i+1}.</td>
    <td style="font-weight:600;color:var(--primary);">${r.nama}</td>
    <td>${r.lokasi}</td>
    <td style="text-align:center;">${r.kap}</td>
    <td style="text-align:center;">
      <div style="display:flex;align-items:center;gap:6px;">
        <div style="flex:1;background:var(--body-bg);border-radius:10px;height:7px;">
          <div style="width:${Math.round(r.terpakai/r.kap*100)}%;background:${r.terpakai/r.kap>0.8?'var(--danger)':'var(--success)'};height:7px;border-radius:10px;"></div>
        </div>
        <span style="font-size:11px;font-weight:600;">${r.terpakai}/${r.kap}</span>
      </div>
    </td>
    <td><span class="badge aktif">${r.status}</span></td>
    <td><div class="acsi-group">
      <button class="acsi-btn edit" onclick="showToast('Edit ODC','info')"><i class="fa-solid fa-pen-to-square"></i></button>
      <button class="acsi-btn del" onclick="showToast('Hapus ODC','info')"><i class="fa-solid fa-trash"></i></button>
    </div></td>
  </tr>`).join('');
  const f=document.getElementById('dt-footer-odc'); if(f) f.innerHTML=`<span>Showing 1 to ${dataODC.length} of ${dataODC.length} entries</span>`;
}

function renderODPTable() {
  const tbody = document.getElementById('tbody-odp'); if(!tbody) return;
  const penuhStyle = r => r.status==='penuh'?'var(--danger)':'var(--success)';
  tbody.innerHTML = dataODP.map((r,i) => `<tr>
    <td style="color:var(--primary);font-weight:500;">${i+1}.</td>
    <td style="font-weight:600;color:var(--primary);">${r.nama}</td>
    <td><span class="metode-badge">${r.odc}</span></td>
    <td>${r.lokasi}</td>
    <td style="text-align:center;">${r.port}</td>
    <td style="text-align:center;font-weight:600;color:${penuhStyle(r)};">${r.terisi}</td>
    <td><span class="badge ${r.status==='aktif'?'aktif':r.status==='penuh'?'isolir':'pending'}">${r.status}</span></td>
    <td><div class="acsi-group">
      <button class="acsi-btn edit" onclick="showToast('Edit ODP','info')"><i class="fa-solid fa-pen-to-square"></i></button>
      <button class="acsi-btn del" onclick="showToast('Hapus ODP','info')"><i class="fa-solid fa-trash"></i></button>
    </div></td>
  </tr>`).join('');
  const f=document.getElementById('dt-footer-odp'); if(f) f.innerHTML=`<span>Showing 1 to ${dataODP.length} of ${dataODP.length} entries</span>`;
}

// ===== ROUTER =====
let dataRouter = [
  {id:1,nama:'Router POS1',   ip:'192.168.1.1',  user:'admin',port:8728,status:'online', last:'2026-05-01 10:45'},
  {id:2,nama:'Router GAYUH',  ip:'192.168.10.1', user:'admin',port:8728,status:'online', last:'2026-05-01 10:44'},
  {id:3,nama:'Router TIMUR',  ip:'192.168.20.1', user:'mikrotik',port:8728,status:'online',last:'2026-05-01 10:43'},
];
const ROUTER_TABS = {routers:'Daftar Router',customer:'Customer PPPoE',pemakaian:'Pemakaian Internet',shedule:'Jadwal Reboot',monitoring:'Monitoring Real-time'};
const ROUTER_ICONS = {routers:'fa-server',customer:'fa-user-gear',pemakaian:'fa-chart-line',shedule:'fa-calendar-check',monitoring:'fa-display'};

function switchRouterTab(tab) {
  Object.keys(ROUTER_TABS).forEach(t => {
    const btn = document.getElementById('rtab-'+t);
    if(btn) btn.classList.toggle('active', t===tab);
  });
  const sub = document.getElementById('router-subtitle');
  const subs = {routers:'Daftar perangkat router MikroTik',customer:'Manajemen koneksi PPPoE pelanggan',pemakaian:'Monitoring penggunaan bandwidth',shedule:'Jadwal restart & reboot otomatis',monitoring:'Monitoring jaringan real-time'};
  if(sub) sub.textContent = subs[tab]||'';
  const title = document.getElementById('router-table-title');
  if(title) title.innerHTML = `<i class="fa-solid ${ROUTER_ICONS[tab]||'fa-network-wired'}" style="color:var(--primary);margin-right:8px;"></i>${ROUTER_TABS[tab]||'Router'}`;
  if (tab==='routers') renderRouterTable();
  else {
    const tbody = document.getElementById('tbody-router'); if(!tbody) return;
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--text-muted);"><i class="fa-solid ${ROUTER_ICONS[tab]}" style="font-size:32px;display:block;margin-bottom:10px;opacity:0.3;"></i>Fitur ${ROUTER_TABS[tab]} akan tersedia segera</td></tr>`;
    const f=document.getElementById('dt-footer-router'); if(f) f.innerHTML='';
  }
}

function renderRouterTable() {
  const tbody = document.getElementById('tbody-router'); if(!tbody) return;
  tbody.innerHTML = dataRouter.map((r,i) => `<tr>
    <td style="color:var(--primary);font-weight:500;">${i+1}.</td>
    <td style="font-weight:600;">${r.nama}</td>
    <td style="font-family:monospace;color:var(--primary);">${r.ip}</td>
    <td>${r.user}</td>
    <td>${r.port}</td>
    <td><span class="online-dot"></span><span class="badge aktif">${r.status}</span></td>
    <td style="font-size:12px;color:var(--text-muted);">${r.last}</td>
    <td><div class="acsi-group">
      <button class="acsi-btn" style="background:rgba(67,97,238,0.1);color:var(--primary);" onclick="showToast('Koneksi ke '+r.nama,'info')" title="Koneksi"><i class="fa-solid fa-plug"></i></button>
      <button class="acsi-btn edit" onclick="showToast('Edit router','info')" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
    </div></td>
  </tr>`).join('');
  const f=document.getElementById('dt-footer-router'); if(f) f.innerHTML=`<span>Showing 1 to ${dataRouter.length} of ${dataRouter.length} entries</span>`;
}

// ===== PENGATURAN =====
const PENGATURAN_TABS = ['perusahaan','tentang','rekening','syarat','privasi','logs','backup','lainnya'];
const PENGATURAN_CONTENT = {
  perusahaan: `<div class="settings-form animate d1"><h3 class="settings-section-title"><i class="fa-solid fa-building"></i> Profil Perusahaan</h3><div class="form-row"><div class="form-group"><label>Nama Perusahaan</label><input class="form-control" value="PT. Gayuh Media Informatika"></div><div class="form-group"><label>Singkatan</label><input class="form-control" value="GMI"></div></div><div class="form-row"><div class="form-group"><label>Email</label><input class="form-control" value="info@gmi.net.id" type="email"></div><div class="form-group"><label>Telepon</label><input class="form-control" value="+62 812 3456 7890"></div></div><div class="form-group"><label>Alamat</label><textarea class="form-control" rows="2">Jl. Raya Gayuh No. 88, Kota Billing, Jawa</textarea></div><div class="form-group"><label>Website</label><input class="form-control" value="https://gmi.net.id"></div><div style="display:flex;justify-content:flex-end;margin-top:8px;"><button class="toolbar-btn btn-primary" onclick="showToast('Pengaturan perusahaan disimpan','success')"><i class="fa-solid fa-save"></i> Simpan Perubahan</button></div></div>`,
  tentang: `<div class="settings-form animate d1"><h3 class="settings-section-title"><i class="fa-solid fa-circle-info"></i> Tentang Perusahaan</h3><div class="form-group"><label>Deskripsi Singkat</label><textarea class="form-control" rows="3">GMI adalah penyedia layanan internet terpercaya sejak 2015, melayani ribuan pelanggan rumahan dan bisnis.</textarea></div><div class="form-group"><label>Tahun Berdiri</label><input class="form-control" value="2015"></div><div style="display:flex;justify-content:flex-end;margin-top:8px;"><button class="toolbar-btn btn-primary" onclick="showToast('Disimpan','success')"><i class="fa-solid fa-save"></i> Simpan</button></div></div>`,
  rekening: `<div class="settings-form animate d1"><h3 class="settings-section-title"><i class="fa-solid fa-building-columns"></i> Rekening Bank</h3><div class="form-row"><div class="form-group"><label>Nama Bank</label><select class="form-control"><option>BCA</option><option>BRI</option><option>Mandiri</option><option>BNI</option></select></div><div class="form-group"><label>No. Rekening</label><input class="form-control" value="1234567890"></div></div><div class="form-group"><label>Atas Nama</label><input class="form-control" value="PT. Gayuh Media Informatika"></div><div style="display:flex;justify-content:flex-end;margin-top:8px;"><button class="toolbar-btn btn-primary" onclick="showToast('Rekening disimpan','success')"><i class="fa-solid fa-save"></i> Simpan</button></div></div>`,
  syarat: `<div class="settings-form animate d1"><h3 class="settings-section-title"><i class="fa-solid fa-file-contract"></i> Syarat dan Ketentuan</h3><div class="form-group"><textarea class="form-control" rows="10">1. Pelanggan wajib membayar tagihan sebelum tanggal jatuh tempo.\n2. Layanan dapat diisolir jika tagihan tidak dibayar lebih dari 7 hari.\n3. GMI berhak mengubah ketentuan layanan sewaktu-waktu dengan pemberitahuan sebelumnya.\n4. Pelanggan bertanggung jawab atas penggunaan layanan di area mereka.\n5. Garansi uptime layanan adalah 99% per bulan.</textarea></div><div style="display:flex;justify-content:flex-end;margin-top:8px;"><button class="toolbar-btn btn-primary" onclick="showToast('Disimpan','success')"><i class="fa-solid fa-save"></i> Simpan</button></div></div>`,
  privasi: `<div class="settings-form animate d1"><h3 class="settings-section-title"><i class="fa-solid fa-shield-halved"></i> Kebijakan Privasi</h3><div class="form-group"><textarea class="form-control" rows="10">GMI berkomitmen untuk melindungi privasi data pelanggan.\n\n1. Data pribadi hanya digunakan untuk keperluan layanan.\n2. Data tidak akan dijual atau dibagikan ke pihak ketiga.\n3. Pelanggan dapat meminta penghapusan data kapan saja.\n4. Kami menggunakan enkripsi untuk melindungi data sensitif.</textarea></div><div style="display:flex;justify-content:flex-end;margin-top:8px;"><button class="toolbar-btn btn-primary" onclick="showToast('Disimpan','success')"><i class="fa-solid fa-save"></i> Simpan</button></div></div>`,
  logs: `<div class="table-card animate d1"><div class="card-top"><h3><i class="fa-solid fa-scroll" style="color:var(--danger);margin-right:8px;"></i>System Logs</h3><button class="toolbar-btn btn-danger" style="font-size:12px;padding:6px 14px;" onclick="showToast('Log dibersihkan','success')"><i class="fa-solid fa-trash"></i> Bersihkan Log</button></div><div class="card-body p0"><table class="data-table"><thead><tr><th>Waktu</th><th>Level</th><th>Modul</th><th>Pesan</th></tr></thead><tbody><tr><td>2026-05-01 10:45:22</td><td><span class="badge aktif">INFO</span></td><td>Auth</td><td>User admin berhasil login</td></tr><tr><td>2026-05-01 10:30:11</td><td><span class="badge aktif">INFO</span></td><td>Tagihan</td><td>Generate tagihan bulan Mei berhasil (12 tagihan)</td></tr><tr><td>2026-05-01 09:15:44</td><td><span class="badge pending">WARNING</span></td><td>Router</td><td>Router TIMUR: ping timeout (retry 1/3)</td></tr><tr><td>2026-05-01 08:00:01</td><td><span class="badge aktif">INFO</span></td><td>System</td><td>Backup otomatis berhasil dijalankan</td></tr></tbody></table></div></div>`,
  backup: `<div class="settings-form animate d1"><h3 class="settings-section-title"><i class="fa-solid fa-database"></i> Backup & Restore</h3><div class="backup-option-grid"><div class="backup-option"><i class="fa-solid fa-cloud-arrow-up" style="font-size:28px;color:var(--primary);margin-bottom:8px;display:block;"></i><h4>Backup Sekarang</h4><p>Buat backup database saat ini</p><button class="toolbar-btn btn-primary" onclick="showToast('Backup sedang diproses...','info')"><i class="fa-solid fa-download"></i> Backup</button></div><div class="backup-option"><i class="fa-solid fa-cloud-arrow-down" style="font-size:28px;color:var(--success);margin-bottom:8px;display:block;"></i><h4>Restore Data</h4><p>Pulihkan data dari file backup</p><button class="toolbar-btn btn-success" onclick="showToast('Pilih file backup','info')"><i class="fa-solid fa-upload"></i> Restore</button></div><div class="backup-option"><i class="fa-solid fa-clock-rotate-left" style="font-size:28px;color:var(--warning);margin-bottom:8px;display:block;"></i><h4>Backup Otomatis</h4><p>Jadwalkan backup harian</p><select class="form-control" style="margin-top:8px;"><option>Setiap hari pukul 02:00</option><option>Setiap minggu</option></select></div></div></div>`,
  lainnya: `<div class="settings-form animate d1"><h3 class="settings-section-title"><i class="fa-solid fa-ellipsis"></i> Pengaturan Lainnya</h3><div class="form-group"><label>Zona Waktu</label><select class="form-control"><option>Asia/Jakarta (WIB)</option><option>Asia/Makassar (WITA)</option><option>Asia/Jayapura (WIT)</option></select></div><div class="form-group"><label>Format Tanggal</label><select class="form-control"><option>DD-MM-YYYY</option><option>YYYY-MM-DD</option></select></div><div class="form-group"><label>Mata Uang</label><select class="form-control"><option>IDR (Rupiah)</option></select></div><div class="form-group"><label>Bahasa Sistem</label><select class="form-control"><option>Bahasa Indonesia</option><option>English</option></select></div><div style="display:flex;justify-content:flex-end;margin-top:8px;"><button class="toolbar-btn btn-primary" onclick="showToast('Pengaturan disimpan','success')"><i class="fa-solid fa-save"></i> Simpan</button></div></div>`,
};

function switchPengaturanTab(tab) {
  PENGATURAN_TABS.forEach(t => {
    const btn = document.getElementById('ptab-'+t);
    if(btn) btn.classList.toggle('active', t===tab);
  });
  const subtitles = {perusahaan:'Profil dan identitas perusahaan',tentang:'Deskripsi tentang perusahaan',rekening:'Data rekening pembayaran',syarat:'Syarat dan ketentuan layanan',privasi:'Kebijakan privasi pengguna',logs:'Log aktivitas sistem',backup:'Backup dan restore database',lainnya:'Konfigurasi tambahan'};
  const s = document.getElementById('pengaturan-subtitle'); if(s) s.textContent = subtitles[tab]||'';
  const content = document.getElementById('pengaturan-content');
  if (content) content.innerHTML = PENGATURAN_CONTENT[tab] || `<div style="text-align:center;padding:40px;color:var(--text-muted);">Konten sedang disiapkan...</div>`;
}

// ===== WEBSITE =====
let dataSlide = [
  {id:1, judul:'Selamat Datang di GMI',  sub:'Internet Cepat & Terpercaya', img:'https://picsum.photos/seed/slide1/800/300', urutan:1, status:'aktif'},
  {id:2, judul:'Promo Paket LITE',        sub:'Mulai dari Rp 100.000/bulan',  img:'https://picsum.photos/seed/slide2/800/300', urutan:2, status:'aktif'},
  {id:3, judul:'GAMERS Edition',          sub:'Speed up to 150 Mbps',          img:'https://picsum.photos/seed/slide3/800/300', urutan:3, status:'aktif'},
];
let dataProduk = [
  {id:1, nama:'Paket LITE 10Mbps',   kat:'Internet Rumah', harga:100000, desk:'Cocok untuk browsing & streaming',    tampil:'Ya', status:'aktif'},
  {id:2, nama:'Paket LITE 20Mbps',   kat:'Internet Rumah', harga:150000, desk:'Streaming HD tanpa buffering',        tampil:'Ya', status:'aktif'},
  {id:3, nama:'Paket GAMERS 40Mbps', kat:'Internet Rumah', harga:285000, desk:'Khusus gaming, ping rendah',          tampil:'Ya', status:'aktif'},
  {id:4, nama:'Paket Bisnis 100Mbps',kat:'Internet Bisnis', harga:650000,desk:'Dedicated line untuk kantor',         tampil:'Ya', status:'aktif'},
  {id:5, nama:'Instalasi',           kat:'Jasa',           harga:300000, desk:'Biaya pemasangan perangkat',          tampil:'Tidak', status:'aktif'},
];
let produkPage = 1;

function switchWebsiteTab(tab) {
  document.getElementById('website-slideshow').style.display = tab==='slideshow' ? '' : 'none';
  document.getElementById('website-produk').style.display    = tab==='produk'    ? '' : 'none';
  document.getElementById('wtab-slideshow').classList.toggle('active', tab==='slideshow');
  document.getElementById('wtab-produk').classList.toggle('active', tab==='produk');
  const sub = document.getElementById('website-subtitle');
  if (sub) sub.textContent = tab==='slideshow' ? 'Kelola slide banner website publik' : 'Kelola produk dan jasa yang ditampilkan di website';
  if (tab==='slideshow') renderSlideGrid();
  if (tab==='produk') renderProdukTable();
}

function renderSlideGrid() {
  const container = document.getElementById('slide-grid-container');
  if (!container) return;
  if (!dataSlide.length) { container.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted);">Belum ada slide</div>`; return; }
  container.innerHTML = dataSlide.sort((a,b)=>a.urutan-b.urutan).map(s => `
    <div class="slide-card ${s.status==='non_aktif'?'slide-inactive':''}">
      <div class="slide-img-wrap">
        <img src="${s.img}" alt="${s.judul}" onerror="this.src='https://picsum.photos/seed/${s.id}/800/300'">
        <span class="slide-order">#${s.urutan}</span>
        <span class="slide-status-badge ${s.status==='aktif'?'aktif':'isolir'}">${s.status==='aktif'?'Aktif':'Non Aktif'}</span>
      </div>
      <div class="slide-info">
        <h4>${s.judul}</h4>
        <p>${s.sub}</p>
        <div class="acsi-group" style="margin-top:10px;">
          <button class="acsi-btn edit" onclick="editSlide(${s.id})" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
          <button class="acsi-btn del" onclick="hapusSlide(${s.id},'${s.judul}')" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
    </div>
  `).join('');
}

function renderProdukTable() {
  const search = ((document.getElementById('produk-search')?.value||'')+(document.getElementById('produk-search2')?.value||'')).toLowerCase();
  const limit  = parseInt(document.getElementById('produk-limit')?.value||'10');
  const filtered = dataProduk.filter(r => !search || r.nama.toLowerCase().includes(search)||r.kat.toLowerCase().includes(search));
  const total = filtered.length;
  const lastPage = Math.max(1,Math.ceil(total/limit));
  if (produkPage>lastPage) produkPage=lastPage;
  const paged = filtered.slice((produkPage-1)*limit, produkPage*limit);

  const tbody = document.getElementById('tbody-produk');
  if (!tbody) return;
  tbody.innerHTML = paged.map((r,i) => `<tr>
    <td style="color:var(--primary);font-weight:500;">${(produkPage-1)*limit+i+1}.</td>
    <td><div class="produk-img-thumb"><i class="fa-solid fa-image" style="color:var(--text-muted);font-size:20px;"></i></div></td>
    <td style="font-weight:500;">${r.nama}</td>
    <td><span class="metode-badge">${r.kat}</span></td>
    <td>Rp ${r.harga.toLocaleString('id-ID')}</td>
    <td style="text-align:center;">${r.tampil}</td>
    <td><span class="badge ${r.status==='aktif'?'aktif':'isolir'}">${r.status==='aktif'?'Aktif':'Non Aktif'}</span></td>
    <td><div class="acsi-group">
      <button class="acsi-btn edit" onclick="editProduk(${r.id})" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
      <button class="acsi-btn del" onclick="hapusProduk(${r.id},'${r.nama}')" title="Hapus"><i class="fa-solid fa-trash"></i></button>
    </div></td>
  </tr>`).join('') || `<tr><td colspan="8" style="text-align:center;padding:28px;color:var(--text-muted);">Tidak ada produk</td></tr>`;

  renderDtFooter('dt-footer-produk', total, limit, produkPage, lastPage, paged.length, 'produk_dt');
}

const _cp3 = window.changePage;
window.changePage = function(type, page) {
  if (type==='produk_dt') { produkPage=page; renderProdukTable(); } else _cp3(type, page);
};

function saveSlide() {
  const judul = document.getElementById('f-slide-judul').value.trim();
  const img   = document.getElementById('f-slide-img').value.trim();
  if (!judul||!img) { showToast('Judul dan URL gambar wajib diisi','warning'); return; }
  dataSlide.push({id:Date.now(),judul,sub:document.getElementById('f-slide-sub').value,img,urutan:parseInt(document.getElementById('f-slide-urutan').value)||dataSlide.length+1,status:document.getElementById('f-slide-status').value});
  closeModal('modal-tambah-slide'); renderSlideGrid(); showToast('Slide berhasil ditambahkan','success');
}
function editSlide(id) { showToast('Edit slide akan segera hadir','info'); }
function hapusSlide(id, judul) {
  showConfirmHapus(`Hapus slide "<strong>${judul}</strong>"?`, ()=>{
    dataSlide=dataSlide.filter(r=>r.id!==id); renderSlideGrid(); showToast('Slide dihapus','success');
  });
}
function previewSlideImg() {
  const url = document.getElementById('f-slide-img').value;
  const prev = document.getElementById('slide-img-preview');
  const img  = document.getElementById('slide-preview-el');
  if (url) { img.src=url; prev.style.display=''; } else { prev.style.display='none'; }
}
function saveProduk() {
  const nama = document.getElementById('f-produk-nama').value.trim();
  const harga = parseFloat(document.getElementById('f-produk-harga').value);
  if (!nama||!harga) { showToast('Nama dan harga wajib diisi','warning'); return; }
  dataProduk.push({id:Date.now(),nama,kat:document.getElementById('f-produk-kat').value,harga,desk:document.getElementById('f-produk-desk').value,tampil:document.getElementById('f-produk-tampil').value==='yes'?'Ya':'Tidak',status:document.getElementById('f-produk-status').value});
  closeModal('modal-tambah-produk'); renderProdukTable(); showToast('Produk berhasil ditambahkan','success');
}
function editProduk(id) { showToast('Edit produk akan segera hadir','info'); }
function hapusProduk(id, nama) {
  showConfirmHapus(`Hapus produk "<strong>${nama}</strong>"?`, ()=>{
    dataProduk=dataProduk.filter(r=>r.id!==id); renderProdukTable(); showToast('Produk dihapus','success');
  });
}









// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  loadTheme();
  updateDateTime();
  setTimeout(animateCounters, 200);
  setTimeout(animateProgress, 400);
  setTimeout(initYearlyChart, 100);
  setTimeout(initPaymentDonut, 150);

  // Responsive sidebar auto-collapse
  if (window.innerWidth <= 1100) {
    document.getElementById('sidebar').classList.add('collapsed');
    document.getElementById('mainContent').classList.add('expanded');
  }

  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
      document.getElementById('sidebar').classList.remove('mobile-open');
      document.getElementById('overlay').classList.remove('active');
    }
  });
});
