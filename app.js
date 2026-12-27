const NO_DATA = 'Chưa có dữ liệu xác thực';
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);

function el(tag, text, parent) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (parent) parent.append(node);
  return node;
}

// Bỏ dấu và chữ hoa để tìm "ben tre" vẫn ra "Bến Tre"
const plain = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

// Địa điểm thiếu số liệu luôn xếp cuối, không coi là 0
const byNumber = key => (a, b) => (a[key] ?? Infinity) === (b[key] ?? Infinity) ? 0 : (a[key] ?? Infinity) - (b[key] ?? Infinity);
const byName = (a, b) => a.ten.localeCompare(b.ten, 'vi');
const sorters = { az: byName, za: (a, b) => byName(b, a), cost: byNumber('chiPhi'), time: byNumber('thoiLuong') };

// Lịch trình: chỉ lưu mã địa điểm trong trình duyệt
const KEY = 'lichTrinh';
function loadPlan() {
  try { const ids = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(ids) ? ids : []; }
  catch { return []; }
}
function savePlan(ids) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); return true; }
  catch { alert('Trình duyệt không cho lưu. Hãy tắt chế độ ẩn danh.'); return false; }
}
function button(text, parent, action) {
  const b = el('button', text, parent);
  b.type = 'button';
  b.className = 'btn';
  b.style.cssText = 'border:0;margin:4px 6px 0 0;min-height:44px;font:inherit;cursor:pointer';
  b.onclick = action;
  return b;
}
function addButton(id, parent) {
  const added = () => loadPlan().includes(id);
  const b = button(added() ? 'Đã có trong lịch trình' : 'Thêm vào lịch trình', parent, () => {
    if (!added() && savePlan([...loadPlan(), id])) b.textContent = 'Đã có trong lịch trình';
  });
}

function renderPlan(data) {
  const list = document.getElementById('plan');
  const pick = document.getElementById('pick');
  data.forEach(d => { el('option', d.ten, pick).value = d.id; });

  function draw() {
    const ids = loadPlan().filter(id => data.some(d => d.id === id));
    document.getElementById('status').textContent =
      ids.length ? `${ids.length} điểm trong lịch trình` : 'Chưa có điểm nào. Hãy chọn một địa điểm để thêm.';
    list.replaceChildren();
    ids.forEach((id, i) => {
      const li = el('li', undefined, list);
      el('strong', data.find(d => d.id === id).ten, li);
      el('br', undefined, li);
      const move = step => {
        const next = [...ids];
        [next[i], next[i + step]] = [next[i + step], next[i]];
        savePlan(next); draw();
      };
      if (i > 0) button('Lên', li, () => move(-1));
      if (i < ids.length - 1) button('Xuống', li, () => move(1));
      button('Xóa', li, () => { savePlan(ids.filter(x => x !== id)); draw(); });
    });
  }

  document.getElementById('add').onclick = () => {
    const ids = loadPlan();
    if (pick.value && !ids.includes(pick.value)) savePlan([...ids, pick.value]);
    draw();
  };
  draw();
}

function renderList(data) {
  const form = document.getElementById('filters');
  const list = document.getElementById('list');
  [...new Set(data.map(d => d.loaiHinh).filter(Boolean))].forEach(type => el('option', type, form.elements.loai));
  form.elements.kv.value = params.get('kv') || '';

  function update() {
    const { q, kv, loai, sort } = Object.fromEntries(new FormData(form));
    const word = plain(q.trim());
    const items = data.filter(d =>
      (!kv || d.khuVuc === kv) &&
      (!loai || d.loaiHinh === loai) &&
      plain([d.khuVuc, d.ten, d.moTa, d.xaPhuong, d.loaiHinh, ...(d.hoatDong || []), ...(d.soThich || [])].join(' ')).includes(word)
    ).sort(sorters[sort]);
    document.getElementById('status').textContent =
      items.length ? `${items.length} địa điểm` : 'Không có địa điểm phù hợp. Hãy bấm "Đặt lại".';
    list.replaceChildren();
    items.forEach(d => {
      const card = el('article', undefined, list);
      card.className = 'card';
      el('h2', d.ten, card);
      el('p', `Khu vực: ${d.khuVuc}`, card);
      const tag = el('span', d.loaiHinh || NO_DATA, card);
      tag.className = 'tag';
      tag.dataset.type = d.loaiHinh || '';
      el('p', d.moTa || NO_DATA, card);
      el('a', 'Xem chi tiết', card).href = `chi-tiet.html?id=${encodeURIComponent(d.id)}`;
      el('br', undefined, card);
      addButton(d.id, card);
    });
  }

  form.addEventListener('input', update);
  form.addEventListener('reset', event => {
    event.preventDefault();
    form.elements.q.value = '';
    for (const name of ['kv', 'loai']) form.elements[name].value = '';
    form.elements.sort.value = 'az';
    update();
  });
  update();
}

function renderDetail(data) {
  const d = data.find(x => x.id === params.get('id'));
  const status = document.getElementById('status');
  if (!d) { status.textContent = 'Không tìm thấy địa điểm. Hãy chọn lại ở danh mục.'; return; }
  status.textContent = '';
  const box = document.getElementById('detail');
  el('h1', d.ten, box);
  addButton(d.id, box);
  if (d.anh) { const img = el('img', undefined, box); img.src = d.anh; img.alt = d.ten; }
  const list = el('dl', undefined, box);
  const fields = { khuVuc: 'Khu vực cũ', xaPhuong: 'Xã/phường', moTa: 'Mô tả', loaiHinh: 'Loại hình',
    hoatDong: 'Hoạt động', thoiLuong: 'Thời lượng (giờ)', chiPhi: 'Chi phí (VNĐ/người)',
    ngayGia: 'Ngày của giá', quyTac: 'Quy tắc môi trường', quyenAnh: 'Quyền sử dụng ảnh',
    linkBanDo: 'Bản đồ', nguon: 'Nguồn', ngayDoiChieu: 'Ngày đối chiếu' };
  for (const [key, label] of Object.entries(fields)) {
    el('dt', label, list);
    const value = Array.isArray(d[key]) ? d[key].join('; ') : d[key];
    const dd = el('dd', undefined, list);
    if (/^https?:\/\//.test(value)) el('a', value, dd).href = value;
    else dd.textContent = value ?? NO_DATA;
  }
}

if (['danh-muc', 'chi-tiet', 'tien-ich'].includes(page)) {
  fetch('diadiem.json')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then({ 'danh-muc': renderList, 'chi-tiet': renderDetail, 'tien-ich': renderPlan }[page])
    .catch(() => {
      document.getElementById('status').textContent =
        'Không đọc được dữ liệu. Hãy mở web bằng Live Server và kiểm tra file diadiem.json.';
    });
}
