// Elements
const chatsListEl = document.getElementById("chats-list");
const newChatBtn = document.getElementById("new-chat-btn");
const searchChatsEl = document.getElementById("search-chats");
const chatBox = document.getElementById("chat-box");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const clearCurrentBtn = document.getElementById("clear-current-chat");
const menuBtn = document.getElementById("menu-btn");
const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");

let statsData = {}; 
const STORAGE_KEY = "statbot_storage_v3";

let store = { chats: [], currentChatId: null };

// Generate unique ID
function uid() {
  return "chat_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Load stats data
async function loadDataJSON() {
  try {
    const res = await fetch("data.json");
    statsData = await res.json();
  } catch (e) {
    console.error("Failed to load data.json", e);
    statsData = {};
  }
}

// LocalStorage helpers
function saveStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function loadStore() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      store = JSON.parse(raw);
    } catch {
      store = { chats: [], currentChatId: null };
    }
  }
}

// Render chat list
function renderChatsList(filter = "") {
  chatsListEl.innerHTML = "";
  const chats = store.chats.slice().reverse();

  chats.forEach(chat => {
    if (filter && !chat.title.toLowerCase().includes(filter.toLowerCase())) return;

    const item = document.createElement("div");
    item.className = `flex items-center justify-between bg-gray-700 hover:bg-gray-600 rounded-md px-3 py-2 cursor-pointer transition ${chat.id === store.currentChatId ? "ring-2 ring-green-400" : ""}`;

    const left = document.createElement("div");
    left.innerHTML = `
      <div class="font-semibold text-white text-sm truncate w-40">${chat.title}</div>
      <div class="text-xs text-gray-400">${new Date(chat.timestamp).toLocaleString()}</div>
    `;

    const del = document.createElement("button");
    del.className = "text-red-400 hover:text-red-300 ml-2 text-lg";
    del.textContent = "🗑";
    del.title = "Delete this chat";

    del.addEventListener("click", (e) => {
      e.stopPropagation();
      if (confirm("Delete this chat permanently?")) {
        deleteChat(chat.id);
      }
    });

    item.appendChild(left);
    item.appendChild(del);
    item.addEventListener("click", () => {
      loadChat(chat.id);
      hideSidebar();
    });

    chatsListEl.appendChild(item);
  });

  if (chats.length === 0) {
    chatsListEl.innerHTML = `<p class="text-gray-400 text-sm text-center p-3">No chats yet — click <strong>➕</strong> to start.</p>`;
  }
}

// Render current chat
function renderCurrentChat() {
  chatBox.innerHTML = "";
  const chat = store.chats.find(c => c.id === store.currentChatId);

  if (!chat) {
    chatBox.innerHTML = `<div class="text-gray-400 text-sm">👋 Hello! Type a concept like <strong>mean</strong> or <strong>variance</strong> to start.</div>`;
    return;
  }

  chat.messages.forEach(m => {
    const el = document.createElement("div");
    el.className = `max-w-[75%] p-3 rounded-xl text-sm leading-relaxed ${m.sender === "user"
      ? "self-end bg-gradient-to-r from-green-400 to-cyan-400 text-black"
      : "self-start bg-gray-700 border border-gray-600 text-white"}`;
    el.innerHTML = m.html ? m.content : m.content;
    chatBox.appendChild(el);
  });

  chatBox.scrollTop = chatBox.scrollHeight;
}

// Chat actions
function createNewChat(title = null) {
  const id = uid();
  const chat = { id, title: title || "New Chat", timestamp: Date.now(), messages: [] };
  store.chats.push(chat);
  store.currentChatId = id;
  saveStore();
  renderChatsList();
  renderCurrentChat();
}

function deleteChat(id) {
  store.chats = store.chats.filter(c => c.id !== id);
  if (store.currentChatId === id) {
    store.currentChatId = store.chats.length ? store.chats[store.chats.length - 1].id : null;
  }
  saveStore();
  renderChatsList();
  renderCurrentChat();
}

function loadChat(id) {
  store.currentChatId = id;
  saveStore();
  renderChatsList();
  renderCurrentChat();
}

function addMessageToCurrent(sender, content, html = false) {
  const chat = store.chats.find(c => c.id === store.currentChatId);
  if (!chat) return;

  chat.messages.push({ sender, content, html });
  chat.timestamp = Date.now();

  if (sender === "user" && chat.title === "New Chat") {
    chat.title = content.slice(0, 25) + (content.length > 25 ? "..." : "");
  }

  saveStore();
  renderChatsList();

  const el = document.createElement("div");
  el.className = `max-w-[75%] p-3 rounded-xl text-sm leading-relaxed ${sender === "user"
    ? "self-end bg-gradient-to-r from-green-400 to-cyan-400 text-black"
    : "self-start bg-gray-700 border border-gray-600 text-white"}`;
  el.innerHTML = html ? content : content;
  chatBox.appendChild(el);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// Bot answers
function getStatAnswer(input) {
  const text = input.trim().toLowerCase();

  // Greeting responses
  if (["hello", "hi", "hey"].includes(text)) {
    return {
      content: "👋 Hi! I'm fine. How's your day going? If you need any definition or concept about statistics, just ask me!",
      html: false
    };
  }

  // Regular stats lookup
  for (const key in statsData) {
    const normalizedKey = key.toLowerCase();
    if (text.includes(normalizedKey)) {
      const { def, formula, example } = statsData[key];
      return {
        content: `<strong>📘 Definition:</strong> ${def}<br><strong>📐 Formula:</strong> ${formula}<br><strong>🧮 Example:</strong> ${example}`,
        html: true
      };
    }
  }

  return { content: "❓ I couldn’t find that concept. Try 'mean', 'median', or 'variance'.", html: false };
}

// Sending messages
function sendUserMessage(text) {
  if (!store.currentChatId) createNewChat();
  addMessageToCurrent("user", text, false);
  setTimeout(() => {
    const res = getStatAnswer(text);
    addMessageToCurrent("bot", res.content, res.html);
  }, 300);
}

// Clear current chat messages
function clearCurrentChat() {
  const chat = store.chats.find(c => c.id === store.currentChatId);
  if (!chat) return;
  if (confirm("Clear all messages in this chat?")) {
    chat.messages = [];
    saveStore();
    renderCurrentChat();
  }
}

// Mobile sidebar toggle
function showSidebar() {
  sidebar.classList.remove("-translate-x-full");
  overlay.classList.remove("hidden");
}

function hideSidebar() {
  sidebar.classList.add("-translate-x-full");
  overlay.classList.add("hidden");
}

// Init
async function init() {
  await loadDataJSON();
  loadStore();

  if (!store.chats.length) createNewChat();
  if (!store.currentChatId && store.chats.length) store.currentChatId = store.chats[0].id;

  renderChatsList();
  renderCurrentChat();

  // Event listeners
  newChatBtn.addEventListener("click", () => createNewChat());
  clearCurrentBtn.addEventListener("click", clearCurrentChat);

  sendBtn.addEventListener("click", (e) => {
    e.preventDefault();
    const text = userInput.value.trim();
    if (text) {
      sendUserMessage(text);
      userInput.value = "";
    }
  });

  document.getElementById("input-form").addEventListener("submit", (e) => {
    e.preventDefault();
    sendBtn.click();
  });

  searchChatsEl.addEventListener("input", (e) => renderChatsList(e.target.value));

  menuBtn.addEventListener("click", showSidebar);
  overlay.addEventListener("click", hideSidebar);
}

init();
