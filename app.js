import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cfg = window.SUPABASE_CONFIG;
const bootError = document.getElementById("boot-error");

if (
  !cfg ||
  !cfg.url ||
  !cfg.anonKey ||
  cfg.url.includes("YOUR-PROJECT-REF") ||
  cfg.anonKey.includes("YOUR-")
) {
  bootError.textContent =
    "config.js が見つからないか、Supabase の URL / anon key が未設定です。\n" +
    "config.example.js を config.js にコピーして値を埋めてね。";
  bootError.classList.remove("hidden");
  throw new Error("Supabase config missing");
}

const supabase = createClient(cfg.url, cfg.anonKey);

const authView = document.getElementById("auth-view");
const timelineView = document.getElementById("timeline-view");
const logoutBtn = document.getElementById("logout-btn");

const authForm = document.getElementById("auth-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");
const signupBtn = document.getElementById("signup-btn");
const authMessage = document.getElementById("auth-message");

const postForm = document.getElementById("post-form");
const postContent = document.getElementById("post-content");
const charCount = document.getElementById("char-count");
const postMessage = document.getElementById("post-message");
const postsContainer = document.getElementById("posts");

let currentUser = null;
let realtimeChannel = null;

function setMessage(el, text, kind = "error") {
  el.textContent = text;
  el.classList.toggle("ok", kind === "ok");
}

function show(el) { el.classList.remove("hidden"); }
function hide(el) { el.classList.add("hidden"); }

function usernameFromEmail(email) {
  return email ? email.split("@")[0] : "anon";
}

function formatTime(iso) {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "たった今";
  if (diffMin < 60) return `${diffMin}分前`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}時間前`;
  return d.toLocaleString("ja-JP", {
    year: "numeric", month: "numeric", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function renderPosts(posts) {
  if (!posts || posts.length === 0) {
    postsContainer.innerHTML =
      '<div class="empty">まだつぶやきがないよ。最初の一言をどうぞ！</div>';
    return;
  }
  postsContainer.innerHTML = "";
  for (const p of posts) {
    const article = document.createElement("article");
    article.className = "post";

    const meta = document.createElement("div");
    meta.className = "post-meta";

    const u = document.createElement("span");
    u.className = "post-username";
    u.textContent = "@" + (p.username || "anon");

    const t = document.createElement("span");
    t.className = "post-time";
    t.textContent = formatTime(p.created_at);

    meta.appendChild(u);
    meta.appendChild(t);

    const body = document.createElement("p");
    body.className = "post-content";
    body.textContent = p.content;

    article.appendChild(meta);
    article.appendChild(body);
    postsContainer.appendChild(article);
  }
}

async function loadPosts() {
  const { data, error } = await supabase
    .from("posts")
    .select("id, user_id, username, content, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    setMessage(postMessage, "投稿の取得に失敗: " + error.message);
    return;
  }
  renderPosts(data);
}

function subscribeRealtime() {
  if (realtimeChannel) return;
  realtimeChannel = supabase
    .channel("posts-realtime")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "posts" },
      () => loadPosts(),
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "posts" },
      () => loadPosts(),
    )
    .subscribe();
}

function unsubscribeRealtime() {
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
}

function showAuthView() {
  show(authView);
  hide(timelineView);
  hide(logoutBtn);
}

function showTimelineView() {
  hide(authView);
  show(timelineView);
  show(logoutBtn);
}

async function handleLogin(e) {
  e.preventDefault();
  setMessage(authMessage, "");
  loginBtn.disabled = true;
  signupBtn.disabled = true;
  const { error } = await supabase.auth.signInWithPassword({
    email: emailInput.value,
    password: passwordInput.value,
  });
  loginBtn.disabled = false;
  signupBtn.disabled = false;
  if (error) {
    setMessage(authMessage, "ログイン失敗: " + error.message);
  }
}

async function handleSignup() {
  setMessage(authMessage, "");
  if (!emailInput.value || passwordInput.value.length < 6) {
    setMessage(authMessage, "メールとパスワード(6文字以上)を入力してね。");
    return;
  }
  loginBtn.disabled = true;
  signupBtn.disabled = true;
  const { data, error } = await supabase.auth.signUp({
    email: emailInput.value,
    password: passwordInput.value,
  });
  loginBtn.disabled = false;
  signupBtn.disabled = false;
  if (error) {
    setMessage(authMessage, "登録失敗: " + error.message);
    return;
  }
  if (data.session) {
    setMessage(authMessage, "登録できたよ！", "ok");
  } else {
    setMessage(
      authMessage,
      "確認メールを送ったよ。メール内のリンクを開いてからログインしてね。",
      "ok",
    );
  }
}

async function handleLogout() {
  await supabase.auth.signOut();
}

async function handlePost(e) {
  e.preventDefault();
  setMessage(postMessage, "");
  const text = postContent.value.trim();
  if (!text || !currentUser) return;
  const { error } = await supabase.from("posts").insert({
    user_id: currentUser.id,
    username: usernameFromEmail(currentUser.email),
    content: text,
  });
  if (error) {
    setMessage(postMessage, "投稿失敗: " + error.message);
    return;
  }
  postContent.value = "";
  charCount.textContent = "0 / 280";
  loadPosts();
}

postContent.addEventListener("input", () => {
  charCount.textContent = `${postContent.value.length} / 280`;
});

authForm.addEventListener("submit", handleLogin);
signupBtn.addEventListener("click", handleSignup);
logoutBtn.addEventListener("click", handleLogout);
postForm.addEventListener("submit", handlePost);

supabase.auth.onAuthStateChange((_event, session) => {
  currentUser = session?.user ?? null;
  if (currentUser) {
    showTimelineView();
    loadPosts();
    subscribeRealtime();
  } else {
    unsubscribeRealtime();
    showAuthView();
    postsContainer.innerHTML = "";
  }
});

(async function init() {
  const { data } = await supabase.auth.getSession();
  currentUser = data.session?.user ?? null;
  if (currentUser) {
    showTimelineView();
    loadPosts();
    subscribeRealtime();
  } else {
    showAuthView();
  }
})();
