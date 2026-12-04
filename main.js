/* No libraries, build step, requests to external APIs, or fabricated telemetry. */
"use strict";

(() => {
  const root = document.documentElement;
  const themeButton = document.querySelector(".theme-toggle");
  let chosenTheme = null;
  try {
    const saved = localStorage.getItem("hongxian-digital-world-theme");
    if (saved === "dark" || saved === "light") chosenTheme = saved;
  } catch (_) { /* Local-file and privacy modes may restrict storage. */ }

  function setTheme(theme) {
    root.dataset.theme = theme;
    themeButton.setAttribute("aria-pressed", String(theme === "light"));
    themeButton.setAttribute("aria-label", `Switch to ${theme === "light" ? "dark" : "light"} theme`);
    document.querySelector('meta[name="theme-color"]').content = theme === "light" ? "#f8f9fc" : "#11151f";
  }
  setTheme(chosenTheme || "light");
  themeButton.addEventListener("click", () => {
    chosenTheme = root.dataset.theme === "dark" ? "light" : "dark";
    setTheme(chosenTheme);
    try { localStorage.setItem("hongxian-digital-world-theme", chosenTheme); } catch (_) { /* Theme still works for this visit. */ }
  });

  // Mobile menu and active-section navigation.
  const menuButton = document.querySelector(".menu-toggle");
  const navigation = document.getElementById("main-nav");
  const navigationLinks = [...navigation.querySelectorAll('a[href^="#"]')];
  function closeMenu(restoreFocus = false) {
    navigation.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
    if (restoreFocus) menuButton.focus();
  }
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    navigation.classList.toggle("is-open", open);
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });
  navigationLinks.forEach(link => link.addEventListener("click", () => closeMenu()));
  document.addEventListener("click", event => {
    if (!event.target.closest(".nav-wrap")) closeMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") closeMenu(true);
  });
  const mobileQuery = window.matchMedia("(max-width: 620px)");
  if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", () => closeMenu());
  let scrollPending = false;
  function updateNavigation() {
    if (root.classList.contains("hub-enhanced")) {
      const panel = root.dataset.hubPanel;
      const destination = panel === "projects" ? "#projects" : panel === "network" ? "#insights" : panel && panel !== "tour" ? "#about" : "#home";
      navigationLinks.forEach(link => {
        if (link.getAttribute("href") === destination) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      scrollPending = false;
      return;
    }
    let current = navigationLinks[0];
    const offset = Math.min(window.innerHeight * .3, 180);
    for (const link of navigationLinks) {
      const section = document.querySelector(link.getAttribute("href"));
      if (section && section.getBoundingClientRect().top <= offset) current = link;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) current = navigationLinks.at(-1);
    navigationLinks.forEach(link => {
      if (link === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    scrollPending = false;
  }
  window.addEventListener("scroll", () => {
    if (!scrollPending) { scrollPending = true; requestAnimationFrame(updateNavigation); }
  }, { passive: true });
  window.addEventListener("resize", updateNavigation);
  updateNavigation();

  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  // The guide is a GIF illustration. Canvas freezes its visible frame without
  // rewriting the source or relying on CSS to pause an animated image.
  const guideElement = document.getElementById("digital-guide");
  const guideImage = document.getElementById("guide-animation");
  const guideStill = document.getElementById("guide-still");
  const guideVisual = document.getElementById("character-visual");
  const guideToggle = document.getElementById("guide-motion-toggle");
  const guideLabel = document.getElementById("guide-motion-label");
  const guideMessage = document.getElementById("guide-message");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  let guideReady = false;
  let guideFailed = false;
  let userPausedGuide = false;
  let parallaxFrame = 0;

  function resetScene() {
    cancelAnimationFrame(parallaxFrame);
    guideElement.style.setProperty("--scene-x", "0px");
    guideElement.style.setProperty("--scene-y", "0px");
  }
  function captureGuideFrame() {
    const context = guideStill.getContext("2d");
    if (!context) throw new Error("A static character frame cannot be displayed.");
    if (guideStill.width !== guideImage.naturalWidth) guideStill.width = guideImage.naturalWidth;
    if (guideStill.height !== guideImage.naturalHeight) guideStill.height = guideImage.naturalHeight;
    context.clearRect(0, 0, guideStill.width, guideStill.height);
    context.drawImage(guideImage, 0, 0, guideStill.width, guideStill.height);
  }
  function guideState() {
    return {
      status: guideElement.dataset.guideState,
      playing: guideElement.dataset.guideState === "playing",
      reducedMotion: motionPreference.matches,
      format: "illustrated GIF"
    };
  }
  function updateGuideMotion() {
    if (!guideReady || guideFailed) return;
    const measurementQuiet = guideElement.dataset.measurementQuiet === "true";
    const paused = userPausedGuide || motionPreference.matches || measurementQuiet;
    if (paused) captureGuideFrame();
    guideImage.hidden = paused;
    guideStill.hidden = !paused;
    guideElement.dataset.guideState = paused ? "paused" : "playing";
    guideToggle.disabled = motionPreference.matches || measurementQuiet;
    guideToggle.setAttribute("aria-pressed", String(paused));
    guideLabel.textContent = motionPreference.matches ? "Static · reduced motion" : measurementQuiet ? "Static · quiet mode" : paused ? "Play animation" : "Pause animation";
    guideToggle.querySelector(".motion-control-icon").textContent = paused ? "▷" : "Ⅱ";
    guideToggle.setAttribute("aria-label", motionPreference.matches ? "Character is static because reduced motion is enabled" : measurementQuiet ? "Character is static because quiet measurement mode is enabled" : paused ? "Play character and scene animation" : "Pause character and scene animation");
    guideVisual.setAttribute("aria-label", `${paused ? "Static" : "Animated"} illustrated digital character of Hongxian Lu`);
    if (paused) resetScene();
    guideElement.dispatchEvent(new CustomEvent("digitalguide:statechange", { bubbles: true, detail: guideState() }));
  }
  function guideUnavailable() {
    guideFailed = true;
    guideImage.hidden = true;
    guideStill.hidden = true;
    document.getElementById("character-fallback").hidden = false;
    guideElement.dataset.guideState = "unavailable";
    guideLabel.textContent = "Static character unavailable";
    guideToggle.disabled = true;
  }
  function prepareGuide() {
    if (guideReady || !guideImage.naturalWidth) return;
    try {
      captureGuideFrame();
      guideReady = true;
      updateGuideMotion();
    } catch (_) { guideUnavailable(); }
  }
  guideImage.addEventListener("load", prepareGuide, { once: true });
  guideImage.addEventListener("error", guideUnavailable, { once: true });
  if (guideImage.complete) {
    if (guideImage.naturalWidth) prepareGuide();
    else guideUnavailable();
  }
  guideToggle.addEventListener("click", () => {
    userPausedGuide = !userPausedGuide;
    updateGuideMotion();
  });
  if (motionPreference.addEventListener) motionPreference.addEventListener("change", () => {
    updateGuideMotion();
    // A preference enabled during the visit also stops active reveal transitions.
    if (motionPreference.matches) document.querySelectorAll(".will-reveal").forEach(element => element.classList.add("is-visible"));
  });
  guideElement.addEventListener("pointermove", event => {
    if (!finePointer.matches || motionPreference.matches || !guideState().playing || event.pointerType === "touch") return;
    const bounds = guideElement.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1)) * 8;
    const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1)) * 6;
    cancelAnimationFrame(parallaxFrame);
    parallaxFrame = requestAnimationFrame(() => {
      guideElement.style.setProperty("--scene-x", `${x.toFixed(2)}px`);
      guideElement.style.setProperty("--scene-y", `${y.toFixed(2)}px`);
    });
  }, { passive: true });
  guideElement.addEventListener("pointerleave", resetScene);

  // Character hooks remain usable independently of the narrated tour.
  window.digitalGuide = Object.freeze({
    getState: guideState,
    pause() { userPausedGuide = true; updateGuideMotion(); },
    play() {
      if (motionPreference.matches || guideElement.dataset.measurementQuiet === "true") return false;
      userPausedGuide = false;
      updateGuideMotion();
      return guideState().playing;
    },
    setMessage(text) {
      if (typeof text !== "string" || !text.trim()) return false;
      guideMessage.textContent = text;
      return true;
    },
    goTo(sectionId) {
      if (!["home", "about", "journey", "toolkit", "education", "experience", "projects", "insights", "contact"].includes(sectionId)) return false;
      if (root.classList.contains("hub-enhanced")) {
        if (sectionId === "home") { exitTour(); return true; }
        const key = hubKeyForTarget(sectionId);
        if (key) { openHubPanel(key, document.activeElement); return true; }
      }
      document.getElementById(sectionId).scrollIntoView({ behavior: motionPreference.matches ? "instant" : "smooth" });
      guideElement.dispatchEvent(new CustomEvent("digitalguide:navigate", { bubbles: true, detail: { sectionId } }));
      return true;
    }
  });
  document.querySelectorAll("[data-guide-target]").forEach(link => link.addEventListener("click", () => {
    guideElement.dispatchEvent(new CustomEvent("digitalguide:navigate", { bubbles: true, detail: { sectionId: link.dataset.guideTarget } }));
  }));

  // Narration is always opt-in. Chapter changes cancel, rather than queue, speech.
  const tourChapters = [
    { title: "Welcome", text: "Hey! I'm Hongxian. Welcome to my digital world! I’m passionate about exploring new ideas and turning data into meaningful solutions.", target: "about", link: "Explore my profile", label: "A HUMAN BEHIND THE IDEAS", evidence: "A student perspective connecting data science, artificial intelligence and FinTech with practical product thinking." },
    { title: "My Journey", text: "I'm a third-year Big Data Science and Technology student at Xi’an Jiaotong–Liverpool University. My academic interests include artificial intelligence, intelligent data analysis and FinTech.", target: "education", link: "View my education", label: "XI’AN JIAOTONG–LIVERPOOL UNIVERSITY · 2024–2028", evidence: "Big Data Science and Technology. My academic interests inform the analytical systems and intelligent product concepts I build." },
    { title: "My Projects", text: "From German automotive market intelligence to MallAI, banking analytics and virtual try-on, each project represents a different way I explore technology and solve problems.", target: "projects", link: "Explore all four projects", label: "FOUR DIFFERENT WAYS TO EXPLORE", evidence: "Project Germania: 9,000+ processed listing records. MallAI: team leadership, planning and user testing. Banking analytics: 5,000 synthetic customers. Silk Genesis: a recommendation and virtual try-on concept." },
    { title: "Beyond Technology", text: "Technology is only part of my story. I also enjoy leading teams, organising student activities and connecting people through collaboration and innovation.", target: "experience", link: "View leadership & campus experience", label: "LEADERSHIP & CAMPUS LIFE", evidence: "Acting President of the Student Development Association, organiser of enterprise campus talks and technical exchanges, XJTLU Entrepreneurship Dreamers Competition semi-finalist, and Class Representative." },
    { title: "Network Lab", text: "Every digital experience begins with a connection. Here, you can explore real browser performance measurements and discover how this website reaches your screen.", target: "insights", link: "Open real Network Insights", label: "OBSERVE THE BROWSER, QUESTION THE NUMBERS", evidence: "Navigation Timing and Resource Timing provide browser observations, not ICMP ping or a controlled benchmark. Quiet measurement mode starts here; turn it off explicitly if you want narration." }
  ];
  const tourPanel = document.getElementById("digital-tour");
  const homeSection = document.getElementById("home");
  const startTourLink = document.getElementById("start-tour");
  const tourTranscript = document.getElementById("tour-transcript");
  const subtitleNote = document.getElementById("subtitle-note");
  const voiceStatus = document.getElementById("voice-status");
  const quietControl = document.getElementById("tour-quiet-mode");
  const voiceButtons = Object.fromEntries(["play", "pause", "resume", "stop", "replay"].map(name => [name, document.getElementById(`voice-${name}`)]));
  const speechSupported = Boolean(window.speechSynthesis && typeof window.speechSynthesis.speak === "function" && typeof window.SpeechSynthesisUtterance === "function");
  const synthesis = speechSupported ? window.speechSynthesis : null;
  const greeting = guideMessage.textContent;
  let tourActive = false, chapterIndex = 0, quietMode = false, motionBeforeQuiet = false;
  let narrationState = speechSupported ? "idle" : "unsupported";
  let narrationToken = 0, currentUtterance = null, speechStartTimer = 0, speechControlTimer = 0;
  let selectedVoice = null, transcriptWords = [], boundaryReceived = false;
  let narrationOverride = null, hubSelection = null, hubFocusTrigger = null, projectSuspendedHub = false;
  const hubContent = document.getElementById("hub-panel-content");
  const standardTourHeading = document.getElementById("tour-title").innerHTML;
  const sourceLocations = new Map();
  const hubViews = {
    about: { title: "About Me", chapter: 0, sections: ["about", "contact"] },
    journey: { title: "My Journey", chapter: 1, sections: ["journey"] },
    toolkit: { title: "My Toolkit", chapter: 0, sections: ["toolkit"], text: "My toolkit connects Python and SQL with data analysis, visualization and machine learning. I also explore AI applications, web prototyping and Git-based collaboration.", label: "DATA · INTELLIGENT SYSTEMS · PRODUCT THINKING", evidence: "Explore my existing skills by technical direction. These are practical capabilities and interests, without invented proficiency scores." },
    projects: { title: "Project Gallery", chapter: 2, sections: ["projects"] },
    beyond: { title: "Beyond Tech", chapter: 3, sections: ["experience"] },
    network: { title: "Network Lab", chapter: 4, sections: ["insights"] }
  };
  function hubKeyForTarget(id) {
    if (id === "education") return "journey";
    return Object.keys(hubViews).find(key => hubViews[key].sections.includes(id)) || null;
  }
  function restoreHubSources() {
    [...hubContent.children].forEach(section => {
      const marker = sourceLocations.get(section.id);
      if (marker) { section.hidden = true; marker.after(section); }
    });
  }
  function openHubPanel(key, trigger = null) {
    const view = hubViews[key];
    if (!view || document.getElementById("project-dialog").open) return false;
    if (tourActive) exitTour(false);
    hubSelection = key;
    hubFocusTrigger = trigger?.closest?.("[data-hub]") || (trigger?.matches?.("a, button, [tabindex]") ? trigger : null) || document.querySelector(`[data-hub="${key}"]`);
    narrationOverride = { ...tourChapters[view.chapter], ...view, target: view.sections[0], link: "Explore the full content below" };
    tourPanel.dataset.mode = "hub";
    root.dataset.hubPanel = key;
    document.getElementById("tour-title").textContent = view.title;
    document.getElementById("exit-tour").textContent = "Back to My World";
    view.sections.forEach(id => { const section = document.getElementById(id); section.hidden = false; hubContent.append(section); });
    startTour(view.chapter, true);
    hubContent.querySelectorAll(".reveal").forEach(element => element.classList.add("is-visible"));
    updateNavigation();
    return true;
  }

  function setNarrationState(state, message) {
    narrationState = state;
    const disabled = !speechSupported || !tourActive || quietMode;
    voiceButtons.play.disabled = disabled || ["starting", "speaking", "paused", "pausing", "resuming"].includes(state);
    voiceButtons.replay.disabled = disabled;
    voiceButtons.pause.disabled = disabled || state !== "speaking";
    voiceButtons.resume.disabled = disabled || state !== "paused";
    voiceButtons.stop.disabled = disabled || !["starting", "speaking", "paused", "pausing", "resuming"].includes(state);
    if (message) voiceStatus.textContent = message;
  }
  function clearSubtitles() {
    transcriptWords.forEach(word => { word.element.classList.remove("word-current", "word-spoken"); });
    boundaryReceived = false;
    subtitleNote.textContent = "Full transcript shown. Word highlighting is used only when the browser supplies speech boundary events.";
  }
  function stopNarration(message = "Narration stopped. The full transcript is available above.") {
    narrationToken++;
    clearTimeout(speechStartTimer);
    clearTimeout(speechControlTimer);
    if (synthesis) synthesis.cancel();
    currentUtterance = null;
    clearSubtitles();
    setNarrationState(!speechSupported ? "unsupported" : quietMode ? "quiet" : "idle", !speechSupported ? "Speech synthesis is not supported in this browser. You can read every chapter in full." : message);
  }
  function refreshVoices() {
    if (!synthesis) {
      document.getElementById("voice-description").textContent = "Text-only guide · voice API unavailable";
      return;
    }
    let voices = [];
    try { voices = synthesis.getVoices().filter(voice => /^en(?:[-_]|$)/i.test(voice.lang)); } catch (_) { /* The transcript never depends on a voice list. */ }
    function score(voice) {
      return (voice.localService ? 100 : 0) + (/natural|neural|enhanced|premium/i.test(voice.name) ? 30 : 0) + (voice.default ? 8 : 0) + (/en[-_]US/i.test(voice.lang) ? 4 : 0);
    }
    selectedVoice = voices.sort((a, b) => score(b) - score(a))[0] || null;
    document.getElementById("voice-description").textContent = selectedVoice ? `${selectedVoice.name} · ${selectedVoice.lang} · ${selectedVoice.localService ? "local system voice" : "browser-provided service"}` : "System English requested · no English voice exposed yet";
  }
  function speakChapter() {
    if (!tourActive || !speechSupported || quietMode) return false;
    stopNarration();
    refreshVoices();
    const token = narrationToken;
    const utterance = new SpeechSynthesisUtterance((narrationOverride || tourChapters[chapterIndex]).text);
    currentUtterance = utterance;
    utterance.lang = selectedVoice?.lang || "en-US";
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = .98;
    utterance.onstart = () => {
      if (token !== narrationToken) return;
      clearTimeout(speechStartTimer);
      setNarrationState("speaking", "Narration playing. Use Pause or Stop at any time.");
    };
    utterance.onpause = () => { if (token === narrationToken) setNarrationState("paused", "Narration paused. Choose Resume to continue."); };
    utterance.onresume = () => { if (token === narrationToken) setNarrationState("speaking", "Narration resumed."); };
    utterance.onboundary = event => {
      if (token !== narrationToken || event.name !== "word" || !Number.isInteger(event.charIndex) || event.charIndex < 0 || event.charIndex >= utterance.text.length) return;
      const current = transcriptWords.find(word => event.charIndex >= word.start && event.charIndex < word.end);
      if (!current) return;
      boundaryReceived = true;
      transcriptWords.forEach(word => {
        word.element.classList.toggle("word-current", word === current);
        word.element.classList.toggle("word-spoken", word.end <= current.start);
      });
      subtitleNote.textContent = "Word highlighting follows actual boundary events from your browser voice.";
    };
    utterance.onend = () => {
      if (token !== narrationToken) return;
      clearTimeout(speechStartTimer);
      currentUtterance = null;
      transcriptWords.forEach(word => word.element.classList.remove("word-current"));
      if (!boundaryReceived) subtitleNote.textContent = "This voice did not report word boundaries. The complete transcript remains available.";
      setNarrationState("ended", "Narration finished. Replay this chapter or explore another one.");
    };
    utterance.onerror = event => {
      if (token !== narrationToken) return;
      clearTimeout(speechStartTimer);
      currentUtterance = null;
      clearSubtitles();
      setNarrationState("error", `Narration could not play (${event.error || "voice unavailable"}). Read the full transcript, or try a browser with an installed English voice.`);
    };
    setNarrationState("starting", "Requesting an English browser voice…");
    speechStartTimer = setTimeout(() => {
      if (token !== narrationToken || narrationState !== "starting") return;
      stopNarration();
      setNarrationState("error", "No voice started. The full transcript is available; check your browser’s installed voices or audio settings.");
    }, 8000);
    try { synthesis.speak(utterance); } catch (_) {
      clearTimeout(speechStartTimer);
      currentUtterance = null;
      setNarrationState("error", "Narration is unavailable in this browser session. The full transcript remains available.");
    }
    return true;
  }
  function setQuietMode(enabled) {
    if (enabled && !quietMode) motionBeforeQuiet = guideState().playing;
    quietMode = enabled;
    quietControl.checked = enabled;
    guideElement.dataset.measurementQuiet = String(enabled && tourActive);
    stopNarration(enabled ? "Quiet measurement mode: narration is off and character motion is paused." : "Quiet mode is off. Choose Play to start narration.");
    if (enabled) window.digitalGuide.pause();
    else if (motionBeforeQuiet) { window.digitalGuide.play(); motionBeforeQuiet = false; }
    else updateGuideMotion();
  }
  function selectChapter(index, focusTitle = false) {
    if (!Number.isInteger(index) || index < 0 || index >= tourChapters.length) return false;
    stopNarration("Chapter ready. Choose Play for optional English narration.");
    chapterIndex = index;
    const chapter = narrationOverride || tourChapters[index];
    guideMessage.textContent = chapter.text;
    document.getElementById("tour-chapter-title").textContent = chapter.title;
    document.getElementById("tour-chapter-title").tabIndex = -1;
    document.getElementById("tour-chapter-position").textContent = `Chapter ${index + 1} of ${tourChapters.length} · ${chapter.title}`;
    document.getElementById("tour-progress").value = index + 1;
    document.querySelectorAll("[data-tour-chapter]").forEach(button => {
      if (Number(button.dataset.tourChapter) === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    const chapterNavigation = tourPanel.querySelector(".tour-chapters");
    const chapterButton = chapterNavigation.querySelector('[aria-current="step"]');
    if (tourActive && chapterNavigation.scrollWidth > chapterNavigation.clientWidth) {
      chapterNavigation.scrollTo({ left: chapterButton.offsetLeft - chapterNavigation.offsetLeft - 4, behavior: motionPreference.matches ? "instant" : "smooth" });
    }
    transcriptWords = [];
    tourTranscript.replaceChildren();
    for (const match of chapter.text.matchAll(/\S+\s*/g)) {
      const element = document.createElement("span");
      element.textContent = match[0];
      tourTranscript.append(element);
      transcriptWords.push({ element, start: match.index, end: match.index + match[0].length });
    }
    document.getElementById("tour-evidence-label").textContent = chapter.label;
    document.getElementById("tour-evidence-copy").textContent = chapter.evidence;
    const link = document.getElementById("tour-section-link");
    link.href = `#${chapter.target}`;
    link.textContent = chapter.link;
    document.getElementById("tour-previous").disabled = index === 0;
    document.getElementById("tour-next").disabled = index === tourChapters.length - 1;
    tourPanel.dataset.chapter = String(index);
    const story = tourPanel.querySelector(".tour-story");
    if (tourActive && !motionPreference.matches && typeof story.animate === "function") {
      if (typeof story.getAnimations === "function") story.getAnimations().forEach(animation => animation.cancel());
      story.animate([{ opacity: .55, transform: "translateY(5px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 220, easing: "ease-out" });
    }
    if (index === 4) setQuietMode(true);
    else setNarrationState(narrationState, quietMode ? "Quiet mode remains on. Turn it off explicitly to enable narration." : voiceStatus.textContent);
    if (focusTitle) {
      story.scrollIntoView({ behavior: motionPreference.matches ? "instant" : "smooth", block: "start" });
      document.getElementById("tour-chapter-title").focus({ preventScroll: true });
    }
    tourPanel.dispatchEvent(new CustomEvent("digitalguide:chapterchange", { bubbles: true, detail: { index, title: chapter.title, target: chapter.target } }));
    return true;
  }
  function startTour(index = 0, fromHub = false) {
    if (!Number.isInteger(index) || index < 0 || index >= tourChapters.length) return false;
    if (document.getElementById("project-dialog").open) return false;
    if (!fromHub) {
      restoreHubSources();
      hubSelection = null;
      narrationOverride = null;
      hubFocusTrigger = null;
      tourPanel.dataset.mode = "tour";
      root.dataset.hubPanel = "tour";
      document.getElementById("tour-title").innerHTML = standardTourHeading;
      document.getElementById("exit-tour").textContent = "Exit Tour";
    }
    if (!tourActive) {
      tourActive = true;
      document.getElementById("tour-guide-slot").append(guideElement);
      homeSection.hidden = true;
      tourPanel.hidden = false;
      document.getElementById("return-to-tour").hidden = Boolean(hubSelection) || typeof window.IntersectionObserver === "function";
      closeMenu();
    }
    if (quietMode) setQuietMode(true);
    selectChapter(index);
    tourPanel.scrollIntoView({ behavior: motionPreference.matches ? "instant" : "smooth", block: "start" });
    document.getElementById("tour-title").focus({ preventScroll: true });
    updateNavigation();
    return true;
  }
  function exitTour(restoreFocus = true) {
    const returnFocus = hubFocusTrigger || startTourLink;
    stopNarration("Narration is off. Choose Play when you’re ready.");
    restoreHubSources();
    hubSelection = null;
    narrationOverride = null;
    hubFocusTrigger = null;
    delete root.dataset.hubPanel;
    tourActive = false;
    quietMode = false;
    quietControl.checked = false;
    guideElement.dataset.measurementQuiet = "false";
    motionBeforeQuiet = false;
    updateGuideMotion();
    document.getElementById("home-guide-slot").append(guideElement);
    homeSection.hidden = false;
    tourPanel.hidden = true;
    document.getElementById("return-to-tour").hidden = true;
    guideMessage.textContent = greeting;
    setNarrationState(speechSupported ? "idle" : "unsupported");
    if (restoreFocus && returnFocus?.isConnected) returnFocus.focus({ preventScroll: false });
    updateNavigation();
  }
  startTourLink.addEventListener("click", event => { event.preventDefault(); startTour(); });
  document.getElementById("exit-tour").addEventListener("click", () => exitTour());
  document.getElementById("return-to-tour").addEventListener("click", () => { tourPanel.scrollIntoView({ behavior: motionPreference.matches ? "instant" : "smooth" }); document.getElementById("tour-title").focus({ preventScroll: true }); });
  if (typeof window.IntersectionObserver === "function") {
    const tourVisibility = new IntersectionObserver(entries => {
      document.getElementById("return-to-tour").hidden = !tourActive || Boolean(hubSelection) || entries[0].isIntersecting;
    });
    tourVisibility.observe(tourPanel);
  }
  document.querySelectorAll("[data-tour-chapter]").forEach(button => button.addEventListener("click", () => hubSelection ? startTour(Number(button.dataset.tourChapter)) : selectChapter(Number(button.dataset.tourChapter))));
  document.getElementById("tour-previous").addEventListener("click", () => selectChapter(chapterIndex - 1, true));
  document.getElementById("tour-next").addEventListener("click", () => selectChapter(chapterIndex + 1, true));
  document.getElementById("tour-section-link").addEventListener("click", event => {
    stopNarration("Narration stopped for free browsing.");
    const key = hubKeyForTarget((narrationOverride || tourChapters[chapterIndex]).target);
    if (!hubSelection && key) { event.preventDefault(); openHubPanel(key, startTourLink); }
  });
  document.querySelectorAll('a[href="#home"]').forEach(link => link.addEventListener("click", () => { if (tourActive) exitTour(false); }));
  voiceButtons.play.addEventListener("click", speakChapter);
  voiceButtons.replay.addEventListener("click", speakChapter);
  voiceButtons.pause.addEventListener("click", () => {
    if (!currentUtterance || narrationState !== "speaking") return;
    const token = narrationToken;
    setNarrationState("pausing", "Pause requested; waiting for the browser voice to confirm.");
    synthesis.pause();
    if (synthesis.paused) setNarrationState("paused", "Narration paused. Choose Resume to continue.");
    speechControlTimer = setTimeout(() => {
      if (token !== narrationToken || narrationState !== "pausing") return;
      if (synthesis.paused) setNarrationState("paused", "Narration paused. Choose Resume to continue.");
      else stopNarration("This browser voice did not confirm pause, so narration was stopped. Use Play or Replay to start again.");
    }, 900);
  });
  voiceButtons.resume.addEventListener("click", () => {
    if (!currentUtterance || narrationState !== "paused") return;
    const token = narrationToken;
    clearTimeout(speechControlTimer);
    setNarrationState("resuming", "Resume requested; waiting for the browser voice to confirm.");
    synthesis.resume();
    if (!synthesis.paused) setNarrationState("speaking", "Narration resumed.");
    speechControlTimer = setTimeout(() => {
      if (token !== narrationToken || narrationState !== "resuming") return;
      if (!synthesis.paused) setNarrationState("speaking", "Narration resumed.");
      else stopNarration("This browser voice did not confirm resume, so narration was stopped. Use Replay to start again.");
    }, 900);
  });
  voiceButtons.stop.addEventListener("click", () => stopNarration());
  quietControl.addEventListener("change", () => setQuietMode(quietControl.checked));
  document.getElementById("refresh-metrics").addEventListener("click", () => setQuietMode(true), { capture: true });
  window.addEventListener("pagehide", () => stopNarration());
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopNarration(); });
  if (synthesis?.addEventListener) synthesis.addEventListener("voiceschanged", refreshVoices);
  refreshVoices();
  setNarrationState(narrationState, speechSupported ? "Narration is off. Choose Play when you’re ready." : "Speech synthesis is not supported in this browser. You can read every chapter in full.");
  window.digitalGuide = Object.freeze({ ...window.digitalGuide, tour: Object.freeze({
    start: startTour, exit: exitTour, select: (index, focusTitle = false) => hubSelection ? startTour(index) : selectChapter(index, focusTitle),
    getState: () => ({ active: tourActive, mode: hubSelection ? "hub" : "tour", panel: hubSelection, chapter: chapterIndex, title: (narrationOverride || tourChapters[chapterIndex]).title, narration: narrationState, quietMode, speechSupported }),
    stopNarration
  }) });

  // Keep the original content nodes as the single source of truth. Without JS,
  // their sections remain readable and the six cards work as ordinary anchors.
  [...new Set(Object.values(hubViews).flatMap(view => view.sections))].forEach(id => {
    const section = document.getElementById(id);
    const marker = document.createComment(`Original location: ${id}`);
    section.before(marker);
    sourceLocations.set(id, marker);
    section.hidden = true;
  });
  root.classList.add("hub-enhanced");
  document.querySelectorAll("[data-hub]").forEach(card => {
    card.setAttribute("aria-controls", "digital-tour");
    card.addEventListener("click", event => { event.preventDefault(); openHubPanel(card.dataset.hub, card); });
    let tiltFrame = 0;
    card.addEventListener("pointermove", event => {
      if (!finePointer.matches || motionPreference.matches || event.pointerType === "touch") return;
      const box = card.getBoundingClientRect();
      cancelAnimationFrame(tiltFrame);
      tiltFrame = requestAnimationFrame(() => {
        card.style.setProperty("--tilt-x", `${((.5 - (event.clientY - box.top) / box.height) * 5).toFixed(2)}deg`);
        card.style.setProperty("--tilt-y", `${(((event.clientX - box.left) / box.width - .5) * 5).toFixed(2)}deg`);
      });
    }, { passive: true });
    card.addEventListener("pointerleave", () => { cancelAnimationFrame(tiltFrame); card.style.removeProperty("--tilt-x"); card.style.removeProperty("--tilt-y"); });
  });
  navigationLinks.filter(link => link.hash !== "#home").forEach(link => link.addEventListener("click", event => {
    const target = link.hash.slice(1), key = hubKeyForTarget(target);
    if (key) {
      event.preventDefault();
      openHubPanel(key, link);
      if (target === "contact") requestAnimationFrame(() => document.getElementById("contact").scrollIntoView({ behavior: motionPreference.matches ? "instant" : "smooth" }));
    }
  }));
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    if (navigation.contains(link) || link.hasAttribute("data-hub") || ["start-tour", "tour-section-link"].includes(link.id)) return;
    link.addEventListener("click", event => {
      const key = hubKeyForTarget(link.hash.slice(1));
      if (key && key !== hubSelection) { event.preventDefault(); openHubPanel(key, link); }
    });
  });
  document.getElementById("hub-back-bottom").addEventListener("click", () => exitTour());
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && tourActive && !document.getElementById("project-dialog").open) { event.preventDefault(); exitTour(); }
  });
  window.digitalGuide = Object.freeze({ ...window.digitalGuide, world: Object.freeze({ open: openHubPanel, close: exitTour, getPanel: () => hubSelection }) });
  updateNavigation();

  if (typeof window.IntersectionObserver === "function" && !motionPreference.matches) {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: .08, rootMargin: "0px 0px -20px 0px" });
    document.querySelectorAll(".reveal").forEach(element => {
      element.classList.add("will-reveal");
      revealObserver.observe(element);
    });
  }

  // Case studies are grounded in the supplied descriptions and original screenshots.
  const projects = {
    germania: {
      title: "Project Germania — German Automotive Market Intelligence System",
      category: "MARKET INTELLIGENCE",
      type: "Market dashboard · Analytical workflow",
      description: "A market intelligence dashboard and analysis workflow focused on the German automotive market, with more than 9,000 vehicle listing records processed. The project connects structured analysis with a visual workspace for exploring pricing comparisons, inventory pressure, market signals and news intelligence.",
      disclosure: "The images show the project interface at a recorded point in time. This portfolio does not fetch or present a live market or news feed.",
      images: [
        ["assets/germania-dashboard.png", "Project Germania dashboard comparing automotive pricing and inventory", "A comparative dashboard for bringing pricing, inventory and market signals into one analytical view."],
        ["assets/germania-news.png", "Project Germania news intelligence interface with categorized automotive news cards", "The news intelligence view adds qualitative context to quantitative market analysis."]
      ],
      contributions: ["Built an analytical dashboard and workflow around the German automotive market.", "Connected pricing comparisons and inventory indicators with a consistent visual hierarchy.", "Explored market-monitoring logic and news intelligence as complementary sources of context."],
      tools: ["Python", "SQLite", "Streamlit", "Plotly", "Data pipelines", "Web scraping concepts"],
      outcome: "A portfolio example of connecting structured information, market interpretation and dashboard design. It makes the reasoning process visible without presenting screenshots as current market advice."
    },
    mallai: {
      title: "MallAI — AI Mall Mission Planner",
      category: "AI PRODUCT DESIGN",
      type: "Team project · Hongxian Lu, team leader",
      description: "An AI-assisted shopping mall planning and navigation prototype. It connects natural-language requests with store recommendations, time-budget-aware planning and an adaptive route experience, from an initial shopping mission to a suggested detour.",
      disclosure: "A team project led by Hongxian Lu. Route updates and crowd conditions shown in the prototype are simulated; the screenshots do not represent a live indoor navigation service.",
      images: [
        ["assets/mallai-plan.png", "MallAI request input screen with a shopping mission and a time budget", "From a shopping intention to a structured mission: requests, available time and a starting location."],
        ["assets/mallai-detour.png", "MallAI prototype proposing a detour around simulated crowd conditions", "An adaptive detour proposal keeps the original shopping stops while changing the route."]
      ],
      contributions: ["Acted as team leader, coordinating the prototype around a coherent user journey.", "Helped connect AI task understanding, store recommendation and time-aware planning logic.", "Developed the flow from request input to route update and detour suggestion, with attention to usability and user-testing considerations."],
      tools: ["Softr", "Database design", "AI planning logic", "UI prototyping", "Route logic", "User testing"],
      outcome: "A connected prototype demonstrating how an intelligent planning product can explain and adapt a user’s journey. The work emphasizes collaboration and understandable choices rather than unverified claims of navigation accuracy."
    },
    banking: {
      title: "Retail Banking Customer Intelligence Analysis",
      category: "CUSTOMER ANALYTICS",
      type: "Analytical study · Synthetic / simulated data",
      description: "An analytical study of 5,000 synthetic customer samples, focusing on customer segmentation and long-tail opportunities. The work explores how assets, transaction activity and product participation can support customer grouping, threshold comparisons and strategic interpretation.",
      disclosure: "This project uses synthetic / simulated data for analytical study. It does not represent a public release of real customer data. Figures are study outputs, not claims about an actual bank’s customers.",
      images: [
        ["assets/bank-heatmap.png", "Synthetic customer segmentation heatmaps comparing asset and transaction thresholds", "Threshold comparisons show how customer groups change as analytical rules are relaxed."],
        ["assets/bank-longtail.png", "Simulated banking charts comparing nominal percentile thresholds with actual customer coverage", "Long-tail analysis distinguishes nominal percentile definitions from actual group coverage."]
      ],
      contributions: ["Structured customer grouping logic across asset, transaction and product dimensions.", "Used comparative charts to inspect threshold effects and long-tail opportunity definitions.", "Translated analytical patterns into business interpretation while keeping the synthetic-data boundary explicit."],
      tools: ["Python", "pandas", "matplotlib", "Segmentation logic", "Business analysis"],
      outcome: "An interpretable analytical framework for discussing segmentation and customer opportunity. The emphasis is on transparent assumptions and careful definitions, without implying deployment on real customer records."
    },
    silk: {
      title: "Silk Genesis Studio — AI Recommendation & Virtual Try-On Concept",
      category: "INTELLIGENT EXPERIENCES",
      type: "Concept project · Interaction prototype",
      description: "A conceptual digital fashion platform combining an AI recommendation pipeline, multimodal analysis and virtual try-on interaction. It explores how a user-centered interface could connect personalized style discovery with an interactive garment experience.",
      disclosure: "A prototype / concept presentation. Pipeline stages, model names, confidence scores and rendering telemetry visible in the supplied images are illustrative interface content, not independently validated performance results.",
      images: [
        ["assets/silk-pipeline.png", "Silk Genesis Studio concept interface illustrating an AI recommendation pipeline", "A conceptual pipeline connects photo input, multimodal analysis and a personalized recommendation experience."],
        ["assets/silk-tryon.png", "Silk Genesis Studio virtual try-on concept with a garment visualization", "The virtual try-on interface explores garment presentation, interaction and visibility into the rendering process."]
      ],
      contributions: ["Explored a recommendation experience connecting multimodal inputs and fashion preferences.", "Designed an interface concept that makes an AI workflow understandable to its user.", "Connected virtual try-on and 3D interaction concepts with a considered digital fashion experience."],
      tools: ["AI recommendation concepts", "Multimodal analysis", "3D interaction concepts", "UI/UX design", "Web experience design"],
      outcome: "A product concept illustrating how recommendation and interactive presentation could work together. It is presented as an exploration, with no claim of a production-ready AI or rendering system."
    }
  };

  const cards = [...document.querySelectorAll(".project-card")];
  const filterButtons = [...document.querySelectorAll(".filter-button")];
  filterButtons.forEach(button => button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    let count = 0;
    cards.forEach(card => {
      const show = filter === "all" || card.dataset.category === filter;
      card.hidden = !show;
      if (show) { count++; card.classList.add("is-visible"); }
    });
    filterButtons.forEach(item => {
      const selected = item === button;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    document.querySelector(".project-count").textContent = `Showing ${count} project${count === 1 ? "" : "s"}`;
    updateNavigation();
  }));

  const dialog = document.getElementById("project-dialog");
  let previousFocus = null;
  let projectReturnScroll = 0;
  function fillList(element, values) {
    element.replaceChildren(...values.map(text => {
      const item = document.createElement("li");
      item.textContent = text;
      return item;
    }));
  }
  function closeProject() {
    if (dialog.open) dialog.close();
  }
  function openProject(key, trigger) {
    const project = projects[key];
    if (!project || dialog.open) return;
    stopNarration("Narration stopped while viewing project details.");
    projectSuspendedHub = tourActive && !tourPanel.hidden;
    projectReturnScroll = window.scrollY;
    if (projectSuspendedHub) tourPanel.hidden = true;
    previousFocus = trigger;
    document.getElementById("dialog-title").textContent = project.title;
    document.getElementById("dialog-category").textContent = project.category;
    document.getElementById("dialog-type").textContent = project.type;
    document.getElementById("dialog-description").textContent = project.description;
    document.getElementById("dialog-disclosure").textContent = project.disclosure;
    document.getElementById("dialog-outcome").textContent = project.outcome;
    fillList(document.getElementById("dialog-contributions"), project.contributions);
    fillList(document.getElementById("dialog-tools"), project.tools);
    const gallery = document.getElementById("dialog-gallery");
    gallery.classList.toggle("phone-gallery", key === "mallai");
    gallery.replaceChildren(...project.images.map(([path, alt, caption]) => {
      const figure = document.createElement("figure");
      const image = document.createElement("img");
      image.src = path;
      image.alt = alt;
      image.loading = "lazy";
      const description = document.createElement("figcaption");
      description.textContent = caption;
      figure.append(image, description);
      return figure;
    }));
    dialog.showModal();
    document.body.classList.add("modal-open");
    dialog.scrollTop = 0;
    dialog.querySelector(".dialog-close").focus({ preventScroll: true });
  }
  document.querySelectorAll(".project-open").forEach(button => button.addEventListener("click", () => openProject(button.dataset.project, button)));
  dialog.querySelectorAll(".dialog-close").forEach(button => button.addEventListener("click", closeProject));
  dialog.addEventListener("close", () => {
    document.body.classList.remove("modal-open");
    if (projectSuspendedHub && tourActive) {
      tourPanel.hidden = false;
      window.scrollTo({ top: projectReturnScroll, behavior: "instant" });
    }
    projectSuspendedHub = false;
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    queueMetrics();
  });
  // Clicking the backdrop closes the dialog; selecting content inside never does.
  let pointerStartedOutside = false;
  function outsideDialog(event) {
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  }
  dialog.addEventListener("pointerdown", event => { pointerStartedOutside = outsideDialog(event); });
  dialog.addEventListener("click", event => { if (pointerStartedOutside && outsideDialog(event)) closeProject(); });
  dialog.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const focusable = [...dialog.querySelectorAll('button, a[href], [tabindex="0"]')].filter(element => !element.hidden && !element.disabled);
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  // Navigation and Resource Timing are observations of this visit, not network probes.
  const unavailable = "Not available in this browser";
  let metricsTimer = 0;
  function displayMetric(id, value, unit = "") {
    const element = document.getElementById(id);
    element.replaceChildren();
    element.classList.toggle("is-unavailable", value === null);
    if (value === null) { element.textContent = unavailable; return; }
    element.append(document.createTextNode(String(value)));
    if (unit) {
      const suffix = document.createElement("span");
      suffix.className = "metric-unit";
      suffix.textContent = unit;
      element.append(suffix);
    }
  }
  function timingNumber(value) {
    return Number.isFinite(value) && value > 0 ? value.toFixed(1) : null;
  }
  function clearTimeline() {
    ["response", "dom", "load"].forEach(phase => {
      document.getElementById(`phase-${phase}`).style.width = "0%";
      document.getElementById(`time-${phase}`).textContent = "Unavailable";
    });
    document.getElementById("timing-total").textContent = unavailable;
    document.getElementById("timing-track").setAttribute("aria-label", unavailable);
  }
  function updateMetrics() {
    const localFile = location.protocol === "file:";
    const note = document.getElementById("transfer-note");
    let nav = null, resources = null;
    try {
      if (window.performance && typeof performance.getEntriesByType === "function") {
        nav = performance.getEntriesByType("navigation")[0] || null;
        if (typeof window.PerformanceResourceTiming !== "undefined") resources = performance.getEntriesByType("resource");
      }
    } catch (_) { /* Unavailable APIs remain explicitly marked. */ }
    const start = nav && Number.isFinite(nav.startTime) ? nav.startTime : 0;
    const load = nav && nav.loadEventEnd > 0 ? nav.loadEventEnd - start : null;
    const dom = nav && nav.domContentLoadedEventEnd > 0 ? nav.domContentLoadedEventEnd - start : null;
    displayMetric("metric-load", timingNumber(load), "ms");
    displayMetric("metric-dom", timingNumber(dom), "ms");
    displayMetric("metric-resources", resources === null ? null : resources.length);

    const entries = [...(nav ? [nav] : []), ...(resources || [])];
    const reporting = entries.filter(entry => Number.isFinite(entry.transferSize) && entry.transferSize > 0);
    const bytes = reporting.reduce((sum, entry) => sum + entry.transferSize, 0);
    if (!localFile && bytes > 0) {
      const megabytes = bytes >= 1024 * 1024;
      displayMetric("metric-transfer", (bytes / (megabytes ? 1024 * 1024 : 1024)).toFixed(1), megabytes ? "MiB" : "KiB");
      const unreported = entries.length - reporting.length;
      note.textContent = `Reported transfer covers ${reporting.length} of ${entries.length} recorded entries${unreported ? `; ${unreported} entries report zero or unavailable sizes, so this is a partial total` : ""}. Cached responses and timing-access restrictions can report zero. This is not a measurement of total wire traffic or bandwidth.`;
    } else {
      displayMetric("metric-transfer", null);
      note.textContent = localFile
        ? "Opened as a local file: there is no HTTP transfer to measure here. Timing and resource availability depend on the browser. Serve the same files over HTTP or HTTPS for later request and caching inspection."
        : "No positive transfer sizes are exposed for this visit. Caching, privacy rules or timing-access restrictions may explain this; zero reported bytes does not prove that no data was transferred.";
    }

    const responseEnd = nav && nav.responseEnd > 0 ? nav.responseEnd - start : null;
    if (load > 0 && responseEnd > 0 && dom >= responseEnd && load >= dom) {
      const phases = { response: responseEnd, dom: dom - responseEnd, load: load - dom };
      Object.entries(phases).forEach(([phase, duration]) => {
        document.getElementById(`phase-${phase}`).style.width = `${duration / load * 100}%`;
        document.getElementById(`time-${phase}`).textContent = `${duration.toFixed(1)} ms`;
      });
      document.getElementById("timing-total").textContent = `${load.toFixed(1)} ms to load`;
      document.getElementById("timing-track").setAttribute("aria-label", `Navigation timeline: start to response end ${phases.response.toFixed(1)} milliseconds; response end to DOMContentLoaded end ${phases.dom.toFixed(1)} milliseconds; DOMContentLoaded end to load event end ${phases.load.toFixed(1)} milliseconds. These are sequential browser milestones, not pure network latency.`);
    } else clearTimeline();

    const context = localFile ? "Local file" : location.protocol === "https:" ? "HTTPS page" : "HTTP page";
    const completed = load > 0 ? "initial navigation complete" : document.readyState === "complete" ? "navigation timing unavailable" : "waiting for load completion";
    document.getElementById("measurement-context").textContent = `${context} · ${completed} · snapshot ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}. Resource counts can increase as images load.`;
  }
  function queueMetrics() {
    clearTimeout(metricsTimer);
    metricsTimer = setTimeout(updateMetrics, 120);
  }
  document.getElementById("refresh-metrics").addEventListener("click", updateMetrics);
  // loadEventEnd is populated only after load handlers have returned.
  window.addEventListener("load", queueMetrics, { once: true });
  window.addEventListener("pageshow", queueMetrics);
  if (typeof window.PerformanceObserver !== "undefined") {
    try {
      const observer = new PerformanceObserver(queueMetrics);
      observer.observe({ type: "resource", buffered: true });
    } catch (_) { /* Manual refresh remains usable when observation is unsupported. */ }
  }
  updateMetrics();
})();
