/* script.js - improved offline payroll UI */
const STORAGE = "payroll_offline_v2";
let employees = []; // {id, name, position, salaryPerHour, workHours: { "YYYY-MM-DD": hours } }

let currentCalEmp = null;
let currentYear = null;
let currentMonth = null;
let currentViewEmp = null;

/* ---------- init ---------- */
document.addEventListener("DOMContentLoaded", () => {
  load();
  renderEmployees();
  initForm();
  initSearchSort();
  initCalSelectors();
  bindModalButtons();
});

/* ---------- storage ---------- */
function load() {
  try {
    const raw = localStorage.getItem(STORAGE);
    employees = raw ? JSON.parse(raw) : [];
  } catch { employees = []; }
}
function save() { localStorage.setItem(STORAGE, JSON.stringify(employees)); }

/* ---------- form ---------- */
function initForm() {
  const form = document.getElementById("formAdd");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const name = document.getElementById("inpName").value.trim();
    const pos = document.getElementById("inpPosition").value.trim();
    const sal = parseFloat(document.getElementById("inpSalary").value);
    if (!name || isNaN(sal) || sal < 0) return alert("Nhập tên và lương/giờ hợp lệ");
    const id = "e" + Date.now();
    employees.unshift({ id, name, position: pos, salaryPerHour: sal, workHours: {} });
    save(); renderEmployees();
    form.reset();
  });

  document.getElementById("btnClearAll").addEventListener("click", () => {
    if (!confirm("Xóa tất cả nhân viên và lịch?")) return;
    employees = []; save(); renderEmployees();
  });
}

/* ---------- search & sort ---------- */
function initSearchSort() {
  const inpt = document.getElementById("searchInput");
  const sort = document.getElementById("sortSelect");
  inpt.addEventListener("input", renderEmployees);
  sort.addEventListener("change", renderEmployees);
}

/* ---------- render employees ---------- */
function renderEmployees() {
  const tbody = document.querySelector("#tblEmployees tbody");
  tbody.innerHTML = "";
  let list = [...employees];

  // search
  const q = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  if (q) list = list.filter(e => e.name.toLowerCase().includes(q) || (e.position||"").toLowerCase().includes(q));

  // sort
  const s = document.getElementById("sortSelect").value;
  if (s === "name_asc") list.sort((a,b)=>a.name.localeCompare(b.name));
  if (s === "name_desc") list.sort((a,b)=>b.name.localeCompare(a.name));
  if (s === "salary_asc") list.sort((a,b)=>a.salaryPerHour - b.salaryPerHour);
  if (s === "salary_desc") list.sort((a,b)=>b.salaryPerHour - a.salaryPerHour);

  document.getElementById("empCount").innerText = list.length;
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#666;padding:18px">Chưa có nhân viên.</td></tr>`;
    return;
  }

  list.forEach((e, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${idx+1}</td>
      <td>${escape(e.name)}</td>
      <td>${escape(e.position||"")}</td>
      <td style="white-space:nowrap">${num(e.salaryPerHour)} VNĐ</td>
      <td class="table-action">
        <button class="btn" onclick="openView('${e.id}')">Xem</button>
        <button class="btn" onclick="openCal('${e.id}')">Lịch</button>
        <button class="btn" onclick="editEmployee('${e.id}')">Sửa</button>
        <button class="btn" onclick="delEmployee('${e.id}')">Xóa</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

/* ---------- edit / delete ---------- */
function delEmployee(id) {
  if (!confirm("Xóa nhân viên này?")) return;
  employees = employees.filter(x => x.id !== id);
  save(); renderEmployees();
}

function editEmployee(id) {
  const emp = employees.find(x => x.id === id);
  if (!emp) return;
  const newName = prompt("Tên:", emp.name);
  if (newName === null) return;
  const newPos = prompt("Chức vụ:", emp.position || "");
  if (newPos === null) return;
  const newSal = prompt("Lương/giờ (VNĐ):", emp.salaryPerHour);
  if (newSal === null) return;
  const s = parseFloat(newSal);
  if (isNaN(s) || s < 0) return alert("Lương không hợp lệ");
  emp.name = newName.trim(); emp.position = newPos.trim(); emp.salaryPerHour = s;
  save(); renderEmployees();
}

/* ---------- calendar selectors ---------- */
function initCalSelectors() {
  const selM = document.getElementById("calMonth"), selY = document.getElementById("calYear");
  for (let i=1;i<=12;i++){ const o=document.createElement("option"); o.value=i; o.text=`Tháng ${i}`; selM.appendChild(o);}
  const now = new Date();
  for (let y=now.getFullYear()-2; y<=now.getFullYear()+2; y++){ const o=document.createElement("option"); o.value=y; o.text=y; selY.appendChild(o);}
  selM.value = now.getMonth()+1; selY.value = now.getFullYear();
  selM.addEventListener("change", renderCalGrid);
  selY.addEventListener("change", renderCalGrid);
}

/* ---------- open calendar ---------- */
function openCal(empId) {
  currentCalEmp = employees.find(x => x.id === empId);
  if (!currentCalEmp) return alert("Không tìm thấy nhân viên");
  currentMonth = parseInt(document.getElementById("calMonth").value) || (new Date().getMonth()+1);
  currentYear = parseInt(document.getElementById("calYear").value) || new Date().getFullYear();
  document.getElementById("calTitle").innerText = `Lịch: ${currentCalEmp.name} — ${num(currentCalEmp.salaryPerHour)} VNĐ/giờ`;
  renderCalGrid();
  show("modalCal");
}

function renderCalGrid() {
  if (!currentCalEmp) return;
  currentMonth = parseInt(document.getElementById("calMonth").value);
  currentYear = parseInt(document.getElementById("calYear").value);
  const grid = document.getElementById("calGrid"); grid.innerHTML = "";
  const days = new Date(currentYear, currentMonth, 0).getDate();
  for (let d=1; d<=days; d++){
    const dt = `${currentYear}-${String(currentMonth).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const val = (currentCalEmp.workHours && currentCalEmp.workHours[dt]) !== undefined ? currentCalEmp.workHours[dt] : "";
    const card = document.createElement("div"); card.className="day";
    card.innerHTML = `<div class="lbl">${d} — ${dt}</div>`;
    const inp = document.createElement("input"); inp.type="number"; inp.step="0.25"; inp.min="0"; inp.className="hour-input"; inp.value = val;
    inp.addEventListener("input", () => {
      if (!currentCalEmp.workHours) currentCalEmp.workHours = {};
      if (inp.value === "" || inp.value === null) delete currentCalEmp.workHours[dt];
      else currentCalEmp.workHours[dt] = parseFloat(inp.value);
      updateCalSummary();
    });
    card.appendChild(inp);
    grid.appendChild(card);
  }
  updateCalSummary();
}

/* ---------- calendar actions ---------- */
function updateCalSummary() {
  const wh = currentCalEmp.workHours || {};
  const sum = Object.keys(wh).reduce((s,k)=> s + (parseFloat(wh[k])||0), 0);
  document.getElementById("calTotalH").innerText = sum.toFixed(2);
  document.getElementById("calTotalP").innerText = num(Math.round(sum * (currentCalEmp.salaryPerHour||0)));
}

function bindModalButtons(){
  document.getElementById("closeCal").addEventListener("click", ()=>{ save(); hide("modalCal"); renderEmployees(); currentCalEmp=null; });
  document.getElementById("btnSaveCal").addEventListener("click", ()=>{ save(); alert("Đã lưu lịch"); hide("modalCal"); renderEmployees(); currentCalEmp=null; });
  document.getElementById("btnExport").addEventListener("click", exportCSV);
  document.getElementById("closeView").addEventListener("click", ()=>hide("modalView"));
  document.getElementById("btnCloseView").addEventListener("click", ()=>hide("modalView"));
  document.getElementById("btnPrint").addEventListener("click", ()=> window.print());
}

/* ---------- view detail ---------- */
function openView(empId) {
  currentViewEmp = employees.find(x=>x.id===empId);
  if (!currentViewEmp) return;
  document.getElementById("viewTitle").innerText = `Chi tiết: ${currentViewEmp.name}`;
  document.getElementById("viewInfo").innerHTML = `
    <div><strong>Họ tên:</strong> ${escape(currentViewEmp.name)}</div>
    <div><strong>Chức vụ:</strong> ${escape(currentViewEmp.position||"")}</div>
    <div><strong>Lương/giờ:</strong> ${num(currentViewEmp.salaryPerHour)} VNĐ</div>
  `;
  // build table for selected month/year
  const month = parseInt(document.getElementById("calMonth").value) || (new Date().getMonth()+1);
  const year = parseInt(document.getElementById("calYear").value) || new Date().getFullYear();
  const days = new Date(year, month, 0).getDate();
  let html = `<table style="width:100%;border-collapse:collapse"><thead><tr style="background:${getComputedStyle(document.documentElement).getPropertyValue('--accent')};color:#fff"><th>Ngày</th><th>Giờ</th><th>Tiền (VNĐ)</th></tr></thead><tbody>`;
  let sumH = 0;
  for (let d=1; d<=days; d++){
    const dt = `${year}-${String(month).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const h = parseFloat(currentViewEmp.workHours && currentViewEmp.workHours[dt] ? currentViewEmp.workHours[dt] : 0);
    const pay = Math.round(h * (currentViewEmp.salaryPerHour||0));
    sumH += h;
    html += `<tr><td>${dt}</td><td style="text-align:right">${h.toFixed(2)}</td><td style="text-align:right">${num(pay)}</td></tr>`;
  }
  html += `</tbody></table><p style="margin-top:10px">Tổng giờ: <strong>${sumH.toFixed(2)}</strong> — Tổng lương: <strong>${num(Math.round(sumH*(currentViewEmp.salaryPerHour||0)))} VNĐ</strong></p>`;
  document.getElementById("viewTableWrap").innerHTML = html;
  show("modalView");
}

/* ---------- export CSV ---------- */
function exportCSV() {
  if (!currentCalEmp) return alert("Mở lịch trước khi xuất");
  const month = parseInt(document.getElementById("calMonth").value);
  const year = parseInt(document.getElementById("calYear").value);
  const days = new Date(year, month, 0).getDate();
  const rows = [];
  rows.push(["Employee ID","Name","Position","SalaryPerHour (VNĐ)"]);
  rows.push([currentCalEmp.id, currentCalEmp.name, currentCalEmp.position||"", currentCalEmp.salaryPerHour]);
  rows.push([]);
  rows.push(["Date","Hours","Pay (VNĐ)"]);
  let totalH = 0;
  for (let d=1; d<=days; d++){
    const dt = `${year}-${String(month).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const h = parseFloat(currentCalEmp.workHours && currentCalEmp.workHours[dt] ? currentCalEmp.workHours[dt] : 0);
    const pay = Math.round(h * (currentCalEmp.salaryPerHour||0));
    totalH += h;
    rows.push([dt, h, pay]);
  }
  rows.push([]);
  rows.push(["Total Hours", totalH]);
  rows.push(["Total Pay (VNĐ)", Math.round(totalH*(currentCalEmp.salaryPerHour||0))]);
  const csv = "\uFEFF" + rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url;
  a.download = `lich_${currentCalEmp.id}_${year}-${String(month).padStart(2,"0")}.csv`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

/* ---------- helpers ---------- */
function show(id) { document.getElementById(id).classList.remove("hidden"); }
function hide(id) { document.getElementById(id).classList.add("hidden"); }
function num(x){ if (x===null||x===undefined||isNaN(x)) return "0"; return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g,","); }
function escape(s){ if(!s) return ""; return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }
