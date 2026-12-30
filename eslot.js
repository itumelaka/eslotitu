// eSlot ITU — Hukuman Slot. App berasingan; backend & data dikongsi dengan eOuting (GAS + Google Sheets).
(function () {
  "use strict";

  const GAS_URL = "https://script.google.com/macros/s/AKfycbzPkL1HvQG0XnEyjwfXdtZ05luKIsrkKKjmvO9miH5TLS3NwWywxRIYNZqnPBNkH7LGDg/exec";
  const SESSION_KEY = "eslot_session_v1";
  const REMEMBER_KEY = "eslot_student_v1";
  const BIOSEKURITI = { lat: 2.3855556, lng: 102.0868333 };
  const RADIUS_M = 150;
  const MAX_ACCURACY_M = 100;
  const STATUS_LABEL = {
    DIJADUALKAN: "Belum lapor",
    LAPOR_DIRI: "Lapor diri",
    BERTUGAS: "Bertugas",
    SELESAI: "Selesai",
    TIDAK_HADIR: "Tidak hadir",
    TIDAK_LENGKAP: "Tidak lengkap",
    DIBATALKAN: "Dibatalkan"
  };
  const TUGAS_REBAN = "Bertugas di reban";
  const TUGAS_PILIHAN = [TUGAS_REBAN, "Kebersihan asrama", "Kebersihan surau", "Kebersihan dewan makan", "Kebersihan kelas / makmal", "Kawasan luar & landskap", "Bantu stor / pejabat"];
  const TUGAS_LAIN = "__lain__";
  const HARI = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
  const BULAN = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];

  const $ = (id) => document.getElementById(id);
  const state = {
    session: null,
    directory: null,
    group: "",
    status: null,
    dash: null,
    pengumuman: null,
    tab: "dashboard",
    selected: new Set(),
    tugasUtama: TUGAS_REBAN,
    tugasPelatih: {},
    tukar: "",
    dashFilter: "minggu",
    calMonth: "",
    calMode: "BERTUGAS",
    tarikhJenis: {},
    tanpaSekat: new Set(),
    tanpaBertugas: new Set(),
    histFilter: "",
    pelatihFilter: "aktif",
    busy: false
  };

  // ---------- util ----------
  function esc(value) {
    return String(value === undefined || value === null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function fmtDate(key, withDay) {
    const m = String(key || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return key || "-";
    const d = new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00+08:00`);
    return `${withDay ? HARI[d.getDay()] + ", " : ""}${Number(m[3])} ${BULAN[Number(m[2]) - 1].slice(0, 3)} ${m[1]}`;
  }

  function fmtTime(text) {
    const m = String(text || "").match(/(\d{2}):(\d{2})/);
    if (!m) return "-";
    let h = Number(m[1]);
    const ampm = h >= 12 ? "ptg" : "pg";
    if (h === 0) h = 12; else if (h > 12) h -= 12;
    return `${h}:${m[2]} ${ampm}`;
  }

  function todayKey() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function addDays(key, n) {
    const d = new Date(`${key}T12:00:00`);
    d.setDate(d.getDate() + n);
    const pad = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function badge(status) {
    return `<span class="eslot-badge ${esc(status)}">${esc(STATUS_LABEL[status] || status)}</span>`;
  }

  // Rekod daripada pelayan lama tiada medan tugas = reban.
  function tugasOf(r) { return (r && r.tugas) || TUGAS_REBAN; }
  function isSekat(r) { return Boolean(r && r.jenis === "SEKAT_OUTING"); }
  function badgeOf(r) { return isSekat(r) && r.status === "DIJADUALKAN" ? `<span class="eslot-badge SEKAT">Disekat</span>` : badge(r.status); }
  function julatOf(d) { return (d && d.julat_papar && d.julat_papar.length) ? d.julat_papar : ((d && d.hujung_minggu) || []); }
  function jenisLabel(r) { return isSekat(r) ? "🚫 Sekat outing" : `${isReban(r) ? "🐔" : "🧹"} ${esc(tugasOf(r))}${r && r.reban ? ` • Reban ${esc(r.reban)}` : ""}`; }
  function isReban(r) { return !r || r.tugas_reban !== false; }
  function tempatLapor(r) { return isReban(r) ? "Unit Biosekuriti" : "tempat tugas"; }

  function tugasOptions(value, first) {
    const list = TUGAS_PILIHAN.slice();
    if (value && value !== TUGAS_LAIN && list.indexOf(value) === -1) list.push(value);
    return (first ? `<option value="">${esc(first)}</option>` : "") +
      list.map((t) => `<option value="${esc(t)}" ${t === value ? "selected" : ""}>${esc(t)}</option>`).join("") +
      `<option value="${TUGAS_LAIN}">Lain-lain (taip sendiri)…</option>`;
  }

  // Pulangkan tugas dipilih; "Lain-lain" membuka popup teks. null = dibatalkan.
  async function bacaTugas(value) {
    if (value !== TUGAS_LAIN) return value;
    const text = window.ituPrompt
      ? await window.ituPrompt("Tulis tugas dan tempat, contohnya: Cuci tandas Blok C", "", { title: "Tugas Lain", okText: "Guna" })
      : window.prompt("Tulis tugas dan tempat:");
    const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 80).trim();
    return clean.length >= 3 ? clean : null;
  }

  function popup(ok, message, title) {
    if (window.ituAlert) {
      window.ituAlert(message, ok
        ? { title: title || "Berjaya", tone: "green", icon: "✓", okText: "OK" }
        : { title: title || "Tidak Berjaya", tone: "red", icon: "!", okText: "Faham" });
    } else {
      window.alert(message);
    }
  }

  function loading(text, sub, icon) { if (window.ituLoading) window.ituLoading.show(text, sub, icon); }
  function stopLoading() { if (window.ituLoading) window.ituLoading.hide(); }

  // ---------- API ----------
  async function parse(response) {
    const text = await response.text();
    let json;
    try { json = JSON.parse(text); } catch (e) { throw new Error("Pelayan tidak dapat dihubungi. Sila cuba lagi."); }
    if (!json.ok) {
      const msg = json.error || "Ralat pelayan.";
      throw new Error(/unknown action/i.test(msg) ? "Pelayan eSlot belum dikemas kini. Hubungi Admin." : msg);
    }
    return json.data;
  }

  async function apiGet(action) {
    const res = await fetch(`${GAS_URL}?action=${encodeURIComponent(action)}`, { cache: "no-store" });
    return parse(res);
  }

  async function apiPost(action, payload) {
    const res = await fetch(GAS_URL, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ action }, payload || {}))
    });
    return parse(res);
  }

  function creds() {
    const s = state.session;
    if (!s) return {};
    if (s.role === "student") return { role: "student", student_id: s.student_id, no_matrik: s.no_matrik };
    if (s.role === "admin") return { role: "admin", admin_id: s.admin_id || "", nama_admin: s.nama_admin || "", pin: s.pin };
    return { role: "warden", nama_warden: s.nama_warden, pin: s.pin };
  }

  // ---------- jam ----------
  function tick() {
    const d = new Date();
    $("todayDate").textContent = `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
    $("todayDay").textContent = HARI[d.getDay()];
    $("currentTime").textContent = d.toLocaleTimeString("en-GB");
  }

  // ---------- log masuk ----------
  function showPanel(role) {
    document.querySelectorAll("#accessScreen .access-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.panel === role);
    });
    document.querySelectorAll("[data-role-choice]").forEach((b) => b.classList.toggle("active", b.dataset.roleChoice === role));
    if (role === "student") loadDirectory();
    if (role === "warden") loadWardens();
    const panel = document.querySelector(`.access-panel[data-panel="${role}"]`);
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function loadDirectory() {
    if (state.directory) return;
    try {
      const dir = await apiGet("getStudentLoginDirectory");
      state.directory = (dir && dir.groups || []).filter((g) => g.students && g.students.length);
      const remembered = readRemembered();
      const rememberedGroup = remembered && state.directory.find((g) => g.students.some((s) => s.student_id === remembered.student_id));
      state.group = (rememberedGroup || state.directory[0] || {}).key || "";
      paintDirectory(remembered);
    } catch (error) {
      $("studentLoginSelect").innerHTML = `<option value="">Gagal memuat senarai. Muat semula halaman.</option>`;
    }
  }

  function paintDirectory(remembered) {
    const pills = $("studentClassFilter");
    pills.innerHTML = state.directory.map((g) => `<button class="student-class-pill ${g.key === state.group ? "active" : ""}" type="button" data-group="${esc(g.key)}" aria-pressed="${g.key === state.group}">${esc(g.label)}</button>`).join("");
    pills.querySelectorAll("[data-group]").forEach((b) => b.addEventListener("click", () => { state.group = b.dataset.group; paintDirectory(); }));
    const group = state.directory.find((g) => g.key === state.group);
    const select = $("studentLoginSelect");
    select.disabled = false;
    select.innerHTML = `<option value="">Pilih nama</option>` + (group ? group.students : []).map((s) => `<option value="${esc(s.student_id)}">${esc(s.nama)}</option>`).join("");
    if (remembered) {
      select.value = remembered.student_id;
      $("matricInput").value = remembered.no_matrik || "";
      $("studentRememberInput").checked = true;
    }
  }

  async function loadWardens() {
    const select = $("wardenSelect");
    if (select.dataset.loaded) return;
    try {
      const rows = await apiGet("getWardens");
      select.innerHTML = `<option value="">Pilih nama</option>` + (rows || []).map((w) => `<option value="${esc(w.nama_warden)}">${esc(w.nama_warden)}${w.staffRole === "HEP" ? " (HEP)" : ""}</option>`).join("");
      select.dataset.loaded = "1";
    } catch (error) {
      select.innerHTML = `<option value="">Gagal memuat senarai staf</option>`;
    }
  }

  function readRemembered() {
    try { return JSON.parse(localStorage.getItem(REMEMBER_KEY) || "null"); } catch (e) { return null; }
  }

  function authLoading(on, title) {
    $("authLoading").hidden = !on;
    if (title) $("authLoadingTitle").textContent = title;
  }

  async function doLogin(form, msgId, fn) {
    const button = form.querySelector("button[type=submit]");
    $(msgId).textContent = "";
    button.disabled = true;
    authLoading(true, "Sedang log masuk...");
    try {
      const session = await fn();
      startSession(session);
    } catch (error) {
      $(msgId).textContent = (error && error.message) || "Log masuk gagal.";
      form.classList.remove("gl-shake"); void form.offsetWidth; form.classList.add("gl-shake");
    } finally {
      button.disabled = false;
      authLoading(false);
    }
  }

  function bindLogin() {
    document.querySelectorAll("[data-role-choice]").forEach((b) => b.addEventListener("click", () => showPanel(b.dataset.roleChoice)));
    $("studentLoginPanel").addEventListener("submit", (e) => {
      e.preventDefault();
      doLogin(e.target, "studentLoginMessage", async () => {
        const student_id = $("studentLoginSelect").value;
        const no_matrik = $("matricInput").value.trim();
        if (!student_id || !no_matrik) throw new Error("Pilih nama dan isi No. Matrik.");
        const s = await apiPost("loginStudent", { student_id, no_matrik });
        if ($("studentRememberInput").checked) localStorage.setItem(REMEMBER_KEY, JSON.stringify({ student_id, no_matrik }));
        else localStorage.removeItem(REMEMBER_KEY);
        return { role: "student", student_id: s.student_id, no_matrik: s.no_matrik || no_matrik, nama: s.nama, kelas: s.kelas };
      });
    });
    $("wardenLoginPanel").addEventListener("submit", (e) => {
      e.preventDefault();
      doLogin(e.target, "wardenLoginMessage", async () => {
        const nama_warden = $("wardenSelect").value;
        const pin = $("wardenPinInput").value.trim();
        if (!nama_warden || !pin) throw new Error("Pilih nama dan isi PIN.");
        let w;
        try { w = await apiPost("loginWarden", { nama_warden, pin }); } catch (err) { throw new Error("Nama atau PIN tidak sah."); }
        $("wardenPinInput").value = "";
        return { role: "warden", nama_warden: w.nama_warden || nama_warden, staffRole: w.staffRole || "WARDEN", nama: w.nama_warden || nama_warden, pin };
      });
    });
    $("adminLoginPanel").addEventListener("submit", (e) => {
      e.preventDefault();
      doLogin(e.target, "adminLoginMessage", async () => {
        const identity = $("adminIdentityInput").value.trim();
        const pin = $("adminPinInput").value.trim();
        if (!identity || !pin) throw new Error("Isi ID/nama Admin dan PIN.");
        const payload = /^ADM/i.test(identity) ? { admin_id: identity, pin } : { nama_admin: identity, pin };
        let a;
        try { a = await apiPost("loginAdmin", payload); } catch (err) {
          a = await apiPost("loginAdmin", payload.admin_id ? { nama_admin: identity, pin } : { admin_id: identity, pin });
        }
        $("adminPinInput").value = "";
        return { role: "admin", admin_id: a.admin_id || "", nama_admin: a.nama_admin || identity, nama: a.nama_admin || identity, pin };
      });
    });
    $("logoutButton").addEventListener("click", logout);
  }

  function startSession(session) {
    state.session = session;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { /* abaikan */ }
    $("accessScreen").classList.add("hidden");
    $("appWorkspace").classList.add("active");
    const roleLabel = session.role === "student" ? "Pelatih" : session.role === "admin" ? "Admin" : (session.staffRole === "HEP" ? "HEP" : "Staf");
    $("sessionRole").textContent = roleLabel;
    $("sessionName").textContent = session.nama || "-";
    if (session.role === "student") {
      $("staffTabs").hidden = true;
      showOnly("studentPanel");
      loadStudent();
    } else {
      $("staffTabs").hidden = false;
      $("tabTetapButton").hidden = !(session.role === "admin" || session.staffRole === "HEP");
      setTab("dashboard");
      loadDash();
    }
    loadPengumuman();
    window.scrollTo(0, 0);
  }

  function logout() {
    state.session = null;
    state.status = null;
    state.dash = null;
    state.pengumuman = null;
    state.selected.clear();
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* abaikan */ }
    $("appWorkspace").classList.remove("active");
    $("accessScreen").classList.remove("hidden");
    $("pengumumanBanner").hidden = true;
    document.querySelectorAll(".tab-panel").forEach((p) => { p.classList.remove("active"); p.innerHTML = ""; });
  }

  function showOnly(id) {
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === id));
  }

  function setTab(tab) {
    state.tab = tab;
    document.querySelectorAll("#staffTabs .tab-button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    showOnly(`${tab}Panel`);
    paintStaff();
  }

  // ---------- pengumuman ----------
  async function loadPengumuman() {
    try {
      state.pengumuman = await apiPost("getHukumanPengumuman", creds());
    } catch (error) {
      state.pengumuman = { error: error.message };
    }
    paintPengumuman();
  }

  function paintPengumuman() {
    const box = $("pengumumanBanner");
    const data = state.pengumuman;
    if (!state.session || !data || data.error) { box.hidden = true; return; }
    const list = data.senarai || [];
    const wk = julatOf(data);
    const byDate = wk.map((d) => ({ d, rows: list.filter((r) => r.tarikh === d) })).filter((g) => g.rows.length);
    box.hidden = false;
    box.innerHTML = `
      <h3>📢 Pengumuman Hukuman — ${esc(fmtDate(wk[0]))} hingga ${esc(fmtDate(wk[wk.length - 1]))}</h3>
      ${byDate.length ? byDate.map((g) => `
        <p class="eslot-muted"><strong>${esc(fmtDate(g.d, true))}</strong> — ${g.rows.length} pelatih</p>
        <ol>${g.rows.map((r) => `<li>${esc(r.nama)} <span class="eslot-muted">(${esc(r.kelas)})</span> ${isSekat(r) ? "" : badge(r.status)} <span class="eslot-muted">${jenisLabel(r)}</span></li>`).join("")}</ol>
      `).join("") : `<p class="eslot-empty">Tiada pelatih dikenakan hukuman dalam tempoh ini.</p>`}
      <p class="eslot-muted">Lapor diri melalui eSlot ${esc(fmtTime((data.waktu || {}).lapor_mula))} – ${esc(fmtTime((data.waktu || {}).lapor_tamat))}.</p>`;
  }

  // ---------- pelatih ----------
  async function loadStudent() {
    const panel = $("studentPanel");
    if (!state.status) panel.innerHTML = `<div class="eslot-card"><p class="eslot-muted">Memuatkan status hukuman slot...</p></div>`;
    try {
      state.status = await apiPost("getHukumanSlotStatus", creds());
    } catch (error) {
      panel.innerHTML = `<div class="eslot-card eslot-warn"><p>${esc(error.message)}</p><button class="eslot-mini" type="button" id="retryStudent">Cuba lagi</button></div>`;
      $("retryStudent").addEventListener("click", loadStudent);
      return;
    }
    paintStudent();
  }

  function stepHtml(n, title, sub, done, now, extra) {
    return `<div class="eslot-step ${done ? "done" : now ? "now" : ""}">
      <div class="n">${done ? "✓" : n}</div>
      <div style="flex:1;min-width:0"><strong>${title}</strong><small>${sub}</small>${extra || ""}</div>
    </div>`;
  }

  function paintStudent() {
    const st = state.status;
    const s = state.session;
    const panel = $("studentPanel");
    const slot = st.slot_hari_ini;
    const w = st.waktu || {};
    const hm = st.masa_kini || "";
    let today = "";
    if (slot) {
      const status = slot.status;
      const order = ["DIJADUALKAN", "LAPOR_DIRI", "BERTUGAS", "SELESAI"];
      const idx = order.indexOf(status);
      const closed = idx === -1;
      const laporOpen = status === "DIJADUALKAN" && hm >= w.lapor_mula && hm < w.lapor_tamat;
      const habisOpen = hm < w.habis_tamat;
      const reban = isReban(slot);
      const rebanOpts = Array.from({ length: st.jumlah_reban || 10 }, (_, i) => `<option value="${i + 1}">Reban ${i + 1}</option>`).join("");
      today = `
        <div class="eslot-card ${status === "SELESAI" ? "eslot-ok" : closed ? "eslot-warn" : "eslot-lime"}">
          <div class="eslot-toolbar"><h2>${reban ? "🐔" : "🧹"} Slot Hari Ini</h2>${badge(status)}</div>
          <p><strong>Tugas: ${esc(tugasOf(slot))}</strong></p>
          <p class="eslot-muted">${esc(fmtDate(slot.tarikh, true))} • Sebab: ${esc(slot.sebab || "-")}</p>
          ${closed ? `<p><strong>${status === "TIDAK_HADIR" ? "Anda ditanda TIDAK HADIR. Slot ganti telah ditambah." : status === "TIDAK_LENGKAP" ? "Slot tidak lengkap (tiada gambar habis kerja). Sila jumpa HEP." : "Slot ini dibatalkan."}</strong></p>` : `
          <div class="eslot-steps">
            ${stepHtml(1, `Lapor diri di ${tempatLapor(slot)}`, idx > 0 ? `Direkod ${esc(fmtTime(slot.masa_lapor))}` : `Selfie + GPS, ${reban ? `dalam ${RADIUS_M} m dari Biosekuriti` : "di dalam kawasan ITU"}. Dibuka ${esc(fmtTime(w.lapor_mula))} – ${esc(fmtTime(w.lapor_tamat))}.`, idx > 0, idx === 0,
              idx === 0 ? `<button class="eslot-btn" type="button" data-stage="LAPOR" ${laporOpen ? "" : "disabled"}>📸 Lapor Diri + Selfie</button>${laporOpen ? "" : `<small>${hm < w.lapor_mula ? "Belum dibuka." : "Waktu lapor diri sudah tamat."}</small>`}` : "")}
            ${stepHtml(2, reban ? "Gambar bertugas dalam reban" : "Gambar semasa bertugas", idx > 1 ? `${slot.reban ? `Reban ${esc(slot.reban)} • ` : ""}${esc(fmtTime(slot.masa_bertugas))}` : reban ? "Pilih reban yang diarahkan, ambil gambar semasa bertugas." : "Ambil gambar semasa membuat tugas.", idx > 1, idx === 1,
              idx === 1 ? `${reban ? `<select id="rebanSelect" class="eslot-input" style="margin-top:8px"><option value="">Pilih reban</option>${rebanOpts}</select>` : ""}<button class="eslot-btn" type="button" data-stage="BERTUGAS" ${habisOpen ? "" : "disabled"}>📸 Gambar Bertugas</button>` : "")}
            ${stepHtml(3, "Gambar habis kerja", idx > 2 ? `Selesai ${esc(fmtTime(slot.masa_habis))}` : `Selepas kerja selesai (sebelum ${esc(fmtTime(w.habis_tamat))}).`, idx > 2, idx === 2,
              idx === 2 ? `<button class="eslot-btn" type="button" data-stage="HABIS" ${habisOpen ? "" : "disabled"}>📸 Gambar Habis Kerja</button>` : "")}
          </div>
          ${status === "SELESAI" ? `<p><strong>✅ Hukuman slot hari ini selesai. Terima kasih.</strong></p>` : ""}`}
        </div>`;
    }
    const upcoming = (st.slot_akan_datang || []).filter((r) => !slot || r.slot_id !== slot.slot_id);
    const blocked = st.tarikh_disekat || [].concat(...(st.hujung_minggu_disekat || []));
    panel.innerHTML = `
      <div class="identity-panel" style="margin-bottom:14px">
        <span>Pelatih</span>
        <strong>${esc(s.nama)}</strong>
        <small>${esc(s.kelas || "")}</small>
      </div>
      ${st.sedang_hukuman ? `<div class="eslot-card eslot-warn">
        <h3>⚠️ Anda sedang menjalani hukuman</h3>
        <p class="eslot-muted">Outing (kecuali Kecemasan / Cuti Semester) <strong>disekat</strong> dalam eOuting pada:</p>
        <p><strong>${blocked.map((k) => esc(fmtDate(k, true))).join("<br>")}</strong></p>
        <p class="eslot-muted">Baki slot: <strong>${st.baki}</strong> • Selesai: ${st.selesai} • Tidak hadir: ${st.tidak_hadir}</p>
      </div>` : `<div class="eslot-card eslot-ok"><h3>✅ Tiada hukuman slot aktif</h3><p class="eslot-muted">Anda tidak dikenakan hukuman slot buat masa ini.</p></div>`}
      ${today}
      ${upcoming.length ? `<div class="eslot-card"><h3>📅 Slot Akan Datang</h3>
        <div class="eslot-rows">${upcoming.map((r) => `<div class="eslot-row"><div class="eslot-row-head"><strong>${esc(fmtDate(r.tarikh, true))}</strong>${badge(r.status)}</div><strong>${esc(tugasOf(r))}</strong><span class="eslot-muted">Lapor di ${tempatLapor(r)} • ${esc(r.sebab)}</span></div>`).join("")}</div>
        <p class="eslot-muted">Lapor diri pada ${esc(fmtTime(w.lapor_mula))} – ${esc(fmtTime(w.lapor_tamat))}. Tidak lapor = tidak hadir dan slot ganti ditambah automatik.</p></div>` : ""}
      ${(st.sejarah || []).length ? `<div class="eslot-card"><h3>🗂️ Sejarah</h3><div class="eslot-scroll"><table class="eslot-table">
        <thead><tr><th>Tarikh</th><th>Status</th><th>Tugas</th><th>Lapor / Habis</th></tr></thead>
        <tbody>${st.sejarah.map((r) => `<tr><td>${esc(fmtDate(r.tarikh))}</td><td>${badgeOf(r)}</td><td>${isSekat(r) ? "🚫 Sekat outing" : `${esc(tugasOf(r))}${r.reban ? ` (${esc(r.reban)})` : ""}`}</td><td>${esc(fmtTime(r.masa_lapor))} / ${esc(fmtTime(r.masa_habis))}</td></tr>`).join("")}</tbody>
      </table></div></div>` : ""}
      <button class="secondary-action" type="button" id="refreshStudent">Refresh</button>`;
    panel.querySelectorAll("[data-stage]").forEach((b) => b.addEventListener("click", () => startStage(b.dataset.stage)));
    $("refreshStudent").addEventListener("click", () => { loadStudent(); loadPengumuman(); });
  }

  function distanceM(a, b) {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
  }

  function getGps() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) { reject(new Error("Telefon ini tidak menyokong GPS dalam pelayar.")); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
        (err) => {
          if (err && err.code === 1) reject(new Error("Akses lokasi ditolak. Hidupkan Location dan benarkan lokasi untuk pelayar ini, kemudian cuba lagi."));
          else if (err && err.code === 3) reject(new Error("GPS lambat mendapatkan lokasi. Sila ke kawasan terbuka dan cuba lagi."));
          else reject(new Error("Lokasi GPS tidak dapat dikesan. Pastikan Location dihidupkan dan cuba lagi."));
        },
        { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 }
      );
    });
  }

  function startStage(stage) {
    if (state.busy) return;
    let reban = "";
    const slot = (state.status || {}).slot_hari_ini;
    if (stage === "BERTUGAS" && isReban(slot)) {
      reban = ($("rebanSelect") || {}).value || "";
      if (!reban) { popup(false, "Sila pilih nombor reban dahulu.", "Pilih Reban"); return; }
    }
    const input = $("slotPhotoInput");
    input.value = "";
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (file) submitStage(stage, file, reban);
    };
    input.click();
  }

  async function submitStage(stage, file, reban) {
    const labels = { LAPOR: "Lapor Diri", BERTUGAS: "Gambar Bertugas", HABIS: "Habis Kerja" };
    state.busy = true;
    try {
      loading("Mendapatkan lokasi GPS...", "Tunggu sebentar. Pastikan Location dihidupkan.", "📍");
      const gps = await getGps();
      if (gps.accuracy > MAX_ACCURACY_M) throw new Error(`Isyarat GPS lemah (ketepatan ${Math.round(gps.accuracy)} m). Sila ke kawasan terbuka dan cuba lagi.`);
      if (stage === "LAPOR" && isReban((state.status || {}).slot_hari_ini)) {
        const jarak = distanceM(gps, BIOSEKURITI);
        if (jarak > RADIUS_M) throw new Error(`Anda berada kira-kira ${jarak} m dari Unit Biosekuriti. Lapor diri hanya dibenarkan dalam ${RADIUS_M} m.`);
      }
      window.ituLoading && window.ituLoading.update("Menghantar gambar & lokasi...", "Jangan tutup aplikasi.", "📤");
      const img = await compressPhoto(file);
      const payload = Object.assign(creds(), { tahap: stage, image_base64: img.base64, mime_type: img.mimeType, lat: gps.lat, lng: gps.lng, accuracy: gps.accuracy });
      if (reban) payload.reban = reban;
      await apiPost("hukumanStudentAction", payload);
      stopLoading();
      popup(true, `${labels[stage]} berjaya direkod.`, labels[stage]);
    } catch (error) {
      stopLoading();
      popup(false, (error && error.message) || "Gagal dihantar. Sila cuba lagi.", `${labels[stage]} Tidak Berjaya`);
    } finally {
      state.busy = false;
      loadStudent();
      loadPengumuman();
    }
  }

  async function compressPhoto(file) {
    let bitmap;
    if (typeof createImageBitmap === "function") {
      try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { bitmap = null; }
    }
    if (!bitmap) {
      bitmap = await new Promise((resolve, reject) => {
        const image = new Image();
        const url = URL.createObjectURL(file);
        image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
        image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Gambar tidak dapat dibaca. Sila ambil semula.")); };
        image.src = url;
      });
    }
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (typeof bitmap.close === "function") bitmap.close();
    const toBlob = (q) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal memproses gambar."))), "image/jpeg", q));
    let blob = await toBlob(0.8);
    if (blob.size > 1024 * 1024) blob = await toBlob(0.7);
    if (blob.size > 1500 * 1024) throw new Error("Gambar terlalu besar. Sila ambil semula.");
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
      reader.onerror = () => reject(new Error("Gagal membaca gambar."));
      reader.readAsDataURL(blob);
    });
    return { base64, mimeType: "image/jpeg" };
  }

  // ---------- staf ----------
  async function loadDash() {
    if (!state.dash) paintStaff();
    try {
      state.dash = await apiPost("getHukumanDashboard", creds());
    } catch (error) {
      state.dash = { error: error.message };
    }
    paintStaff();
  }

  function paintStaff() {
    if (!state.session || state.session.role === "student") return;
    const panel = $(`${state.tab}Panel`);
    if (!panel) return;
    const d = state.dash;
    if (!d) { panel.innerHTML = `<div class="eslot-card"><p class="eslot-muted">Memuatkan data eSlot...</p></div>`; return; }
    if (d.error) {
      panel.innerHTML = `<div class="eslot-card eslot-warn"><p>${esc(d.error)}</p><button class="eslot-mini" type="button" data-refresh>Cuba lagi</button></div>`;
      panel.querySelector("[data-refresh]").addEventListener("click", loadDash);
      return;
    }
    if (state.tab === "dashboard") paintDashboard(panel, d);
    else if (state.tab === "tetap") paintTetap(panel, d);
    else if (state.tab === "pelatih") paintPelatih(panel, d);
    else paintSejarah(panel, d);
  }

  function mapA(url) { return url ? ` <a href="${esc(url)}" target="_blank" rel="noopener" title="Lihat lokasi">📍</a>` : ""; }

  function slotRow(r, d) {
    const can = d.staf.boleh_tetapkan;
    const isPast = r.tarikh <= d.today;
    const open = ["DIJADUALKAN", "LAPOR_DIRI", "BERTUGAS"].indexOf(r.status) !== -1;
    const acts = [];
    if (!can) return slotRowHtml(r, acts);
    if (isSekat(r)) {
      if (r.status !== "SELESAI" && r.status !== "DIBATALKAN") acts.push(`<button class="eslot-mini" type="button" data-act="BATAL" data-id="${esc(r.slot_id)}">Batal</button>`);
      return slotRowHtml(r, acts);
    }
    if (isPast && (open || r.status === "TIDAK_LENGKAP")) acts.push(`<button class="eslot-mini green" type="button" data-act="SELESAI" data-id="${esc(r.slot_id)}">Tanda selesai</button>`);
    if (isPast && (open || r.status === "TIDAK_LENGKAP")) acts.push(`<button class="eslot-mini red" type="button" data-act="TIDAK_HADIR" data-id="${esc(r.slot_id)}">Tidak hadir</button>`);
    if (can && !r.slot_ganti_id && (r.status === "TIDAK_LENGKAP")) acts.push(`<button class="eslot-mini" type="button" data-act="GANTI" data-id="${esc(r.slot_id)}">+ Slot ganti</button>`);
    if (["DIJADUALKAN", "LAPOR_DIRI"].indexOf(r.status) !== -1) {
      if (state.tukar === r.slot_id) {
        acts.push(`<select class="eslot-input" data-tukar-select aria-label="Pilih tugas baharu">${tugasOptions(tugasOf(r))}</select>
          <button class="eslot-mini green" type="button" data-tukar-simpan="${esc(r.slot_id)}">Simpan tugas</button>
          <button class="eslot-mini" type="button" data-tukar="">Tutup</button>`);
        return slotRowHtml(r, acts);
      }
      acts.push(`<button class="eslot-mini" type="button" data-tukar="${esc(r.slot_id)}">Tukar tugas</button>`);
    }
    if (can && r.status !== "SELESAI" && r.status !== "DIBATALKAN") acts.push(`<button class="eslot-mini" type="button" data-act="BATAL" data-id="${esc(r.slot_id)}">Batal</button>`);
    return slotRowHtml(r, acts);
  }

  function slotRowHtml(r, acts) {
    return `<div class="eslot-row">
      <div class="eslot-row-head"><div><strong>${esc(r.nama)}</strong> <span class="eslot-muted">${esc(r.kelas)}</span><br><span class="eslot-muted">${esc(fmtDate(r.tarikh, true))}</span><br><strong>${jenisLabel(r)}</strong></div>${badgeOf(r)}</div>
      ${isSekat(r) ? `<p class="eslot-muted" style="margin:6px 0">Tiada tugas. Outing disekat pada tarikh ini (kecuali Kecemasan / Cuti Semester).</p>` : `<div class="eslot-times">
        <div><b>Lapor diri</b>${esc(fmtTime(r.masa_lapor))}${mapA(r.peta_lapor)}</div>
        <div><b>Bertugas</b>${esc(fmtTime(r.masa_bertugas))}${mapA(r.peta_bertugas)}</div>
        <div><b>Habis kerja</b>${esc(fmtTime(r.masa_habis))}${mapA(r.peta_habis)}</div>
      </div>`}
      <span class="eslot-muted">Sebab: ${esc(r.sebab || "-")}${r.catatan ? ` • ${esc(r.catatan)}` : ""}${r.ganti_untuk ? " • 🔁 Slot ganti" : ""}</span>
      ${acts.length ? `<div class="acts">${acts.join("")}</div>` : ""}
    </div>`;
  }

  function bindActs(panel) {
    panel.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => slotAction(b.dataset.act, b.dataset.id, b)));
    panel.querySelectorAll("[data-tukar]").forEach((b) => b.addEventListener("click", () => { state.tukar = b.dataset.tukar; paintStaff(); }));
    panel.querySelectorAll("[data-tukar-simpan]").forEach((b) => b.addEventListener("click", () => simpanTugas(b.dataset.tukarSimpan, b)));
    panel.querySelectorAll("[data-refresh]").forEach((b) => b.addEventListener("click", () => { loadDash(); loadPengumuman(); }));
  }

  async function simpanTugas(slotId, button) {
    const tugas = await bacaTugas(button.parentElement.querySelector("[data-tukar-select]").value);
    if (!tugas) return popup(false, "Tulis tugas sekurang-kurangnya 3 aksara.", "Tugas");
    button.disabled = true;
    loading("Menukar tugas...", "", "🔄");
    try {
      await apiPost("updateHukumanSlot", Object.assign(creds(), { slot_id: slotId, tindakan: "TUKAR_TUGAS", tugas }));
      stopLoading();
      state.tukar = "";
      popup(true, `Tugas ditukar kepada: ${tugas}`, "Tugas Ditukar");
    } catch (error) {
      stopLoading();
      popup(false, error.message, "Gagal");
    }
    await loadDash();
    loadPengumuman();
  }

  function paintDashboard(panel, d) {
    const wk = julatOf(d);
    const last = wk[wk.length - 1];
    let rows = d.slots;
    if (state.dashFilter === "minggu") rows = rows.filter((r) => wk.indexOf(r.tarikh) !== -1);
    else if (state.dashFilter === "hari") rows = rows.filter((r) => r.tarikh === d.today);
    else if (state.dashFilter === "akan") rows = rows.filter((r) => r.tarikh > last);
    rows = rows.slice().sort((a, b) => a.tarikh.localeCompare(b.tarikh) || a.nama.localeCompare(b.nama));
    const activeAll = rows.filter((r) => r.status !== "DIBATALKAN");
    const active = activeAll.filter((r) => !isSekat(r));
    const sekatCount = activeAll.length - active.length;
    const count = (st) => active.filter((r) => st.indexOf(r.status) !== -1).length;
    panel.innerHTML = `
      <div class="eslot-toolbar"><div><h2 style="margin:0;color:#152e40">Pemantauan Hukuman Slot</h2>
        <p class="eslot-muted">7 hari: ${esc(fmtDate(wk[0], true))} – ${esc(fmtDate(last, true))} • kemas kini ${esc(fmtTime(d.generated_at))}</p></div>
        <button class="secondary-action" type="button" data-refresh>Refresh</button></div>
      <div class="eslot-filter">
        ${[["minggu", "7 hari ini"], ["hari", "Hari ini"], ["akan", "Akan datang"]].map(([k, l]) => `<button type="button" data-filter="${k}" class="${state.dashFilter === k ? "active" : ""}">${l}</button>`).join("")}
      </div>
      <div class="eslot-kpis">
        <div class="eslot-kpi"><span>Slot bertugas</span><strong>${active.length}</strong></div>
        <div class="eslot-kpi"><span>Sekat outing</span><strong>${sekatCount}</strong></div>
        <div class="eslot-kpi amber"><span>Belum lapor</span><strong>${count(["DIJADUALKAN"])}</strong></div>
        <div class="eslot-kpi"><span>Lapor / bertugas</span><strong>${count(["LAPOR_DIRI", "BERTUGAS"])}</strong></div>
        <div class="eslot-kpi green"><span>Selesai</span><strong>${count(["SELESAI"])}</strong></div>
        <div class="eslot-kpi red"><span>Tidak hadir / lengkap</span><strong>${count(["TIDAK_HADIR", "TIDAK_LENGKAP"])}</strong></div>
      </div>
      <div class="eslot-rows">${rows.length ? rows.map((r) => slotRow(r, d)).join("") : `<div class="eslot-card"><p class="eslot-empty">Tiada slot dalam paparan ini.</p></div>`}</div>
      <p class="eslot-muted" style="margin-top:12px">Pelatih yang belum lapor diri selepas ${esc(fmtTime(d.waktu.lapor_tamat))} ditanda Tidak Hadir dan slot ganti ditambah automatik. Pengesahan staf tidak diwajibkan.${d.staf.boleh_tetapkan ? "" : " Akaun Warden: paparan pantau sahaja."}</p>`;
    panel.querySelectorAll("[data-filter]").forEach((b) => b.addEventListener("click", () => { state.dashFilter = b.dataset.filter; paintStaff(); }));
    bindActs(panel);
  }

  // ---------- kalendar bulanan (gaya kalendar kuda) ----------
  function calendarHtml(d) {
    const today = d.today || todayKey();
    if (!state.calMonth) state.calMonth = today.slice(0, 7);
    const [y, m] = state.calMonth.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const days = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Isnin dahulu
    const taken = {};
    (d.slots || []).forEach((r) => { if (r.status !== "DIBATALKAN") taken[r.tarikh] = (taken[r.tarikh] || 0) + 1; });
    const cells = [];
    for (let i = 0; i < lead; i += 1) cells.push(`<span class="eslot-cal-blank"></span>`);
    for (let n = 1; n <= days; n += 1) {
      const key = `${y}-${String(m).padStart(2, "0")}-${String(n).padStart(2, "0")}`;
      const dow = new Date(y, m - 1, n).getDay();
      const jenis = state.tarikhJenis[key] || "";
      const past = key < today;
      const cls = ["eslot-cal-day", dow === 0 || dow === 6 ? "wk" : "", past ? "past" : "", key === today ? "today" : "",
        jenis === "BERTUGAS" ? "on-bertugas" : "", jenis === "SEKAT_OUTING" ? "on-sekat" : ""].filter(Boolean).join(" ");
      cells.push(`<button type="button" class="${cls}" data-cal="${key}" ${past ? "disabled" : ""} aria-pressed="${jenis ? "true" : "false"}" aria-label="${esc(fmtDate(key, true))}${jenis ? (jenis === "SEKAT_OUTING" ? ", sekat outing" : ", slot bertugas") : ""}">
        <b>${n}</b>${jenis ? `<i>${jenis === "SEKAT_OUTING" ? "🚫" : "🐔"}</i>` : ""}${taken[key] ? `<em title="${taken[key]} rekod sedia ada"></em>` : ""}</button>`);
    }
    const thisMonth = today.slice(0, 7);
    const chosen = Object.keys(state.tarikhJenis).sort();
    return `<div class="eslot-cal">
      <div class="eslot-cal-mode" role="group" aria-label="Jenis hukuman untuk tarikh yang ditekan">
        <button type="button" data-calmode="BERTUGAS" class="${state.calMode === "BERTUGAS" ? "active" : ""}">🐔 Slot bertugas</button>
        <button type="button" data-calmode="SEKAT_OUTING" class="${state.calMode === "SEKAT_OUTING" ? "active sekat" : ""}">🚫 Sekat outing</button>
      </div>
      <div class="eslot-cal-head">
        <button type="button" data-calnav="-1" ${state.calMonth <= thisMonth ? "disabled" : ""} aria-label="Bulan sebelum">‹</button>
        <strong>${BULAN[m - 1]} ${y}</strong>
        <button type="button" data-calnav="1" aria-label="Bulan seterusnya">›</button>
      </div>
      <div class="eslot-cal-grid">${["Isn", "Sel", "Rab", "Kha", "Jum", "Sab", "Ahd"].map((h, i) => `<span class="eslot-cal-dow${i > 4 ? " wk" : ""}">${h}</span>`).join("")}${cells.join("")}</div>
      <p class="eslot-muted eslot-cal-legend">Pilih jenis di atas, kemudian tekan tarikh. Tekan sekali lagi untuk buang. 🐔 slot bertugas • 🚫 sekat outing • titik = sudah ada rekod.</p>
      <p class="eslot-cal-sum">${chosen.length ? `<strong>${chosen.length} tarikh dipilih:</strong> ${chosen.map((k) => `${state.tarikhJenis[k] === "SEKAT_OUTING" ? "🚫" : "🐔"} ${esc(fmtDate(k, true))}`).join(", ")}` : `<span class="eslot-muted">Belum pilih tarikh.</span>`}</p>
    </div>`;
  }

  function bindCalendar(panel, d) {
    const repaint = () => { panel.querySelector("#tetapCal").innerHTML = calendarHtml(d); bindCalendar(panel, d); if (panel._paintJenis) panel._paintJenis(); };
    panel.querySelectorAll("[data-calmode]").forEach((b) => b.addEventListener("click", () => { state.calMode = b.dataset.calmode; repaint(); }));
    panel.querySelectorAll("[data-calnav]").forEach((b) => b.addEventListener("click", () => {
      const [y, m] = state.calMonth.split("-").map(Number);
      const dt = new Date(y, m - 1 + Number(b.dataset.calnav), 1);
      state.calMonth = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      repaint();
    }));
    panel.querySelectorAll("[data-cal]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.cal;
      if (state.tarikhJenis[k] === state.calMode) delete state.tarikhJenis[k];
      else state.tarikhJenis[k] = state.calMode;
      repaint();
    }));
  }

  function paintTetap(panel, d) {
    if (!d.staf.boleh_tetapkan) { panel.innerHTML = `<div class="eslot-card"><p>Hanya HEP atau Admin boleh menetapkan hukuman slot. Warden boleh memantau dashboard sahaja.</p></div>`; return; }
    const q = (panel.querySelector("#tetapSearch") || {}).value || "";
    const keptSebab = (panel.querySelector("#tetapSebab") || {}).value || "";
    panel.innerHTML = `
      <form class="form-card" id="tetapForm">
        <h2 style="margin:0;color:#152e40">Tetapkan Hukuman</h2>
        <p class="eslot-muted">Satu tarikh = satu rekod. Pelatih disekat outing dalam eOuting pada tarikh hukuman (kecuali Kecemasan / Cuti Semester) dan nama mereka keluar dalam pengumuman eSlot.</p>
        <label>Pilih tarikh</label>
        <div id="tetapCal">${calendarHtml(d)}</div>
        <label for="tetapSearch">Pilih pelatih <span class="eslot-muted" id="tetapCount">(${state.selected.size} dipilih)</span></label>
        <input id="tetapSearch" type="search" class="eslot-input" placeholder="Cari nama / kelas" value="${esc(q)}">
        <div class="eslot-pick" id="tetapPick"></div>
        <div id="tetapJenis"></div>
        <div id="tetapTugasBox">
        <label for="tetapTugas">Tugas hukuman (slot bertugas)</label>
        <select id="tetapTugas" class="eslot-input">${tugasOptions(state.tugasUtama)}</select>
        <p class="eslot-muted" id="tetapTugasNota"></p>
        <div id="tetapTugasPelatih"></div>
        </div>
        <label for="tetapSebab">Sebab hukuman</label>
        <textarea id="tetapSebab" rows="2" maxlength="300" placeholder="Contoh: Ponteng kelas / melanggar peraturan asrama" required>${esc(keptSebab)}</textarea>
        <button class="primary-action" type="submit">Tetapkan Hukuman</button>
      </form>`;
    // Tugas berbeza untuk pelatih tertentu; kosong = ikut tugas utama.
    const paintTugas = () => {
      $("tetapTugasNota").textContent = state.tugasUtama === TUGAS_REBAN
        ? "Lapor diri di Unit Biosekuriti, kemudian pilih nombor reban."
        : "Lapor diri di tempat tugas, di dalam kawasan ITU. Tiada nombor reban.";
      const ids = Array.from(state.selected);
      $("tetapTugasPelatih").innerHTML = ids.length > 1 ? `<label>Tugas berbeza untuk pelatih tertentu (jika perlu)</label>
        <div class="eslot-pick">${ids.map((id) => `<div class="eslot-tugas-row"><span>${esc((d.pelajar.find((p) => p.student_id === id) || {}).nama || id)}</span>
          <select class="eslot-input" data-tugas-sid="${esc(id)}" aria-label="Tugas pelatih">${tugasOptions(state.tugasPelatih[id] || "", "Ikut tugas utama")}</select></div>`).join("")}</div>` : "";
      $("tetapTugasPelatih").querySelectorAll("[data-tugas-sid]").forEach((s) => s.addEventListener("change", async () => {
        const tugas = await bacaTugas(s.value);
        if (tugas) state.tugasPelatih[s.dataset.tugasSid] = tugas;
        else if (tugas === "") delete state.tugasPelatih[s.dataset.tugasSid];
        paintTugas();
      }));
    };
    // Kotak tick jenis hukuman setiap pelatih (hanya jika ada tarikh jenis itu).
    const paintJenis = () => {
      const vals = Object.values(state.tarikhJenis);
      const adaB = vals.indexOf("BERTUGAS") !== -1;
      const adaS = vals.indexOf("SEKAT_OUTING") !== -1;
      $("tetapTugasBox").hidden = !adaB && vals.length > 0;
      const ids = Array.from(state.selected);
      $("tetapJenis").innerHTML = ids.length && adaB && adaS ? `<label>Jenis hukuman setiap pelatih</label>
        <div class="eslot-pick">${ids.map((id) => `<div class="eslot-tugas-row"><span>${esc((d.pelajar.find((p) => p.student_id === id) || {}).nama || id)}</span>
          <span class="eslot-jenis-ticks"><label><input type="checkbox" data-jb="${esc(id)}" ${state.tanpaBertugas.has(id) ? "" : "checked"}> 🐔 Slot bertugas</label>
          <label><input type="checkbox" data-js="${esc(id)}" ${state.tanpaSekat.has(id) ? "" : "checked"}> 🚫 Sekat outing</label></span></div>`).join("")}</div>` : "";
      $("tetapJenis").querySelectorAll("[data-jb]").forEach((c) => c.addEventListener("change", () => { if (c.checked) state.tanpaBertugas.delete(c.dataset.jb); else state.tanpaBertugas.add(c.dataset.jb); }));
      $("tetapJenis").querySelectorAll("[data-js]").forEach((c) => c.addEventListener("change", () => { if (c.checked) state.tanpaSekat.delete(c.dataset.js); else state.tanpaSekat.add(c.dataset.js); }));
    };
    panel._paintJenis = paintJenis;
    bindCalendar(panel, d);
    $("tetapTugas").addEventListener("change", async () => {
      const tugas = await bacaTugas($("tetapTugas").value);
      if (tugas) state.tugasUtama = tugas;
      $("tetapTugas").innerHTML = tugasOptions(state.tugasUtama);
      paintTugas();
    });
    const paintPick = () => {
      const term = $("tetapSearch").value.trim().toLowerCase();
      const rows = d.pelajar.filter((p) => !term || `${p.nama} ${p.kelas}`.toLowerCase().includes(term));
      $("tetapPick").innerHTML = rows.length ? rows.map((p) => `<label><input type="checkbox" data-sid="${esc(p.student_id)}" ${state.selected.has(p.student_id) ? "checked" : ""}><span>${esc(p.nama)} <span class="eslot-muted">${esc(p.kelas)}</span></span>${p.sedang_hukuman ? `<span class="tag eslot-badge TIDAK_HADIR">${p.baki ? `baki ${p.baki}` : "disekat"}</span>` : ""}</label>`).join("") : `<p class="eslot-empty">Tiada padanan.</p>`;
      $("tetapPick").querySelectorAll("[data-sid]").forEach((c) => c.addEventListener("change", () => {
        if (c.checked) state.selected.add(c.dataset.sid); else state.selected.delete(c.dataset.sid);
        $("tetapCount").textContent = `(${state.selected.size} dipilih)`;
        paintTugas();
        paintJenis();
      }));
    };
    paintPick();
    paintTugas();
    paintJenis();
    $("tetapSearch").addEventListener("input", paintPick);
    $("tetapForm").addEventListener("submit", submitTetap);
  }

  async function submitTetap(e) {
    e.preventDefault();
    const form = e.target;
    const jenis_tarikh = Object.assign({}, state.tarikhJenis);
    const tarikh = Object.keys(jenis_tarikh).sort();
    const sebab = $("tetapSebab").value.trim();
    const ids = Array.from(state.selected);
    if (!tarikh.length) return popup(false, "Pilih sekurang-kurangnya satu tarikh.", "Tarikh");
    if (!ids.length) return popup(false, "Pilih sekurang-kurangnya seorang pelatih.", "Pelatih");
    if (sebab.length < 3) return popup(false, "Sebab hukuman wajib diisi.", "Sebab");
    const tugas = state.tugasUtama;
    const tugas_pelatih = {};
    if (ids.length > 1) ids.forEach((id) => { if (state.tugasPelatih[id]) tugas_pelatih[id] = state.tugasPelatih[id]; });
    const tB = tarikh.filter((t) => jenis_tarikh[t] !== "SEKAT_OUTING");
    const tS = tarikh.filter((t) => jenis_tarikh[t] === "SEKAT_OUTING");
    const both = tB.length && tS.length;
    const tanpa_sekat = both ? ids.filter((id) => state.tanpaSekat.has(id)) : [];
    const tanpa_bertugas = both ? ids.filter((id) => state.tanpaBertugas.has(id)) : [];
    const kosong = ids.filter((id) => tanpa_sekat.indexOf(id) !== -1 && tanpa_bertugas.indexOf(id) !== -1);
    if (kosong.length) return popup(false, "Setiap pelatih perlu sekurang-kurangnya satu jenis hukuman.", "Jenis Hukuman");
    const names = ids.map((id) => {
      const nm = (state.dash.pelajar.find((p) => p.student_id === id) || {}).nama || id;
      const j = [tB.length && tanpa_bertugas.indexOf(id) === -1 ? `🐔 ${tugas_pelatih[id] || tugas}` : "", tS.length && tanpa_sekat.indexOf(id) === -1 ? "🚫 sekat" : ""].filter(Boolean).join(" + ");
      return `${nm} — ${j}`;
    });
    const ringkas = [tB.length ? `🐔 Slot bertugas: ${tB.map((t) => fmtDate(t, true)).join(", ")}` : "", tS.length ? `🚫 Sekat outing: ${tS.map((t) => fmtDate(t, true)).join(", ")}` : ""].filter(Boolean).join("\n");
    const ok = window.ituConfirm
      ? await window.ituConfirm(`Tetapkan hukuman untuk ${ids.length} pelatih?\n\n${ringkas}\n\n${names.join("\n")}`, { title: "Sahkan Hukuman", okText: "Tetapkan", tone: "red" })
      : window.confirm("Tetapkan hukuman slot?");
    if (!ok) return;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    loading("Menyimpan hukuman slot...", "", "📋");
    try {
      const res = await apiPost("createHukumanSlot", Object.assign(creds(), { student_ids: ids, tarikh, jenis_tarikh, tanpa_sekat, tanpa_bertugas, sebab, tugas, tugas_pelatih }));
      stopLoading();
      state.selected.clear();
      state.tugasUtama = TUGAS_REBAN;
      state.tugasPelatih = {};
      state.tarikhJenis = {};
      state.tanpaSekat.clear();
      state.tanpaBertugas.clear();
      form.reset();
      popup(true, `${res.created.length} rekod hukuman ditetapkan.${res.skipped.length ? `\n${res.skipped.length} dilangkau (sudah ada slot / tidak aktif).` : ""}`, "Hukuman Ditetapkan");
      await loadDash();
      loadPengumuman();
    } catch (error) {
      stopLoading();
      popup(false, error.message, "Gagal");
    } finally {
      button.disabled = false;
    }
  }

  function paintPelatih(panel, d) {
    let rows = d.pelajar.filter((p) => p.jumlah > 0 || p.sekat_akan_datang > 0);
    if (state.pelatihFilter === "aktif") rows = rows.filter((p) => p.sedang_hukuman);
    panel.innerHTML = `
      <div class="eslot-toolbar"><h2 style="margin:0;color:#152e40">Ringkasan Pelatih</h2><button class="secondary-action" type="button" data-refresh>Refresh</button></div>
      <div class="eslot-filter">${[["aktif", "Sedang hukuman"], ["semua", "Semua pernah dikenakan"]].map(([k, l]) => `<button type="button" data-pf="${k}" class="${state.pelatihFilter === k ? "active" : ""}">${l}</button>`).join("")}</div>
      <div class="eslot-card"><div class="eslot-scroll"><table class="eslot-table">
        <thead><tr><th>Nama</th><th>Kelas</th><th>Baki slot</th><th>Sekat akan datang</th><th>Selesai</th><th>Tidak hadir</th><th>Jumlah slot</th></tr></thead>
        <tbody>${rows.length ? rows.map((p) => `<tr><td>${esc(p.nama)}${p.sedang_hukuman ? " ⚠️" : ""}</td><td>${esc(p.kelas)}</td><td><strong>${p.baki}</strong></td><td>${p.sekat_akan_datang || 0}</td><td>${p.selesai}</td><td>${p.tidak_hadir + p.tidak_lengkap}</td><td>${p.jumlah}</td></tr>`).join("") : `<tr><td colspan="7" class="eslot-empty">Tiada rekod.</td></tr>`}</tbody>
      </table></div><p class="eslot-muted">⚠️ = sedang disekat outing (tarikh slot / sekat outing).</p></div>`;
    panel.querySelectorAll("[data-pf]").forEach((b) => b.addEventListener("click", () => { state.pelatihFilter = b.dataset.pf; paintStaff(); }));
    bindActs(panel);
  }

  function paintSejarah(panel, d) {
    const q = state.histFilter.toLowerCase();
    const rows = d.slots.filter((r) => !q || `${r.nama} ${r.kelas} ${r.tarikh} ${r.status}`.toLowerCase().includes(q)).slice(0, 300);
    panel.innerHTML = `
      <div class="eslot-toolbar"><h2 style="margin:0;color:#152e40">Sejarah Slot</h2><button class="secondary-action" type="button" data-refresh>Refresh</button></div>
      <input type="search" id="histSearch" class="eslot-input" placeholder="Cari nama / kelas / tarikh (2026-12-20) / status" value="${esc(state.histFilter)}" style="margin-bottom:10px">
      <div class="eslot-rows" id="histRows">${rows.length ? rows.map((r) => slotRow(r, d)).join("") : `<div class="eslot-card"><p class="eslot-empty">Tiada rekod.</p></div>`}</div>`;
    const input = $("histSearch");
    input.addEventListener("input", () => {
      state.histFilter = input.value;
      const qq = input.value.toLowerCase();
      const list = d.slots.filter((r) => !qq || `${r.nama} ${r.kelas} ${r.tarikh} ${r.status}`.toLowerCase().includes(qq)).slice(0, 300);
      $("histRows").innerHTML = list.length ? list.map((r) => slotRow(r, d)).join("") : `<div class="eslot-card"><p class="eslot-empty">Tiada rekod.</p></div>`;
      bindActs($("histRows"));
    });
    bindActs(panel);
  }

  async function slotAction(act, slotId, button) {
    const r = state.dash.slots.find((x) => x.slot_id === slotId) || {};
    const text = {
      SELESAI: `Tanda slot ${r.nama} (${fmtDate(r.tarikh)}) sebagai SELESAI?`,
      TIDAK_HADIR: `Tanda ${r.nama} TIDAK HADIR untuk ${fmtDate(r.tarikh)}? Slot ganti akan ditambah automatik.`,
      GANTI: `Tambah slot ganti untuk ${r.nama}?`,
      BATAL: `Batalkan slot ${r.nama} pada ${fmtDate(r.tarikh)}?`
    }[act];
    let catatan = "";
    if (act === "BATAL" || act === "TIDAK_HADIR") {
      catatan = window.ituPrompt
        ? await window.ituPrompt(`${text}\n\nCatatan (pilihan):`, "", { okText: "Sahkan", tone: "red" })
        : window.prompt(`${text}\nCatatan (pilihan):`, "");
      if (catatan === null || catatan === false) return;
    } else {
      const ok = window.ituConfirm ? await window.ituConfirm(text, { okText: "Sahkan" }) : window.confirm(text);
      if (!ok) return;
    }
    button.disabled = true;
    try {
      const res = await apiPost("updateHukumanSlot", Object.assign(creds(), { slot_id: slotId, tindakan: act, catatan: catatan || "" }));
      popup(true, res.ganti ? `Disimpan. Slot ganti: ${fmtDate(res.ganti.tarikh, true)}.` : "Disimpan.", "Berjaya");
    } catch (error) {
      popup(false, error.message, "Gagal");
    }
    await loadDash();
    loadPengumuman();
  }

  // ---------- teks bergerak skrin depan (awam) ----------
  async function loadTicker() {
    const box = $("publicTicker");
    try {
      const data = await apiGet("getHukumanTicker");
      const list = (data && data.senarai) || [];
      const wk = julatOf(data);
      const parts = list.length
        ? wk.map((d) => {
          const rows = list.filter((r) => r.tarikh === d);
          return rows.length ? `<b>${esc(fmtDate(d, true))}:</b> ${rows.map((r) => `${esc(r.nama)} (${esc(r.kelas)})${isSekat(r) ? " 🚫" : ""}`).join(", ")}` : "";
        }).filter(Boolean)
        : [`Tiada pelatih dikenakan hukuman dalam 7 hari ini (${esc(fmtDate(wk[0]))} – ${esc(fmtDate(wk[wk.length - 1]))}).`];
      if (list.length) parts.push("🚫 = sekat outing • Slot bertugas: lapor diri melalui eSlot");
      const track = $("publicTickerTrack");
      track.innerHTML = parts.join('<span class="sep">•</span>');
      const len = track.textContent.length;
      track.style.setProperty("--dur", `${Math.max(18, Math.round(len * 0.22))}s`);
      box.hidden = false;
    } catch (error) {
      box.hidden = true;
    }
  }

  // ---------- mula ----------
  function restore() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (s && s.role) { startSession(s); return; }
    } catch (e) { /* abaikan */ }
    if (readRemembered()) showPanel("student");
  }

  document.querySelectorAll("#staffTabs .tab-button").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
  bindLogin();
  tick();
  setInterval(tick, 1000);
  restore();
  loadTicker();
  setInterval(loadTicker, 5 * 60 * 1000);
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("service-worker.js", { scope: "./" }).catch(() => null);
  }
})();
