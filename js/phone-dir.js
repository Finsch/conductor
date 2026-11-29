// conductor. — datastorage sur le téléphone (A12), par le serveur de Termux (tools/remote/mobile.js)
//
// Sur le PC, conductor. écrit dans datastorage avec l'accès aux dossiers de Chrome
// (showDirectoryPicker), qu'Android n'a pas. Sur le téléphone, l'app est servie par le relais
// lancé en mode --mobile, qui lit et écrit la copie de datastorage gardée dans le téléphone.
// PhoneDir imite un dossier de Chrome (getDirectoryHandle, getFileHandle, entries, createWritable…)
// au-dessus de ce serveur : disk.js, les paroles, les pochettes et le journal marchent sans changement.

const PhoneDir = (function () {
  // Ouvert depuis le serveur du téléphone : http://127.0.0.1:8765/app/…
  const likely = /^https?:$/.test(location.protocol) && /^\/app\//.test(location.pathname);
  let checked = null;

  // Le serveur du téléphone répond-il ? (une fois)
  function available() {
    if (!likely) return Promise.resolve(false);
    if (!checked) {
      checked = fetch("/api/ping", { cache: "no-store" })
        .then(r => r.ok ? r.json() : null)
        .then(j => !!(j && j.mobile))
        .catch(() => false);
    }
    return checked;
  }

  const notFound = name => new DOMException("« " + name + " » introuvable", "NotFoundError");

  async function call(method, route, p, body, extra) {
    const r = await fetch(route + "?p=" + encodeURIComponent(p) + (extra || ""), { method, body, cache: "no-store" });
    if (r.status === 404) throw notFound(p);
    if (!r.ok) {
      let msg = "HTTP " + r.status;
      try { msg = (await r.json()).error || msg; } catch (e) {}
      throw new DOMException(msg, r.status === 409 ? "InvalidModificationError" : "NotReadableError");
    }
    return r;
  }
  const join = (dir, name) => (dir ? dir + "/" : "") + name;

  class PhoneFile {
    constructor(p) { this.kind = "file"; this.path = p; this.name = p.split("/").pop(); }
    async getFile() {
      const r = await call("GET", "/api/file", this.path);
      const blob = await r.blob();
      return new File([blob], this.name, { type: blob.type, lastModified: Number(r.headers.get("X-Mtime")) || Date.now() });
    }
    async createWritable() {
      const parts = [];
      const path = this.path;
      return {
        async write(data) {
          if (data && typeof data === "object" && data.type === "write") data = data.data;
          parts.push(data instanceof Blob || typeof data === "string" ? data : new Blob([data]));
        },
        async truncate() {},
        async seek() {},
        async close() {
          // collection.js : avec la signature de la dernière collection du PC reprise (refus sinon)
          let extra = "";
          if (path === "collection.js") {
            let adopted = "";
            try { adopted = localStorage.getItem("conductor01.phone.adopted") || ""; } catch (e) {}
            extra = "&adopted=" + encodeURIComponent(adopted);
          }
          try { await call("PUT", "/api/file", path, new Blob(parts), extra); }
          catch (e) {
            if (path === "collection.js" && e.name === "InvalidModificationError") window.dispatchEvent(new Event("phone:stale-write"));
            throw e;
          }
        },
        async abort() { parts.length = 0; }
      };
    }
    async isSameEntry(o) { return !!o && o.kind === "file" && o.path === this.path; }
    async queryPermission() { return "granted"; }
    async requestPermission() { return "granted"; }
  }

  class PhoneDirHandle {
    constructor(p, name) { this.kind = "directory"; this.path = p || ""; this.name = name || (p ? p.split("/").pop() : "datastorage"); }
    async getDirectoryHandle(name, opts) {
      const p = join(this.path, name);
      const r = await fetch("/api/stat?p=" + encodeURIComponent(p), { cache: "no-store" });
      if (r.ok) {
        const st = await r.json();
        if (st.kind !== "directory") throw new DOMException(name + " n'est pas un dossier", "TypeMismatchError");
      } else if (opts && opts.create) {
        await call("POST", "/api/mkdir", p);
      } else throw notFound(p);
      return new PhoneDirHandle(p);
    }
    async getFileHandle(name, opts) {
      const p = join(this.path, name);
      if (!(opts && opts.create)) {
        const r = await fetch("/api/stat?p=" + encodeURIComponent(p), { cache: "no-store" });
        if (!r.ok) throw notFound(p);
        const st = await r.json();
        if (st.kind !== "file") throw new DOMException(name + " est un dossier", "TypeMismatchError");
      }
      return new PhoneFile(p);
    }
    async removeEntry(name, opts) {
      await call("DELETE", "/api/file", join(this.path, name), null, opts && opts.recursive ? "&recursive=1" : "");
    }
    async *entries() {
      const r = await call("GET", "/api/ls", this.path);
      const { entries } = await r.json();
      for (const e of entries) {
        const p = join(this.path, e.name);
        yield [e.name, e.kind === "directory" ? new PhoneDirHandle(p) : new PhoneFile(p)];
      }
    }
    async *keys() { for await (const [k] of this.entries()) yield k; }
    async *values() { for await (const [, v] of this.entries()) yield v; }
    [Symbol.asyncIterator]() { return this.entries(); }
    async isSameEntry(o) { return !!o && o.kind === "directory" && o.path === this.path && o instanceof PhoneDirHandle; }
    async resolve(o) {
      if (!o || !(o instanceof PhoneDirHandle || o instanceof PhoneFile)) return null;
      if (o.path === this.path) return [];
      const pre = this.path ? this.path + "/" : "";
      return o.path.startsWith(pre) ? o.path.slice(pre.length).split("/") : null;
    }
    async queryPermission() { return "granted"; }
    async requestPermission() { return "granted"; }
  }

  return { likely, available, root: () => new PhoneDirHandle("", "datastorage") };
})();
