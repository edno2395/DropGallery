/* ConfiguraciĆ³n pĆŗblica de la aplicacion. La App Key no es un secreto. */
window.APP_CONFIG = {
  DROPBOX_APP_KEY: "ix6yshahsw9u4hz",
  REDIRECT_URI: "https://edno2395.github.io/DropGallery/",
  SCOPES: [
    "account_info.read",
    "files.metadata.read",
    "files.metadata.write",
    "files.content.read",
    "files.content.write",
    "files.permanent_delete"
  ],
  API_BASE: "https://api.dropboxapi.com/2",
  CONTENT_BASE: "https://content.dropboxapi.com/2",
  AUTH_URL: "https://www.dropbox.com/oauth2/authorize",
  TOKEN_URL: "https://api.dropboxapi.com/oauth2/token"
};