window.AppUtils = {
  escapeHtml(value="") {
    return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[ch]));
  },
  formatBytes(bytes) {
    if (bytes === undefined || bytes === null) return "—";
    if (bytes === 0) return "0 B";
    const units=["B","KB","MB","GB","TB"], i=Math.floor(Math.log(bytes)/Math.log(1024));
    return `${(bytes/Math.pow(1024,i)).toFixed(i===0?0:1)} ${units[i]}`;
  },
  formatDate(value) {
    if (!value) return "—";
    const date=new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("es-PE",{dateStyle:"medium",timeStyle:"short"});
  },
  isImage(file) {
    return file && file[".tag"] === "file" && /\.(jpg|jpeg|png|gif|webp|bmp|svg|tif|tiff|heic)$/i.test(file.name || "");
  },
  isVideo(file) {
    return file && file[".tag"] === "file" && /\.(mp4|m4v|mov|webm|ogv|ogg|avi|mkv|mpeg|mpg|3gp|wmv)$/i.test(file.name || "");
  },
  fileIcon(entry) {
    if (entry[".tag"] === "folder") return "bi-folder-fill";
    if (this.isImage(entry)) return "bi-file-earmark-image";
    if (this.isVideo(entry)) return "bi-file-earmark-play";
    return "bi-file-earmark";
  }
};
