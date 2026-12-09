// 1. Grab the elements we need from the page
const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");
const typeSelect = document.getElementById("type");
const textFields = document.getElementById("text-fields");
const waFields = document.getElementById("whatsapp-fields");
const textInput = document.getElementById("text-input");
const waNumber = document.getElementById("wa-number");
const waMessage = document.getElementById("wa-message");
const fgColor = document.getElementById("fg-color");
const bgColor = document.getElementById("bg-color");
const sizeSelect = document.getElementById("size");
const generateBtn = document.getElementById("generate-btn");
const downloadBtn = document.getElementById("download-btn");
const message = document.getElementById("message");
const qrBox = document.getElementById("qr-box");
const historyList = document.getElementById("history-list");
const clearBtn = document.getElementById("clear-history");
const video = document.getElementById("video");
const startCamBtn = document.getElementById("start-cam");
const stopCamBtn = document.getElementById("stop-cam");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("file-input");
const scanMessage = document.getElementById("scan-message");
const resultBox = document.getElementById("result");
const resultText = document.getElementById("result-text");
const copyBtn = document.getElementById("copy-btn");
const openLink = document.getElementById("open-link");
const scanCanvas = document.getElementById("scan-canvas");
const scanCtx = scanCanvas.getContext("2d", { willReadFrequently: true });

// 2. Variables we need to remember
const HISTORY_KEY = "qrforge-history";
let qrHistory = [];
let cameraStream = null;
let scanning = false;

// 3. Tabs: switch between Generate and Scan
function showTab(name) {
  tabs.forEach(t => t.classList.toggle("active", t.dataset.tab === name));
  panels.forEach(p => p.classList.toggle("active", p.id === name));
  if (name !== "scan") stopCamera();
}
tabs.forEach(t => t.addEventListener("click", () => showTab(t.dataset.tab)));

// 4. Show a message (green = success, red = error)
function setMessage(el, text, isError = false) {
  el.textContent = text;
  el.classList.toggle("error", isError);
}

// 5. Choose what goes inside the QR code
function updateType() {
  const isWhatsApp = typeSelect.value === "whatsapp";
  textFields.classList.toggle("hidden", isWhatsApp);
  waFields.classList.toggle("hidden", !isWhatsApp);
}

function buildContent() {
  if (typeSelect.value === "whatsapp") {
    const digits = waNumber.value.replace(/\D/g, "").replace(/^0+/, "");
    if (digits.length < 8 || digits.length > 15) {
      setMessage(message, "Enter the full number with country code (8 to 15 digits).", true);
      return null;
    }
    let link = "https://wa.me/" + digits;
    const note = waMessage.value.trim();
    if (note !== "") link += "?text=" + encodeURIComponent(note);
    return link;
  }
  const text = textInput.value.trim();
  if (text === "") {
    setMessage(message, "Please type some text or a link first.", true);
    return null;
  }
  return text;
}

// 6. The main function: build the QR code
function generateQR() {
  const content = buildContent();
  if (content === null) return;

  const size = parseInt(sizeSelect.value, 10);
  qrBox.innerHTML = "";

  try {
    new QRCode(qrBox, {
      text: content,
      width: size,
      height: size,
      colorDark: fgColor.value,
      colorLight: bgColor.value,
      correctLevel: QRCode.CorrectLevel.H
    });
  } catch (error) {
    setMessage(message, "That text is too long for a QR code.", true);
    downloadBtn.disabled = true;
    return;
  }

  downloadBtn.disabled = false;
  setMessage(message, "QR code ready! Scan it with your phone.");
  addToHistory(content);
}

// 7. Download the QR code as a PNG image
function downloadQR() {
  const canvas = qrBox.querySelector("canvas");
  if (!canvas) return;
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = "qrcode.png";
  link.click();
}

// 8. History: load, save, add and display
function loadHistory() {
  try {
    qrHistory = JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch (error) {
    qrHistory = [];
  }
  renderHistory();
}

function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(qrHistory));
}

function addToHistory(text) {
  qrHistory = qrHistory.filter(item => item !== text);
  qrHistory.unshift(text);
  qrHistory = qrHistory.slice(0, 5);
  saveHistory();
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = "";
  if (qrHistory.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Nothing yet";
    li.className = "empty";
    historyList.appendChild(li);
    return;
  }
  qrHistory.forEach(item => {
    const li = document.createElement("li");
    li.textContent = item;
    li.addEventListener("click", () => {
      typeSelect.value = "text";
      updateType();
      textInput.value = item;
      generateQR();
    });
    historyList.appendChild(li);
  });
}

// 9. SCANNER: show what was found in a QR code
function showResult(text) {
  resultText.textContent = text;
  resultBox.classList.remove("hidden");
  const isLink = /^https?:\/\//i.test(text);
  openLink.classList.toggle("hidden", !isLink);
  if (isLink) openLink.href = text;
}

// 10. SCANNER: read a QR code from an uploaded image
function decodeImage(img) {
  const longest = Math.max(img.width, img.height);
  const targets = [1600, 1000, 600];
  for (const target of targets) {
    const scale = Math.min(1, target / longest);
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    scanCanvas.width = w;
    scanCanvas.height = h;
    scanCtx.drawImage(img, 0, 0, w, h);
    const imageData = scanCtx.getImageData(0, 0, w, h);
    const code = jsQR(imageData.data, w, h);
    if (code) return code;
  }
  return null;
}

function handleFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    setMessage(scanMessage, "Please choose an image file.", true);
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const code = decodeImage(img);
      if (code) {
        showResult(code.data);
        setMessage(scanMessage, "QR code found!");
      } else {
        resultBox.classList.add("hidden");
        setMessage(scanMessage, "No QR code found in that image. Try a clearer picture.", true);
      }
    };
    img.onerror = () => setMessage(scanMessage, "Could not read that image.", true);
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

// 11. SCANNER: read QR codes from the camera
async function startCamera() {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
  } catch (error) {
    setMessage(scanMessage, "Camera not available. Allow camera access, or upload an image instead.", true);
    return;
  }
  video.srcObject = cameraStream;
  await video.play();
  video.classList.add("live");
  startCamBtn.disabled = true;
  stopCamBtn.disabled = false;
  scanning = true;
  setMessage(scanMessage, "Point the camera at a QR code...");
  requestAnimationFrame(scanFrame);
}

function scanFrame() {
  if (!scanning) return;
  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    scanCanvas.width = video.videoWidth;
    scanCanvas.height = video.videoHeight;
    scanCtx.drawImage(video, 0, 0);
    const imageData = scanCtx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height);
    if (code) {
      showResult(code.data);
      setMessage(scanMessage, "QR code found!");
      stopCamera();
      return;
    }
  }
  requestAnimationFrame(scanFrame);
}

function stopCamera() {
  scanning = false;
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
  video.srcObject = null;
  video.classList.remove("live");
  startCamBtn.disabled = false;
  stopCamBtn.disabled = true;
}

// 12. Events: connect buttons to functions
generateBtn.addEventListener("click", generateQR);
downloadBtn.addEventListener("click", downloadQR);
typeSelect.addEventListener("change", updateType);
document.addEventListener("keydown", (event) => {
  const onGenerateTab = document.getElementById("generate").classList.contains("active");
  if (event.key === "Enter" && onGenerateTab) generateQR();
});
clearBtn.addEventListener("click", () => {
  qrHistory = [];
  saveHistory();
  renderHistory();
});
startCamBtn.addEventListener("click", startCamera);
stopCamBtn.addEventListener("click", stopCamera);
fileInput.addEventListener("change", () => {
  handleFile(fileInput.files[0]);
  fileInput.value = "";
});
dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("over");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("over"));
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("over");
  handleFile(event.dataTransfer.files[0]);
});
copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(resultText.textContent);
    setMessage(scanMessage, "Copied!");
  } catch (error) {
    setMessage(scanMessage, "Could not copy. Select the text and copy it by hand.", true);
  }
});

// 13. Start the app
updateType();
loadHistory();