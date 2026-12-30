(function () {
  "use strict";

  const URL = "https://karqfnieaudfyatbmpln.supabase.co";
  const ANON_KEY = "sb_publishable_zQzTtVieVny_gicbFLJalg_pgvjsHSB";
  const client = window.supabase.createClient(URL, ANON_KEY);
  const bucket = "portfolio-files";

  function publicUrl(path) {
    if (!path) return "";
    return client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }

  async function uploadFile(file, path) {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { error } = await client.storage.from(bucket).upload(path, file, {
        cacheControl: "3600",
        upsert: true
      });
      if (!error) return path;
      lastError = error;
      if (attempt < 2) await new Promise(function (resolve) { window.setTimeout(resolve, 650 * (attempt + 1)); });
    }
    if (lastError) throw lastError;
    return path;
  }

  async function deleteFile(path) {
    if (!path) return;
    const { error } = await client.storage.from(bucket).remove([path]);
    if (error) throw error;
  }

  async function getSession() {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  async function signIn(email, password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.session;
  }

  async function signOut() {
    const { error } = await client.auth.signOut();
    if (error) throw error;
  }

  async function loadAchievements() {
    const { data, error } = await client.from("achievements").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []).map(function (row) {
      return {
        id: row.id,
        title: row.title,
        category: row.category,
        date: row.date || "",
        issuer: row.issuer || "",
        description: row.description || "",
        link: row.link || "",
        filePath: row.file_path || "",
        fileUrl: publicUrl(row.file_path),
        fileName: row.file_name || "",
        featured: Boolean(row.featured),
        clapCount: Math.max(0, Number(row.clap_count) || 0),
        createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now()
      };
    });
  }

  async function saveAchievement(item, selectedFile) {
    let filePath = item.filePath || "";
    let fileName = item.fileName || "";
    if (selectedFile) {
      fileName = selectedFile.name;
      const selectedName = selectedFile.name || item.fileName || "file";
      filePath = "achievements/" + item.id + "/" + Date.now() + "-" + selectedName.replace(/[^a-zA-Z0-9_.-]/g, "_");
      await uploadFile(selectedFile, filePath);
    }
    const row = {
      id: item.id,
      title: item.title,
      category: item.category,
      date: item.date || "",
      issuer: item.issuer || "",
      description: item.description || "",
      link: item.link || "",
      file_path: filePath,
      file_name: fileName,
      featured: Boolean(item.featured),
      clap_count: Math.max(0, Number(item.clapCount) || 0),
      updated_at: new Date().toISOString()
    };
    const { error } = await client.from("achievements").upsert(row, { onConflict: "id" });
    if (error) throw error;
    return { filePath, fileName };
  }

  async function deleteAchievement(id, filePath) {
    const { error } = await client.from("achievements").delete().eq("id", id);
    if (error) throw error;
    await deleteFile(filePath);
  }

  async function loadProfile() {
    const { data, error } = await client.from("profiles").select("*").eq("id", "main").maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      name: data.name || "",
      headline: data.headline || "",
      location: data.location || "",
      email: data.email || "",
      bio: data.bio || "",
      skills: data.skills || [],
      photo: publicUrl(data.photo_path),
      photoPath: data.photo_path || "",
      photoRemoved: false
    };
  }

  async function saveProfile(profile, selectedPhoto) {
    let photoPath = profile.photoPath || "";
    if (selectedPhoto) {
      const selectedName = selectedPhoto.name || "profile-photo";
      photoPath = "profile/photo-" + Date.now() + "-" + selectedName.replace(/[^a-zA-Z0-9_.-]/g, "_");
      await uploadFile(selectedPhoto, photoPath);
    } else if (profile.photoRemoved) {
      await deleteFile(photoPath);
      photoPath = "";
    }
    const row = {
      id: "main",
      name: profile.name || "",
      headline: profile.headline || "",
      location: profile.location || "",
      email: profile.email || "",
      bio: profile.bio || "",
      skills: profile.skills || [],
      photo_path: photoPath,
      updated_at: new Date().toISOString()
    };
    const { error } = await client.from("profiles").upsert(row, { onConflict: "id" });
    if (error) throw error;
    return {
      name: row.name,
      headline: row.headline,
      location: row.location,
      email: row.email,
      bio: row.bio,
      skills: row.skills,
      photo: publicUrl(photoPath),
      photoPath,
      photoRemoved: false
    };
  }

  async function adjustClap(id, change) {
    const { data, error } = await client.rpc("adjust_clap_count", {
      achievement_id: id,
      change
    });
    if (error) throw error;
    return Number(data) || 0;
  }

  window.PortfolioSupabase = {
    getSession,
    signIn,
    signOut,
    loadAchievements,
    saveAchievement,
    deleteAchievement,
    loadProfile,
    saveProfile,
    adjustClap,
    publicUrl
  };
})();
