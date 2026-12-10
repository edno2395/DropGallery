window.GaleriaApp = (() => {
  let currentPath="";
  let entries=[];
  function joinDropboxPath(parent,name) {
    const clean=String(name||"").trim().replace(/^\/+|\/+$/g,"");
    return parent ? `${parent}/${clean}` : `/${clean}`;
  }
  async function loadFolder(path=currentPath) {
    currentPath=path;
    $("#folderLoading").removeClass("d-none");
    try {
      entries=await DropboxAPI.listFolder(currentPath);
      AppUI.renderExplorer(entries,currentPath);
    } catch(error) {
      console.error(error);
      await Swal.fire({icon:"error",title:"No se pudo abrir la carpeta",text:error.message,confirmButtonText:"Entendido"});
    } finally { $("#folderLoading").addClass("d-none"); }
  }
  async function loadData() {
    $("#recentContent").html('<div class="empty-state"><i class="bi bi-arrow-repeat"></i><p>Consultando Dropbox...</p></div>');
    try {
      const rootEntries=await DropboxAPI.listRoot();
      AppUI.renderRecent(rootEntries);
      try {
        const spaceUsage = await DropboxAPI.getSpaceUsage();
        AppUI.renderStorageUsage(spaceUsage);
      } catch (storageError) {
        console.warn("No se pudo consultar el almacenamiento de Dropbox:", storageError);
        AppUI.renderStorageUsage(null);
        $("#storageUsedText").text("No disponible");
        $("#storageAllocatedText").text("Revisa el permiso account_info.read de Dropbox.");
      }
      await loadFolder("");
      const allEntries = await DropboxAPI.listAllFiles();
      await AppUI.renderImages(allEntries);
    } catch(error) {
      console.error(error);
      await Swal.fire({icon:"error",title:"No se pudo cargar Dropbox",text:error.message,confirmButtonText:"Entendido"});
      if(/expired|sesión|unauthorized|invalid_access_token/i.test(error.message)){DropboxAuth.logout();AppUI.showLogin("La sesión expiró. Vuelve a conectar Dropbox.");}
    }
  }
  async function createFolder() {
    const result=await Swal.fire({title:"Crear carpeta",input:"text",inputLabel:"Nombre de la nueva carpeta",inputPlaceholder:"Ej. Vacaciones 2026",showCancelButton:true,confirmButtonText:"Crear carpeta",cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3",inputValidator:value=>!value?.trim()?"Escribe un nombre para la carpeta.":(/[\\:*?"<>|]/.test(value)?"El nombre contiene caracteres no permitidos.":undefined)});
    if(!result.isConfirmed) return;
    const path=joinDropboxPath(currentPath,result.value);
    try {
      await DropboxAPI.createFolder(path);
      await Swal.fire({icon:"success",title:"Carpeta creada",text:`Se creó “${result.value.trim()}” correctamente.`,timer:1800,showConfirmButton:false});
      await loadFolder(currentPath);
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo crear la carpeta",text:error.message}); }
  }
  async function deleteFolder(path,name) {
    const result=await Swal.fire({icon:"warning",title:"¿Eliminar esta carpeta?",html:`La carpeta <b>${AppUtils.escapeHtml(name)}</b> y su contenido se enviarán a la papelera de Dropbox.`,showCancelButton:true,confirmButtonText:"Sí, enviar a papelera",cancelButtonText:"Cancelar",confirmButtonColor:"#dc3545"});
    if(!result.isConfirmed) return;
    try {
      await DropboxAPI.deletePath(path);
      await Swal.fire({icon:"success",title:"Carpeta enviada a papelera",timer:1700,showConfirmButton:false});
      await loadFolder(currentPath);
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo eliminar",text:error.message}); }
  }
  async function renameFolder(path,name) {
    const result=await Swal.fire({title:"Renombrar carpeta",input:"text",inputLabel:"Nuevo nombre",inputValue:name,showCancelButton:true,confirmButtonText:"Guardar cambios",cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3",inputValidator:value=>!value?.trim()?"Escribe un nombre.":(/[\\:*?"<>|]/.test(value)?"El nombre contiene caracteres no permitidos.":undefined)});
    if(!result.isConfirmed || result.value.trim()===name) return;
    const parent=path.includes("/")?path.slice(0,path.lastIndexOf("/")):"";
    const destination=joinDropboxPath(parent,result.value);
    try {
      await DropboxAPI.movePath(path,destination);
      await Swal.fire({icon:"success",title:"Carpeta renombrada",timer:1600,showConfirmButton:false});
      await loadFolder(currentPath);
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo renombrar",text:error.message}); }
  }
  async function moveFolder(path,name) {
    const result=await Swal.fire({title:"Mover carpeta",input:"text",inputLabel:"Ruta de la carpeta de destino",inputPlaceholder:"Ej. /Fotos/2026 (usa / para la raíz)",html:'<div class="text-start small text-secondary">Escribe la ruta completa de una carpeta de destino que ya exista. La carpeta seleccionada se conservará dentro de ese destino.</div>',showCancelButton:true,confirmButtonText:"Mover carpeta",cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3",inputValidator:value=>value===undefined?undefined:(!value.trim()?"Escribe / para la raíz o una ruta de destino.":(!value.startsWith("/")?"La ruta debe comenzar con /.":undefined))});
    if(!result.isConfirmed) return;
    const destinationFolder=result.value.trim()==="/"?"":result.value.trim().replace(/\/+$/g,"");
    const destination=joinDropboxPath(destinationFolder,name);
    if(destination.toLowerCase()===path.toLowerCase() || destination.toLowerCase().startsWith(path.toLowerCase()+"/")) {
      Swal.fire({icon:"warning",title:"Destino no válido",text:"No puedes mover una carpeta dentro de sí misma o de una subcarpeta."}); return;
    }
    try {
      await DropboxAPI.movePath(path,destination);
      await Swal.fire({icon:"success",title:"Carpeta movida",timer:1600,showConfirmButton:false});
      await loadFolder(currentPath);
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo mover",text:error.message}); }
  }
  async function renameFile(path,name) {
    const result = await Swal.fire({title:"Renombrar archivo",input:"text",inputLabel:"Nuevo nombre",inputValue:name,showCancelButton:true,confirmButtonText:"Guardar cambios",cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3",inputValidator:value=>!value?.trim()?"Escribe un nombre.":(/[\\:*?"<>|]/.test(value)?"El nombre contiene caracteres no permitidos.":undefined)});
    if(!result.isConfirmed || result.value.trim()===name) return;
    const parent=path.includes("/")?path.slice(0,path.lastIndexOf("/")):"";
    const destination=joinDropboxPath(parent,result.value);
    try {
      await DropboxAPI.movePath(path,destination);
      await Swal.fire({icon:"success",title:"Archivo renombrado",timer:1500,showConfirmButton:false});
      await loadFolder(currentPath);
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo renombrar",text:error.message}); }
  }
  async function moveFile(path,name) {
    const result=await Swal.fire({title:"Mover archivo",input:"text",inputLabel:"Ruta de la carpeta de destino",inputPlaceholder:"Ej. /Fotos/2026 (usa / para la raíz)",html:'<div class="text-start small text-secondary">Escribe la ruta completa de una carpeta de destino que ya exista. El archivo conservará su nombre.</div>',showCancelButton:true,confirmButtonText:"Mover archivo",cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3",inputValidator:value=>value===undefined?undefined:(!value.trim()?"Escribe / para la raíz o una ruta de destino.":(!value.startsWith("/")?"La ruta debe comenzar con /.":undefined))});
    if(!result.isConfirmed) return;
    const destinationFolder=result.value.trim()==="/"?"":result.value.trim().replace(/\/+$/g,"");
    const destination=joinDropboxPath(destinationFolder,name);
    if(destination.toLowerCase()===path.toLowerCase()) return;
    try {
      await DropboxAPI.movePath(path,destination);
      await Swal.fire({icon:"success",title:"Archivo movido",timer:1500,showConfirmButton:false});
      await loadFolder(currentPath);
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo mover",text:error.message}); }
  }
  async function deleteFile(path,name) {
    const result=await Swal.fire({icon:"warning",title:"¿Eliminar este archivo?",html:`El archivo <b>${AppUtils.escapeHtml(name)}</b> se enviará a la papelera de Dropbox.`,showCancelButton:true,confirmButtonText:"Sí, enviar a papelera",cancelButtonText:"Cancelar",confirmButtonColor:"#dc3545"});
    if(!result.isConfirmed) return;
    try {
      await DropboxAPI.deletePath(path);
      await Swal.fire({icon:"success",title:"Archivo enviado a papelera",timer:1500,showConfirmButton:false});
      await loadFolder(currentPath);
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo eliminar",text:error.message}); }
  }
  async function downloadFile(path) {
    try {
      const link = await DropboxAPI.getTemporaryLink(path);
      const anchor = document.createElement("a");
      anchor.href = link;
      anchor.target = "_blank";
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch(error) {
      Swal.fire({icon:"error",title:"No se pudo descargar",text:error.message});
    }
  }

  let selectedMediaPaths = new Set();
  window.__ednoSelectedMediaPaths=[];
  let cropperInstance = null;
  let cropSourceEntry = null;
  let cropSourceUrl = null;

  async function refreshMedia() {
    const allEntries = await DropboxAPI.listAllFiles();
    selectedMediaPaths.clear();
    AppUI.renderImages(allEntries);
    updateSelectionUI();
  }
  function updateSelectionUI() {
    const count = selectedMediaPaths.size;
    $("#selectedImagesCount").text(count);
    $("#deleteSelectedImagesBtn").prop("disabled", count === 0);
    $("#copySelectedMediaBtn,#moveSelectedMediaBtn,#viewSelectedMediaBtn,#downloadSelectedMediaBtn").prop("disabled", count === 0);
    $("#downloadSelectedMediaCount").text(count);
    const activeTab = $("[data-media-tab].active").attr("data-media-tab") || "images";
    const visibleBoxes = activeTab === "videos"
      ? $(".media-item-col[data-kind='video']:visible .media-select")
      : $(".media-item-col[data-kind='image']:visible .media-select");
    const totalVisible = visibleBoxes.length;
    const checkedVisible = visibleBoxes.filter(":checked").length;
    $("#selectAllImages").prop("checked", totalVisible > 0 && checkedVisible === totalVisible);
    document.getElementById("selectAllImages").indeterminate = checkedVisible > 0 && checkedVisible < totalVisible;
    $("#selectedMediaCountLabel").text(count);
    window.__ednoSelectedMediaPaths=[...selectedMediaPaths];
    AppUI.syncSelection([...selectedMediaPaths]);
  }
  function mediaFileName(path) {
    const raw = String(path || "").split("/").pop() || "archivo";
    try { return decodeURIComponent(raw); } catch (_) { return raw; }
  }
  function triggerBrowserDownload(objectUrl, fileName) {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = fileName || "archivo";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    // Se conserva el Blob URL un tiempo para que Chrome/Edge complete la descarga.
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 120000);
  }
  async function downloadSelectedMedia() {
    const paths = [...selectedMediaPaths];
    if (!paths.length) return;
    const confirm = await Swal.fire({
      icon: "question",
      title: `¿Descargar ${paths.length} archivo(s)?`,
      html: "Se descargarán las fotografías y videos seleccionados a la carpeta de descargas de tu navegador. Si el navegador pregunta, permite las descargas múltiples.",
      showCancelButton: true,
      confirmButtonText: `Descargar ${paths.length}`,
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#198754"
    });
    if (!confirm.isConfirmed) return;

    let completed = 0;
    const failed = [];
    Swal.fire({
      title: "Preparando descargas",
      html: `<div class="small text-secondary mb-2">Descargando <b id="bulkDownloadProgress">0</b> de ${paths.length}</div><div class="progress"><div id="bulkDownloadBar" class="progress-bar bg-success" style="width:0%"></div></div><p class="small text-secondary mt-2 mb-0">No cierres esta ventana mientras se preparan los archivos.</p>`,
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => Swal.showLoading()
    });

    for (const path of paths) {
      try {
        const objectUrl = await DropboxAPI.downloadPreview(path);
        triggerBrowserDownload(objectUrl, mediaFileName(path));
        completed++;
        // Espacia los clics para que el navegador registre cada descarga independiente.
        await new Promise(resolve => window.setTimeout(resolve, 650));
      } catch (error) {
        failed.push({name: mediaFileName(path), message: error.message});
      }
      const processed = completed + failed.length;
      $("#bulkDownloadProgress").text(processed);
      $("#bulkDownloadBar").css("width", `${processed / paths.length * 100}%`);
    }
    Swal.close();
    if (failed.length) {
      const names = failed.slice(0, 5).map(item => AppUtils.escapeHtml(item.name)).join("<br>");
      await Swal.fire({
        icon: "warning",
        title: "Descarga parcialmente completada",
        html: `Se iniciaron ${completed} descarga(s) y ${failed.length} archivo(s) no pudieron descargarse.${names ? `<hr><div class="small text-start">${names}${failed.length > 5 ? "<br>…" : ""}</div>` : ""}`,
        confirmButtonText: "Entendido"
      });
    } else {
      await Swal.fire({icon:"success",title:"Descargas iniciadas",text:`Se enviaron ${completed} archivo(s) a las descargas del navegador.`,timer:2200,showConfirmButton:false});
    }
  }

  async function deleteOneImage(path,name) {
    const result = await Swal.fire({icon:"warning",title:"¿Enviar fotografía a la papelera?",html:`Se eliminará <b>${AppUtils.escapeHtml(name)}</b> de Dropbox. Podrás intentar restaurarla desde la papelera de Dropbox durante el período de retención.`,showCancelButton:true,confirmButtonText:"Sí, eliminar",cancelButtonText:"Cancelar",confirmButtonColor:"#dc3545"});
    if(!result.isConfirmed) return;
    try {
      await DropboxAPI.deletePath(path);
      await Swal.fire({icon:"success",title:"Fotografía enviada a papelera",timer:1500,showConfirmButton:false});
      await refreshMedia();
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo eliminar",text:error.message}); }
  }
  async function deleteSelectedImages() {
    const paths = [...selectedMediaPaths];
    if(!paths.length) return;
    const result = await Swal.fire({icon:"warning",title:`¿Eliminar ${paths.length} archivo(s) multimedia?`,html:"Las fotografías y videos seleccionados se enviarán a la papelera de Dropbox. Esta acción afectará a los archivos originales.",showCancelButton:true,confirmButtonText:`Eliminar ${paths.length}`,cancelButtonText:"Cancelar",confirmButtonColor:"#dc3545"});
    if(!result.isConfirmed) return;
    Swal.fire({title:"Eliminando archivos",html:`<div class="small text-secondary mb-2">Procesando <b id="bulkDeleteProgress">0</b> de ${paths.length}</div><div class="progress"><div id="bulkDeleteBar" class="progress-bar" style="width:0%"></div></div>`,allowOutsideClick:false,allowEscapeKey:false,didOpen:()=>Swal.showLoading()});
    let done=0, failed=[];
    for (const path of paths) {
      try { await DropboxAPI.deletePath(path); } catch(error) { failed.push({path,error:error.message}); }
      done++;
      $("#bulkDeleteProgress").text(done);
      $("#bulkDeleteBar").css("width",`${done/paths.length*100}%`);
    }
    Swal.close();
    selectedMediaPaths.clear();
    await refreshMedia();
    await loadFolder(currentPath);
    if(failed.length) Swal.fire({icon:"warning",title:"Eliminación parcialmente completada",text:`Se procesaron ${done-failed.length} fotografías. ${failed.length} no pudieron eliminarse. Revisa los permisos o vuelve a intentarlo.`});
    else Swal.fire({icon:"success",title:"Archivos enviados a papelera",text:`Se eliminaron ${done} archivos.`,timer:1900,showConfirmButton:false});
  }
  async function chooseExistingDropboxFolder(title) {
    const all = await DropboxAPI.listAllFiles();
    const folders = all.filter(item => item[".tag"] === "folder")
      .map(item => item.path_display || item.path_lower)
      .filter(Boolean)
      .sort((a,b)=>a.localeCompare(b,"es"));
    const options = ['<option value="">Dropbox (raíz)</option>']
      .concat(folders.map(path=>`<option value="${AppUtils.escapeHtml(path)}">${AppUtils.escapeHtml(path)}</option>`))
      .join("");
    const result = await Swal.fire({
      title,
      html:`<label for="bulkDestinationFolder" class="form-label text-start d-block">Carpeta de destino</label>
        <select id="bulkDestinationFolder" class="form-select">${options}</select>
        <small class="text-secondary d-block text-start mt-2">Selecciona una carpeta existente en tu Dropbox.</small>`,
      focusConfirm:false, showCancelButton:true, confirmButtonText:"Continuar",
      cancelButtonText:"Cancelar", confirmButtonColor:"#6558d3",
      preConfirm:()=>document.getElementById("bulkDestinationFolder")?.value ?? ""
    });
    return result.isConfirmed ? result.value : null;
  }

  function getDropboxBaseName(path) {
    const clean=String(path||"").replace(/\/+$/g,"");
    return clean.slice(clean.lastIndexOf("/")+1);
  }

  async function runBulkMediaTransfer(mode) {
    const paths=[...selectedMediaPaths];
    if(!paths.length) return;
    let destinationFolder;
    try { destinationFolder=await chooseExistingDropboxFolder(mode==="copy"?`Copiar ${paths.length} archivo(s)`:`Mover ${paths.length} archivo(s)`); }
    catch(error) { Swal.fire({icon:"error",title:"No se pudieron cargar las carpetas",text:error.message}); return; }
    if(destinationFolder===null) return;

    const confirmation=await Swal.fire({
      icon:"question",
      title:`¿${mode==="copy"?"Copiar":"Mover"} ${paths.length} archivo(s)?`,
      html:`Se procesarán fotografías y/o videos en <b>${AppUtils.escapeHtml(destinationFolder||"Dropbox (raíz)")}</b>.`,
      showCancelButton:true,confirmButtonText:mode==="copy"?"Sí, copiar":"Sí, mover",
      cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3"
    });
    if(!confirmation.isConfirmed) return;

    Swal.fire({
      title:mode==="copy"?"Copiando archivos":"Moviendo archivos",
      html:`<div class="small text-secondary mb-2"><span id="bulkTransferProgress">0 de ${paths.length}</span></div>
      <div class="progress"><div id="bulkTransferBar" class="progress-bar" style="width:0%"></div></div>
      <div id="bulkTransferCurrent" class="small text-secondary mt-2 text-truncate"></div>`,
      allowOutsideClick:false,allowEscapeKey:false,didOpen:()=>Swal.showLoading()
    });

    let completed=0,skipped=0;
    const failed=[];
    for(const sourcePath of paths) {
      const name=getDropboxBaseName(sourcePath);
      const destinationPath=destinationFolder?`${destinationFolder.replace(/\/+$/g,"")}/${name}`:`/${name}`;
      $("#bulkTransferCurrent").text(name);
      try {
        if(mode==="copy") {
          await DropboxAPI.copyPath(sourcePath,destinationPath);
        } else if(sourcePath.toLowerCase()===destinationPath.toLowerCase()) {
          skipped++;
        } else {
          await DropboxAPI.movePath(sourcePath,destinationPath);
          completed++;
        }
        if(mode==="copy") completed++;
      } catch(error) {
        failed.push({path:sourcePath,message:error.message});
      }
      const processed=completed+failed.length+skipped;
      $("#bulkTransferProgress").text(`${processed} de ${paths.length}`);
      $("#bulkTransferBar").css("width",`${processed/paths.length*100}%`);
    }
    Swal.close();
    selectedMediaPaths.clear();
    await refreshMedia();
    await loadFolder(currentPath);
    updateSelectionUI();

    if(failed.length||skipped) {
      const details=failed.slice(0,6).map(item=>`<li>${AppUtils.escapeHtml(getDropboxBaseName(item.path))}: ${AppUtils.escapeHtml(item.message)}</li>`).join("");
      await Swal.fire({
        icon:"warning",title:"Operación completada con incidencias",
        html:`<p>Procesados correctamente: <b>${completed}</b> · Omitidos: <b>${skipped}</b> · Fallidos: <b>${failed.length}</b></p>${details?`<ul class="text-start small">${details}</ul>`:""}`,
        confirmButtonText:"Entendido"
      });
    } else {
      await Swal.fire({icon:"success",title:mode==="copy"?"Copia completada":"Movimiento completado",
        text:`Se ${mode==="copy"?"copiaron":"movieron"} ${completed} archivo(s) correctamente.`,
        timer:2000,showConfirmButton:false});
    }
  }

  async function uploadImages(files) {
    const media = [...files].filter(file =>
      file.type.startsWith("image/") || file.type.startsWith("video/") ||
      /\.(jpe?g|png|gif|webp|bmp|heic|tiff?|mp4|m4v|mov|webm|ogv|ogg|avi|mkv|mpeg|mpg|3gp|wmv)$/i.test(file.name || "")
    );
    if(!media.length) {
      Swal.fire({icon:"info",title:"No hay archivos multimedia válidos",text:"Selecciona fotografías o videos desde tu dispositivo."});
      return;
    }
    // Los archivos de hasta 150 MB usan carga directa; los mayores se envían por bloques.
    const imagesCount=media.filter(f=>f.type.startsWith("image/")).length;
    const videosCount=media.length-imagesCount;
    const result = await Swal.fire({
      icon:"question",title:`Subir ${media.length} archivo(s)?`,
      text:`${imagesCount} fotografía(s) y ${videosCount} video(s). Los archivos grandes se cargarán por bloques. Se guardarán en la carpeta raíz de Dropbox.`,
      showCancelButton:true,confirmButtonText:"Subir archivos",cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3"
    });
    if(!result.isConfirmed) return;
    Swal.fire({
      title:"Subiendo archivos",
      html:`<div class="small text-secondary mb-2"><span id="uploadProgressText">0 de ${media.length}</span></div><div class="progress"><div id="uploadProgressBar" class="progress-bar" style="width:0%"></div></div><div id="uploadCurrentName" class="small text-secondary mt-2 text-truncate"></div>`,
      allowOutsideClick:false,allowEscapeKey:false,didOpen:()=>Swal.showLoading()
    });
    let uploaded=0, failed=[];
    for(const file of media) {
      $("#uploadCurrentName").text(file.name);
      try { await DropboxAPI.uploadFile(`/${file.name}`,file,"add"); }
      catch(error) { failed.push(`${file.name}: ${error.message}`); }
      uploaded++;
      $("#uploadProgressText").text(`${uploaded} de ${media.length}`);
      $("#uploadProgressBar").css("width",`${uploaded/media.length*100}%`);
    }
    Swal.close();
    await refreshMedia();
    if(failed.length) {
      Swal.fire({icon:"warning",title:"Carga terminada con incidencias",html:`Se subieron ${uploaded-failed.length} de ${media.length} archivos. ${failed.length} no pudieron cargarse.<br><small>${failed.map(AppUtils.escapeHtml).join("<br>")}</small>`});
    } else {
      Swal.fire({icon:"success",title:"Carga completada",text:`Se subieron ${imagesCount} fotografía(s) y ${videosCount} video(s) a Dropbox.`,timer:2200,showConfirmButton:false});
    }
  }
  async function openCropper(path,name) {
    try {
      cropSourceEntry = {path,name};
      const previewUrl = await DropboxAPI.downloadPreview(path);
      cropSourceUrl = previewUrl;
      const image = document.getElementById("cropImageTarget");
      const modalElement = document.getElementById("cropImageModal");
      const modal = bootstrap.Modal.getOrCreateInstance(modalElement);
      let initialized = false;
      const initializeCropper = () => {
        if(initialized) return;
        initialized = true;
        if(cropperInstance) { cropperInstance.destroy(); cropperInstance=null; }
        if(typeof Cropper === "undefined") {
          Swal.fire({icon:"error",title:"Editor no disponible",text:"No se pudo cargar Cropper.js. Comprueba tu conexión a Internet y vuelve a intentarlo."});
          return;
        }
        // Cropper debe calcular sus dimensiones cuando el modal ya es visible.
        requestAnimationFrame(() => {
          cropperInstance = new Cropper(image,{
            viewMode:1,
            dragMode:"crop",
            autoCropArea:.96,
            responsive:true,
            background:false,
            guides:true,
            center:true,
            highlight:true,
            movable:true,
            zoomable:true,
            zoomOnWheel:true,
            rotatable:true,
            scalable:false,
            toggleDragModeOnDblclick:false,
            minContainerWidth:280,
            minContainerHeight:320
          });
        });
      };
      modalElement.addEventListener("shown.bs.modal", initializeCropper, {once:true});
      image.onload = () => modal.show();
      image.onerror = () => Swal.fire({icon:"error",title:"No se pudo abrir la imagen",text:"Dropbox no pudo descargar la fotografía original."});
      image.src = previewUrl;
    } catch(error) { Swal.fire({icon:"error",title:"No se pudo preparar el recorte",text:error.message}); }
  }
  async function saveCrop() {
    if(!cropperInstance || !cropSourceEntry) return;
    const originalPath = cropSourceEntry.path;
    const fileName = cropSourceEntry.name;
    const dot = fileName.lastIndexOf(".");
    const base = dot > 0 ? fileName.slice(0,dot) : fileName;
    const originalExt = dot > 0 ? fileName.slice(dot+1).toLowerCase() : "jpg";
    const outputMime = originalExt === "png" ? "image/png" : (originalExt === "webp" ? "image/webp" : "image/jpeg");
    const outputExt = outputMime === "image/png" ? ".png" : (outputMime === "image/webp" ? ".webp" : ".jpg");
    const blob = await new Promise(resolve => cropperInstance.getCroppedCanvas({imageSmoothingEnabled:true,imageSmoothingQuality:"high",maxWidth:12000,maxHeight:12000}).toBlob(resolve,outputMime,outputMime === "image/png" ? undefined : .92));
    if(!blob) { Swal.fire({icon:"error",title:"No se pudo generar el recorte",text:"Inténtalo nuevamente."}); return; }
    const copyPath = `${originalPath.slice(0,originalPath.lastIndexOf("/")+1)}${base}_recortada${outputExt}`;
    const choice = await Swal.fire({icon:"question",title:"¿Cómo deseas guardar el recorte?",html:"<b>Guardar como copia</b> conserva la fotografía original.<br><b>Reemplazar original</b> sobrescribe el archivo actual.",showDenyButton:true,showCancelButton:true,confirmButtonText:"Guardar como copia",denyButtonText:"Reemplazar original",cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3",denyButtonColor:"#dc3545"});
    if(!choice.isConfirmed && !choice.isDenied) return;
    let targetPath = copyPath, mode="add";
    if(choice.isDenied) {
      if(!["jpg","jpeg","png","webp"].includes(originalExt)) {
        Swal.fire({icon:"info",title:"Formato no compatible para reemplazo",text:"Para conservar el formato original, guarda el recorte como copia JPEG. El reemplazo directo está disponible para JPG, PNG y WEBP."});
        return;
      }
      const confirmOverwrite = await Swal.fire({icon:"warning",title:"Confirmar reemplazo",text:`Se sobrescribirá ${fileName}. El original dejará de estar disponible como archivo independiente.`,showCancelButton:true,confirmButtonText:"Sí, reemplazar",cancelButtonText:"Volver",confirmButtonColor:"#dc3545"});
      if(!confirmOverwrite.isConfirmed) return;
      targetPath = originalPath; mode="overwrite";
    }
    try {
      Swal.fire({title:"Guardando recorte en Dropbox",allowOutsideClick:false,didOpen:()=>Swal.showLoading()});
      await DropboxAPI.uploadFile(targetPath,blob,mode);
      Swal.close();
      bootstrap.Modal.getInstance(document.getElementById("cropImageModal"))?.hide();
      await refreshMedia();
      Swal.fire({icon:"success",title:"Recorte guardado",text:choice.isConfirmed?"Se creó una copia recortada; el original se conservó.":"La fotografía original fue reemplazada por el recorte.",timer:2100,showConfirmButton:false});
    } catch(error) { Swal.close(); Swal.fire({icon:"error",title:"No se pudo guardar el recorte",text:error.message}); }
  }
  function cleanupCropper() {
    if(cropperInstance) { cropperInstance.destroy(); cropperInstance=null; }
    const image=document.getElementById("cropImageTarget");
    if(image) image.removeAttribute("src");
    if(cropSourceUrl) { URL.revokeObjectURL(cropSourceUrl); cropSourceUrl=null; }
    cropSourceEntry=null;
  }


  // PIN local: protege la interfaz en este navegador. No sustituye OAuth ni los permisos de Dropbox.
  async function hashLocalPin(pin, salt) {
    const keyMaterial = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits({
      name:"PBKDF2", salt:new TextEncoder().encode(salt), iterations:150000, hash:"SHA-256"
    }, keyMaterial, 256);
    return [...new Uint8Array(bits)].map(value=>value.toString(16).padStart(2,"0")).join("");
  }
  function randomPinSalt() {
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    return [...bytes].map(value=>value.toString(16).padStart(2,"0")).join("");
  }
  function requestLocalPin() {
    return new Promise(resolve=>{
      const gate=document.getElementById("pinGate");
      const dots=[...document.querySelectorAll("#pinDots span")];
      const lengthPicker=$("#pinLengthPicker");
      const message=$("#pinGateMessage");
      const title=$("#pinGateTitle");
      const error=$("#pinError");
      const submit=$("#pinSubmitBtn");
      let length=Number(localStorage.getItem("edno_pin_length"))||4;
      let value="",firstPin="";
      const nativeInput=document.getElementById("pinNativeInput");
      const useNativeKeyboard=window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
      let stage=localStorage.getItem("edno_pin_hash")?"unlock":"create";
      let completed=false;
      const savedHash=localStorage.getItem("edno_pin_hash");
      const savedSalt=localStorage.getItem("edno_pin_salt");

      // Mezcla las teclas numéricas al abrir el bloqueo. Las teclas
      // borrar y retroceso permanecen en sus posiciones habituales.
      function shufflePinKeys(){
        const keypad=document.getElementById("pinKeypad");
        if(!keypad) return;
        const numericKeys=[...keypad.querySelectorAll('[data-pin-key]')]
          .filter(button=>/^\d$/.test(button.getAttribute("data-pin-key")));
        const values=numericKeys.map(button=>button.getAttribute("data-pin-key"));
        for(let i=values.length-1;i>0;i--){
          const random=new Uint32Array(1);
          crypto.getRandomValues(random);
          const j=random[0]%(i+1);
          [values[i],values[j]]=[values[j],values[i]];
        }
        numericKeys.forEach((button,index)=>{
          const digit=values[index];
          button.setAttribute("data-pin-key",digit);
          button.textContent=digit;
          button.setAttribute("aria-label",`Número ${digit}`);
        });
      }

      function paint(){
        dots.forEach((dot,index)=>{
          dot.classList.toggle("filled",index<value.length);
          dot.classList.toggle("pin-dot-extra",index>=4);
          dot.classList.toggle("d-none",index>=length);
        });
        submit.prop("disabled",value.length!==length);
        if(nativeInput && nativeInput.value!==value) nativeInput.value=value;
        if(nativeInput) nativeInput.maxLength=length;
      }
      function setStage(next){
        stage=next;value="";error.text("");
        if(stage==="unlock"){
          title.text("Ingresa tu PIN");
          message.text("Desbloquea tu galería para continuar.");
          lengthPicker.addClass("d-none");submit.text("Desbloquear");
        }else if(stage==="create"){
          title.text("Crea tu PIN");
          message.text("Elige una clave numérica para proteger esta galería.");
          lengthPicker.removeClass("d-none");submit.text("Continuar");
        }else{
          title.text("Confirma tu PIN");
          message.text("Vuelve a ingresar los mismos números para confirmar tu clave.");
          lengthPicker.addClass("d-none");submit.text("Guardar PIN");
        }
        paint();
      }
      function cleanup(){
        $("#pinKeypad").off("click.pin");
        if(nativeInput){nativeInput.removeEventListener("input",onNativeInput);nativeInput.blur();}
        $("#pinDots").off("click.pin");
        $("[data-pin-length]").off("click.pin");
        submit.off("click.pin");
        gate.classList.add("d-none");
      }
      function onNativeInput(){
        value=String(nativeInput.value||"").replace(/\\D/g,"").slice(0,length);
        nativeInput.value=value;
        error.text("");
        paint();
      }
      function finish(){if(completed)return;completed=true;cleanup();resolve(true);}
      gate.classList.remove("d-none");
      const keypad=document.getElementById("pinKeypad");
      gate.classList.toggle("pin-native-mode",useNativeKeyboard);
      if(useNativeKeyboard){
        if(keypad) keypad.setAttribute("aria-hidden","true");
        nativeInput?.addEventListener("input",onNativeInput);
        $("#pinDots").off("click.pin").on("click.pin",()=>nativeInput?.focus({preventScroll:true}));
      }else{
        if(keypad) keypad.removeAttribute("aria-hidden");
        shufflePinKeys();
      }
      $("[data-pin-length]").off("click.pin").on("click.pin",function(){
        if(stage!=="create"||value.length)return;
        length=Number($(this).attr("data-pin-length"));
        $("[data-pin-length]").removeClass("active");$(this).addClass("active");paint();
      });
      $("#pinKeypad").off("click.pin").on("click.pin","[data-pin-key]",function(){
        const key=$(this).attr("data-pin-key");error.text("");
        if(key==="clear")value="";
        else if(key==="back")value=value.slice(0,-1);
        else if(/^\d$/.test(key)&&value.length<length)value+=key;
        paint();
      });
      submit.off("click.pin").on("click.pin",async()=>{
        if(value.length!==length)return;
        submit.prop("disabled",true);
        try{
          if(stage==="unlock"){
            const actual=await hashLocalPin(value,savedSalt||"");
            if(actual===savedHash){finish();return;}
            value="";error.text("PIN incorrecto. Inténtalo nuevamente.");paint();return;
          }
          if(stage==="create"){firstPin=value;setStage("confirm");return;}
          if(value!==firstPin){
            firstPin="";setStage("create");error.text("Las claves no coinciden. Vuelve a crear tu PIN.");return;
          }
          const salt=randomPinSalt(),hash=await hashLocalPin(value,salt);
          localStorage.setItem("edno_pin_salt",salt);
          localStorage.setItem("edno_pin_hash",hash);
          localStorage.setItem("edno_pin_length",String(length));
          finish();
        }catch(err){
          error.text("No se pudo activar el PIN. Abre la aplicación mediante HTTPS o localhost.");
          submit.prop("disabled",false);
        }
      });
      if(stage==="unlock") length=Number(localStorage.getItem("edno_pin_length"))||4;
      else $(`[data-pin-length="${length}"]`).addClass("active");
      setStage(stage);
    });
  }

  async function start() {
    AppUI.init();
    $("#connectDropboxBtn").on("click",async()=>{try{await DropboxAuth.startLogin();}catch(e){AppUI.showLogin(e.message);}});
    $("#logoutBtn").on("click",async()=> {
      const result=await Swal.fire({icon:"question",title:"¿Cerrar sesión?",text:"Se eliminarán las credenciales de esta sesión del navegador.",showCancelButton:true,confirmButtonText:"Sí, cerrar sesión",cancelButtonText:"Cancelar",confirmButtonColor:"#6558d3"});
      if(result.isConfirmed){DropboxAuth.logout();AppUI.showLogin();}
    });
    $("#refreshDashboardBtn").on("click",loadData);
    $("#refreshExplorerBtn").on("click",()=>loadFolder(currentPath));
    $("#refreshImagesBtn").on("click",async()=>{try{await refreshMedia();}catch(e){Swal.fire("Error",e.message,"error");}});
    $("#uploadImagesInput").on("change",async function(){if(this.files?.length) await uploadImages(this.files);this.value="";});
    $("#deleteSelectedImagesBtn,#explorerDeleteSelectedBtn").on("click",deleteSelectedImages);
    $("#explorerCopySelectedBtn").on("click",()=>runBulkMediaTransfer("copy"));
    $("#explorerMoveSelectedBtn").on("click",()=>runBulkMediaTransfer("move"));
    document.addEventListener("edno-media-selection-change",event=>{
      const {path,selected}=event.detail||{};
      if(!path) return;
      if(selected) selectedMediaPaths.add(path); else selectedMediaPaths.delete(path);
      updateSelectionUI();
    });
    $("#viewSelectedMediaBtn").on("click",()=>AppUI.openSelectedMediaGroup([...selectedMediaPaths]));
    $("#downloadSelectedMediaBtn").on("click",downloadSelectedMedia);
    $("#copySelectedMediaBtn").on("click",()=>runBulkMediaTransfer("copy"));
    $("#moveSelectedMediaBtn").on("click",()=>runBulkMediaTransfer("move"));
    $("#selectAllImages").on("change",function(){
      const checked = this.checked;
      const activeTab = $("[data-media-tab].active").attr("data-media-tab") || "images";
      const selector = activeTab === "videos"
        ? ".media-item-col[data-kind='video']:visible .media-select"
        : ".media-item-col[data-kind='image']:visible .media-select";
      $(selector).each(function(){
        const path=$(this).attr("data-path");
        $(this).prop("checked",checked);
        if(checked) selectedMediaPaths.add(path); else selectedMediaPaths.delete(path);
      });
      updateSelectionUI();
    });
    $("#mediaSearchInput,#mediaFavoritesOnly").on("input change",updateSelectionUI);
    $(document).on("change",".media-select",function(){
      const path=$(this).attr("data-path");
      if(this.checked) selectedMediaPaths.add(path); else selectedMediaPaths.delete(path);
      updateSelectionUI();
    });
    $(document).on("click",".delete-image-btn",function(){deleteOneImage($(this).attr("data-path"),$(this).attr("data-name"));});
    $(document).on("click",".crop-image-btn",function(){openCropper($(this).attr("data-path"),$(this).attr("data-name"));});
    $("#editPreviewBtn").on("click",()=>{const entry=AppUI.getPreviewEntry();if(entry){bootstrap.Modal.getInstance(document.getElementById("imageModal"))?.hide();openCropper(entry.path_display||entry.path_lower,entry.name);}});
    $("#cropZoomIn").on("click",()=>cropperInstance?.zoom(.1));
    $("#cropZoomOut").on("click",()=>cropperInstance?.zoom(-.1));
    $("#cropRotateLeft").on("click",()=>cropperInstance?.rotate(-90));
    $("#cropRotateRight").on("click",()=>cropperInstance?.rotate(90));
    $("#cropReset").on("click",()=>cropperInstance?.reset());
    $("#saveCroppedImageBtn").on("click",saveCrop);
    document.getElementById("cropImageModal")?.addEventListener("hidden.bs.modal",cleanupCropper);
    const dropZone=document.getElementById("imageDropZone");
    if(dropZone){
      ["dragenter","dragover"].forEach(type=>dropZone.addEventListener(type,event=>{event.preventDefault();dropZone.classList.add("drag-over");}));
      ["dragleave","drop"].forEach(type=>dropZone.addEventListener(type,event=>{event.preventDefault();dropZone.classList.remove("drag-over");}));
      dropZone.addEventListener("drop",event=>{const files=event.dataTransfer?.files;if(files?.length)uploadImages(files);});
    }
    $("#createFolderBtn").on("click",createFolder);
    $(document).on("click","[data-open-path]",function(){AppUI.navigate("explorer");loadFolder($(this).attr("data-open-path"));});
    $(document).on("click","#folderBreadcrumb [data-path]",function(){loadFolder($(this).attr("data-path"));});
    $(document).on("click","[data-action]",function(){
      const action=$(this).attr("data-action"),path=$(this).attr("data-path"),name=$(this).attr("data-name");
      const itemType=$(this).attr("data-item-type") || "folder";
      if(action==="rename") itemType==="file" ? renameFile(path,name) : renameFolder(path,name);
      if(action==="move") itemType==="file" ? moveFile(path,name) : moveFolder(path,name);
      if(action==="delete") itemType==="file" ? deleteFile(path,name) : deleteFolder(path,name);
      if(action==="download") downloadFile(path);
    });
    try {
      const returned=await DropboxAuth.handleRedirect();
      const session=DropboxAuth.getSession();
      if(!session){AppUI.showLogin();return;}
      const account=await DropboxAPI.getAccount();
      AppUI.setUser(account);
      await requestLocalPin();
      AppUI.showApp();
      await loadData();
      if(returned) Swal.fire({toast:true,position:"top-end",icon:"success",title:"Dropbox conectado correctamente",showConfirmButton:false,timer:2800});
    } catch(error) {
      console.error(error); AppUI.showLogin(error.message);
    }
  }
  return {start};
})();
$(document).ready(()=>GaleriaApp.start());
