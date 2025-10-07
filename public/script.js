// ---------- Translations ----------
const translations = {
  en: { welcome:"Welcome",register:"Register",login:"Login",email:"Email",password:"Password",aiChat:"AI Chat",chats:"Chats",newChat:"➕ New Chat",send:"Send",logout:"🚪 Logout",settings:"Settings",theme:"Theme",language:"Language",voice:"Voice",volume:"Volume",placeholder:"Type your message..." },
  ar: { welcome:"أهلاً",register:"تسجيل",login:"تسجيل الدخول",email:"البريد الإلكتروني",password:"كلمة المرور",aiChat:"الدردشة الذكية",chats:"المحادثات",newChat:"➕ محادثة جديدة",send:"إرسال",logout:"🚪 خروج",settings:"الإعدادات",theme:"السمة",language:"اللغة",voice:"الصوت",volume:"مستوى الصوت",placeholder:"اكتب رسالتك..." },
  fr: { welcome:"Bienvenue",register:"S'inscrire",login:"Connexion",email:"Email",password:"Mot de passe",aiChat:"Chat IA",chats:"Discussions",newChat:"➕ Nouvelle discussion",send:"Envoyer",logout:"🚪 Déconnexion",settings:"Paramètres",theme:"Thème",language:"Langue",voice:"Voix",volume:"Volume",placeholder:"Tapez votre message..." },
  es: { welcome:"Bienvenido",register:"Registrarse",login:"Iniciar sesión",email:"Correo electrónico",password:"Contraseña",aiChat:"Chat IA",chats:"Chats",newChat:"➕ Nuevo chat",send:"Enviar",logout:"🚪 Cerrar sesión",settings:"Configuración",theme:"Tema",language:"Idioma",voice:"Voz",volume:"Volumen",placeholder:"Escribe tu mensaje..." },
  de: { welcome:"Willkommen",register:"Registrieren",login:"Anmelden",email:"E-Mail",password:"Passwort",aiChat:"KI-Chat",chats:"Chats",newChat:"➕ Neuer Chat",send:"Senden",logout:"🚪 Abmelden",settings:"Einstellungen",theme:"Thema",language:"Sprache",voice:"Stimme",volume:"Lautstärke",placeholder:"Geben Sie Ihre Nachricht ein..." }
};

let currentLang = localStorage.getItem("lang") || "en";

// ---------- Elements ----------
const authContainer=document.getElementById("auth-container");
const app=document.getElementById("app");
const registerForm=document.getElementById("register-form");
const loginForm=document.getElementById("login-form");
const themeToggle=document.getElementById("theme-toggle");
const sidebar=document.getElementById("sidebar");
const openSidebarBtn=document.getElementById("open-sidebar");
const closeSidebarBtn=document.getElementById("close-sidebar");
const sessionsList=document.getElementById("sessions-list");
const newChatBtn=document.getElementById("new-chat");
const messagesEl=document.getElementById("messages");
const chatForm=document.getElementById("chat-form");
const inputEl=document.getElementById("user-input");
const logoutBtn=document.getElementById("logout-btn");
const settingsBtn=document.getElementById("settings-btn");
const closeSettingsBtn=document.getElementById("close-settings");
const settingsPanel=document.getElementById("settings-panel");
const themeSelect=document.getElementById("theme-select");
const langSelect=document.getElementById("lang-select");
const voiceSelect=document.getElementById("voice-select");
const volumeSlider=document.getElementById("volume-slider");

let token=localStorage.getItem("token");
let sessionId=localStorage.getItem("sessionId");
let aiVoice=null;
let aiVolume=parseFloat(localStorage.getItem("aiVolume"))||1;

// ---------- UI ----------
function applyTranslations(){
  const t=translations[currentLang];
  document.querySelector("#auth-container h1").textContent=t.welcome;
  registerForm.querySelector("button").textContent=t.register;
  loginForm.querySelector("button").textContent=t.login;
  document.getElementById("reg-email").placeholder=t.email;
  document.getElementById("login-email").placeholder=t.email;
  document.getElementById("reg-password").placeholder=t.password;
  document.getElementById("login-password").placeholder=t.password;
  document.querySelector("header h1").textContent=t.aiChat;
  document.querySelector(".sidebar-header h2").textContent=t.chats;
  newChatBtn.textContent=t.newChat;
  document.getElementById("send-btn").textContent=t.send;
  logoutBtn.textContent=t.logout;
  settingsBtn.textContent="⚙️ "+t.settings;
  inputEl.placeholder=t.placeholder;
  document.querySelector(".settings-header h2").textContent=t.settings;
  document.querySelector("label[for='theme-select']").childNodes[0].textContent=t.theme+": ";
  document.querySelector("label[for='lang-select']").childNodes[0].textContent=t.language+": ";
  document.querySelector("label[for='voice-select']").childNodes[0].textContent=t.voice+": ";
  document.querySelector("label[for='volume-slider']").childNodes[0].textContent=t.volume+": ";
}
function showApp(){authContainer.classList.add("hidden");app.classList.remove("hidden");loadSessions();}
function showAuth(){app.classList.add("hidden");authContainer.classList.remove("hidden");}

// ---------- Theme ----------
themeToggle.addEventListener("click",()=>{document.body.classList.toggle("light");themeToggle.textContent=document.body.classList.contains("light")?"☀️":"🌙";});
themeSelect.addEventListener("change",()=>{if(themeSelect.value==="light")document.body.classList.add("light");else document.body.classList.remove("light");localStorage.setItem("theme",themeSelect.value);});

// ---------- Language ----------
langSelect.value=currentLang;
langSelect.addEventListener("change",()=>{currentLang=langSelect.value;localStorage.setItem("lang",currentLang);applyTranslations();});

// ---------- Auth ----------
registerForm.addEventListener("submit",async e=>{e.preventDefault();const email=document.getElementById("reg-email").value;const password=document.getElementById("reg-password").value;const res=await fetch("/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const data=await res.json();if(data.token){localStorage.setItem("token",data.token);token=data.token;showApp();}else alert("Registration failed");});
loginForm.addEventListener("submit",async e=>{e.preventDefault();const email=document.getElementById("login-email").value;const password=document.getElementById("login-password").value;const res=await fetch("/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const data=await res.json();if(data.token){localStorage.setItem("token",data.token);token=data.token;showApp();}else alert("Login failed");});
logoutBtn.addEventListener("click",()=>{localStorage.removeItem("token");localStorage.removeItem("sessionId");token=null;sessionId=null;showAuth();});

// ---------- Sidebar ----------
openSidebarBtn.addEventListener("click",()=>sidebar.classList.remove("closed"));
closeSidebarBtn.addEventListener("click",()=>sidebar.classList.add("closed"));

// ---------- Sessions ----------
async function loadSessions(){
  const res=await fetch("/sessions",{headers:{Authorization:`Bearer ${token}`}});
  const data=await res.json();
  sessionsList.innerHTML="";
  data.forEach(s=>{
    const li=document.createElement("li");
    li.textContent=s.title;
    li.dataset.id=s.id;
    if(s.id==sessionId)li.classList.add("active");
    li.addEventListener("click",()=>{
      sessionId=s.id;
      localStorage.setItem("sessionId",sessionId);
      loadMessages();
      sidebar.classList.add("closed");
    });
    sessionsList.appendChild(li);
  });
  if(!sessionId&&data.length>0){
    sessionId=data[0].id;
    localStorage.setItem("sessionId",sessionId);
    loadMessages();
  }
}
newChatBtn.addEventListener("click",async()=>{
  const t=translations[currentLang];
  const res=await fetch("/sessions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({title:t.newChat})});
  const data=await res.json();
  sessionId=data.id;
  localStorage.setItem("sessionId",sessionId);
  loadSessions();
  loadMessages();
  sidebar.classList.add("closed");
});

// ---------- Messages ----------
async function loadMessages(){
  if(!sessionId)return;
  const res=await fetch(`/sessions/${sessionId}/messages`,{headers:{Authorization:`Bearer ${token}`}});
  const data=await res.json();
  messagesEl.innerHTML="";
  data.messages.forEach(m=>showMessage(m.sender,m.content));
}
function showMessage(role,text){
  const div=document.createElement("div");
  div.className="message "+role;
  div.textContent=text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop=messagesEl.scrollHeight;
  if(role==="ai"&&aiVoice){
    const u=new SpeechSynthesisUtterance(text);
    u.voice=aiVoice;
    u.volume=aiVolume;
    speechSynthesis.speak(u);
  }
}
chatForm.addEventListener("submit",async e=>{
  e.preventDefault();
  const text=inputEl.value.trim();
  if(!text)return;
  showMessage("user",text);
  inputEl.value="";
  const res=await fetch("/chat",{
    method:"POST",
    headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},
    body:JSON.stringify({sessionId,message:text,lang:currentLang||null})
  });
  const data=await res.json();
  showMessage("ai",data.reply);
});

// ---------- Settings ----------
settingsBtn.addEventListener("click",()=>settingsPanel.classList.add("open"));
closeSettingsBtn.addEventListener("click",()=>settingsPanel.classList.remove("open"));
volumeSlider.value=aiVolume;
volumeSlider.addEventListener("input",()=>{aiVolume=parseFloat(volumeSlider.value);localStorage.setItem("aiVolume",aiVolume);});
function loadVoices(){
  const voices=speechSynthesis.getVoices();
  voiceSelect.innerHTML="";
  voices.forEach(v=>{
    const opt=document.createElement("option");
    opt.value=v.name;
    opt.textContent=`${v.name} (${v.lang})`;
    voiceSelect.appendChild(opt);
  });
  const saved=localStorage.getItem("aiVoice");
  if(saved){
    const match=voices.find(v=>v.name===saved);
    if(match){
      voiceSelect.value=saved;
      aiVoice=match;
    }
  }
}
speechSynthesis.onvoiceschanged=loadVoices;
voiceSelect.addEventListener("change",()=>{
  const selected=speechSynthesis.getVoices().find(v=>v.name===voiceSelect.value);
  aiVoice=selected;
  localStorage.setItem("aiVoice",selected.name);
});

// ---------- Init ----------
if(token)showApp();
const savedTheme=localStorage.getItem("theme");
if(savedTheme==="light"){document.body.classList.add("light");themeSelect.value="light";}
applyTranslations();
