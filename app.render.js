/* ===================== DATE HELPERS ===================== */

function todayISO(){
  return new Date().toISOString().slice(0,10);
}
function getMonday(d){
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(date.setDate(diff));
  return monday.toISOString().slice(0,10);
}
function formatDateBR(iso){
  const [y,m,d] = iso.split('-');
  return `${d}/${m}`;
}

/* ===================== WORKOUT LOGGING ===================== */

function isLoggedToday(label){
  const today = todayISO();
  return state.completedWorkouts.some(w => w.date === today && w.label === label);
}

function logWorkout(day){
  if(isLoggedToday(day.label)) return;
  state.completedWorkouts.push({
    date: todayISO(),
    label: day.label,
    cats: day.cats
  });
  saveState();
  renderAll();
}

function thisWeekCount(){
  const monday = getMonday(new Date());
  return state.completedWorkouts.filter(w => w.date >= monday).length;
}

/* ===================== RENDER: DAY CARDS ===================== */

function renderDays(container, days){
  container.innerHTML = '';
  days.forEach(day => {
    const el = document.createElement('div');
    el.className = 'day-card';
    const done = isLoggedToday(day.label);
    el.innerHTML = `
      <div class="day-title">${day.label}</div>
      <div class="day-cats">${day.cats.join(' + ')}</div>
      <div class="ex-list"></div>
      <button class="btn ${done ? 'btn-outline' : ''} btn-small" style="margin-top:12px;width:100%;" data-log="${day.label}" ${done ? 'disabled' : ''}>
        ${done ? '✓ Treino concluído hoje' : 'Marcar treino como concluído'}
      </button>
    `;
    const list = el.querySelector('.ex-list');
    day.exercises.forEach(ex => {
      const scheme = LEVEL_SCHEME[ex.nivel];
      const row = document.createElement('div');
      row.className = 'ex-row';
      row.innerHTML = `
        <div class="ex-name">${ex.nome}</div>
        <div class="ex-sets">${scheme.sets} séries — ${scheme.desc}</div>
        <div class="ex-cat-tag">${ex.catLabel} · ${ex.nivel}</div>
      `;
      list.appendChild(row);
    });
    if(!done){
      el.querySelector('[data-log]').addEventListener('click', () => logWorkout(day));
    }
    container.appendChild(el);
  });
}

/* ===================== RENDER: PRONTOS TAB ===================== */

function renderProntos(){
  const pillsEl = document.getElementById('prontos-freq-pills');
  pillsEl.innerHTML = '';
  [3,4,5,6].forEach(f => {
    const pill = document.createElement('div');
    pill.className = 'pill' + (state.prontosFreq === f ? ' active' : '');
    pill.textContent = f + 'x';
    pill.addEventListener('click', () => {
      state.prontosFreq = f;
      state.lastMode = 'prontos';
      saveState();
      renderProntos();
    });
    pillsEl.appendChild(pill);
  });
  const days = buildReadySplit(state.prontosFreq);
  renderDays(document.getElementById('prontos-days'), days);
}

/* ===================== RENDER: CUSTOM TAB ===================== */

function renderCustom(){
  const pillsEl = document.getElementById('custom-freq-pills');
  pillsEl.innerHTML = '';
  [3,4,5,6].forEach(f => {
    const pill = document.createElement('div');
    pill.className = 'pill' + (state.customFreq === f ? ' active' : '');
    pill.textContent = f + 'x';
    pill.addEventListener('click', () => {
      state.customFreq = f;
      state.lastMode = 'custom';
      saveState();
      renderCustom();
    });
    pillsEl.appendChild(pill);
  });

  const select = document.getElementById('custom-focus-select');
  if(select.children.length === 0){
    CATS.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = CAT_LABEL[c];
      select.appendChild(opt);
    });
    select.addEventListener('change', () => {
      state.customFocus = select.value;
      state.lastMode = 'custom';
      saveState();
      renderCustom();
    });
  }
  select.value = state.customFocus;

  const days = buildCustomSplit(state.customFreq, state.customFocus);
  renderDays(document.getElementById('custom-days'), days);
  renderProgressionCard();
}

function renderProgressionCard(){
  const focus = state.customFocus;
  const currentLevel = state.levels[focus];
  const currentIdx = LEVELS.indexOf(currentLevel);
  const card = document.getElementById('custom-progression-card');

  let html = `<h2>Trilha de progressão — ${CAT_LABEL[focus]}</h2><p class="muted" style="margin-bottom:14px;">Seu nível atual está destacado. Avance quando se sentir pronto.</p>`;

  LEVELS.forEach((lv, idx) => {
    const exs = exercisesByCatLevel(focus, lv);
    if(exs.length === 0) return;
    let cls = 'progression-block';
    if(idx === currentIdx) cls += ' current';
    else if(idx > currentIdx) cls += ' locked';
    html += `<div class="${cls}"><div class="plevel-title">${lv}${idx === currentIdx ? ' · nível atual' : ''}</div>`;
    exs.forEach(ex => {
      html += `<div class="pex">${ex.nome}</div>`;
    });
    html += `</div>`;
  });

  if(currentIdx < LEVELS.length - 1){
    html += `<button class="btn" id="btn-level-up" style="margin-top:6px;">Pronto pra evoluir → ${LEVELS[currentIdx+1]}</button>`;
  } else {
    html += `<div class="badge max" style="margin-top:6px;">Nível máximo alcançado</div>`;
  }

  card.innerHTML = html;
  const btn = document.getElementById('btn-level-up');
  if(btn){
    btn.addEventListener('click', () => {
      state.levels[focus] = LEVELS[currentIdx+1];
      saveState();
      renderCustom();
      renderInicio();
      renderProgresso();
    });
  }
}

/* ===================== RENDER: INÍCIO TAB ===================== */

function renderInicio(){
  const el = document.getElementById('view-inicio');
  const total = state.completedWorkouts.length;

  if(total === 0){
    el.innerHTML = `
      <div class="empty-state">
        <div class="emoji">💪</div>
        <h2>Vamos montar seu treino</h2>
        <p>Escolha um treino pronto ou monte o seu, focando no grupo muscular que você mais quer evoluir.</p>
      </div>
      <button class="btn row-gap" id="go-prontos">Ver Treinos Prontos</button>
      <button class="btn btn-outline" id="go-custom">Montar Meu Treino</button>
    `;
    document.getElementById('go-prontos').addEventListener('click', () => switchView('prontos'));
    document.getElementById('go-custom').addEventListener('click', () => switchView('custom'));
    return;
  }

  const mode = state.lastMode || 'prontos';
  const freq = mode === 'prontos' ? state.prontosFreq : state.customFreq;
  const days = mode === 'prontos' ? buildReadySplit(freq) : buildCustomSplit(freq, state.customFocus);
  const modeCount = state.completedWorkouts.filter(w => days.some(d => d.label === w.label)).length;
  const nextDay = days[modeCount % days.length];
  const week = thisWeekCount();
  const evolved = Object.values(state.levels).filter(l => l !== 'Iniciante').length;

  el.innerHTML = `
    <div class="stat-row row-gap">
      <div class="stat-box"><div class="num">${total}</div><div class="lbl">Treinos totais</div></div>
      <div class="stat-box"><div class="num">${week}/${freq}</div><div class="lbl">Essa semana</div></div>
      <div class="stat-box"><div class="num">${evolved}</div><div class="lbl">Grupos evoluídos</div></div>
    </div>
    <div class="card">
      <span class="badge" style="margin-bottom:10px;">Próximo treino</span>
      <h2>${nextDay.label}</h2>
      <p class="muted">${nextDay.cats.join(' + ')}</p>
      <button class="btn" id="go-next" style="margin-top:16px;">Ver treino de hoje</button>
    </div>
  `;
  document.getElementById('go-next').addEventListener('click', () => switchView(mode));
}

/* ===================== RENDER: PROGRESSO TAB ===================== */

function renderProgresso(){
  const el = document.getElementById('view-progresso');
  let html = `<div class="card"><h2 style="margin-bottom:12px;">Nível por grupo muscular</h2>`;
  CATS.forEach(cat => {
    const lv = state.levels[cat];
    const idx = LEVELS.indexOf(lv);
    html += `<div class="level-row">
      <div class="lname">${CAT_LABEL[cat]}</div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="badge ${idx === LEVELS.length-1 ? 'max' : ''}">${lv}</span>
      </div>
    </div>`;
  });
  html += `<p class="muted" style="margin-top:12px;">Mobilidade e Alongamento está presente em todos os treinos, sem nível — é aquecimento e alongamento contínuo.</p>`;
  html += `</div>`;

  html += `<div class="card"><h2 style="margin-bottom:10px;">Histórico recente</h2>`;
  const recent = state.completedWorkouts.slice().reverse().slice(0, 8);
  if(recent.length === 0){
    html += `<p class="muted">Nenhum treino concluído ainda.</p>`;
  } else {
    recent.forEach(w => {
      html += `<div class="level-row"><div class="lname">${w.label}</div><div class="muted">${formatDateBR(w.date)}</div></div>`;
    });
  }
  html += `</div>`;

  html += `<div class="card">
    <h2 style="margin-bottom:10px;">Backup do progresso</h2>
    <p class="muted" style="margin-bottom:14px;">Seu progresso fica salvo neste navegador. Exporte de vez em quando pra não perder nada se trocar de aparelho ou limpar o navegador.</p>
    <button class="btn btn-small row-gap" id="btn-export" style="width:100%;">Exportar progresso</button>
    <button class="btn btn-outline btn-small" id="btn-import" style="width:100%;">Importar progresso</button>
    <div class="tip-box">
      <strong>Por que isso importa:</strong> o progresso é salvo só neste navegador, neste aparelho. Se você limpar os dados do navegador ou abrir em outro celular/computador, ele não aparece lá — a não ser que você importe o backup exportado aqui.
    </div>
  </div>`;

  el.innerHTML = html;
  document.getElementById('btn-export').addEventListener('click', exportProgress);
  document.getElementById('btn-import').addEventListener('click', () => document.getElementById('importFile').click());
}

/* ===================== EXPORT / IMPORT ===================== */

function exportProgress(){
  const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'meu-treino-progresso.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

document.getElementById('importFile').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const imported = JSON.parse(reader.result);
      state = Object.assign(defaultState(), imported, { levels: Object.assign(defaultState().levels, imported.levels || {}) });
      saveState();
      renderAll();
      alert('Progresso importado com sucesso!');
    }catch(err){
      alert('Não foi possível ler esse arquivo. Confira se é o arquivo de backup exportado pelo app.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

/* ===================== NAVIGATION ===================== */

function switchView(view){
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  document.querySelectorAll('.tabbtn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  window.scrollTo(0,0);
}

document.querySelectorAll('.tabbtn').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

/* ===================== RENDER ALL ===================== */

function renderAll(){
  renderInicio();
  renderProntos();
  renderCustom();
  renderProgresso();
}

renderAll();
