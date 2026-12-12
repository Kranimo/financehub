(function () {
  const TRACKS = [
    "/financehub/static/audio/m1.mp3",
    "/financehub/static/audio/m2.mp3",
    "/financehub/static/audio/m3.mp3",
    "/financehub/static/audio/m4.mp3",
  ];
  const TRACK_LABELS = ["m1", "m2", "m3", "m4"];
  const VOLUME = 0.25; // soft background level

  const audio = new Audio();
  audio.volume = VOLUME;
  audio.preload = "none"; // nothing downloads until the visitor presses play

  let trackIndex = parseInt(localStorage.getItem("finlearn_track") || "0", 10);
  let shouldPlay = localStorage.getItem("finlearn_playing") === "true";

  function loadTrack(index, resumeTime) {
    trackIndex = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
    audio.src = TRACKS[trackIndex];
    if (resumeTime) {
      audio.currentTime = resumeTime;
    }
    localStorage.setItem("finlearn_track", trackIndex);
    localStorage.setItem("finlearn_time", "0");
    updateTrackLabel();
  }

  function updateTrackLabel() {
    const label = document.getElementById("music-track");
    if (label) label.textContent = TRACK_LABELS[trackIndex];
  }

  function updatePlayButton() {
    const btn = document.getElementById("music-play");
    if (!btn) return;
    btn.innerHTML = shouldPlay
      ? '<i class="ph ph-pause" aria-hidden="true"></i>'
      : '<i class="ph ph-play" aria-hidden="true"></i>';
    btn.classList.toggle("playing", shouldPlay);
    btn.setAttribute("aria-label", shouldPlay ? "Pause background music" : "Play background music");
  }

  function play() {
    shouldPlay = true;
    localStorage.setItem("finlearn_playing", "true");
    audio.play().catch(() => {
      shouldPlay = false;
      localStorage.setItem("finlearn_playing", "false");
      updatePlayButton();
    });
    updatePlayButton();
  }

  function pause() {
    shouldPlay = false;
    localStorage.setItem("finlearn_playing", "false");
    audio.pause();
    updatePlayButton();
  }

  function togglePlay() {
    if (shouldPlay) {
      pause();
    } else {
      play();
    }
  }

  function nextTrack() {
    loadTrack(trackIndex + 1);
    if (shouldPlay) audio.play().catch(() => {});
  }

  function prevTrack() {
    // If a few seconds into the track, restart it; otherwise go to the previous track
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
    } else {
      loadTrack(trackIndex - 1);
      if (shouldPlay) audio.play().catch(() => {});
    }
  }

  // Move to the next track automatically when one finishes
  audio.addEventListener("ended", nextTrack);

  document.addEventListener("DOMContentLoaded", () => {
    const resumeTime = parseFloat(localStorage.getItem("finlearn_time") || "0");
    loadTrack(trackIndex, resumeTime);

    const playBtn = document.getElementById("music-play");
    const nextBtn = document.getElementById("music-next");
    const prevBtn = document.getElementById("music-prev");
    if (playBtn) playBtn.addEventListener("click", togglePlay);
    if (nextBtn) nextBtn.addEventListener("click", nextTrack);
    if (prevBtn) prevBtn.addEventListener("click", prevTrack);

    updatePlayButton();
    updateTrackLabel();

    // Try to resume playback automatically if it was on when the user left
    // (browsers may block this until the user interacts with the page again)
    if (shouldPlay) {
      audio.play().catch(() => {
        shouldPlay = false;
        localStorage.setItem("finlearn_playing", "false");
        updatePlayButton();
      });
    }
  });

  // Remember position so navigating between pages feels seamless
  setInterval(() => {
    if (!audio.paused) {
      localStorage.setItem("finlearn_time", audio.currentTime);
    }
  }, 1000);
  window.addEventListener("pagehide", () => {
    localStorage.setItem("finlearn_time", audio.currentTime);
  });
})();
