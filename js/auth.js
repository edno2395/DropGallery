window.DropboxAuth = (() => {
  const VERIFIER_KEY="edno_dropbox_pkce_verifier";
  const TOKEN_KEY="edno_dropbox_session";
  function base64Url(bytes) {
    let binary=""; bytes.forEach(b=>binary+=String.fromCharCode(b));
    return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  }
  async function sha256(text) {
    const data=new TextEncoder().encode(text);
    return new Uint8Array(await crypto.subtle.digest("SHA-256",data));
  }
  function randomVerifier() {
    const bytes=crypto.getRandomValues(new Uint8Array(64));
    return base64Url(bytes);
  }
  async function startLogin() {
    if (!window.APP_CONFIG.DROPBOX_APP_KEY || window.APP_CONFIG.DROPBOX_APP_KEY.includes("PEGA_AQUI")) {
      throw new Error("Primero configura tu App Key en js/config.js.");
    }
    const verifier=randomVerifier();
    sessionStorage.setItem(VERIFIER_KEY,verifier);
    const challenge=base64Url(await sha256(verifier));
    const params=new URLSearchParams({
      client_id:window.APP_CONFIG.DROPBOX_APP_KEY,
      response_type:"code",
      redirect_uri:window.APP_CONFIG.REDIRECT_URI,
      code_challenge:challenge,
      code_challenge_method:"S256",
      token_access_type:"offline",
      scope:window.APP_CONFIG.SCOPES.join(" ")
    });
    window.location.assign(`${window.APP_CONFIG.AUTH_URL}?${params.toString()}`);
  }
  async function handleRedirect() {
    const url=new URL(window.location.href);
    const error=url.searchParams.get("error_description") || url.searchParams.get("error");
    const code=url.searchParams.get("code");
    if (error) {
      cleanUrl();
      throw new Error(`Dropbox no autorizó la conexión: ${error}`);
    }
    if (!code) return false;
    const verifier=sessionStorage.getItem(VERIFIER_KEY);
    if (!verifier) throw new Error("No se encontró el verificador PKCE. Vuelve a pulsar Conectar con Dropbox.");
    const body=new URLSearchParams({
      code,
      grant_type:"authorization_code",
      client_id:window.APP_CONFIG.DROPBOX_APP_KEY,
      redirect_uri:window.APP_CONFIG.REDIRECT_URI,
      code_verifier:verifier
    });
    const response=await fetch(window.APP_CONFIG.TOKEN_URL,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});
    const data=await response.json();
    if (!response.ok) throw new Error(data.error_description || data.error || "No se pudo intercambiar el código de autorización.");
    saveSession(data);
    sessionStorage.removeItem(VERIFIER_KEY);
    cleanUrl();
    return true;
  }
  function cleanUrl() {
    const url=new URL(window.location.href);
    ["code","state","error","error_description"].forEach(k=>url.searchParams.delete(k));
    history.replaceState({},document.title,url.pathname+url.search+url.hash);
  }
  function saveSession(data) {
    const session={access_token:data.access_token,refresh_token:data.refresh_token||null,expires_at:Date.now()+(Number(data.expires_in||14400)*1000),token_type:data.token_type||"bearer"};
    sessionStorage.setItem(TOKEN_KEY,JSON.stringify(session));
  }
  function getSession() {
    try { return JSON.parse(sessionStorage.getItem(TOKEN_KEY)||"null"); } catch { return null; }
  }
  async function getAccessToken() {
    const session=getSession();
    if (!session) return null;
    if (session.expires_at>Date.now()+60000) return session.access_token;
    if (!session.refresh_token) { logout(); return null; }
    const body=new URLSearchParams({grant_type:"refresh_token",refresh_token:session.refresh_token,client_id:window.APP_CONFIG.DROPBOX_APP_KEY});
    const response=await fetch(window.APP_CONFIG.TOKEN_URL,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});
    const data=await response.json();
    if (!response.ok) { logout(); throw new Error(data.error_description||"La sesión expiró. Conecta Dropbox nuevamente."); }
    saveSession({...data,refresh_token:session.refresh_token});
    return data.access_token;
  }
  function logout() { sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(VERIFIER_KEY); }
  return {startLogin,handleRedirect,getAccessToken,getSession,logout};
})();
