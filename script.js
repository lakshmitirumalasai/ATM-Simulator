/* =========================================================
   ATM SIMULATOR — SCRIPT.JS
   Frontend demo logic using localStorage.
   Organized into: state / storage, utilities, UI helpers,
   auth, navigation, transactions, keypad, init.

   NOTE: This is a college frontend demo. All "security" here
   (PIN masking, localStorage) is for UI demonstration only and
   is NOT real banking security.
   ========================================================= */

/* =========================================================
   1. STATE & STORAGE KEYS
   ========================================================= */
const STORAGE_KEY = "atmSimulatorAccount";

const DEFAULT_ACCOUNT = {
  accountNumber: "1001",
  pin: "1234",
  accountHolder: "Demo User",
  accountType: "Savings Account",
  balance: 5000,
  totalDeposits: 0,
  totalWithdrawals: 0,
  transactions: [] // { id, date, time, type, amount, description, balanceAfter }
};

// In-memory copy of the current account (mirrors localStorage)
let account = null;

// Currently pending action awaiting modal confirmation
let pendingConfirmAction = null;

// Which text input the on-screen keypad is currently typing into
let activeKeypadInput = null;

/* =========================================================
   2. STORAGE FUNCTIONS
   ========================================================= */

/**
 * Restores the default demo account into localStorage.
 * Called on first run, or whenever data is missing/corrupted.
 */
function initializeAccount() {
  const existing = loadData();
  if (!existing) {
    account = { ...DEFAULT_ACCOUNT, transactions: [] };
    saveData();
  } else {
    account = existing;
  }
}

/** Persists the current account object to localStorage. */
function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
  } catch (err) {
    console.error("Unable to save ATM data to localStorage:", err);
  }
  // TODO: Replace localStorage logic with Java backend API call
  // e.g. POST /api/account/{accountNumber}/sync
}

/** Loads the account object from localStorage, or null if absent/invalid. */
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.accountNumber === "undefined") return null;
    return parsed;
  } catch (err) {
    console.error("Unable to parse stored ATM data:", err);
    return null;
  }
  // TODO: Replace localStorage logic with Java backend API call
  // e.g. GET /api/account/{accountNumber}
}

/* =========================================================
   3. FORMATTING & VALIDATION UTILITIES
   ========================================================= */

/** Formats a number as Indian Rupees, e.g. 100000 -> ₹1,00,000.00 */
function formatCurrency(amount) {
  const value = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
}

/** Masks an account number, showing only the last 4 digits. */
function maskAccountNumber(accountNumber) {
  const str = String(accountNumber);
  if (str.length <= 4) return "**** " + str;
  return "*".repeat(str.length - 4) + str.slice(-4);
}

/** Parses a rupee amount string into a valid positive number, or null if invalid. */
function parseAmount(rawValue) {
  if (rawValue === null || rawValue === undefined) return null;
  const cleaned = String(rawValue).replace(/,/g, "").trim();
  if (cleaned === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = parseFloat(cleaned);
  if (isNaN(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

/** Returns true if a string is exactly 4 numeric digits (used for PIN / account number). */
function isFourDigits(value) {
  return /^\d{4}$/.test(String(value));
}

/* =========================================================
   4. DATE & TIME
   ========================================================= */

function updateDateTime() {
  const now = new Date();

  const dateStr = now.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  const timeStr = now.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });

  const dateEl = document.getElementById("topbarDate");
  const timeEl = document.getElementById("topbarTime");
  if (dateEl) dateEl.textContent = dateStr;
  if (timeEl) timeEl.textContent = timeStr;
}

/* =========================================================
   5. NOTIFICATION (TOAST) SYSTEM
   ========================================================= */

const NOTIFICATION_LABELS = {
  SUCCESS: "Success",
  ERROR: "Error",
  WARNING: "Warning",
  INFO: "Info"
};

/**
 * Displays a toast notification.
 * @param {string} message - The message to show.
 * @param {"SUCCESS"|"ERROR"|"WARNING"|"INFO"} type
 * @param {number} duration - milliseconds before auto-dismiss
 */
function showNotification(message, type = "INFO", duration = 3500) {
  const container = document.getElementById("notificationContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type.toLowerCase()}`;

  const label = document.createElement("strong");
  label.textContent = NOTIFICATION_LABELS[type] || "Notice";

  const body = document.createElement("span");
  body.textContent = message;

  toast.appendChild(label);
  toast.appendChild(body);
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("toast-hide");
    setTimeout(() => toast.remove(), 220);
  }, duration);
}

/* =========================================================
   6. MODAL SYSTEM
   ========================================================= */

/**
 * Shows the confirmation modal.
 * @param {string} message
 * @param {Function} onConfirm - called if the user clicks Confirm
 */
function showModal(message, onConfirm) {
  const overlay = document.getElementById("modalOverlay");
  const title = document.getElementById("modalTitle");
  if (!overlay || !title) return;

  title.textContent = message;
  pendingConfirmAction = onConfirm;
  overlay.classList.remove("hidden");
}

/** Hides the confirmation modal without running the pending action. */
function hideModal() {
  const overlay = document.getElementById("modalOverlay");
  if (overlay) overlay.classList.add("hidden");
  pendingConfirmAction = null;
}

function setupModalListeners() {
  const confirmBtn = document.getElementById("modalConfirmBtn");
  const cancelBtn = document.getElementById("modalCancelBtn");

  confirmBtn.addEventListener("click", () => {
    const action = pendingConfirmAction;
    hideModal();
    if (typeof action === "function") action();
  });

  cancelBtn.addEventListener("click", () => hideModal());
}

/* =========================================================
   7. AUTHENTICATION
   ========================================================= */

function loginUser(enteredAccountNumber, enteredPin) {
  const errorEl = document.getElementById("loginError");
  errorEl.classList.add("hidden");

  if (!enteredAccountNumber || !enteredPin) {
    errorEl.textContent = "Please enter both account number and PIN.";
    errorEl.classList.remove("hidden");
    return;
  }

  if (enteredAccountNumber === account.accountNumber && enteredPin === account.pin) {
    showNotification(`Welcome back, ${account.accountHolder}!`, "SUCCESS");
    showDashboard();
  } else {
    errorEl.textContent = "Invalid account number or PIN";
    errorEl.classList.remove("hidden");
    showNotification("Invalid account number or PIN", "ERROR");
  }
}

function logoutUser() {
  // Clear sensitive input fields
  document.getElementById("accountNumberInput").value = "";
  document.getElementById("pinInput").value = "";
  document.getElementById("currentPinInput").value = "";
  document.getElementById("newPinInput").value = "";
  document.getElementById("confirmPinInput").value = "";

  document.getElementById("dashboardScreen").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");

  showSection("section-home");
  showNotification("You have been logged out successfully.", "INFO");
}

/* =========================================================
   8. NAVIGATION
   ========================================================= */

function showDashboard() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("dashboardScreen").classList.remove("hidden");
  document.getElementById("welcomeName").textContent = account.accountHolder;
  updateDashboard();
  showSection("section-home");
}

/** Switches the visible dashboard section. */
function showSection(sectionId) {
  document.querySelectorAll(".app-section").forEach((section) => {
    section.classList.toggle("active-section", section.id === sectionId);
  });

  // Refresh section-specific data whenever it becomes visible
  if (sectionId === "section-balance") checkBalance();
  if (sectionId === "section-history") displayTransactions();
  if (sectionId === "section-details") renderAccountDetails();

  // Clear any leftover form errors/values when entering a fresh form
  if (sectionId === "section-deposit") resetFormErrors("depositError");
  if (sectionId === "section-withdraw") resetFormErrors("withdrawError");
  if (sectionId === "section-transfer") resetFormErrors("transferError");
  if (sectionId === "section-changepin") resetFormErrors("changePinError");
}

function resetFormErrors(errorElId) {
  const el = document.getElementById(errorElId);
  if (el) el.classList.add("hidden");
}

function setupNavigationListeners() {
  document.querySelectorAll("[data-target]").forEach((el) => {
    el.addEventListener("click", () => showSection(el.getAttribute("data-target")));
  });
}

/* =========================================================
   9. CHECK BALANCE
   ========================================================= */

function checkBalance() {
  document.getElementById("balHolder").textContent = account.accountHolder;
  document.getElementById("balAccount").textContent = maskAccountNumber(account.accountNumber);
  document.getElementById("balType").textContent = account.accountType;
  document.getElementById("balAmount").textContent = formatCurrency(account.balance);
}

/* =========================================================
   10. ACCOUNT DETAILS
   ========================================================= */

function renderAccountDetails() {
  document.getElementById("detHolder").textContent = account.accountHolder;
  document.getElementById("detAccount").textContent = maskAccountNumber(account.accountNumber);
  document.getElementById("detType").textContent = account.accountType;
  document.getElementById("detBalance").textContent = formatCurrency(account.balance);
  document.getElementById("detStatus").textContent = "Active";
}

/* =========================================================
   11. TRANSACTIONS (core engine)
   ========================================================= */

/**
 * Records a transaction and updates running totals.
 * @param {"Deposit"|"Withdrawal"|"Transfer"} type
 * @param {number} signedAmount - positive for deposit, negative for withdrawal/transfer
 * @param {string} description
 */
function addTransaction(type, signedAmount, description) {
  const now = new Date();

  const transaction = {
    id: Date.now() + "-" + Math.floor(Math.random() * 1000),
    date: now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
    time: now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }),
    type,
    amount: signedAmount,
    description,
    balanceAfter: account.balance
  };

  account.transactions.unshift(transaction);

  if (type === "Deposit") {
    account.totalDeposits += signedAmount;
  } else {
    account.totalWithdrawals += Math.abs(signedAmount);
  }

  saveData();
}

/* ---------------- DEPOSIT ---------------- */

function depositMoney(rawAmount) {
  const errorEl = document.getElementById("depositError");
  errorEl.classList.add("hidden");

  const amount = parseAmount(rawAmount);
  if (amount === null) {
    errorEl.textContent = "Please enter a valid amount greater than 0.";
    errorEl.classList.remove("hidden");
    showNotification("Invalid deposit amount.", "ERROR");
    return;
  }

  account.balance += amount;
  addTransaction("Deposit", amount, "Cash deposit");

  updateDashboard();
  document.getElementById("depositAmount").value = "";
  document.querySelectorAll('#depositForm .chip').forEach(c => c.classList.remove('chip-active'));

  showNotification(
    `${formatCurrency(amount)} deposited successfully. Updated Balance: ${formatCurrency(account.balance)}`,
    "SUCCESS"
  );
  showSection("section-home");
}

/* ---------------- WITHDRAW ---------------- */

function withdrawMoney(rawAmount) {
  const errorEl = document.getElementById("withdrawError");
  errorEl.classList.add("hidden");

  const amount = parseAmount(rawAmount);
  if (amount === null) {
    errorEl.textContent = "Please enter a valid amount greater than 0.";
    errorEl.classList.remove("hidden");
    showNotification("Invalid withdrawal amount.", "ERROR");
    return;
  }

  if (amount > account.balance) {
    errorEl.textContent = "Insufficient balance.";
    errorEl.classList.remove("hidden");
    showNotification("Insufficient balance.", "ERROR");
    return;
  }

  account.balance -= amount;
  addTransaction("Withdrawal", -amount, "Cash withdrawal");

  updateDashboard();
  document.getElementById("withdrawAmount").value = "";
  document.querySelectorAll('#withdrawForm .chip').forEach(c => c.classList.remove('chip-active'));

  showNotification(
    `${formatCurrency(amount)} withdrawn successfully. Updated Balance: ${formatCurrency(account.balance)}`,
    "SUCCESS"
  );
  showSection("section-home");
}

/* ---------------- TRANSFER ---------------- */

function transferMoney(receiverAccount, rawAmount, description) {
  const errorEl = document.getElementById("transferError");
  errorEl.classList.add("hidden");

  const receiver = String(receiverAccount || "").trim();
  if (!receiver) {
    errorEl.textContent = "Receiver account number is required.";
    errorEl.classList.remove("hidden");
    showNotification("Receiver account number is required.", "ERROR");
    return;
  }

  if (receiver === account.accountNumber) {
    errorEl.textContent = "You cannot transfer money to your own account.";
    errorEl.classList.remove("hidden");
    showNotification("Invalid receiver account.", "ERROR");
    return;
  }

  const amount = parseAmount(rawAmount);
  if (amount === null) {
    errorEl.textContent = "Please enter a valid amount greater than 0.";
    errorEl.classList.remove("hidden");
    showNotification("Invalid transfer amount.", "ERROR");
    return;
  }

  if (amount > account.balance) {
    errorEl.textContent = "Insufficient balance.";
    errorEl.classList.remove("hidden");
    showNotification("Insufficient balance.", "ERROR");
    return;
  }

  const finalDescription = (description || "").trim() || `Transfer to ${receiver}`;

  showModal(`Are you sure you want to transfer ${formatCurrency(amount)} to account ${receiver}?`, () => {
    account.balance -= amount;
    addTransaction("Transfer", -amount, finalDescription);

    updateDashboard();
    document.getElementById("transferAccount").value = "";
    document.getElementById("transferAmount").value = "";
    document.getElementById("transferDescription").value = "";

    showNotification(
      `${formatCurrency(amount)} transferred to account ${receiver} successfully.`,
      "SUCCESS"
    );
    showSection("section-home");
  });
}

/* =========================================================
   12. TRANSACTION HISTORY DISPLAY
   ========================================================= */

function displayTransactions() {
  const tbody = document.getElementById("historyTableBody");
  const emptyMsg = document.getElementById("historyEmptyMessage");
  tbody.innerHTML = "";

  if (!account.transactions.length) {
    emptyMsg.classList.remove("hidden");
    return;
  }
  emptyMsg.classList.add("hidden");

  account.transactions.forEach((tx) => {
    const row = document.createElement("tr");

    const amountClass = tx.amount >= 0 ? "amt-positive" : "amt-negative";
    const amountText = (tx.amount >= 0 ? "+" : "-") + formatCurrency(Math.abs(tx.amount));
    const typeClass = "type-" + tx.type.toLowerCase();

    row.innerHTML = `
      <td>${tx.date}</td>
      <td>${tx.time}</td>
      <td><span class="type-badge ${typeClass}">${tx.type}</span></td>
      <td class="${amountClass}">${amountText}</td>
      <td>${escapeHtml(tx.description)}</td>
      <td>${formatCurrency(tx.balanceAfter)}</td>
    `;
    tbody.appendChild(row);
  });
}

/** Renders the latest 3-5 transactions on the dashboard home section. */
function displayRecentTransactions() {
  const list = document.getElementById("recentTransactionsList");
  list.innerHTML = "";

  const recent = account.transactions.slice(0, 5);
  if (!recent.length) {
    list.innerHTML = `<p class="empty-message">No transactions yet. Your activity will appear here.</p>`;
    return;
  }

  recent.forEach((tx) => {
    const amountClass = tx.amount >= 0 ? "positive" : "negative";
    const amountText = (tx.amount >= 0 ? "+" : "-") + formatCurrency(Math.abs(tx.amount));

    const item = document.createElement("div");
    item.className = "recent-item";
    item.innerHTML = `
      <div>
        <div class="rtype">${tx.type}</div>
        <div class="rmeta">${tx.date} &middot; ${tx.time}</div>
      </div>
      <div class="ramount ${amountClass}">${amountText}</div>
    `;
    list.appendChild(item);
  });
}

/** Basic HTML escaping for user-entered transaction descriptions. */
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = String(str);
  return div.innerHTML;
}

/* =========================================================
   13. CHANGE PIN
   ========================================================= */

function changePin(currentPin, newPin, confirmPin) {
  const errorEl = document.getElementById("changePinError");
  errorEl.classList.add("hidden");

  if (!currentPin || !newPin || !confirmPin) {
    errorEl.textContent = "Please fill in all PIN fields.";
    errorEl.classList.remove("hidden");
    return;
  }

  if (currentPin !== account.pin) {
    errorEl.textContent = "Current PIN is incorrect.";
    errorEl.classList.remove("hidden");
    showNotification("Current PIN is incorrect.", "ERROR");
    return;
  }

  if (!isFourDigits(newPin)) {
    errorEl.textContent = "New PIN must be exactly 4 digits.";
    errorEl.classList.remove("hidden");
    return;
  }

  if (newPin !== confirmPin) {
    errorEl.textContent = "New PIN and confirmation do not match.";
    errorEl.classList.remove("hidden");
    return;
  }

  account.pin = newPin;
  saveData(); // TODO: Replace localStorage logic with Java backend API call

  document.getElementById("currentPinInput").value = "";
  document.getElementById("newPinInput").value = "";
  document.getElementById("confirmPinInput").value = "";

  showNotification("PIN changed successfully.", "SUCCESS");
  showSection("section-home");
}

/* =========================================================
   14. DASHBOARD / STATISTICS UPDATES
   ========================================================= */

function updateDashboard() {
  document.getElementById("homeBalance").textContent = formatCurrency(account.balance);
  document.getElementById("homeMaskedAccount").textContent = maskAccountNumber(account.accountNumber);
  document.getElementById("homeAccountType").textContent = account.accountType;

  updateStatistics();
  displayRecentTransactions();
}

function updateStatistics() {
  document.getElementById("statBalance").textContent = formatCurrency(account.balance);
  document.getElementById("statDeposits").textContent = formatCurrency(account.totalDeposits);
  document.getElementById("statWithdrawals").textContent = formatCurrency(account.totalWithdrawals);
  document.getElementById("statTransactions").textContent = account.transactions.length;
}

/* =========================================================
   15. VIRTUAL ATM KEYPAD
   ========================================================= */

const KEYPAD_LAYOUT = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "Enter"];

function buildKeypad(containerId, targetInputId, onEnter) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = "";

  KEYPAD_LAYOUT.forEach((key) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "keypad-key";
    btn.textContent = key;

    if (key === "C") btn.classList.add("key-clear");
    if (key === "Enter") btn.classList.add("key-enter");

    btn.addEventListener("click", () => {
      const input = document.getElementById(targetInputId);
      if (!input) return;

      if (key === "C") {
        input.value = "";
      } else if (key === "Enter") {
        if (typeof onEnter === "function") onEnter();
      } else {
        input.value += key;
      }
      input.focus();
    });

    container.appendChild(btn);
  });
}

/* =========================================================
   16. QUICK AMOUNT CHIPS
   ========================================================= */

function setupQuickAmountChips() {
  document.querySelectorAll(".chip[data-amount]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const form = chip.closest("form");
      const input = form.querySelector('input[type="text"]');
      input.value = chip.getAttribute("data-amount");

      form.querySelectorAll(".chip").forEach((c) => c.classList.remove("chip-active"));
      chip.classList.add("chip-active");
    });
  });
}

/* =========================================================
   17. EVENT WIRING
   ========================================================= */

function setupLoginListeners() {
  const loginForm = document.getElementById("loginForm");
  const clearBtn = document.getElementById("clearLoginBtn");
  const toggleBtn = document.getElementById("togglePinBtn");
  const pinInput = document.getElementById("pinInput");

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const accNum = document.getElementById("accountNumberInput").value.trim();
    const pin = pinInput.value.trim();
    loginUser(accNum, pin);
  });

  clearBtn.addEventListener("click", () => {
    document.getElementById("accountNumberInput").value = "";
    pinInput.value = "";
    document.getElementById("loginError").classList.add("hidden");
  });

  toggleBtn.addEventListener("click", () => {
    const isHidden = pinInput.type === "password";
    pinInput.type = isHidden ? "text" : "password";
    toggleBtn.textContent = isHidden ? "Hide" : "Show";
    toggleBtn.setAttribute("aria-label", isHidden ? "Hide PIN" : "Show PIN");
  });
}

function setupLogoutListeners() {
  const doLogout = () => {
    showModal("Are you sure you want to logout?", () => logoutUser());
  };
  document.getElementById("logoutBtn").addEventListener("click", doLogout);
  document.getElementById("logoutCard").addEventListener("click", doLogout);
}

function setupTransactionFormListeners() {
  document.getElementById("depositForm").addEventListener("submit", (e) => {
    e.preventDefault();
    depositMoney(document.getElementById("depositAmount").value);
  });

  document.getElementById("withdrawForm").addEventListener("submit", (e) => {
    e.preventDefault();
    withdrawMoney(document.getElementById("withdrawAmount").value);
  });

  document.getElementById("transferForm").addEventListener("submit", (e) => {
    e.preventDefault();
    transferMoney(
      document.getElementById("transferAccount").value,
      document.getElementById("transferAmount").value,
      document.getElementById("transferDescription").value
    );
  });

  document.getElementById("changePinForm").addEventListener("submit", (e) => {
    e.preventDefault();
    changePin(
      document.getElementById("currentPinInput").value,
      document.getElementById("newPinInput").value,
      document.getElementById("confirmPinInput").value
    );
  });
}

/* =========================================================
   18. INITIALIZATION
   ========================================================= */

function init() {
  initializeAccount();

  setupLoginListeners();
  setupLogoutListeners();
  setupNavigationListeners();
  setupModalListeners();
  setupTransactionFormListeners();
  setupQuickAmountChips();

  buildKeypad("loginKeypad", "pinInput", () => {
    document.getElementById("loginForm").requestSubmit();
  });

  updateDateTime();
  setInterval(updateDateTime, 1000 * 30);
}

document.addEventListener("DOMContentLoaded", init);