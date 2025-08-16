const uploadForm = document.getElementById("uploadForm");
const fileInput = document.getElementById("fileInput");
const promptInput = document.getElementById("prompt");
const summaryOutput = document.getElementById("summary");
const copyBtn = document.getElementById("copyBtn");
const emailBtn = document.getElementById("emailBtn");
const mainContainer = document.getElementById("mainContainer");
const thankYouPage = document.getElementById("thankYouPage");
const backBtn = document.getElementById("backBtn");

// Upload & summarize
uploadForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const file = fileInput.files[0];
    const prompt = promptInput.value.trim();

    if (!file) return alert("Please select a .docx file.");
    if (!prompt) return alert("Please enter a prompt.");

    const formData = new FormData();
    formData.append("file", file);

    try {
        const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
        const uploadData = await uploadRes.json();
        if (uploadData.error) throw new Error(uploadData.error);

        const transcript = uploadData.transcript;

        const summarizeRes = await fetch("/api/summarize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ transcript, prompt }),
        });

        const summarizeData = await summarizeRes.json();
        if (summarizeData.summary) summaryOutput.value = summarizeData.summary;
        else throw new Error("Failed to generate summary.");
    } catch (err) {
        console.error(err);
        alert(err.message);
    }
});

// Copy summary
copyBtn.addEventListener("click", () => {
    summaryOutput.select();
    document.execCommand("copy");
    alert("Summary copied to clipboard!");
});

// Send summary via email
emailBtn.addEventListener("click", async () => {
    const recipient = prompt("Enter recipient email:");
    if (!recipient) return;

    try {
        const res = await fetch("/api/send-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                to: recipient,
                subject: "Meeting Notes Summary",
                html: `<pre>${summaryOutput.value}</pre>`,
            }),
        });

        const data = await res.json();
        if (res.ok) {
            // Show Thank You page
            mainContainer.style.display = "none";
            thankYouPage.style.display = "block";
        } else {
            throw new Error(data.error || "Failed to send email.");
        }
    } catch (err) {
        console.error(err);
        alert(err.message);
    }
});

// Back button to main summarizer
backBtn.addEventListener("click", () => {
    thankYouPage.style.display = "none";
    mainContainer.style.display = "block";
    summaryOutput.value = "";
    promptInput.value = "";
    fileInput.value = "";
});
