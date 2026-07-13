/* ===================== CONSTANTS ===================== */

var CATS = [
  'Peito', 'Costas', 'Ombros', 'Pernas e glúteos',
  'Braços (bíceps/tríceps)', 'Abdômen e Core', 'Cardio / Corpo Inteiro'
];
var CAT_LABEL = {
  'Peito': 'Peito',
  'Costas': 'Costas',
  'Ombros': 'Ombros',
  'Pernas e glúteos': 'Pernas e Glúteos',
  'Braços (bíceps/tríceps)': 'Braços',
  'Abdômen e Core': 'Abdômen e Core',
  'Cardio / Corpo Inteiro': 'Cardio',
  'Mobilidade e Alongamento': 'Mobilidade'
};
var MOB_CAT = 'Mobilidade e Alongamento';
var LEVELS = ['Iniciante', 'Intermediário', 'Avançado'];
var LEVEL_SCHEME = {
  'Iniciante':     { sets: 2, desc: '1ª série moderada, 2ª até a falha' },
  'Intermediário': { sets: 3, desc: '2 séries perto da falha (com gás sobrando), última até a falha' },
  'Avançado':      { sets: 4, desc: '3 séries perto da falha, última até a falha' }
};

var READY_SPLITS = {
  3: [['Peito','Ombros','Abdômen e Core'], ['Costas','Braços (bíceps/tríceps)'], ['Pernas e glúteos','Cardio / Corpo Inteiro']],
  4: [['Peito','Ombros'], ['Costas','Braços (bíceps/tríceps)'], ['Pernas e glúteos','Abdômen e Core'], ['Cardio / Corpo Inteiro']],
  5: [['Peito'], ['Costas'], ['Pernas e glúteos'], ['Ombros','Braços (bíceps/tríceps)'], ['Abdômen e Core','Cardio / Corpo Inteiro']],
  6: [['Peito'], ['Costas'], ['Pernas e glúteos'], ['Ombros'], ['Braços (bíceps/tríceps)'], ['Abdômen e Core','Cardio / Corpo Inteiro']]
};

var STORAGE_KEY = 'calisteniaTreinoState';

/* ===================== STATE ===================== */

function defaultState(){
  const levels = {};
  CATS.forEach(c => levels[c] = 'Iniciante');
  return {
    prontosFreq: 4,
    customFreq: 4,
    customFocus: 'Peito',
    levels: levels,
    completedWorkouts: [] // { date: 'YYYY-MM-DD', label: 'Dia A', cats: [...] }
  };
}

function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const def = defaultState();
    return Object.assign(def, parsed, { levels: Object.assign(def.levels, parsed.levels || {}) });
  }catch(e){
    return defaultState();
  }
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

var state = loadState();

/* ===================== EXERCISE HELPERS ===================== */

function exercisesByCat(cat){
  return EXERCISES.filter(e => e.categoria === cat);
}

function exercisesByCatLevel(cat, level){
  return EXERCISES.filter(e => e.categoria === cat && e.nivel === level);
}

// pick N exercises for a category at (or below) the current unlocked level,
// preferring the current level, filling from lower levels if not enough.
function pickExercises(cat, level, count){
  const order = LEVELS.slice(0, LEVELS.indexOf(level) + 1).reverse(); // current level first, then lower
  let picked = [];
  for(const lv of order){
    if(picked.length >= count) break;
    const pool = exercisesByCatLevel(cat, lv).filter(e => !picked.includes(e));
    for(const ex of pool){
      if(picked.length >= count) break;
      picked.push(ex);
    }
  }
  return picked;
}

// deterministic mobility picks (2 exercises), rotating by a seed index
function pickMobility(seed, count){
  const pool = exercisesByCat(MOB_CAT);
  const picked = [];
  for(let i = 0; i < count; i++){
    picked.push(pool[(seed + i) % pool.length]);
  }
  return picked;
}

/* ===================== SPLIT BUILDERS ===================== */

function buildReadySplit(freq){
  const groups = READY_SPLITS[freq];
  return groups.map((cats, idx) => {
    const perCatCount = cats.length === 1 ? 6 : 3;
    const exercises = [];
    cats.forEach(cat => {
      pickExercises(cat, state.levels[cat], perCatCount).forEach(ex => {
        exercises.push(Object.assign({}, ex, { catLabel: CAT_LABEL[cat] }));
      });
    });
    pickMobility(idx * 2, 2).forEach(ex => {
      exercises.push(Object.assign({}, ex, { catLabel: CAT_LABEL[MOB_CAT] }));
    });
    return {
      label: 'Dia ' + String.fromCharCode(65 + idx),
      cats: cats.map(c => CAT_LABEL[c]),
      exercises: exercises
    };
  });
}

function chunkEvenly(arr, n){
  const out = Array.from({length: n}, () => []);
  arr.forEach((item, i) => out[i % n].push(item));
  return out;
}

function buildCustomSplit(freq, focus){
  const others = CATS.filter(c => c !== focus);
  const focusDays = freq >= 4 ? 2 : 1;
  const remainingDays = Math.max(freq - focusDays, 1);
  const groups = chunkEvenly(others, remainingDays);

  // interleave focus days among the groups so they're spaced apart
  let pattern = [];
  if(focusDays === 1){
    pattern = [focus, ...groups];
  } else {
    const half = Math.floor(groups.length / 2);
    pattern = [focus, ...groups.slice(0, half), focus, ...groups.slice(half)];
  }

  return pattern.map((entry, idx) => {
    const cats = Array.isArray(entry) ? entry : [entry];
    const isFocusDay = cats.length === 1 && cats[0] === focus;
    const perCatCount = isFocusDay ? 6 : (cats.length === 1 ? 6 : 3);
    const exercises = [];
    cats.forEach(cat => {
      pickExercises(cat, state.levels[cat], perCatCount).forEach(ex => {
        exercises.push(Object.assign({}, ex, { catLabel: CAT_LABEL[cat] }));
      });
    });
    pickMobility(idx * 2, 2).forEach(ex => {
      exercises.push(Object.assign({}, ex, { catLabel: CAT_LABEL[MOB_CAT] }));
    });
    return {
      label: 'Dia ' + String.fromCharCode(65 + idx) + (isFocusDay ? ' · Foco' : ''),
      cats: cats.map(c => CAT_LABEL[c]),
      exercises: exercises,
      isFocusDay: isFocusDay
    };
  });
}

/* ===================== EXPORTS FOR TESTING ===================== */
if(typeof module !== 'undefined'){
  module.exports = { buildReadySplit, buildCustomSplit, pickExercises, chunkEvenly, state, CATS, READY_SPLITS };
}
