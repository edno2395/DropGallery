window.DropboxAPI = (() => {
  async function request(path, body={}) {
    const token=await DropboxAuth.getAccessToken();
    if (!token) throw new Error("Tu sesión de Dropbox no está activa.");
    const response=await fetch(`${APP_CONFIG.API_BASE}/${path}`,{
      method:"POST",
      headers:{"Authorization":`Bearer ${token}`,"Content-Type":"application/json"},
      body:JSON.stringify(body)
    });
    const data=await response.json().catch(()=>({}));
    if (!response.ok) {
      const message=data.error_summary || data.error?.[".tag"] || `Error Dropbox ${response.status}`;
      throw new Error(message);
    }
    return data;
  }
  async function getAccount() { return request("users/get_current_account"); }
  async function getSpaceUsage() {
    return request("users/get_space_usage");
  }

  async function listFolder(path="") {
    let result=await request("files/list_folder",{path,recursive:false,include_deleted:false,limit:200});
    let entries=result.entries||[];
    while(result.has_more) {
      result=await request("files/list_folder/continue",{cursor:result.cursor});
      entries=entries.concat(result.entries||[]);
    }
    return entries;
  }
  async function listRoot() { return listFolder(""); }

  // Devuelve todos los elementos del Dropbox, incluyendo las subcarpetas.
  // Dropbox gestiona la paginación mediante cursor cuando hay más de 200 resultados.
  async function listAllFiles() {
    let result = await request("files/list_folder", {
      path: "",
      recursive: true,
      include_deleted: false,
      limit: 200
    });
    let entries = result.entries || [];
    while (result.has_more) {
      result = await request("files/list_folder/continue", {cursor: result.cursor});
      entries = entries.concat(result.entries || []);
    }
    return entries;
  }
  async function createFolder(path) {
    return request("files/create_folder_v2",{path,autorename:false});
  }
  async function deletePath(path) {
    // Dropbox envía el elemento a la papelera; no se usa eliminación permanente.
    return request("files/delete_v2",{path});
  }
  async function uploadFile(path, fileOrBlob, mode="add") {
    const token = await DropboxAuth.getAccessToken();
    if (!token) throw new Error("Tu sesión de Dropbox no está activa.");
    const headers = {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/octet-stream"
    };
    const commit = {
      path, mode, autorename: mode === "add", mute: false, strict_conflict: false
    };

    // Dropbox admite carga simple hasta 150 MB. Para videos mayores se usa carga por bloques.
    if (Number(fileOrBlob.size || 0) > 150 * 1024 * 1024) {
      const chunkSize = 8 * 1024 * 1024;
      let offset = 0;
      const firstChunk = fileOrBlob.slice(0, Math.min(chunkSize, fileOrBlob.size));
      let response = await fetch(`${APP_CONFIG.CONTENT_BASE}/files/upload_session/start`, {
        method: "POST",
        headers: {...headers, "Dropbox-API-Arg": JSON.stringify({close:false})},
        body: firstChunk
      });
      let data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error_summary || `No se pudo iniciar la carga (${response.status})`);
      const sessionId = data.session_id;
      offset = firstChunk.size;

      while (offset + chunkSize < fileOrBlob.size) {
        const chunk = fileOrBlob.slice(offset, offset + chunkSize);
        response = await fetch(`${APP_CONFIG.CONTENT_BASE}/files/upload_session/append_v2`, {
          method: "POST",
          headers: {...headers, "Dropbox-API-Arg": JSON.stringify({cursor:{session_id:sessionId,offset},close:false})},
          body: chunk
        });
        if (!response.ok) {
          const detail = await response.json().catch(() => ({}));
          throw new Error(detail.error_summary || `Error al cargar un bloque (${response.status})`);
        }
        offset += chunk.size;
      }

      const finalChunk = fileOrBlob.slice(offset);
      response = await fetch(`${APP_CONFIG.CONTENT_BASE}/files/upload_session/finish`, {
        method: "POST",
        headers: {...headers, "Dropbox-API-Arg": JSON.stringify({cursor:{session_id:sessionId,offset},commit})},
        body: finalChunk
      });
      data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error_summary || `No se pudo finalizar la carga (${response.status})`);
      return data;
    }

    const response = await fetch(`${APP_CONFIG.CONTENT_BASE}/files/upload`, {
      method: "POST",
      headers: {
        ...headers,
        "Dropbox-API-Arg": JSON.stringify(commit)
      },
      body: fileOrBlob
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data.error_summary || data.error?.[".tag"] || `Error al subir archivo (${response.status})`;
      throw new Error(message);
    }
    return data;
  }
  async function copyPath(fromPath,toPath) {
    return request("files/copy_v2",{from_path:fromPath,to_path:toPath,autorename:true,allow_shared_folder:false,allow_ownership_transfer:false});
  }
  async function movePath(fromPath,toPath) {
    return request("files/move_v2",{from_path:fromPath,to_path:toPath,autorename:false,allow_shared_folder:false,allow_ownership_transfer:false});
  }
  async function getThumbnail(path) {
    const token = await DropboxAuth.getAccessToken();
    const headers = {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/octet-stream",
      "Dropbox-API-Arg": JSON.stringify({
        resource: {".tag": "path", path},
        format: "jpeg",
        size: "w256h256",
        mode: "bestfit"
      })
    };

    // Dropbox admite los modos strict, bestfit, fitone_bestfit y original.
    // "fit" no es un valor válido y provoca el rechazo de todas las miniaturas.
    // Endpoint actual de miniaturas de Dropbox.
    let response = await fetch(`${APP_CONFIG.CONTENT_BASE}/files/get_thumbnail_v2`, {
      method: "POST",
      headers
    });

    // Compatibilidad con cuentas/entornos que aún respondan al endpoint anterior.
    if (!response.ok) {
      response = await fetch(`${APP_CONFIG.CONTENT_BASE}/files/get_thumbnail`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Dropbox-API-Arg": JSON.stringify({path, format:"jpeg", size:"w256h256", mode:"bestfit"})
        }
      });
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn("Dropbox no pudo generar la miniatura:", response.status, detail);
      return null;
    }
    return URL.createObjectURL(await response.blob());
  }


  // Obtiene un enlace temporal de Dropbox para reproducir el video en el navegador.
  // Dropbox renueva este enlace bajo demanda; no se guarda de forma permanente.
  async function getTemporaryLink(path) {
    const result = await request("files/get_temporary_link", {path});
    if (!result || !result.link) throw new Error("Dropbox no devolvió un enlace de reproducción para este video.");
    return result.link;
  }

  async function downloadPreview(path) {
    const token = await DropboxAuth.getAccessToken();
    const response = await fetch(`${APP_CONFIG.CONTENT_BASE}/files/download`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Dropbox-API-Arg": JSON.stringify({path}),
        "Content-Type": "application/octet-stream"
      }
    });
    if (!response.ok) throw new Error(`No se pudo descargar el archivo (${response.status}).`);
    return URL.createObjectURL(await response.blob());
  }
  return {getAccount,getSpaceUsage,listRoot,listFolder,listAllFiles,createFolder,deletePath,copyPath,movePath,getThumbnail,downloadPreview,getTemporaryLink,uploadFile};
})();
