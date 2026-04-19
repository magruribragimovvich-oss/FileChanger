const supportedConversions = {
    png: ["jpg", "jpeg", "webp", "pdf"],
    jpg: ["png", "jpeg", "webp", "pdf"],
    jpeg: ["png", "jpg", "webp", "pdf"],
    webp: ["png", "jpg", "jpeg", "pdf"],
    txt: ["md", "pdf"],
    md: ["txt"],
    csv: ["xlsx"],
    xlsx: ["csv"],
    pdf: []
};

const state = {
    activePanel: "empty",
    selectedFile: null,
    sourceExtension: "",
    availableTargets: [],
    isSubmitting: false,
    isDownloading: false,
    progressValue: 0,
    progressTimer: null,
    downloadUrl: "",
    outputFilename: "",
    downloadCompleted: false
};

const elements = {};

document.addEventListener("DOMContentLoaded", initializeApp);

function initializeApp() {
    cacheElements();
    bindEvents();
    resetInterface({ animate: false });
    runEntranceAnimations();
}

function cacheElements() {
    elements.converterCard = document.getElementById("converterCard");
    elements.cardTitle = document.getElementById("cardTitle");
    elements.cardSubtitle = document.getElementById("cardSubtitle");
    elements.uploadForm = document.getElementById("uploadForm");
    elements.fileInput = document.getElementById("fileInput");
    elements.dropzone = document.getElementById("dropzone");
    elements.browseButton = document.getElementById("browseButton");
    elements.resetButton = document.getElementById("resetButton");
    elements.emptyState = document.getElementById("emptyState");
    elements.fileState = document.getElementById("fileState");
    elements.fileAvatar = document.getElementById("fileAvatar");
    elements.fileAvatarExtension = document.getElementById("fileAvatarExtension");
    elements.fileName = document.getElementById("fileName");
    elements.fileBadge = document.getElementById("fileBadge");
    elements.fileSize = document.getElementById("fileSize");
    elements.targetType = document.getElementById("targetType");
    elements.convertButton = document.getElementById("convertButton");
    elements.convertButtonLabel = elements.convertButton.querySelector("span");
    elements.conversionHint = document.getElementById("conversionHint");
    elements.progressPanel = document.getElementById("progressPanel");
    elements.progressStatus = document.getElementById("progressStatus");
    elements.progressValue = document.getElementById("progressValue");
    elements.progressFill = document.getElementById("progressFill");
    elements.feedbackMessage = document.getElementById("feedbackMessage");
    elements.resultPanel = document.getElementById("resultPanel");
    elements.resultFilename = document.getElementById("resultFilename");
    elements.downloadLink = document.getElementById("downloadLink");
    elements.convertAnotherButton = document.getElementById("convertAnotherButton");
}

function bindEvents() {
    elements.browseButton.addEventListener("click", openFilePicker);
    elements.dropzone.addEventListener("click", openFilePicker);
    elements.dropzone.addEventListener("keydown", handleDropzoneKeydown);
    elements.fileInput.addEventListener("change", handleFileInputChange);
    elements.targetType.addEventListener("change", handleTargetTypeChange);
    elements.uploadForm.addEventListener("submit", handleSubmit);
    elements.resetButton.addEventListener("click", () => resetInterface({ animate: state.activePanel === "file" }));
    elements.convertAnotherButton.addEventListener("click", () => resetInterface({ animate: true }));
    elements.downloadLink.addEventListener("click", handleDownloadClick);

    ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
        document.addEventListener(eventName, preventDragDefaults, false);
        elements.dropzone.addEventListener(eventName, preventDragDefaults, false);
    });

    ["dragenter", "dragover"].forEach((eventName) => {
        elements.dropzone.addEventListener(eventName, () => {
            if (!state.isSubmitting) {
                elements.dropzone.classList.add("is-dragover");
            }
        });
    });

    ["dragleave", "drop"].forEach((eventName) => {
        elements.dropzone.addEventListener(eventName, () => {
            elements.dropzone.classList.remove("is-dragover");
        });
    });

    elements.dropzone.addEventListener("drop", handleDrop);
}

function preventDragDefaults(event) {
    event.preventDefault();
    event.stopPropagation();
}

function openFilePicker() {
    if (!state.isSubmitting) {
        elements.fileInput.click();
    }
}

function handleDropzoneKeydown(event) {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openFilePicker();
    }
}

function handleFileInputChange(event) {
    const [file] = event.target.files;

    if (file) {
        processSelectedFile(file);
    }
}

function handleDrop(event) {
    if (state.isSubmitting) {
        return;
    }

    const [file] = event.dataTransfer.files;

    if (file) {
        processSelectedFile(file);
    }
}

function processSelectedFile(file) {
    resetUIState();

    state.selectedFile = file;
    state.sourceExtension = getFileExtension(file.name);
    state.availableTargets = supportedConversions[state.sourceExtension] || [];

    updateHeader(
        "File selected",
        "Pick a valid target format and send it through the existing Flask upload flow."
    );

    updateFileSummary(file, state.sourceExtension);
    populateTargetOptions();
    switchPanel("file");

    elements.converterCard.dataset.state = "ready";
    updateHelperText();
    updateConvertAvailability();

    if (!state.availableTargets.length) {
        setFeedback("No available conversions for this file type.", "warning");
    } else {
        setFeedback("", "");
    }

    animateSelectedFileState();
}

function updateFileSummary(file, extension) {
    elements.fileName.textContent = file.name;
    elements.fileSize.textContent = formatFileSize(file.size);
    elements.fileBadge.textContent = extension ? extension.toUpperCase() : "FILE";
    elements.fileAvatarExtension.textContent = extension ? extension.toUpperCase() : "FILE";
    elements.fileAvatar.dataset.kind = getFileKind(extension);
}

function populateTargetOptions() {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = state.availableTargets.length ? "Select output type" : "No conversions available";

    elements.targetType.innerHTML = "";
    elements.targetType.appendChild(placeholder);

    state.availableTargets.forEach((target) => {
        const option = document.createElement("option");
        option.value = target;
        option.textContent = target.toUpperCase();
        elements.targetType.appendChild(option);
    });

    elements.targetType.value = "";
}

function handleTargetTypeChange() {
    if (state.selectedFile && !state.isSubmitting) {
        elements.converterCard.dataset.state = "ready";
    }

    if (!elements.resultPanel.hidden) {
        hideResultPanel();
    }

    if (elements.feedbackMessage.dataset.tone === "success") {
        setFeedback("", "");
    }

    updateHelperText();
    updateConvertAvailability();
}

async function handleSubmit(event) {
    event.preventDefault();

    if (state.isSubmitting) {
        return;
    }

    if (!state.selectedFile) {
        setFeedback("Choose a file before converting.", "error");
        return;
    }

    const selectedTarget = elements.targetType.value.trim().toLowerCase();

    if (!selectedTarget) {
        setFeedback("Select a target file type before converting.", "error");
        return;
    }

    if (!state.availableTargets.includes(selectedTarget)) {
        setFeedback("This conversion is not available for the selected file.", "error");
        return;
    }

    state.isSubmitting = true;
    elements.converterCard.dataset.state = "loading";

    updateHeader(
        "Conversion in progress",
        "Uploading your file and waiting for the Flask backend to return the converted result."
    );
    hideResultPanel();
    setFeedback("", "");
    updateHelperText("Uploading and converting your file...");
    updateConvertAvailability();
    startProgressSimulation();

    const formData = new FormData();
    formData.append("file", state.selectedFile);
    formData.append("target_type", selectedTarget);

    try {
        const response = await fetch(elements.uploadForm.getAttribute("action") || "/upload", {
            method: "POST",
            body: formData
        });
        const payload = await readJsonResponse(response);

        if (!response.ok) {
            throw new Error(payload.error || "Something went wrong while converting the file.");
        }

        await finishProgressSequence();
        showSuccessState(payload);
    } catch (error) {
        showErrorState(error);
    } finally {
        state.isSubmitting = false;
        updateConvertAvailability();
    }
}

function showSuccessState(payload) {
    elements.converterCard.dataset.state = "success";
    updateHeader(
        "Ready to download",
        "Your file converted successfully. You can download it now or run another valid conversion."
    );
    updateHelperText("Choose another valid target if you want to convert the same file again.");
    setFeedback(payload.message || "File converted successfully.", "success");

    state.downloadUrl = payload.download_url || "";
    state.outputFilename = payload.output_filename || getFilenameFromUrl(state.downloadUrl) || "converted-file";
    state.downloadCompleted = false;
    state.isDownloading = false;

    elements.resultFilename.textContent = state.outputFilename;
    syncDownloadButton();
    elements.resultPanel.hidden = false;

    animateResultPanel();
}

function showErrorState(error) {
    stopProgressSimulation();
    clearProgress(true);
    elements.converterCard.dataset.state = "error";
    updateHeader(
        "Review and retry",
        "Your selected file is still here. Adjust the target type or try the conversion again."
    );
    updateHelperText();
    setFeedback(error.message || "Something went wrong while converting the file.", "error");
}

function updateConvertAvailability() {
    const hasTargets = state.availableTargets.length > 0;
    const hasSelection = Boolean(elements.targetType.value);
    const canConvert = Boolean(state.selectedFile) && hasTargets && hasSelection && !state.isSubmitting && !state.isDownloading;

    elements.targetType.disabled = !hasTargets || state.isSubmitting || state.isDownloading;
    elements.convertButton.disabled = !canConvert;
    elements.convertButtonLabel.textContent = state.isSubmitting ? "Converting..." : "Convert file";
}

function updateHelperText(customText) {
    if (customText) {
        elements.conversionHint.textContent = customText;
        return;
    }

    if (!state.selectedFile) {
        elements.conversionHint.textContent = "Choose a supported output type to continue.";
        return;
    }

    if (!state.availableTargets.length) {
        elements.conversionHint.textContent = "No available conversions for this file type.";
        return;
    }

    if (!elements.targetType.value) {
        elements.conversionHint.textContent = `Available conversions: ${state.availableTargets.map((item) => item.toUpperCase()).join(", ")}`;
        return;
    }

    elements.conversionHint.textContent = `Ready to convert .${state.sourceExtension} to .${elements.targetType.value}.`;
}

function setFeedback(message, tone) {
    if (!message) {
        elements.feedbackMessage.hidden = true;
        elements.feedbackMessage.textContent = "";
        elements.feedbackMessage.removeAttribute("data-tone");
        elements.feedbackMessage.setAttribute("role", "status");
        return;
    }

    elements.feedbackMessage.hidden = false;
    elements.feedbackMessage.textContent = message;
    elements.feedbackMessage.dataset.tone = tone;
    elements.feedbackMessage.setAttribute("role", tone === "error" ? "alert" : "status");

    if (window.gsap) {
        window.gsap.fromTo(
            elements.feedbackMessage,
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.28, ease: "power2.out", clearProps: "transform" }
        );
    }
}

function switchPanel(nextPanel) {
    const panels = {
        empty: elements.emptyState,
        file: elements.fileState
    };

    const currentPanel = panels[state.activePanel];
    const nextElement = panels[nextPanel];

    if (state.activePanel === nextPanel) {
        Object.entries(panels).forEach(([name, panel]) => {
            panel.classList.toggle("is-hidden", name !== nextPanel);
        });
        return;
    }

    const revealNext = () => {
        nextElement.classList.remove("is-hidden");

        if (window.gsap) {
            window.gsap.fromTo(
                nextElement,
                { opacity: 0, y: 16 },
                { opacity: 1, y: 0, duration: 0.42, ease: "power3.out", clearProps: "all" }
            );
        }
    };

    if (window.gsap && currentPanel && !currentPanel.classList.contains("is-hidden")) {
        window.gsap.to(currentPanel, {
            opacity: 0,
            y: -14,
            duration: 0.2,
            ease: "power2.in",
            onComplete: () => {
                currentPanel.classList.add("is-hidden");
                currentPanel.removeAttribute("style");
                revealNext();
            }
        });
    } else {
        if (currentPanel) {
            currentPanel.classList.add("is-hidden");
        }

        revealNext();
    }

    state.activePanel = nextPanel;
}

function resetInterface({ animate = true } = {}) {
    stopProgressSimulation();

    state.selectedFile = null;
    state.sourceExtension = "";
    state.availableTargets = [];
    state.isSubmitting = false;
    state.isDownloading = false;
    state.progressValue = 0;

    elements.uploadForm.reset();
    elements.fileInput.value = "";
    elements.targetType.innerHTML = '<option value="">Select output type</option>';
    elements.targetType.disabled = true;
    elements.convertButton.disabled = true;
    elements.convertButtonLabel.textContent = "Convert file";

    elements.fileName.textContent = "No file selected";
    elements.fileSize.textContent = "0 KB";
    elements.fileBadge.textContent = "TYPE";
    elements.fileAvatarExtension.textContent = "FILE";
    elements.fileAvatar.dataset.kind = "default";

    resetUIState();
    updateHeader("Upload files", "Select a supported file to reveal its available conversion paths.");
    updateHelperText("Choose a supported output type to continue.");

    elements.converterCard.dataset.state = "empty";

    if (animate) {
        switchPanel("empty");
    } else {
        state.activePanel = "empty";
        elements.emptyState.classList.remove("is-hidden");
        elements.fileState.classList.add("is-hidden");
    }
}

function startProgressSimulation() {
    clearProgress(false);
    elements.progressPanel.hidden = false;
    setProgress(6, "Uploading...");

    state.progressTimer = window.setInterval(() => {
        let nextValue = state.progressValue;
        let nextLabel = "Uploading...";

        if (nextValue < 36) {
            nextValue += randomBetween(6, 11);
            nextLabel = "Uploading...";
        } else if (nextValue < 72) {
            nextValue += randomBetween(4, 7);
            nextLabel = "Converting...";
        } else {
            nextValue += randomBetween(1, 3);
            nextLabel = "Preparing download...";
        }

        setProgress(Math.min(nextValue, 91), nextLabel);
    }, 380);
}

function stopProgressSimulation() {
    if (state.progressTimer) {
        window.clearInterval(state.progressTimer);
        state.progressTimer = null;
    }
}

async function finishProgressSequence() {
    stopProgressSimulation();

    if (state.progressValue < 94) {
        await animateProgressTo(94, "Preparing download...");
    }

    await animateProgressTo(100, "Conversion complete");
}

function clearProgress(hidePanel) {
    stopProgressSimulation();
    state.progressValue = 0;
    renderProgress(0, "Uploading...");

    if (hidePanel) {
        elements.progressPanel.hidden = true;
    }
}

function setProgress(value, label) {
    state.progressValue = clamp(value, 0, 100);
    renderProgress(state.progressValue, label);

    if (window.gsap) {
        window.gsap.to(elements.progressFill, {
            width: `${state.progressValue}%`,
            duration: 0.32,
            ease: "power2.out"
        });
    } else {
        elements.progressFill.style.width = `${state.progressValue}%`;
    }
}

function animateProgressTo(targetValue, label) {
    renderProgress(state.progressValue, label);

    if (!window.gsap) {
        setProgress(targetValue, label);
        return Promise.resolve();
    }

    stopProgressSimulation();

    return new Promise((resolve) => {
        const tweenState = { value: state.progressValue };

        window.gsap.to(tweenState, {
            value: targetValue,
            duration: 0.55,
            ease: "power2.out",
            onUpdate: () => {
                state.progressValue = clamp(tweenState.value, 0, 100);
                renderProgress(state.progressValue, label);
            },
            onComplete: resolve
        });
    });
}

function renderProgress(value, label) {
    elements.progressPanel.hidden = false;
    elements.progressStatus.textContent = label;
    elements.progressValue.textContent = `${Math.round(value)}%`;
    elements.progressFill.style.width = `${value}%`;
}

function resetUIState() {
    clearProgress(true);
    hideResultPanel();
    setFeedback("", "");
    elements.resultFilename.textContent = "";
    elements.converterCard.dataset.state = state.selectedFile ? "ready" : "empty";
}

function hideResultPanel() {
    resetDownloadState();
    elements.resultPanel.hidden = true;
}

async function handleDownloadClick(event) {
    event.preventDefault();

    if (state.isDownloading || state.downloadCompleted || !state.downloadUrl) {
        return;
    }

    let downloadDelivered = false;

    state.isDownloading = true;
    syncDownloadButton();
    updateConvertAvailability();
    updateHelperText("Downloading your converted file...");

    try {
        const response = await fetch(state.downloadUrl, {
            method: "GET"
        });
        const downloadError = await readDownloadError(response);

        if (!response.ok) {
            throw new Error(downloadError || "The converted file could not be downloaded.");
        }

        const blob = await response.blob();
        triggerBrowserDownload(blob, state.outputFilename || getFilenameFromUrl(state.downloadUrl) || "converted-file");
        downloadDelivered = true;
        await deleteDownloadedFile();

        state.downloadCompleted = true;
        updateHeader(
            "Downloaded and cleared",
            "The converted file was downloaded successfully and then removed from the server."
        );
        updateHelperText("Reset the card whenever you want to run another conversion.");
        setFeedback("File downloaded. It has been removed from the server.", "success");
    } catch (error) {
        if (downloadDelivered) {
            state.downloadCompleted = true;
            updateHeader(
                "Downloaded",
                "The file reached your device, but the server did not confirm cleanup after the download."
            );
        } else if (String(error.message || "").toLowerCase().includes("no longer available")) {
            state.downloadCompleted = true;
            updateHeader(
                "File unavailable",
                "The converted file is no longer stored on the server. Convert again if you need a fresh copy."
            );
        }

        updateHelperText("Reset the card to generate a new converted file if needed.");
        setFeedback(error.message || "The converted file could not be downloaded.", "error");
    } finally {
        state.isDownloading = false;
        syncDownloadButton();
        updateConvertAvailability();
    }
}

async function deleteDownloadedFile() {
    const filename = state.outputFilename || getFilenameFromUrl(state.downloadUrl);

    if (!filename) {
        throw new Error("The file was downloaded, but cleanup could not be confirmed.");
    }

    const response = await fetch(`/delete/${encodeURIComponent(filename)}`, {
        method: "DELETE"
    });
    const payload = await readJsonResponse(response);

    if (response.ok || response.status === 404) {
        return payload;
    }

    throw new Error(payload.error || "The file was downloaded, but the server could not confirm cleanup.");
}

async function readDownloadError(response) {
    if (response.ok) {
        return "";
    }

    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
        const payload = await readJsonResponse(response);

        if (response.status === 404) {
            return payload.error || "This file is no longer available on the server.";
        }

        return payload.error || "";
    }

    if (response.status === 404) {
        return "This file is no longer available on the server.";
    }

    return "";
}

function triggerBrowserDownload(blob, filename) {
    const objectUrl = URL.createObjectURL(blob);
    const tempLink = document.createElement("a");

    tempLink.href = objectUrl;
    tempLink.download = filename;
    tempLink.style.display = "none";
    document.body.appendChild(tempLink);
    tempLink.click();
    tempLink.remove();

    window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
    }, 1000);
}

function resetDownloadState() {
    state.isDownloading = false;
    state.downloadUrl = "";
    state.outputFilename = "";
    state.downloadCompleted = false;
    elements.resultFilename.textContent = "";
    syncDownloadButton();
}

function syncDownloadButton() {
    const isUnavailable = !state.downloadUrl || state.downloadCompleted;
    const isDisabled = state.isDownloading || isUnavailable;

    if (state.isDownloading) {
        elements.downloadLink.textContent = "Downloading...";
    } else if (state.downloadCompleted) {
        elements.downloadLink.textContent = "Downloaded";
    } else {
        elements.downloadLink.textContent = "Download";
    }

    elements.downloadLink.href = isDisabled ? "#" : state.downloadUrl;
    elements.downloadLink.setAttribute("download", state.outputFilename || "");
    elements.downloadLink.setAttribute("aria-disabled", String(isDisabled));
    elements.downloadLink.classList.toggle("is-disabled", isDisabled);
    elements.downloadLink.classList.toggle("is-loading", state.isDownloading);

    if (isDisabled) {
        elements.downloadLink.tabIndex = -1;
    } else {
        elements.downloadLink.removeAttribute("tabindex");
    }
}

function updateHeader(title, subtitle) {
    elements.cardTitle.textContent = title;
    elements.cardSubtitle.textContent = subtitle;
}

function animateSelectedFileState() {
    if (!window.gsap) {
        return;
    }

    window.gsap.fromTo(
        ".file-summary, .controls-row, .helper-text",
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.35, stagger: 0.06, ease: "power2.out", clearProps: "all" }
    );
}

function animateResultPanel() {
    if (!window.gsap) {
        return;
    }

    window.gsap.fromTo(
        elements.resultPanel,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.38, ease: "power2.out", clearProps: "transform" }
    );
}

function runEntranceAnimations() {
    if (!window.gsap) {
        return;
    }

    window.gsap.from(".hero-panel > *", {
        opacity: 0,
        y: 24,
        duration: 0.8,
        stagger: 0.12,
        ease: "power3.out"
    });

    window.gsap.utils.toArray(".orb-float").forEach((element, index) => {
        window.gsap.to(element, {
            y: index % 2 === 0 ? 12 : -10,
            x: index % 2 === 0 ? 4 : -4,
            duration: 4.4 + index * 0.35,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true
        });
    });

    window.gsap.to(".card-shine", {
        opacity: 0.28,
        duration: 3.6,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true
    });
}

async function readJsonResponse(response) {
    try {
        return await response.json();
    } catch (error) {
        return {};
    }
}

function getFileExtension(filename) {
    const parts = filename.toLowerCase().split(".");
    return parts.length > 1 ? parts.pop() : "";
}

function getFilenameFromUrl(url) {
    if (!url) {
        return "";
    }

    const cleanUrl = url.split("?")[0];
    const segments = cleanUrl.split("/");
    return segments[segments.length - 1] || "";
}

function getFileKind(extension) {
    if (["png", "jpg", "jpeg", "webp"].includes(extension)) {
        return "image";
    }

    if (["txt", "md"].includes(extension)) {
        return "text";
    }

    if (["csv", "xlsx"].includes(extension)) {
        return "table";
    }

    return "document";
}

function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) {
        return "0 KB";
    }

    const units = ["B", "KB", "MB", "GB"];
    let value = bytes;
    let unitIndex = 0;

    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }

    const decimals = value >= 100 || unitIndex === 0 ? 0 : 2;
    return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

function randomBetween(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}
