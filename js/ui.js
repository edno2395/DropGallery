window.AppUI = (() => {
  function showApp() { $("#loginView").addClass("d-none"); $("#appView").removeClass("d-none"); }
  function showLogin(message="") {
    $("#appView").addClass("d-none"); $("#loginView").removeClass("d-none");
    if(message) $("#loginError").removeClass("d-none").text(message);
  }
  function setUser(account) {
    const name=account.name?.display_name || account.name?.given_name || "Cuenta Dropbox";
    $("#userName").text(name); $("#userEmail").text(account.email||"");
    $("#userAvatar").text((name[0]||"E").toUpperCase()); $("#settingsAccount").text(account.email||name);
  }
  function renderStorageUsage(data) {
    const used = Number(data?.used || 0);
    const allocation = data?.allocation || {};
    const allocated = Number(allocation.allocated || 0);
    const percent = allocated > 0 ? Math.min(100, (used / allocated) * 100) : 0;
    $("#storageUsedText").text(AppUtils.formatBytes(used));
    $("#storagePercentText").text(allocated > 0 ? `${percent.toFixed(1)}%` : "—");
    $("#storageAllocatedText").text(allocated > 0
      ? `de ${AppUtils.formatBytes(allocated)} disponibles`
      : "Dropbox no informó una cuota total para esta cuenta.");
    $("#storageProgressBar").css("width", `${percent}%`).attr("aria-valuenow", percent.toFixed(1));
    $("#storageProgressBar").toggleClass("bg-warning", percent >= 80 && percent < 95).toggleClass("bg-danger", percent >= 95);
  }

  function navigate(section) {
    $(".app-section").addClass("d-none");
    $(`#section-${section}`).removeClass("d-none");
    $(".app-nav .nav-link").removeClass("active");
    $(`.app-nav [data-section="${section}"]`).addClass("active");
    const titles={dashboard:"Dashboard",explorer:"Explorador",images:"Multimedia",settings:"Configuración"};
    $("#topbarTitle").text(titles[section]||"Galeria Manager");
    closeSidebar();
  }
  function renderRecent(entries) {
    const sorted=[...entries].sort((a,b)=>(b.server_modified||"").localeCompare(a.server_modified||"")).slice(0,7);
    if(!sorted.length){$("#recentContent").html('<div class="empty-state"><i class="bi bi-folder2-open"></i><p>Tu Dropbox no contiene elementos en la carpeta principal.</p></div>');return;}
    $("#recentContent").html(sorted.map(e=>`<div class="recent-item"><div class="file-icon"><i class="bi ${AppUtils.fileIcon(e)}"></i></div><div class="min-w-0"><div class="fw-semibold text-truncate">${AppUtils.escapeHtml(e.name)}</div><small class="text-secondary">${e[".tag"]==="folder"?"Carpeta":"Archivo"}</small></div><div class="meta">${AppUtils.formatDate(e.server_modified)}</div></div>`).join(""));
  }
  function renderBreadcrumb(path) {
    const host=$("#folderBreadcrumb");
    host.empty().append('<button class="btn btn-sm btn-light breadcrumb-home" data-path=""><i class="bi bi-house-door me-1"></i>Dropbox</button>');
    if(!path) return;
    const parts=path.split("/").filter(Boolean); let accumulated="";
    parts.forEach((part,index)=>{
      accumulated+=`/${part}`;
      host.append('<i class="bi bi-chevron-right breadcrumb-separator"></i>');
      const isLast=index===parts.length-1;
      if(isLast) host.append(`<span class="breadcrumb-current">${AppUtils.escapeHtml(part)}</span>`);
      else host.append(`<button class="btn btn-sm btn-link breadcrumb-link" data-path="${AppUtils.escapeHtml(accumulated)}">${AppUtils.escapeHtml(part)}</button>`);
    });
  }
  const explorerEntryMap = new Map();

  const explorerThumbnailCache = new Map();
  let explorerObjectUrls = [];
  const mediaEntryMap = new Map();
  let selectedGroupEntries = [];
  let selectedGroupIndex = 0;
  let selectedGroupObjectUrl = null;
  let selectedGroupZoom = 1;
  let selectedGroupPanX = 0;
  let selectedGroupPanY = 0;
  let selectedGroupPointers = new Map();
  let selectedGroupDrag = null;
  let selectedGroupPinch = null;

  async function extractVideoThumbnail(path, entry) {
    // Extraer fotograma desde un Blob local evita restricciones CORS del enlace temporal.
    // Para no descargar accidentalmente videos muy grandes, se limita esta alternativa a 100 MB.
    if (Number(entry?.size || 0) > 100 * 1024 * 1024) return null;
    let sourceUrl = null;
    try {
      sourceUrl = await DropboxAPI.downloadPreview(path);
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.src = sourceUrl;
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Tiempo de espera al leer el video")), 12000);
        video.addEventListener("loadeddata", () => { clearTimeout(timer); resolve(); }, {once:true});
        video.addEventListener("error", () => { clearTimeout(timer); reject(new Error("Formato de video no compatible para miniatura")); }, {once:true});
        video.load();
      });
      if (video.duration > 1) {
        await new Promise(resolve => {
          const timer = setTimeout(resolve, 2500);
          video.addEventListener("seeked", () => { clearTimeout(timer); resolve(); }, {once:true});
          try { video.currentTime = Math.min(1, video.duration * .08); } catch (_) { clearTimeout(timer); resolve(); }
        });
      }
      if (!video.videoWidth || !video.videoHeight) return null;
      const canvas = document.createElement("canvas");
      const width = Math.min(video.videoWidth, 640);
      canvas.width = width;
      canvas.height = Math.max(1, Math.round(video.videoHeight * width / video.videoWidth));
      canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .8));
      return blob ? URL.createObjectURL(blob) : null;
    } catch (error) {
      console.debug("No se pudo extraer fotograma del video:", path, error);
      return null;
    } finally {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    }
  }

  async function getEntryThumbnail(path, kind="image", entry=null, useCache=true) {
    const cacheKey = `${kind}:${path}`;
    if (useCache && explorerThumbnailCache.has(cacheKey)) return explorerThumbnailCache.get(cacheKey);
    let url = null;
    try { url = await DropboxAPI.getThumbnail(path); } catch (_) {}
    if (!url && kind === "image") {
      try { url = await DropboxAPI.downloadPreview(path); } catch (_) {}
    }
    if (!url && kind === "video") {
      url = await extractVideoThumbnail(path, entry);
    }
    if (url && useCache) explorerThumbnailCache.set(cacheKey, url);
    return url;
  }

  function syncSelection(paths=[]) {
    const selected = new Set(paths);
    $(".media-select").each(function(){ $(this).prop("checked", selected.has($(this).attr("data-path"))); });
    $(".explorer-file-select").each(function(){ $(this).prop("checked", selected.has($(this).attr("data-path"))); });
    const currentPath = currentPreviewEntry?.path_display || currentPreviewEntry?.path_lower;
    $("#imageViewerSelectCurrent").prop("checked", !!currentPath && selected.has(currentPath));
    $("#explorerSelectedCount").text(selected.size);
    $("#explorerCopySelectedBtn,#explorerMoveSelectedBtn,#explorerDeleteSelectedBtn").prop("disabled", selected.size===0);
    const visible = $(".explorer-file-select:visible");
    const checked = visible.filter(":checked").length;
    $("#explorerSelectAllFiles").prop("checked", visible.length>0 && checked===visible.length);
    const selectAll = document.getElementById("explorerSelectAllFiles");
    if(selectAll) selectAll.indeterminate = checked>0 && checked<visible.length;
  }

  async function loadExplorerThumbnails() {
    const pending = $(".explorer-thumb:not([data-thumb-loaded='1']):not([data-thumb-loading='1'])").toArray();
    if (!pending.length) return;
    pending.forEach(button => $(button).attr("data-thumb-loading","1"));
    const concurrency = 4;
    for (let i = 0; i < pending.length; i += concurrency) {
      await Promise.all(pending.slice(i, i + concurrency).map(async button => {
        const $button = $(button);
        const path = $button.attr("data-path");
        const kind = $button.attr("data-kind");
        const entry = explorerEntryMap.get(path);
        try {
          const url = await getEntryThumbnail(path, kind, entry);
          if (!button.isConnected) return;
          if (url) {
            if (!explorerObjectUrls.includes(url)) explorerObjectUrls.push(url);
            const img = $("<img>").attr({src:url,alt:$button.attr("data-name") || "Vista previa",loading:"lazy"});
            img.on("error", () => {
              $button.empty().append(`<span class="explorer-thumb-fallback"><i class="bi ${kind === "video" ? "bi-play-btn" : "bi-image"}"></i></span>`);
            });
            $button.empty().append(img).addClass("has-thumbnail");
          } else {
            $button.empty().append(`<span class="explorer-thumb-fallback"><i class="bi ${kind === "video" ? "bi-play-btn" : "bi-image"}"></i></span>`);
          }
        } catch (error) {
          $button.empty().append(`<span class="explorer-thumb-fallback"><i class="bi ${kind === "video" ? "bi-play-btn" : "bi-image"}"></i></span>`);
          console.debug("Miniatura no disponible en el explorador:", path, error);
        } finally {
          $button.attr({"data-thumb-loaded":"1"}).removeAttr("data-thumb-loading");
        }
      }));
    }
  }

  function renderExplorer(entries,path="") {
    explorerObjectUrls.forEach(url => URL.revokeObjectURL(url));
    explorerObjectUrls = [];
    explorerThumbnailCache.clear();
    $("#folderCount").text(entries.filter(e=>e[".tag"]==="folder").length);
    $("#fileCount").text(entries.filter(e=>e[".tag"]==="file").length);
    $("#explorerSummary").text(`${entries.length} elementos`);
    renderBreadcrumb(path);
    explorerEntryMap.clear();

    if ($.fn.DataTable.isDataTable("#filesTable")) {
      $("#filesTable").DataTable().clear().destroy();
    }
    $("#filesTableBody").empty();

    const rows=entries.map(e=>{
      const fullPath=e.path_display||e.path_lower||"";
      const folder=e[".tag"]==="folder";
      // Dropbox normalmente incluye el nombre; usamos el último segmento de la ruta como respaldo.
      const displayName = e.name || fullPath.split("/").filter(Boolean).pop() || (folder ? "Carpeta" : "Archivo");
      const image=!folder && AppUtils.isImage(e);
      const video=!folder && AppUtils.isVideo(e);
      if (!folder) explorerEntryMap.set(fullPath,e);

      const actions=folder
        ? `<div class="folder-actions">
            <button class="btn btn-sm btn-light" title="Renombrar carpeta" data-action="rename" data-item-type="folder" data-path="${AppUtils.escapeHtml(fullPath)}" data-name="${AppUtils.escapeHtml(displayName)}"><i class="bi bi-pencil"></i></button>
            <button class="btn btn-sm btn-light" title="Mover carpeta" data-action="move" data-item-type="folder" data-path="${AppUtils.escapeHtml(fullPath)}" data-name="${AppUtils.escapeHtml(displayName)}"><i class="bi bi-folder-symlink"></i></button>
            <button class="btn btn-sm btn-outline-danger" title="Eliminar carpeta" data-action="delete" data-item-type="folder" data-path="${AppUtils.escapeHtml(fullPath)}" data-name="${AppUtils.escapeHtml(displayName)}"><i class="bi bi-trash3"></i></button>
          </div>`
        : `<div class="folder-actions explorer-file-actions">
            <button class="btn btn-sm btn-light" title="Renombrar archivo" data-action="rename" data-item-type="file" data-path="${AppUtils.escapeHtml(fullPath)}" data-name="${AppUtils.escapeHtml(displayName)}"><i class="bi bi-pencil"></i></button>
            <button class="btn btn-sm btn-light" title="Mover archivo" data-action="move" data-item-type="file" data-path="${AppUtils.escapeHtml(fullPath)}" data-name="${AppUtils.escapeHtml(displayName)}"><i class="bi bi-folder-symlink"></i></button>
            <button class="btn btn-sm btn-light" title="Descargar archivo" data-action="download" data-item-type="file" data-path="${AppUtils.escapeHtml(fullPath)}"><i class="bi bi-download"></i></button>
            <button class="btn btn-sm btn-outline-danger" title="Eliminar archivo" data-action="delete" data-item-type="file" data-path="${AppUtils.escapeHtml(fullPath)}" data-name="${AppUtils.escapeHtml(displayName)}"><i class="bi bi-trash3"></i></button>
          </div>`;

      let nameCell;
      if (folder) {
        nameCell = `<button class="folder-open-btn" data-open-path="${AppUtils.escapeHtml(fullPath)}"><i class="bi bi-folder-fill text-warning fs-5"></i><span>${AppUtils.escapeHtml(displayName)}</span><i class="bi bi-chevron-right folder-chevron"></i></button>`;
      } else if (image || video) {
        const kind = image ? "image" : "video";
        const fallbackIcon = image ? "bi-image" : "bi-play-btn";
        nameCell = `<div class="explorer-name-with-thumb">
          <button type="button" class="explorer-thumb explorer-preview-btn" data-path="${AppUtils.escapeHtml(fullPath)}" data-kind="${kind}" data-name="${AppUtils.escapeHtml(displayName)}" title="Abrir ${image?"imagen":"video"}">
            <span class="explorer-thumb-fallback"><i class="bi ${fallbackIcon}"></i></span>
          </button>
          <span class="explorer-file-name" title="${AppUtils.escapeHtml(displayName)}">${AppUtils.escapeHtml(displayName)}</span>
        </div>`;
      } else {
        nameCell = `<div class="file-name-cell"><i class="bi ${AppUtils.fileIcon(e)} fs-5 text-primary"></i><span>${AppUtils.escapeHtml(displayName)}</span></div>`;
      }

      const selectCell = folder ? "" : `<input class="form-check-input explorer-file-select" type="checkbox" data-path="${AppUtils.escapeHtml(fullPath)}" aria-label="Seleccionar ${AppUtils.escapeHtml(displayName)}">`;
      return [
        selectCell,
        nameCell,
        `<span class="type-pill">${folder?"Carpeta":(image?"Imagen":(video?"Video":"Archivo"))}</span>`,
        AppUtils.formatDate(e.server_modified),
        folder?"—":AppUtils.formatBytes(e.size),
        actions
      ];
    });

    $("#explorerEmpty").toggleClass("d-none",entries.length>0);
    $("#filesTable").DataTable({
      data: rows,
      columns: [
        { title:"Sel.", data:0, defaultContent:"", orderable:false, searchable:false, width:"48px" },
        { title:"Nombre", data:1, defaultContent:"", width:"320px" },
        { title:"Tipo", data:2, defaultContent:"", width:"110px" },
        { title:"Modificado", data:3, defaultContent:"", width:"180px" },
        { title:"Tamaño", data:4, defaultContent:"", width:"110px" },
        { title:"Acciones", data:5, defaultContent:"", orderable:false, searchable:false, width:"180px" }
      ],
      paging:false,
      lengthChange:false,
      info:false,
      searching:true,
      // El scroll se controla en el contenedor CSS para evitar que DataTables
      // clone la cabecera y calcule anchos distintos para encabezados y filas.
      scrollY:false,
      scrollX:false,
      scrollCollapse:false,
      order:[],
      autoWidth:true,
      deferRender:true,
      drawCallback: function() { loadExplorerThumbnails(); syncSelection(window.__ednoSelectedMediaPaths || []); },
      language:{
        search:"Buscar:",
        zeroRecords:"No se encontraron resultados",
        emptyTable:"No hay elementos para mostrar"
      },
      columnDefs:[{targets:[0,5],orderable:false,searchable:false}]
    });
    loadExplorerThumbnails();
  }

  async function openExplorerPreview(path) {
    const entry = explorerEntryMap.get(path);
    if (!entry) return;
    try {
      if (AppUtils.isImage(entry)) {
        const url = await DropboxAPI.downloadPreview(path);
        imageObjectUrls.push(url);
        openPreview(entry,url);
      } else if (AppUtils.isVideo(entry)) {
        const link = await DropboxAPI.getTemporaryLink(path);
        $("#videoModalTitle").text(entry.name || "Reproductor de video");
        const player = document.getElementById("videoPlayer");
        player.pause(); player.removeAttribute("src"); player.load();
        player.src = link; player.load();
        bootstrap.Modal.getOrCreateInstance(document.getElementById("videoModal")).show();
        const playAttempt = player.play();
        if (playAttempt && typeof playAttempt.catch === "function") playAttempt.catch(()=>{});
      }
    } catch (error) {
      Swal.fire({icon:"error",title:"No se pudo abrir el archivo",text:error.message});
    }
  }
  let imageObjectUrls = [];
  let currentPreviewEntry = null;
  let currentPreviewIndex = 0;
  let previewNavigationBusy = false;
  let imageZoom = 1;
  let imagePanX = 0, imagePanY = 0;
  let imagePointers = new Map();
  let imagePanStart = null;
  let imagePinchStart = null;
  let mediaViewMode = "grid";
  let mediaFavorites = new Set();
  try { mediaFavorites = new Set(JSON.parse(localStorage.getItem("edno_media_favorites") || "[]")); } catch (_) { mediaFavorites = new Set(); }

  function extOf(name="") { return String(name).split(".").pop().toUpperCase(); }
  function isMediaFavorite(path) { return mediaFavorites.has(path); }
  function toggleMediaFavorite(path, button) {
    if (mediaFavorites.has(path)) mediaFavorites.delete(path); else mediaFavorites.add(path);
    localStorage.setItem("edno_media_favorites", JSON.stringify([...mediaFavorites]));
    if (button) {
      const active = mediaFavorites.has(path);
      button.toggleClass("is-favorite", active).attr("aria-pressed", String(active)).attr("title", active ? "Quitar de favoritos" : "Agregar a favoritos");
      button.find("i").toggleClass("bi-star-fill", active).toggleClass("bi-star", !active);
    }
    applyMediaFilters();
  }
  function applyMediaFilters() {
    const query = String($("#mediaSearchInput").val() || "").trim().toLocaleLowerCase("es");
    const favoritesOnly = $("#mediaFavoritesOnly").prop("checked");
    const activeTab = $("[data-media-tab].active").attr("data-media-tab") || "images";
    const grid = activeTab === "videos" ? $("#videoGrid") : $("#imageGrid");
    const cards = grid.children(".media-item-col").get();
    let visible = 0;
    cards.forEach(card => {
      const $card = $(card);
      const path = String($card.attr("data-path") || "");
      const name = String($card.attr("data-name") || "");
      const matchQuery = !query || `${name} ${path}`.toLocaleLowerCase("es").includes(query);
      const matchFavorite = !favoritesOnly || isMediaFavorite(path);
      const show = matchQuery && matchFavorite;
      $card.toggle(show);
      if (show) visible++;
    });
    const sort = $("#mediaSortSelect").val() || "recent";
    const sorters = {
      "recent": (a,b) => Number(b.dataset.date || 0) - Number(a.dataset.date || 0),
      "oldest": (a,b) => Number(a.dataset.date || 0) - Number(b.dataset.date || 0),
      "name-asc": (a,b) => (a.dataset.name || "").localeCompare(b.dataset.name || "", "es", {sensitivity:"base"}),
      "name-desc": (a,b) => (b.dataset.name || "").localeCompare(a.dataset.name || "", "es", {sensitivity:"base"}),
      "size-desc": (a,b) => Number(b.dataset.size || 0) - Number(a.dataset.size || 0),
      "size-asc": (a,b) => Number(a.dataset.size || 0) - Number(b.dataset.size || 0)
    };
    cards.sort(sorters[sort] || sorters.recent).forEach(card => grid.append(card));
    const total = cards.length;
    $("#mediaFilterSummary").text(`Mostrando ${visible} de ${total} ${activeTab === "videos" ? "videos" : "fotografías"}${favoritesOnly ? " · Favoritos" : ""}${query ? " · Búsqueda aplicada" : ""}`);
    const emptyId = activeTab === "videos" ? "#videosEmpty" : "#imagesEmpty";
    $(emptyId).toggleClass("d-none", visible > 0 || total > 0);
    $("#mediaNoResults").toggleClass("d-none", !(total > 0 && visible === 0));
  }
  function setMediaView(mode) {
    mediaViewMode = mode === "list" ? "list" : "grid";
    $("#imageGrid,#videoGrid").toggleClass("media-list-view", mediaViewMode === "list");
    $("#mediaGridViewBtn").toggleClass("active", mediaViewMode === "grid").attr("aria-pressed", String(mediaViewMode === "grid"));
    $("#mediaListViewBtn").toggleClass("active", mediaViewMode === "list").attr("aria-pressed", String(mediaViewMode === "list"));
  }

  async function renderImages(entries) {
    imageObjectUrls.forEach(url => URL.revokeObjectURL(url));
    imageObjectUrls = [];
    explorerThumbnailCache.clear();
    mediaEntryMap.clear();
    entries.filter(entry => AppUtils.isImage(entry) || AppUtils.isVideo(entry)).forEach(entry => {
      const path = entry.path_display || entry.path_lower || "";
      if (path) mediaEntryMap.set(path, entry);
    });

    const images = entries.filter(AppUtils.isImage)
      .sort((a,b) => (a.path_display || a.name).localeCompare(b.path_display || b.name, "es"));
    const videos = entries.filter(AppUtils.isVideo)
      .sort((a,b) => (a.path_display || a.name).localeCompare(b.path_display || b.name, "es"));

    $("#imagesCount").text(images.length);
    $("#videosCount").text(videos.length);
    $("#mediaCount").text(`${images.length} fotografías · ${videos.length} videos`);
    $("#imagesEmpty").toggleClass("d-none", images.length > 0);
    $("#videosEmpty").toggleClass("d-none", videos.length > 0);
    $("#imageGrid").empty();
    $("#videoGrid").empty();

    if (images.length) {
      const grid = $("#imageGrid");
      const cards = images.map(entry => {
        const path = entry.path_display || entry.path_lower || "";
        const name = AppUtils.escapeHtml(entry.name || "Imagen");
        const folder = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "/";
        const col = $('<div class="col-6 col-md-4 col-xl-3 media-item-col"></div>');
        col.attr({"data-kind":"image","data-path":path,"data-name":entry.name||"","data-date":entry.server_modified?new Date(entry.server_modified).getTime():0,"data-size":entry.size||0});
        col.data("entry", entry);
        const favoriteClass = isMediaFavorite(path) ? "is-favorite" : "";
        const favoriteIcon = isMediaFavorite(path) ? "bi-star-fill" : "bi-star";
        const tile = $(`
          <article class="image-tile">
            <div class="image-card-select"><input class="form-check-input media-select" type="checkbox" data-path="${AppUtils.escapeHtml(path)}" aria-label="Seleccionar ${name}" ${window.__ednoSelectedMediaPaths?.includes(path)?"checked":""}></div>
            <button class="media-favorite-btn ${favoriteClass}" type="button" data-favorite-path="${AppUtils.escapeHtml(path)}" aria-pressed="${isMediaFavorite(path)}" title="${isMediaFavorite(path)?"Quitar de favoritos":"Agregar a favoritos"}"><i class="bi ${favoriteIcon}"></i></button>
            <button class="preview-btn image-loading" type="button" aria-label="Ver ${name}">
              <span class="image-placeholder"><i class="bi bi-arrow-repeat"></i><small>Cargando imagen...</small></span>
            </button>
            <div class="image-caption">
              <div class="fw-semibold text-truncate" title="${name}">${name}</div>
              <small class="text-secondary d-block text-truncate" title="${AppUtils.escapeHtml(folder)}"><i class="bi bi-folder2 me-1"></i>${AppUtils.escapeHtml(folder || "/")}</small>
              <small class="text-secondary d-block">${AppUtils.formatBytes(entry.size)}${entry.server_modified?` · ${AppUtils.formatDate(entry.server_modified)}`:""}</small>
              <div class="image-card-actions mt-2"><button type="button" class="btn btn-sm btn-outline-primary crop-image-btn" data-path="${AppUtils.escapeHtml(path)}" data-name="${name}"><i class="bi bi-crop me-1"></i>Recortar</button><button type="button" class="btn btn-sm btn-outline-danger delete-image-btn" data-path="${AppUtils.escapeHtml(path)}" data-name="${name}" title="Eliminar fotografía"><i class="bi bi-trash3"></i></button></div>
            </div>
          </article>`);
        tile.find(".preview-btn").on("click", async () => {
          const button = tile.find(".preview-btn");
          button.prop("disabled", true);
          try {
            const fullUrl = await DropboxAPI.downloadPreview(path);
            imageObjectUrls.push(fullUrl);
            openPreview(entry, fullUrl);
          } catch (error) {
            Swal.fire({icon:"error",title:"No se pudo abrir la imagen",text:error.message});
          } finally { button.prop("disabled", false); }
        });
        col.append(tile); grid.append(col);
        return {entry,tile,path};
      });

      const concurrency = 6;
      for (let i=0; i<cards.length; i+=concurrency) {
        await Promise.all(cards.slice(i,i+concurrency).map(async ({entry,tile,path}) => {
          const button=tile.find(".preview-btn");
          try {
            const url=await getEntryThumbnail(path,"image",entry,false);
            if (url) {
              imageObjectUrls.push(url);
              const img=$("<img>").attr({src:url,alt:entry.name||"Imagen",loading:"lazy"});
              img.on("error",()=>button.html('<span class="image-placeholder"><i class="bi bi-image"></i><small>Vista previa no disponible</small></span>'));
              button.removeClass("image-loading").empty().append(img);
            } else {
              button.removeClass("image-loading").html('<span class="image-placeholder"><i class="bi bi-file-earmark-image"></i><small>No se pudo generar miniatura</small></span>');
            }
          } catch(error) {
            console.warn("Error cargando miniatura:",path,error);
            button.removeClass("image-loading").html('<span class="image-placeholder"><i class="bi bi-exclamation-circle"></i><small>Error al cargar</small></span>');
          }
        }));
      }
    }

    // Los videos se muestran en tarjetas independientes y se reproducen bajo demanda.
    const videoGrid=$("#videoGrid");
    videos.forEach(entry => {
      const path=entry.path_display || entry.path_lower || "";
      const folder=path.includes("/")?path.slice(0,path.lastIndexOf("/")):"/";
      const name=AppUtils.escapeHtml(entry.name||"Video");
      const ext=(entry.name||"").split(".").pop().toUpperCase();
      const col=$('<div class="col-12 col-sm-6 col-xl-4 media-item-col"></div>');
      col.attr({"data-kind":"video","data-path":path,"data-name":entry.name||"","data-date":entry.server_modified?new Date(entry.server_modified).getTime():0,"data-size":entry.size||0});
      col.data("entry",entry);
      const favoriteClass=isMediaFavorite(path)?"is-favorite":"";
      const favoriteIcon=isMediaFavorite(path)?"bi-star-fill":"bi-star";
      const tile=$(`
        <article class="image-tile video-tile">
          <div class="image-card-select"><input class="form-check-input media-select" type="checkbox" data-path="${AppUtils.escapeHtml(path)}" aria-label="Seleccionar ${name}" ${window.__ednoSelectedMediaPaths?.includes(path)?"checked":""}></div>
          <button class="media-favorite-btn ${favoriteClass}" type="button" data-favorite-path="${AppUtils.escapeHtml(path)}" aria-pressed="${isMediaFavorite(path)}" title="${isMediaFavorite(path)?"Quitar de favoritos":"Agregar a favoritos"}"><i class="bi ${favoriteIcon}"></i></button>
          <button class="video-preview-btn" type="button" aria-label="Reproducir ${name}">
            <span class="video-cover video-thumb-loading"><i class="bi bi-arrow-repeat"></i><b>${AppUtils.escapeHtml(ext)}</b><small>Generando miniatura...</small></span>
          </button>
          <div class="image-caption">
            <div class="fw-semibold text-truncate" title="${name}">${name}</div>
            <small class="text-secondary d-block text-truncate" title="${AppUtils.escapeHtml(folder)}"><i class="bi bi-folder2 me-1"></i>${AppUtils.escapeHtml(folder||"/")}</small>
            <small class="text-secondary">${AppUtils.formatBytes(entry.size)}${entry.server_modified?` · ${AppUtils.formatDate(entry.server_modified)}`:""}</small>
          </div>
        </article>`);
      tile.find(".video-preview-btn").on("click",async()=>{
        const button=tile.find(".video-preview-btn");
        button.prop("disabled",true).addClass("loading");
        try {
          const link=await DropboxAPI.getTemporaryLink(path);
          $("#videoModalTitle").text(entry.name||"Reproductor de video");
          const player=document.getElementById("videoPlayer");
          player.pause(); player.removeAttribute("src"); player.load();
          player.src=link; player.load();
          bootstrap.Modal.getOrCreateInstance(document.getElementById("videoModal")).show();
          const playAttempt=player.play();
          if(playAttempt && typeof playAttempt.catch==="function") playAttempt.catch(()=>{});
        } catch(error) {
          Swal.fire({icon:"error",title:"No se pudo reproducir el video",text:error.message});
        } finally { button.prop("disabled",false).removeClass("loading"); }
      });
      col.append(tile); videoGrid.append(col);
    });
    // Cargar miniaturas de video por lotes para no saturar la API ni el navegador.
    const videoCards = videoGrid.children(".media-item-col").toArray();
    // La carga de miniaturas se ejecuta en segundo plano: la galería y sus controles
    // quedan disponibles de inmediato aunque existan muchos videos.
    (async()=>{
    for(let i=0;i<videoCards.length;i+=6){
      await Promise.all(videoCards.slice(i,i+6).map(async card=>{
        const $card=$(card), path=$card.attr("data-path"), button=$card.find(".video-preview-btn"), entry=$card.data("entry");
        try{
          const thumb=await getEntryThumbnail(path,"video",entry,false);
          if(thumb){
            imageObjectUrls.push(thumb);
            const img=$("<img>").attr({src:thumb,alt:entry?.name||"Miniatura de video",loading:"lazy"});
            img.on("error",()=>button.find(".video-cover").removeClass("video-thumb-loading").html(`<i class="bi bi-play-circle-fill"></i><b>${AppUtils.escapeHtml(extOf(entry?.name))}</b><small>Reproducir video</small>`));
            button.find(".video-cover").removeClass("video-thumb-loading").empty().append(img).append(`<span class="video-thumb-play"><i class="bi bi-play-circle-fill"></i></span><b>${AppUtils.escapeHtml(extOf(entry?.name))}</b>`);
          }else{
            button.find(".video-cover").removeClass("video-thumb-loading").html(`<i class="bi bi-play-circle-fill"></i><b>${AppUtils.escapeHtml(extOf(entry?.name))}</b><small>Miniatura no disponible · Reproducir</small>`);
          }
        }catch(error){
          button.find(".video-cover").removeClass("video-thumb-loading").html(`<i class="bi bi-play-circle-fill"></i><b>${AppUtils.escapeHtml(extOf(entry?.name))}</b><small>Reproducir video</small>`);
        }
      }));
    }
    })();
    setMediaView(mediaViewMode);
    applyMediaFilters();
  }

  function applySelectedGroupTransform() {
    const transform = `translate3d(${selectedGroupPanX}px,${selectedGroupPanY}px,0) scale(${selectedGroupZoom})`;
    $("#selectedGroupImage,#selectedGroupVideo").css("transform", transform);
    $("#selectedGroupZoomLabel").text(`${Math.round(selectedGroupZoom * 100)}%`);
    $(".selected-group-stage").toggleClass("is-zoomed", selectedGroupZoom > 1.02);
  }

  function setSelectedGroupZoom(value) {
    selectedGroupZoom = Math.min(5, Math.max(1, value));
    if (selectedGroupZoom <= 1.001) {
      selectedGroupZoom = 1;
      selectedGroupPanX = 0;
      selectedGroupPanY = 0;
    } else {
      const media = document.querySelector("#selectedGroupImage:not(.d-none),#selectedGroupVideo:not(.d-none)");
      if (media) {
        selectedGroupPanX = Math.max(-media.clientWidth * (selectedGroupZoom - 1) / 2,
          Math.min(media.clientWidth * (selectedGroupZoom - 1) / 2, selectedGroupPanX));
        selectedGroupPanY = Math.max(-media.clientHeight * (selectedGroupZoom - 1) / 2,
          Math.min(media.clientHeight * (selectedGroupZoom - 1) / 2, selectedGroupPanY));
      }
    }
    applySelectedGroupTransform();
  }

  function resetSelectedGroupZoom() {
    selectedGroupZoom = 1;
    selectedGroupPanX = 0;
    selectedGroupPanY = 0;
    selectedGroupPointers.clear();
    selectedGroupDrag = null;
    selectedGroupPinch = null;
    applySelectedGroupTransform();
  }

  function setupSelectedGroupZoom() {
    const stage = document.querySelector(".selected-group-stage");
    if (!stage || stage.dataset.zoomReady === "1") return;
    stage.dataset.zoomReady = "1";
    stage.addEventListener("wheel", event => {
      if (!$("#selectedMediaViewerModal").hasClass("show")) return;
      event.preventDefault();
      setSelectedGroupZoom(selectedGroupZoom + (event.deltaY < 0 ? 0.15 : -0.15));
    }, { passive: false });

    stage.addEventListener("pointerdown", event => {
      if (event.target.closest(".viewer-side-nav")) return;
      // Mantener libres los controles nativos del reproductor de video.
      if (event.target.id === "selectedGroupVideo" &&
          event.offsetY > event.target.clientHeight * 0.82) return;
      if (selectedGroupZoom <= 1.02 && event.pointerType === "mouse") return;
      selectedGroupPointers.set(event.pointerId, {x:event.clientX,y:event.clientY});
      // Solo capturar el puntero al hacer paneo con zoom; sin zoom, permitir gesto horizontal.
      if (selectedGroupZoom > 1.02) { try { stage.setPointerCapture(event.pointerId); } catch (_) {} }
      if (selectedGroupPointers.size === 1) {
        selectedGroupDrag = {x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,panX:selectedGroupPanX,panY:selectedGroupPanY};
      } else if (selectedGroupPointers.size === 2) {
        const pts = [...selectedGroupPointers.values()];
        selectedGroupPinch = {distance:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),zoom:selectedGroupZoom};
        selectedGroupDrag = null;
      }
    });

    stage.addEventListener("pointermove", event => {
      if (!selectedGroupPointers.has(event.pointerId)) return;
      selectedGroupPointers.set(event.pointerId, {x:event.clientX,y:event.clientY});
      if (selectedGroupPointers.size === 2 && selectedGroupPinch) {
        const pts = [...selectedGroupPointers.values()];
        const distance = Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
        setSelectedGroupZoom(selectedGroupPinch.zoom * distance / Math.max(1,selectedGroupPinch.distance));
      } else if (selectedGroupPointers.size === 1 && selectedGroupDrag && selectedGroupZoom > 1.02) {
        selectedGroupPanX = selectedGroupDrag.panX + event.clientX - selectedGroupDrag.x;
        selectedGroupPanY = selectedGroupDrag.panY + event.clientY - selectedGroupDrag.y;
        setSelectedGroupZoom(selectedGroupZoom);
      }
    });

    const finish = event => {
      const gesture=selectedGroupDrag;
      selectedGroupPointers.delete(event.pointerId);
      if (selectedGroupPointers.size < 2) selectedGroupPinch = null;
      if (!selectedGroupPointers.size) {
        if (gesture && selectedGroupZoom <= 1.02) {
          const dx=event.clientX-gesture.startX;
          const dy=event.clientY-gesture.startY;
          if (Math.abs(dx)>58 && Math.abs(dx)>Math.abs(dy)*1.25) {
            navigateSelectedGroup(dx<0?1:-1);
          }
        }
        selectedGroupDrag = null;
      }
    };
    stage.addEventListener("pointerup", finish);
    stage.addEventListener("pointercancel", finish);
    $("#selectedGroupZoomIn").on("click", () => setSelectedGroupZoom(selectedGroupZoom + 0.25));
    $("#selectedGroupZoomOut").on("click", () => setSelectedGroupZoom(selectedGroupZoom - 0.25));
    $("#selectedGroupZoomReset").on("click", resetSelectedGroupZoom);
  }

  async function showSelectedGroupItem() {
    const entry = selectedGroupEntries[selectedGroupIndex];
    if (!entry) return;
    resetSelectedGroupZoom();
    const path = entry.path_display || entry.path_lower;
    const isVideo = AppUtils.isVideo(entry);
    const image = $("#selectedGroupImage");
    const video = document.getElementById("selectedGroupVideo");
    $("#selectedGroupLoading").removeClass("d-none");
    $("#selectedGroupFallback").addClass("d-none");
    image.addClass("d-none").attr("src","");
    video.pause(); video.removeAttribute("src"); video.load(); $(video).addClass("d-none");
    if (selectedGroupObjectUrl) { URL.revokeObjectURL(selectedGroupObjectUrl); selectedGroupObjectUrl = null; }
    $("#selectedGroupTitle").text(entry.name || "Archivo multimedia");
    $("#selectedGroupCounter").text(`${selectedGroupIndex + 1} / ${selectedGroupEntries.length}`);
    $("#selectedGroupPrev,#selectedGroupNext").prop("disabled", selectedGroupEntries.length < 2);
    try {
      if (isVideo) {
        const link = await DropboxAPI.getTemporaryLink(path);
        video.src = link;
        $(video).removeClass("d-none");
        video.load();
        const play = video.play();
        if (play?.catch) play.catch(() => {});
      } else {
        selectedGroupObjectUrl = await DropboxAPI.downloadPreview(path);
        image.attr("src", selectedGroupObjectUrl).removeClass("d-none");
      }
    } catch (error) {
      $("#selectedGroupFallback").removeClass("d-none").find("p").text(`No se pudo abrir ${entry.name}: ${error.message}`);
    } finally {
      $("#selectedGroupLoading").addClass("d-none");
    }
  }

  async function openSelectedMediaGroup(paths=[]) {
    selectedGroupEntries = paths.map(path => mediaEntryMap.get(path)).filter(Boolean);
    selectedGroupIndex = 0;
    if (!selectedGroupEntries.length) {
      Swal.fire({icon:"info",title:"No hay archivos para mostrar",text:"Selecciona fotografías o videos en Multimedia."});
      return;
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById("selectedMediaViewerModal")).show();
    await showSelectedGroupItem();
  }

  async function navigateSelectedGroup(direction) {
    if (!selectedGroupEntries.length) return;
    selectedGroupIndex = (selectedGroupIndex + direction + selectedGroupEntries.length) % selectedGroupEntries.length;
    await showSelectedGroupItem();
  }

  function getVisibleImageEntries() {
    const visiblePaths = $("#imageGrid > .media-item-col:visible").map(function(){ return $(this).attr("data-path"); }).get();
    return visiblePaths.map(path => {
      const card = $("#imageGrid > .media-item-col").filter(function(){ return $(this).attr("data-path") === path; }).first();
      return card.data("entry") || null;
    }).filter(Boolean);
  }
  function updatePreviewNavigation() {
    const list = getVisibleImageEntries();
    const total = list.length;
    const index = list.findIndex(item => (item.path_display || item.path_lower) === (currentPreviewEntry?.path_display || currentPreviewEntry?.path_lower));
    if (index >= 0) currentPreviewIndex = index;
    $("#imageViewerCounter").text(`${total ? currentPreviewIndex + 1 : 0} / ${total}`);
    $("#imagePrevBtn,#imagePrevOverlay").prop("disabled", total < 2);
    $("#imageNextBtn,#imageNextOverlay").prop("disabled", total < 2);
  }
  function openPreview(entry,url) {
    currentPreviewEntry = entry;
    imageZoom = 1; imagePanX=0; imagePanY=0;
    $("#imageModalTitle").text(entry.name);
    $("#imageModalPreview").attr("src",url).css("transform","translate3d(0,0,0) scale(1)");
    applyImageTransform();
    updatePreviewNavigation();
    syncSelection(window.__ednoSelectedMediaPaths || []);
    bootstrap.Modal.getOrCreateInstance(document.getElementById("imageModal")).show();
  }
  async function navigatePreview(direction) {
    if (previewNavigationBusy || !currentPreviewEntry) return;
    const list = getVisibleImageEntries();
    if (list.length < 2) return;
    let index = list.findIndex(item => (item.path_display || item.path_lower) === (currentPreviewEntry.path_display || currentPreviewEntry.path_lower));
    if (index < 0) index = currentPreviewIndex;
    const nextIndex = (index + direction + list.length) % list.length;
    const nextEntry = list[nextIndex];
    const nextPath = nextEntry.path_display || nextEntry.path_lower;
    previewNavigationBusy = true;
    $("#imagePrevBtn,#imageNextBtn,#imagePrevOverlay,#imageNextOverlay").prop("disabled",true);
    $("#imageViewerCounter").text("Cargando...");
    try {
      const url = await DropboxAPI.downloadPreview(nextPath);
      imageObjectUrls.push(url);
      currentPreviewEntry = nextEntry;
      currentPreviewIndex = nextIndex;
      imageZoom = 1; imagePanX=0; imagePanY=0;
      $("#imageModalTitle").text(nextEntry.name || "Imagen");
      $("#imageModalPreview").attr("src",url).css("transform","translate3d(0,0,0) scale(1)");
      applyImageTransform();
      updatePreviewNavigation();
      syncSelection(window.__ednoSelectedMediaPaths || []);
    } catch (error) {
      updatePreviewNavigation();
      Swal.fire({icon:"error",title:"No se pudo cargar la fotografía",text:error.message});
    } finally {
      previewNavigationBusy = false;
      updatePreviewNavigation();
    }
  }
  function getPreviewEntry(){ return currentPreviewEntry; }
  function applyImageTransform(){
    const image=document.getElementById("imageModalPreview");
    if(!image) return;
    const maxX=Math.max(0,(image.clientWidth*(imageZoom-1))/2);
    const maxY=Math.max(0,(image.clientHeight*(imageZoom-1))/2);
    imagePanX=Math.max(-maxX,Math.min(maxX,imagePanX));
    imagePanY=Math.max(-maxY,Math.min(maxY,imagePanY));
    $("#imageModalPreview").css("transform",`translate3d(${imagePanX}px,${imagePanY}px,0) scale(${imageZoom})`);
    $("#imageViewerSwipeArea").toggleClass("is-zoomed",imageZoom>1.02);
  }
  function setImageZoom(value){
    imageZoom=Math.min(5,Math.max(1,value));
    if(imageZoom<=1){imagePanX=0;imagePanY=0;}
    applyImageTransform();
  }
  function resetImageView(){
    imageZoom=1;imagePanX=0;imagePanY=0;
    imagePointers.clear();imagePanStart=null;imagePinchStart=null;
    applyImageTransform();
  }
  function setupImagePanZoom(){
    const area=document.getElementById("imageViewerSwipeArea");
    if(!area||area.dataset.panZoomReady==="1") return;
    area.dataset.panZoomReady="1";

    area.addEventListener("wheel",event=>{
      if(!$("#imageModal").hasClass("show")) return;
      event.preventDefault();
      setImageZoom(imageZoom+(event.deltaY<0?0.15:-0.15));
    },{passive:false});

    area.addEventListener("pointerdown",event=>{
      if(event.target.closest(".viewer-side-nav")) return;
      imagePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      try{area.setPointerCapture(event.pointerId);}catch(_){}
      if(imagePointers.size===1){
        imagePanStart={x:event.clientX,y:event.clientY,panX:imagePanX,panY:imagePanY,startX:event.clientX,startY:event.clientY,moved:false};
      } else if(imagePointers.size===2){
        const points=[...imagePointers.values()];
        imagePinchStart={distance:Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y),zoom:imageZoom};
        imagePanStart=null;
      }
    });
    area.addEventListener("pointermove",event=>{
      if(!imagePointers.has(event.pointerId)) return;
      imagePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(imagePointers.size===2&&imagePinchStart){
        const points=[...imagePointers.values()];
        const distance=Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
        setImageZoom(imagePinchStart.zoom*(distance/Math.max(1,imagePinchStart.distance)));
      } else if(imagePointers.size===1&&imagePanStart&&imageZoom>1.02){
        const dx=event.clientX-imagePanStart.x,dy=event.clientY-imagePanStart.y;
        if(Math.abs(dx)+Math.abs(dy)>3) imagePanStart.moved=true;
        imagePanX=imagePanStart.panX+dx;imagePanY=imagePanStart.panY+dy;
        applyImageTransform();
      }
    });
    const finish=event=>{
      const start=imagePanStart;
      imagePointers.delete(event.pointerId);
      if(imagePointers.size<2) imagePinchStart=null;
      if(imagePointers.size===0){
        if(start&&!start.moved&&imageZoom<=1.02){
          const dx=event.clientX-start.startX;
          if(Math.abs(dx)>55) navigatePreview(dx<0?1:-1);
        }
        imagePanStart=null;
      } else if(imagePointers.size===1){
        const remaining=[...imagePointers.values()][0];
        imagePanStart={x:remaining.x,y:remaining.y,panX:imagePanX,panY:imagePanY,startX:remaining.x,startY:remaining.y,moved:true};
      }
    };
    area.addEventListener("pointerup",finish);
    area.addEventListener("pointercancel",finish);
  }
  function setTheme(dark) {
    $("body").toggleClass("dark",dark); localStorage.setItem("edno_theme",dark?"dark":"light");
    $("#themeToggleBtn").html(dark?'<i class="bi bi-sun"></i>':'<i class="bi bi-moon-stars"></i>');
  }
  function toggleTheme() { setTheme(!$('body').hasClass('dark')); }
  function openSidebar(){$("#sidebar").addClass("show");$("#sidebarBackdrop").addClass("show");}
  function closeSidebar(){$("#sidebar").removeClass("show");$("#sidebarBackdrop").removeClass("show");}
  function init() {
    setTheme(localStorage.getItem("edno_theme")==="dark");
    $(document).on("click",".app-nav [data-section]",function(e){e.preventDefault();navigate($(this).data("section"));});
    $("[data-go]").on("click",function(){navigate($(this).data("go"));});
    $("#dashboardExploreBtn").on("click",()=>navigate("explorer"));
    $("#themeToggleBtn,#settingsThemeBtn").on("click",toggleTheme);
    $("#openSidebarBtn").on("click",openSidebar);$("#closeSidebarBtn,#sidebarBackdrop").on("click",closeSidebar);
    $("#imageZoomIn").on("click",()=>setImageZoom(imageZoom+0.25));
    $("#imageZoomOut").on("click",()=>setImageZoom(imageZoom-0.25));
    $("#imageZoomReset").on("click",resetImageView);
    setupImagePanZoom();
    setupSelectedGroupZoom();
    $("#selectedGroupPrev").on("click",()=>navigateSelectedGroup(-1));
    $("#selectedGroupNext").on("click",()=>navigateSelectedGroup(1));
    $("#selectedGroupVideo").on("ended",()=> {
      if(selectedGroupEntries.length>1) navigateSelectedGroup(1);
    });
    $("#selectedMediaViewerModal").on("shown.bs.modal",()=>{});
    $(document).on("keydown",function(e){
      if(!$("#selectedMediaViewerModal").hasClass("show")) return;
      if(e.key==="ArrowLeft"){e.preventDefault();navigateSelectedGroup(-1);}
      else if(e.key==="ArrowRight"){e.preventDefault();navigateSelectedGroup(1);}
    });
    $("#selectedMediaViewerModal").on("hidden.bs.modal",()=>{
      const player=document.getElementById("selectedGroupVideo");
      player.pause(); player.removeAttribute("src"); player.load();
      $("#selectedGroupImage").attr("src","");
      if(selectedGroupObjectUrl){URL.revokeObjectURL(selectedGroupObjectUrl);selectedGroupObjectUrl=null;}
      selectedGroupEntries=[];selectedGroupIndex=0;
      resetSelectedGroupZoom();
    });
    $("#imagePrevBtn,#imagePrevOverlay").on("click",()=>navigatePreview(-1));
    $("#imageViewerSelectCurrent").on("change",function(){
      const path=currentPreviewEntry?.path_display || currentPreviewEntry?.path_lower;
      if(path) document.dispatchEvent(new CustomEvent("edno-media-selection-change",{detail:{path,selected:this.checked}}));
    });
    $(document).on("change",".explorer-file-select",function(){
      document.dispatchEvent(new CustomEvent("edno-media-selection-change",{detail:{path:$(this).attr("data-path"),selected:this.checked}}));
    });
    $("#imageNextBtn,#imageNextOverlay").on("click",()=>navigatePreview(1));
    $("#imageModal").on("hidden.bs.modal",()=>{ resetImageView(); $("#imageModalPreview").attr("src",""); currentPreviewEntry=null; currentPreviewIndex=0; previewNavigationBusy=false; });
    $(document).on("keydown",function(e){
      if (!$("#imageModal").hasClass("show")) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); navigatePreview(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); navigatePreview(1); }
      else if (e.key === "Escape") return;
    });
    $("#explorerSelectAllFiles").on("change",function(){
      const checked=this.checked;
      $(".explorer-file-select:visible").each(function(){
        $(this).prop("checked",checked);
        document.dispatchEvent(new CustomEvent("edno-media-selection-change",{detail:{path:$(this).attr("data-path"),selected:checked}}));
      });
    });
    $(document).on("click",".explorer-preview-btn",function(){
      const path = $(this).attr("data-path");
      openExplorerPreview(path);
    });
    $(document).on("click","[data-media-tab]",function(){
      const tab=$(this).attr("data-media-tab");
      $("[data-media-tab]").removeClass("active"); $(this).addClass("active");
      $("#imageGrid,#imagesEmpty,#videoGrid,#videosEmpty").addClass("d-none");
      if(tab==="videos") $("#videoGrid,#videosEmpty").removeClass("d-none");
      else $("#imageGrid,#imagesEmpty").removeClass("d-none");
      applyMediaFilters();
    });
    $("#mediaSearchInput").on("input",applyMediaFilters);
    $("#mediaSortSelect,#mediaFavoritesOnly").on("change",applyMediaFilters);
    $("#clearMediaSearchBtn,#clearMediaFiltersBtn").on("click",function(){
      $("#mediaSearchInput").val("");
      $("#mediaFavoritesOnly").prop("checked",false);
      $("#mediaSortSelect").val("recent");
      applyMediaFilters();
    });
    $("#mediaGridViewBtn").on("click",()=>setMediaView("grid"));
    $("#mediaListViewBtn").on("click",()=>setMediaView("list"));
    $(document).on("click","[data-favorite-path]",function(e){e.preventDefault();e.stopPropagation();toggleMediaFavorite($(this).attr("data-favorite-path"),$(this));});
    document.getElementById("videoModal")?.addEventListener("hidden.bs.modal",()=>{
      const player=document.getElementById("videoPlayer");
      player.pause(); player.removeAttribute("src"); player.load();
    });
  }
  return {init,showApp,showLogin,setUser,renderStorageUsage,navigate,renderRecent,renderExplorer,renderImages,toggleTheme,getPreviewEntry,syncSelection,openSelectedMediaGroup};
})();
