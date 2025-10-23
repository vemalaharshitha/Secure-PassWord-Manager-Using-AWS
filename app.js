// ===============================
// ✅ API Gateway Base URL
// ===============================
const baseUrl = "https://nyzfuzxtvl.execute-api.ap-south-1.amazonaws.com/dev";
let idToken = "";

// ===============================
// 🧠 Cognito Token Handling
// ===============================
window.onload = function () {
  const hash = window.location.hash.substring(1);
  const params = new URLSearchParams(hash);

  // Check if user is logged in
  if (params.has("id_token")) {
    idToken = params.get("id_token");
    const payload = JSON.parse(atob(idToken.split(".")[1]));
    const email = payload.email || payload.username || "User";

    document.getElementById("userInfo").style.display = "inline-block";
    document.getElementById("welcomeUser").innerText = `👋 Welcome, ${email}`;
    document.getElementById("loginBtn").style.display = "none";

    // Auto-fill user IDs
    ["userId", "getUserId", "listUserId", "updateUserId"].forEach(id => {
      document.getElementById(id).value = email;
    });

    // Auto logout after 1 hour
    setTimeout(() => {
      showToast("⚠️ Session expired. Logging out...", "error");
      logout();
    }, 3600000);
  } else {
    // If not logged in, redirect to Cognito
    loginWithCognito();
  }

  // Load Activity Log on page load
  renderActivityLog();
};

// ===============================
// 🔐 Cognito Login & Logout
// ===============================
function loginWithCognito() {
  const loginUrl =
    "https://ap-south-1utbcjyu5j.auth.ap-south-1.amazoncognito.com/login?client_id=3nir1binsicp8bmke4gks8cj98&response_type=token&scope=email+openid+profile&redirect_uri=http://localhost:5500/";
  window.location.href = loginUrl;
}

function logout() {
  const logoutUrl =
    "https://ap-south-1utbcjyu5j.auth.ap-south-1.amazoncognito.com/logout?client_id=3nir1binsicp8bmke4gks8cj98&logout_uri=http://localhost:5500/";
  window.location.href = logoutUrl;
}

// ===============================
// 🔒 Helper: API Call with Token
// ===============================
async function callApi(endpoint, data) {
  const response = await fetch(`${baseUrl}/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": idToken
    },
    body: JSON.stringify(data)
  });

  // If unauthorized (e.g., expired token)
  if (response.status === 401) {
    showToast("⚠️ Session expired. Please log in again.", "error");
    logout();
    return;
  }

  return response.json();
}

// ===============================
// 📝 Activity Log Functions
// ===============================
function logActivity(action, passwordId) {
  const logs = JSON.parse(localStorage.getItem("activityLog") || "[]");
  const timestamp = new Date().toLocaleString();
  logs.unshift(`${timestamp} — ${action} [${passwordId}]`);
  if (logs.length > 10) logs.pop(); // Keep only last 10 logs
  localStorage.setItem("activityLog", JSON.stringify(logs));
  renderActivityLog();
}

function renderActivityLog() {
  const logs = JSON.parse(localStorage.getItem("activityLog") || "[]");
  const list = document.getElementById("activityList");
  list.innerHTML = "";
  if (logs.length === 0) {
    list.innerHTML = "<li>No activity yet.</li>";
    return;
  }
  logs.forEach(log => {
    const li = document.createElement("li");
    li.textContent = log;
    list.appendChild(li);
  });
}

// ===============================
// ➕ Store Password
// ===============================
async function storePassword() {
  const userId = val('userId'), passwordId = val('passwordId'), password = val('password');
  if (!userId || !passwordId || !password) return showToast("⚠️ Please fill all fields", "error");

  const data = await callApi("add-password", { userId, passwordId, password });
  if (data && data.message) {
    showToast(data.message, "success");
    logActivity("Stored password", passwordId);
    document.getElementById('password').value = "";
  }
}

// ===============================
// 🔑 Get Password
// ===============================
async function getPassword() {
  const userId = val('getUserId'), passwordId = val('getPasswordId');
  if (!userId || !passwordId) return showToast("⚠️ Please fill all fields", "error");

  const data = await callApi("get-password", { userId, passwordId });
  const box = document.getElementById('getResult');

  if (data && data.password) {
    box.innerHTML = `🔑 <b>${data.password}</b> 
      <button class="copy-btn" onclick="copyToClipboard('${data.password}')">📋 Copy</button>`;
    logActivity("Retrieved password", passwordId);
  } else {
    showToast(data.message || "❌ Password not found", "error");
    box.innerHTML = "";
  }
}

// ===============================
// 📋 List All Passwords
// ===============================
async function listPasswords() {
  const userId = val('listUserId');
  if (!userId) return showToast("⚠️ Enter User ID", "error");

  const table = document.getElementById('passwordTable');
  const tbody = table.querySelector('tbody');
  const data = await callApi("list-passwords", { userId });

  if (data && data.passwords && data.passwords.length > 0) {
    tbody.innerHTML = "";
    data.passwords.forEach(pwd => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${pwd.passwordId}</td>
        <td>${pwd.password}</td>
        <td>
          <button class="copy-btn" onclick="copyToClipboard('${pwd.password}')">📋</button>
          <button class="delete-btn" onclick="deletePassword('${userId}', '${pwd.passwordId}')">🗑️</button>
        </td>`;
      tbody.appendChild(row);
    });
    table.style.display = "table";
  } else {
    table.style.display = "none";
    showToast("❌ No passwords found", "error");
  }
}

// ===============================
// ✏️ Update Password
// ===============================
async function updatePassword() {
  const userId = val('updateUserId'), passwordId = val('updatePasswordId'), newPassword = val('newPassword');
  if (!userId || !passwordId || !newPassword) return showToast("⚠️ Please fill all fields", "error");

  const data = await callApi("update-password", { userId, passwordId, newPassword });
  if (data && data.message) {
    showToast(data.message, "success");
    logActivity("Updated password", passwordId);
  }
}

// ===============================
// 🗑️ Delete Password
// ===============================
async function deletePassword(userId, passwordId) {
  if (!confirm(`Are you sure you want to delete "${passwordId}"?`)) return;
  const data = await callApi("delete-password", { userId, passwordId });

  if (data && data.message) {
    showToast(data.message, "success");
    logActivity("Deleted password", passwordId);
    listPasswords();
  }
}

// ===============================
// 📋 Copy to Clipboard
// ===============================
function copyToClipboard(text) {
  navigator.clipboard.writeText(text)
    .then(() => showToast("📋 Password copied!", "success"))
    .catch(() => showToast("❌ Failed to copy", "error"));
}

// ===============================
// ✨ Helpers
// ===============================
function val(id) {
  return document.getElementById(id).value.trim();
}

// 🪄 Toast Message
function showToast(message, type = "info") {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.style.position = "fixed";
    toast.style.top = "20px";
    toast.style.right = "20px";
    toast.style.padding = "12px 20px";
    toast.style.color = "#fff";
    toast.style.borderRadius = "6px";
    toast.style.fontSize = "14px";
    toast.style.zIndex = "9999";
    document.body.appendChild(toast);
  }

  toast.style.background = type === "success" ? "green" : type === "error" ? "#dc3545" : "#333";
  toast.textContent = message;
  toast.style.display = "block";
  toast.style.opacity = "1";

  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.style.display = "none", 500);
  }, 2500);
}
