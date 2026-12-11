const heading = document.querySelector(".animated-letters");

if (heading) {
  const accessibleText = heading.textContent;
  heading.setAttribute("aria-label", accessibleText);

  let letterIndex = 0;
  const animateText = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const fragment = document.createDocumentFragment();
        Array.from(child.textContent).forEach((character) => {
          const letter = document.createElement("span");
          letter.setAttribute("aria-hidden", "true");
          letter.style.setProperty("--letter-index", letterIndex);
          letter.textContent = character === " " ? "\u00a0" : character;
          fragment.append(letter);
          letterIndex += 1;
        });
        child.replaceWith(fragment);
      } else {
        animateText(child);
      }
    });
  };

  animateText(heading);
}

const storyForm = document.querySelector("#story-form");

if (storyForm) {
  storyForm.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!storyForm.reportValidity()) {
      return;
    }

    storyForm.reset();
    storyForm.hidden = true;
    document.querySelector("#hug-response").hidden = false;
    document.querySelector("#story-status").textContent =
      "Gracias por compartir. En esta página de muestra tu historia no se envía ni se guarda.";
  });
}

const sceneScores = {
  waiting: {
    mood: "sad",
    interval: 0.82,
    notes: [392, 349.23, 329.63, 293.66, 261.63, 293.66, 329.63, 246.94],
  },
  privacy: {
    mood: "tense",
    interval: 0.9,
    notes: [220, 233.08, 261.63, 246.94, 220, 207.65, 233.08, 220],
  },
  boundaries: {
    mood: "tense",
    interval: 0.86,
    notes: [196, 207.65, 246.94, 233.08, 196, 185, 207.65, 196],
  },
  reciprocity: {
    mood: "sad",
    interval: 0.88,
    notes: [349.23, 329.63, 293.66, 261.63, 246.94, 261.63, 293.66, 196],
  },
  support: {
    mood: "warm",
    interval: 0.78,
    notes: [293.66, 349.23, 392, 349.23, 329.63, 392, 440, 392],
  },
};

let activeAudioTrack = null;

function updateAudioButton(button, isPlaying) {
  const label = button.querySelector(".audio-label");
  const status = button.parentElement.querySelector(".scene-sound-status");
  const defaultLabel = button.dataset.label;
  const defaultDescription = button.dataset.description || button.getAttribute("aria-label");
  button.dataset.description = defaultDescription;

  button.setAttribute("aria-pressed", String(isPlaying));
  button.setAttribute("aria-label", isPlaying ? "Detener música" : defaultDescription);
  button.classList.toggle("is-playing", isPlaying);
  label.textContent = isPlaying ? "Detener música" : defaultLabel;
  status.textContent = isPlaying ? "Música activa. Pulsa para detenerla." : "Música detenida.";
}

function stopAudioTrack(track) {
  if (!track) {
    return;
  }

  window.clearInterval(track.timer);
  if (activeAudioTrack === track) {
    activeAudioTrack = null;
  }
  updateAudioButton(track.button, false);

  if (track.context.state !== "closed") {
    track.master.gain.setTargetAtTime(0, track.context.currentTime, 0.05);
    window.setTimeout(() => track.context.close(), 250);
  }
}

function playTone(context, destination, frequency, duration, waveform, volume) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const startTime = context.currentTime;

  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, startTime);
  envelope.gain.setValueAtTime(0.0001, startTime);
  envelope.gain.exponentialRampToValueAtTime(volume, startTime + 0.07);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  oscillator.connect(envelope);
  envelope.connect(destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.03);
}

function playNextNote(track) {
  const score = sceneScores[track.button.dataset.score];
  const frequency = score.notes[track.noteIndex];
  const duration = score.interval * 0.88;
  const waveform = score.mood === "tense" ? "triangle" : "sine";

  playTone(track.context, track.master, frequency, duration, waveform, 0.28);

  if (score.mood === "tense") {
    playTone(track.context, track.master, frequency * 1.05946, duration * 0.9, "sine", 0.1);
  } else if (track.noteIndex % 4 === 0) {
    const harmony = score.mood === "warm" ? frequency * 1.5 : frequency / 2;
    playTone(track.context, track.master, harmony, duration * 1.7, "sine", 0.1);
  }

  track.noteIndex = (track.noteIndex + 1) % score.notes.length;
}

function startAudioTrack(button) {
  const AudioContext = window.AudioContext;
  const status = button.parentElement.querySelector(".scene-sound-status");

  if (!AudioContext) {
    status.textContent = "Este navegador no admite audio musical.";
    return;
  }

  let context;
  try {
    context = new AudioContext();
  } catch {
    status.textContent = "No se pudo iniciar el audio en este navegador.";
    return;
  }

  const master = context.createGain();
  master.gain.value = 0.9;
  master.connect(context.destination);

  const track = { button, context, master, noteIndex: 0, timer: null };
  activeAudioTrack = track;
  updateAudioButton(button, true);

  context.resume().then(() => {
    if (activeAudioTrack !== track) {
      return;
    }

    playNextNote(track);
    track.timer = window.setInterval(
      () => playNextNote(track),
      sceneScores[button.dataset.score].interval * 1000,
    );
  }).catch(() => {
    if (activeAudioTrack === track) {
      stopAudioTrack(track);
      status.textContent = "No se pudo reproducir la música.";
    }
  });
}

const storyDialog = document.querySelector(".story-dialog");
const dialogContent = document.querySelector(".story-dialog-content");
const dialogCloseButton = document.querySelector(".dialog-close");

if (storyDialog && dialogContent && dialogCloseButton) {
  dialogCloseButton.addEventListener("click", () => storyDialog.close());
  storyDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    storyDialog.close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && storyDialog.open) {
      event.preventDefault();
      storyDialog.close();
    }
  });
  storyDialog.addEventListener("click", (event) => {
    if (event.target === storyDialog) {
      storyDialog.close();
    }
  });
  storyDialog.addEventListener("close", () => {
    stopAudioTrack(activeAudioTrack);
    dialogContent.replaceChildren();
  });
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) {
    return;
  }

  const galleryTrigger = event.target.closest(".gallery-photo");
  if (galleryTrigger && storyDialog && dialogContent) {
    const storyCard = Array.from(document.querySelectorAll(".story-data .story-card"))
      .find((card) => card.dataset.story === galleryTrigger.dataset.story);
    if (storyCard) {
      stopAudioTrack(activeAudioTrack);
      const expandedStory = storyCard.cloneNode(true);
      expandedStory.classList.add("expanded-story");
      const clonedPortraitButton = expandedStory.querySelector(".portrait-trigger");
      if (clonedPortraitButton) {
        clonedPortraitButton.replaceWith(clonedPortraitButton.querySelector("img"));
      }
      dialogContent.replaceChildren(expandedStory);
      storyDialog.showModal();
      const sceneAudioButton = expandedStory.querySelector(".scene-audio-button");
      if (sceneAudioButton) {
        startAudioTrack(sceneAudioButton);
      }
    }
    return;
  }

  const audioButton = event.target.closest(".scene-audio-button");
  if (!audioButton) {
    return;
  }

  if (activeAudioTrack && activeAudioTrack.button === audioButton) {
    stopAudioTrack(activeAudioTrack);
    return;
  }

  stopAudioTrack(activeAudioTrack);
  startAudioTrack(audioButton);
});
