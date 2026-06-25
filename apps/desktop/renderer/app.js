/** @type {import('electron').CogniLearnDesktopAPI | undefined} */
const api = window.cognilearnDesktop;

const meta = document.getElementById('meta');
const dashboard = document.getElementById('dashboard');
const lesson = document.getElementById('lesson');
const startBtn = document.getElementById('startBtn');
const advanceBtn = document.getElementById('advanceBtn');
const submitExercise = document.getElementById('submitExercise');
const lessonTitle = document.getElementById('lessonTitle');
const lessonPhase = document.getElementById('lessonPhase');
const motivationText = document.getElementById('motivationText');
const teacherText = document.getElementById('teacherText');
const exerciseCard = document.getElementById('exerciseCard');
const exerciseText = document.getElementById('exerciseText');
const summaryCard = document.getElementById('summaryCard');
const summaryText = document.getElementById('summaryText');
const doneText = document.getElementById('doneText');

function showLesson(state) {
  dashboard.classList.add('hidden');
  lesson.classList.remove('hidden');
  lessonTitle.textContent = state.lessonTitle;
  lessonPhase.textContent = state.phase;
  motivationText.textContent = state.motivationMessage ?? '';
  teacherText.textContent = state.teacherMessage ?? '';

  exerciseCard.classList.toggle('hidden', state.phase !== 'exercise');
  summaryCard.classList.toggle('hidden', state.phase !== 'summary' && state.phase !== 'completed');
  advanceBtn.classList.toggle('hidden', state.phase === 'completed' || state.phase === 'exercise');
  submitExercise.classList.toggle('hidden', state.phase !== 'exercise');
  doneText.classList.toggle('hidden', state.phase !== 'completed');

  if (state.phase === 'exercise') {
    exerciseText.textContent = state.teacherMessage;
  }
  if (state.phase === 'summary' || state.phase === 'completed') {
    summaryText.textContent = state.reflectionMessage || state.teacherMessage;
  }
}

async function init() {
  if (!api) {
    meta.textContent = 'Desktop API unavailable (run via Electron)';
    return;
  }

  const info = await api.init();
  meta.textContent = `${info.packTitle} · LLM: ${info.llmModelId}`;
}

startBtn?.addEventListener('click', async () => {
  if (!api) return;
  startBtn.disabled = true;
  const state = await api.startLesson();
  showLesson(state);
  startBtn.disabled = false;
});

advanceBtn?.addEventListener('click', async () => {
  if (!api) return;
  advanceBtn.disabled = true;
  const state = await api.advancePhase();
  if (state) showLesson(state);
  advanceBtn.disabled = false;
});

submitExercise?.addEventListener('click', async () => {
  if (!api) return;
  submitExercise.disabled = true;
  const state = await api.advancePhase();
  if (state) showLesson(state);
  submitExercise.disabled = false;
});

void init();
