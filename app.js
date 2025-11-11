const API_URL = "https://quizapi.io/api/v1/questions?apiKey=GgY8wu8JHD5E6D08GEq2JP6OpnYJvixBwhfTQnJq&limit=10";

const el = {
  questionBox: document.getElementById("question-box"),
  answersBox: document.getElementById("answers-box"),
  prevBtn: document.getElementById("prev-btn"),
  nextBtn: document.getElementById("next-btn"),
  reloadBtn: document.getElementById("reload-btn"),
  scoreCounter: document.getElementById("score-counter")
};

let questions = [];
let index = 0;
let selectedAnswer = null;
let scored = []; // track whether a question has been counted (true/false)

async function fetchQuestions() {
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error("Network error");
    const data = await res.json();
    // Keep only useful fields
    questions = data.map(q => ({
      id: q.id,
      question: q.question,
      answers: q.answers || {},
      multiple_correct_answers: q.multiple_correct_answers === "true",
      correct_answers: q.correct_answers || {}
    }));
    // initialize scored array to false for each question
    scored = Array(questions.length).fill(false);
    index = 0;
    render();
    updateScoreCounter();
  } catch (err) {
    el.questionBox.textContent = "Failed to load questions. Click Reload.";
    el.answersBox.innerHTML = "";
    console.error(err);
  }
}

function formatAnswerKey(key) {
  // key sample: answer_a, answer_b -> display A. or B.
  const match = key.match(/answer_([a-z])/);
  return match ? match[1].toUpperCase() + "." : "";
}

function render() {
  if (!questions.length) {
    el.questionBox.textContent = "No questions available.";
    el.answersBox.innerHTML = "";
    return;
  }
  const q = questions[index];
  el.questionBox.innerHTML = sanitize(q.question || "(no question text)");
  el.answersBox.innerHTML = "";

  // Build answers preserving key order
  const answerEntries = Object.entries(q.answers).filter(([,v]) => v !== null && v !== "");
  answerEntries.forEach(([key, text]) => {
    const btn = document.createElement("button");
    btn.className = "answer";
    btn.type = "button";
    btn.dataset.key = key;
    btn.innerHTML = `<strong style="margin-right:8px">${formatAnswerKey(key)}</strong> ${sanitize(text)}`;
    btn.addEventListener("click", () => {
      if (q.multiple_correct_answers) {
        // toggle selection
        btn.classList.toggle("selected");
      } else {
        // single select: clear others
        Array.from(el.answersBox.children).forEach(c => c.classList.remove("selected"));
        btn.classList.add("selected");
      }
      selectedAnswer = getSelectedKeys();
      // After selection change, evaluate correctness for this question and update score
      const isCorrectNow = evaluateCurrentQuestion();
      if (!isCorrectNow) {
        // Highlight only: the user's selected answer(s) as wrong (if wrong) and the correct answer(s)
        const correctKeys = getCorrectKeysForQuestion(q);
        Array.from(el.answersBox.children).forEach(c => {
          // clear previous states
          c.classList.remove("correct","wrong");
          const isSelected = c.classList.contains("selected");
          const isCorrect = correctKeys.includes(c.dataset.key);
          if (isCorrect) {
            c.classList.add("correct");
          }
          // mark selected as wrong only if it's not one of the correct answers
          if (isSelected && !isCorrect) {
            c.classList.add("wrong");
          }
        });
        // remove the Previous button from the UI
        if (el.prevBtn && el.prevBtn.parentNode) el.prevBtn.remove();
      } else {
        // clear any previous highlight if now correct
        Array.from(el.answersBox.children).forEach(c => c.classList.remove("correct","wrong"));
      }
    });
    el.answersBox.appendChild(btn);
  });

  el.prevBtn.disabled = index <= 0;
  el.nextBtn.disabled = index >= questions.length - 1;

  // Restore any previous selection visual state if needed (no persistence of selection across navigation currently)
}

// compute correct keys for a question using correct_answers object (keys like answer_a_correct: "true")
function getCorrectKeysForQuestion(q) {
  return Object.entries(q.correct_answers)
    .filter(([,v]) => v === "true")
    .map(([k]) => {
      // convert "answer_a_correct" -> "answer_a"
      return k.replace(/_correct$/, "");
    });
}

function evaluateCurrentQuestion() {
  const q = questions[index];
  if (!q) return false;
  const correctKeys = getCorrectKeysForQuestion(q).sort();
  const selectedKeys = getSelectedKeys().sort();

  const isCorrect = arraysEqual(correctKeys, selectedKeys);
  // Only count once per question: if previously scored and now incorrect, do not decrement; if not scored and now correct, increment and mark scored.
  if (!scored[index] && isCorrect) {
    scored[index] = true;
    updateScoreCounter();
  }
  // If user changes from correct to incorrect after it was scored, we keep the point (per instruction: "if a question is correct add a point to it" — only add, not remove).
  return isCorrect;
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function updateScoreCounter() {
  const totalCorrect = scored.filter(Boolean).length;
  // show as x/10; if API returned fewer than 10 questions, show denominator as questions.length but keep display required format x/10 as requested
  el.scoreCounter.textContent = `${totalCorrect}/10`;
}

function getSelectedKeys() {
  return Array.from(el.answersBox.children)
    .filter(c => c.classList.contains("selected"))
    .map(c => c.dataset.key);
}

function sanitize(str) {
  // simple sanitizer to avoid injecting markup from API
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

el.prevBtn.addEventListener("click", () => {
  if (index > 0) {
    index--;
    selectedAnswer = null;
    render();
  }
});
el.nextBtn.addEventListener("click", () => {
  if (index < questions.length - 1) {
    index++;
    selectedAnswer = null;
    render();
  }
});
el.reloadBtn.addEventListener("click", () => {
  el.questionBox.textContent = "Loading...";
  el.answersBox.innerHTML = "";
  fetchQuestions();
});

// initial load
el.questionBox.textContent = "Loading...";
fetchQuestions();