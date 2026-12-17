import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, CircleCheck, Flower2, Gift,
  Heart, Leaf, LockKeyhole, Minus, Plus, ShieldCheck, ShoppingBag, Sparkles, Trash2, X
} from "lucide-react";

const money = (amount) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 2
}).format(amount);
const placeholderImage = "/gift-placeholder.svg";
const usePlaceholderOnError = (event) => {
  event.currentTarget.onerror = null;
  event.currentTarget.src = placeholderImage;
};

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  if (response.status === 204) return null;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.");
  return result;
}

const getSelectedItems = (category, quantities) => (category?.gifts || [])
  .filter((gift) => quantities[gift.id] > 0)
  .map((gift) => ({ ...gift, quantity: quantities[gift.id] }));

function App() {
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState("home");
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [adminOpen, setAdminOpen] = useState(false);
  const [toast, setToast] = useState("");
  const activeCategory = categories.find((category) => category.id === activeCategoryId);
  const selectedItems = useMemo(() => getSelectedItems(activeCategory, quantities), [activeCategory, quantities]);
  const itemCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0);

  async function loadCatalog() {
    setLoading(true);
    setCatalogError("");
    try {
      setCategories(await api("/api/categories"));
    } catch (error) {
      setCatalogError(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadCatalog(); }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function chooseCategory(category) {
    setActiveCategoryId(category.id);
    setPage("browse");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateQuantity(giftId, delta) {
    setQuantities((current) => {
      const next = { ...current };
      const amount = (next[giftId] || 0) + delta;
      if (amount <= 0) delete next[giftId];
      else next[giftId] = Math.min(amount, 99);
      return next;
    });
  }

  function openReview() {
    if (!selectedItems.length) {
      setToast("Add a little something before reviewing your gift.");
      return;
    }
    setPage("review");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function browseMore() {
    setPage("browse");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function refreshAfterAdmin() {
    await loadCatalog();
    setPage("home");
    setActiveCategoryId(null);
    setQuantities({});
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => { setPage("home"); setActiveCategoryId(null); }} aria-label="𝒯𝒽𝑒 𝒢𝒾𝒻𝓉 𝒩𝑒𝓼𝓉 home">
          <span className="brand-mark"><Gift size={20} strokeWidth={1.8} /></span>
          <span className="brand-name">𝒯𝒽𝑒 𝒢𝒾𝒻𝓉 𝒩𝑒𝓼𝓽<span>✦</span></span>
        </button>
        <nav className="header-nav" aria-label="Main navigation">
          <button className="nav-link" onClick={() => { setPage("home"); setActiveCategoryId(null); }}>Our collections</button>
          <a className="nav-link" href="#our-promise">Our little promise</a>
        </nav>
        <div className="header-actions">
          <button className="admin-entry" onClick={() => setAdminOpen(true)}><LockKeyhole size={15} /> <span>Admin</span></button>
          <button className="bag-button" onClick={openReview} aria-label={`Review gift, ${itemCount} items`}>
            <ShoppingBag size={18} />
            {itemCount > 0 && <span className="bag-count">{itemCount}</span>}
          </button>
        </div>
      </header>

      <main>
        {page === "home" && (
          <HomePage categories={categories} loading={loading} error={catalogError} retry={loadCatalog} onSelect={chooseCategory} />
        )}
        {page === "browse" && activeCategory && (
          <BrowsePage category={activeCategory} quantities={quantities} onUpdate={updateQuantity} onReview={openReview} onBack={() => setPage("home")} />
        )}
        {page === "review" && activeCategory && (
          <ReviewPage category={activeCategory} items={selectedItems} onUpdate={updateQuantity} onBrowse={browseMore} onBack={browseMore} onToast={setToast} />
        )}
        {page === "browse" && !activeCategory && <HomePage categories={categories} loading={loading} error={catalogError} retry={loadCatalog} onSelect={chooseCategory} />}
      </main>

      <Footer />
      {adminOpen && <AdminModal categories={categories} onClose={() => setAdminOpen(false)} onSaved={refreshAfterAdmin} />}
      {toast && <div className="toast" role="status"><CircleCheck size={18} />{toast}</div>}
    </div>
  );
}

function HomePage({ categories, loading, error, retry, onSelect }) {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> A little joy, wrapped up</p>
          <h1>For the moments<br />that <em>mean everything.</em></h1>
          <p className="hero-description">Thoughtful gifts, made personal. Build a little bundle of joy for every lovely occasion.</p>
          <a href="#collections" className="button button-dark hero-cta">Find your occasion <ArrowRight size={17} /></a>
          <div className="hero-note"><span className="mini-avatar">✿</span><span>Made with care, chosen by you.</span></div>
        </div>
        <div className="hero-art" aria-label="A thoughtfully wrapped gift">
          <div className="hero-image"><img src="https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=1200&q=90" onError={usePlaceholderOnError} alt="Beautifully wrapped gifts with a ribbon" /></div>
          <div className="hero-sticker"><Sparkles size={16} /><span>Thoughtful<br />by nature</span></div>
          <span className="hero-scribble">a gift from the heart</span>
        </div>
        <div className="hero-side-note">GOOD THINGS<br />COME IN LITTLE<br />PACKAGES <Heart size={13} fill="currentColor" /></div>
      </section>

      <section className="collections-section" id="collections">
        <div className="section-heading">
          <div><p className="eyebrow">A reason to celebrate</p><h2>Choose your <em>occasion.</em></h2></div>
          <p className="section-aside">Start with a moment. We’ll help you<br className="desktop-break" /> make it one to remember.</p>
        </div>
        {loading ? <div className="state-card"><span className="spinner" /> Gathering the good things…</div>
          : error ? <div className="state-card error-state"><p>{error}</p><button className="button button-outline" onClick={retry}>Try again</button></div>
            : categories.length === 0 ? <div className="state-card">Our shelves are getting ready. Please check back soon.</div>
              : <div className="occasion-grid">{categories.map((category, index) => (
                <button key={category.id} className={`occasion-card occasion-${index % 5}`} onClick={() => onSelect(category)}>
                  <div className="occasion-photo">
                    <img src={category.gifts[0]?.image_url || placeholderImage} onError={usePlaceholderOnError} alt="" />
                    <span className="occasion-index">0{index + 1}</span>
                    <span className="occasion-arrow"><ArrowUpRight size={19} /></span>
                  </div>
                  <div className="occasion-copy"><div><h3>{category.name}</h3><p>{category.description}</p></div><span className="gift-count">{category.gifts.length} lovely {category.gifts.length === 1 ? "gift" : "gifts"}</span></div>
                </button>
              ))}</div>}
      </section>

      <section className="promise-section" id="our-promise">
        <div className="promise-mark"><Flower2 size={29} strokeWidth={1.4} /></div>
        <div className="promise-copy"><p className="eyebrow">The Gift Nest way</p><h2>Little things, <em>big feelings.</em></h2><p>Choose the pieces that feel just right, bring them together, and make someone’s day a little brighter.</p></div>
        <div className="promise-values"><div><Heart size={18} /><span>Picked with<br />heart</span></div><div><Leaf size={18} /><span>Made for<br />the moment</span></div><div><Sparkles size={18} /><span>Yours to<br />make special</span></div></div>
      </section>
    </>
  );
}

function Breadcrumb({ current, onBack }) {
  return <div className="breadcrumb"><button onClick={onBack}>Collections</button><ChevronRight size={14} /><span>{current}</span></div>;
}

function BrowsePage({ category, quantities, onUpdate, onReview, onBack }) {
  const selectedCount = category.gifts.reduce((sum, gift) => sum + (quantities[gift.id] || 0), 0);
  return (
    <section className="browse-page page-wrap">
      <Breadcrumb current={category.name} onBack={onBack} />
      <div className="browse-heading"><div><p className="eyebrow">Made for this moment</p><h1>A little something for <em>{category.name.toLowerCase()}.</em></h1><p>{category.description}</p></div>
        <div className="browse-note"><Sparkles size={17} /><span>Mix and match your<br />favourite things.</span></div></div>
      {category.gifts.length === 0 ? <div className="state-card">We’re adding thoughtful gifts to this collection. Please check back soon.</div> :
        <div className="gift-grid">{category.gifts.map((gift, index) => {
          const quantity = quantities[gift.id] || 0;
          return <article className={`gift-card ${quantity ? "is-selected" : ""}`} key={gift.id}>
            <div className="gift-image-wrap"><img src={gift.image_url || placeholderImage} onError={usePlaceholderOnError} alt={gift.name} loading="lazy" /><span className="gift-image-label">{index === 0 ? "A little favourite" : "Chosen with care"}</span>
              {quantity > 0 && <span className="selected-check" aria-label="Selected"><Check size={14} /></span>}</div>
            <div className="gift-info"><div className="gift-name-row"><h2>{gift.name}</h2><span className="gift-price">{money(gift.price)}</span></div>
              <p>{gift.description}</p><div className="gift-card-bottom">
                {quantity > 0 ? <QuantityControl quantity={quantity} onMinus={() => onUpdate(gift.id, -1)} onPlus={() => onUpdate(gift.id, 1)} label={`Quantity of ${gift.name}`} /> :
                  <button className="add-button" onClick={() => onUpdate(gift.id, 1)}><Plus size={15} /> Add to my gift</button>}
                <span className="card-subtle">{quantity ? `${money(gift.price * quantity)} total` : "A lovely little pick"}</span>
              </div></div>
          </article>;
        })}</div>}
      <div className="browse-bottom"><button className="text-back" onClick={onBack}><ArrowLeft size={16} /> All occasions</button>
        <button className="button button-dark" onClick={onReview}>Review my gift {selectedCount > 0 && <span className="button-count">{selectedCount}</span>}<ArrowRight size={17} /></button></div>
    </section>
  );
}

function QuantityControl({ quantity, onMinus, onPlus, label }) {
  return <div className="quantity-control" aria-label={label}><button onClick={onMinus} aria-label="Decrease quantity"><Minus size={14} /></button><span aria-live="polite">{quantity}</span><button onClick={onPlus} aria-label="Increase quantity"><Plus size={14} /></button></div>;
}

function ReviewPage({ category, items, onUpdate, onBrowse, onBack, onToast }) {
  const [busy, setBusy] = useState(false);
  const [shareResult, setShareResult] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  function makePdf(jsPDF) {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.getWidth();
    pdf.setFillColor(250, 247, 240);
    pdf.rect(0, 0, pageWidth, 48, "F");
    pdf.setTextColor(45, 70, 53);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(20);
    pdf.text("the gift nest.", 18, 22);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(98, 102, 91);
    pdf.text("A little joy, wrapped up.", 18, 30);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(17);
    pdf.setTextColor(45, 70, 53);
    pdf.text("Your thoughtful gift", 18, 62);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.text(`Occasion: ${category.name}`, 18, 71);
    pdf.setDrawColor(224, 219, 207);
    pdf.line(18, 80, pageWidth - 18, 80);

    let y = 93;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(130, 128, 115);
    pdf.text("GIFT", 18, y);
    pdf.text("QTY", pageWidth - 83, y);
    pdf.text("EACH", pageWidth - 61, y);
    pdf.text("TOTAL", pageWidth - 35, y);
    y += 9;
    for (const item of items) {
      if (y > 260) { pdf.addPage(); y = 25; }
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.setTextColor(45, 70, 53);
      pdf.text(item.name.slice(0, 38), 18, y);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(116, 113, 102);
      pdf.text(item.description.slice(0, 58), 18, y + 6);
      pdf.setTextColor(69, 72, 64);
      pdf.text(String(item.quantity), pageWidth - 81, y);
      pdf.text(money(item.price), pageWidth - 61, y);
      pdf.text(money(item.price * item.quantity), pageWidth - 35, y);
      y += 19;
      pdf.setDrawColor(238, 234, 224);
      pdf.line(18, y - 4, pageWidth - 18, y - 4);
    }
    if (y > 265) { pdf.addPage(); y = 25; }
    y += 3;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.setTextColor(45, 70, 53);
    pdf.text("Your gift total", pageWidth - 85, y + 8);
    pdf.setFontSize(16);
    pdf.text(money(total), pageWidth - 37, y + 8, { align: "right" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(130, 128, 115);
    pdf.text("Made with care, chosen by you.  ·  The Gift Nest", 18, 282);
    return pdf;
  }

  async function proceed() {
    setBusy(true);
    setShareResult("");
    setWhatsappUrl("");
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = makePdf(jsPDF);
      const blob = pdf.output("blob");
      const fileName = `the-gift-nest-${category.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
      const file = typeof File === "undefined" ? null : new File([blob], fileName, { type: "application/pdf" });
      if (file && navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({ title: "My Gift Nest gift", text: `A thoughtful ${category.name.toLowerCase()} gift, gathered with love.`, files: [file] });
        setShareResult("The share action is complete on your device. Check your chosen app to confirm delivery.");
      } else {
        pdf.save(fileName);
        const message = "I put together a thoughtful gift with The Gift Nest. I’ve downloaded the gift summary PDF—please attach it here to share the details.";
        const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
        setWhatsappUrl(url);
        window.open(url, "_blank", "noopener,noreferrer");
        setShareResult("Your PDF has been downloaded. Attach it in WhatsApp to share your gift summary.");
      }
    } catch (error) {
      if (error.name === "AbortError") {
        setShareResult("Sharing was cancelled. Your gift summary is still here whenever you’re ready.");
      } else {
        onToast(error.message || "We couldn't create your PDF. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="review-page page-wrap">
      <Breadcrumb current="Your gift" onBack={onBack} />
      <div className="review-heading"><div><p className="eyebrow">The lovely part</p><h1>Your gift, <em>gathered.</em></h1><p>Take a peek at everything you’ve chosen.</p></div><div className="occasion-chip"><Flower2 size={17} />{category.name}</div></div>
      {items.length === 0 ? <div className="state-card">Your gift is waiting for its first little something. <button className="text-link" onClick={onBrowse}>Browse gifts <ArrowRight size={14} /></button></div> :
        <div className="review-layout"><div className="review-items">{items.map((item) => <article className="review-item" key={item.id}>
          <img src={item.image_url || placeholderImage} onError={usePlaceholderOnError} alt={item.name} /><div className="review-item-info"><h2>{item.name}</h2><p>{money(item.price)} each</p><button className="remove-link" onClick={() => onUpdate(item.id, -item.quantity)}><Trash2 size={13} /> Remove</button></div>
          <QuantityControl quantity={item.quantity} onMinus={() => onUpdate(item.id, -1)} onPlus={() => onUpdate(item.id, 1)} label={`Quantity of ${item.name}`} /><strong className="line-total">{money(item.price * item.quantity)}</strong>
        </article>)}</div>
          <aside className="summary-card"><p className="eyebrow">Your little bundle</p><h2>A lovely choice.</h2><div className="summary-line"><span>{items.length} {items.length === 1 ? "gift" : "gifts"} · {items.reduce((sum, item) => sum + item.quantity, 0)} items</span><span>{money(total)}</span></div><div className="summary-total"><span>Total</span><strong>{money(total)}</strong></div><p className="summary-caption">Your gift summary is ready to share.</p><button className="button button-dark summary-cta" disabled={busy || items.length === 0} onClick={proceed}>{busy ? <><span className="button-spinner" /> Preparing PDF…</> : <>Proceed to PDF <ArrowRight size={17} /></>}</button>
            <p className="privacy-note"><ShieldCheck size={14} /> Your choices stay yours. Nothing is sent without you.</p>
            {shareResult && <div className="share-result" role="status"><CircleCheck size={15} /><span>{shareResult}{whatsappUrl && <> <a href={whatsappUrl} target="_blank" rel="noreferrer">Open WhatsApp</a> if it didn’t open automatically.</>}</span></div>}
          </aside></div>}
      <div className="review-bottom"><button className="text-back" onClick={onBrowse}><ArrowLeft size={16} /> Edit my gift</button></div>
    </section>
  );
}

function Footer() {
  return <footer className="site-footer"><button className="brand footer-brand" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><span className="brand-mark"><Gift size={17} /></span><span className="brand-name">𝒯𝒽𝑒 𝒢𝒾𝒻𝓉 𝒩𝑒𝓼𝓉<span>✦</span></span></button><span>Thoughtful gifts for life’s lovely moments.</span><span>Made with a little extra love <Heart size={13} fill="currentColor" /></span></footer>;
}

function AdminModal({ categories, onClose, onSaved }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const modalRef = useRef(null);

  useEffect(() => {
    api("/api/admin/session").then((result) => setAuthenticated(result.authenticated)).catch((err) => setError(err.message)).finally(() => setChecking(false));
  }, []);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const focusFirst = () => modalRef.current?.querySelector("input, button:not(:disabled)")?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !modalRef.current) return;
      const focusable = [...modalRef.current.querySelectorAll("a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled)")];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    focusFirst();
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [onClose, checking, authenticated]);

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: form.get("username"), password: form.get("password") }) });
      setAuthenticated(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try { await api("/api/admin/logout", { method: "POST" }); setAuthenticated(false); }
    catch (err) { setError(err.message); }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={modalRef} className={`admin-modal ${authenticated ? "admin-modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label="The Gift Nest administration">
      <button className="modal-close" onClick={onClose} aria-label="Close admin area"><X size={19} /></button>
      {checking ? <div className="state-card"><span className="spinner" /> Checking admin access…</div> :
        authenticated ? <AdminDashboard categories={categories} onLogout={logout} onSaved={onSaved} error={error} setError={setError} busy={busy} setBusy={setBusy} /> :
          <div className="login-panel"><span className="login-icon"><LockKeyhole size={22} /></span><p className="eyebrow">A little backstage</p><h2 id="admin-title">Admin <em>sign in.</em></h2><p className="login-description">Sign in to tend to your gift collections.</p>
            <form onSubmit={login} className="admin-form"><label>Username<input name="username" autoComplete="username" required /></label><label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
              {error && <p className="form-error" role="alert">{error}</p>}<button className="button button-dark form-submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}<ArrowRight size={16} /></button></form>
          </div>}
    </section>
  </div>;
}

function AdminDashboard({ categories, onLogout, onSaved, error, setError, busy, setBusy }) {
  const [activeId, setActiveId] = useState(categories[0]?.id || null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState(false);
  const [editingGift, setEditingGift] = useState(null);
  const [notice, setNotice] = useState("");
  const category = categories.find((item) => item.id === activeId);

  async function saveCategory(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = { name: form.get("name"), description: form.get("description") };
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await api(editingCategory ? `/api/categories/${editingCategory.id}` : "/api/categories", {
        method: editingCategory ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      setActiveId(result.id); setEditingCategory(null); setCategoryForm(false); setNotice("Category saved."); await onSaved();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function deleteCategory(item) {
    if (!window.confirm(`Delete "${item.name}" and all its gifts?`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`/api/categories/${item.id}`, { method: "DELETE" });
      const nextCategory = categories.find((candidate) => candidate.id !== item.id);
      setActiveId(nextCategory?.id || null); setNotice("Category deleted."); await onSaved();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function saveGift(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("image");
    if (!editingGift && !(file instanceof File && file.size)) {
      setError("Please choose an image for this gift.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      form.delete("image_url");
      if (!(file instanceof File) || !file.size) form.delete("image");
      const isEditing = Boolean(editingGift?.id);
      await api(isEditing ? `/api/gifts/${editingGift.id}` : `/api/categories/${activeId}/gifts`, {
        method: isEditing ? "PUT" : "POST", body: form
      });
      setEditingGift(null); setNotice("Gift saved."); await onSaved();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function deleteGift(gift) {
    if (!window.confirm(`Delete "${gift.name}"?`)) return;
    setBusy(true); setError(""); setNotice("");
    try { await api(`/api/gifts/${gift.id}`, { method: "DELETE" }); setNotice("Gift deleted."); await onSaved(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <div className="admin-dashboard">
    <div className="admin-topline"><span className="admin-brand"><span className="brand-mark"><Gift size={16} /></span> 𝒯𝒽𝑒 𝒢𝒾𝒻𝓉 𝒩𝑒𝓼𝓉 <span className="admin-badge">ADMIN</span></span><button className="admin-logout" onClick={onLogout}>Sign out</button></div>
    <div className="admin-heading"><div><p className="eyebrow">A little backstage</p><h2 id="admin-title">Tend your <em>collections.</em></h2></div><button className="button button-outline button-small" onClick={() => { setEditingCategory(null); setCategoryForm(true); setError(""); }}><Plus size={15} /> New category</button></div>
    {(error || notice) && <div className={error ? "admin-alert form-error" : "admin-alert success-alert"} role={error ? "alert" : "status"}>{error || notice}<button onClick={() => { setError(""); setNotice(""); }} aria-label="Dismiss message"><X size={14} /></button></div>}
    <div className="admin-body"><aside className="admin-categories"><span className="admin-label">CATEGORIES · {categories.length}</span>{categories.map((item) => <button key={item.id} className={item.id === activeId ? "admin-category active" : "admin-category"} onClick={() => { setActiveId(item.id); setEditingGift(null); }}><span>{item.name}</span><span>{item.gifts.length}</span></button>)}</aside>
      <section className="admin-gifts"><div className="admin-list-heading"><div><span className="admin-label">GIFTS IN</span><h3>{category?.name || "Your new collection"}</h3></div>{category && <button className="button button-dark button-small" onClick={() => { setEditingGift({}); setError(""); }}><Plus size={15} /> Add gift</button>}</div>
        {categoryForm && <form className="admin-editor category-editor" onSubmit={saveCategory}><h3>{editingCategory ? "Edit category" : "New category"}</h3><label>Category name<input name="name" defaultValue={editingCategory?.name || ""} maxLength="60" required /></label><label>Short description<textarea name="description" defaultValue={editingCategory?.description || ""} maxLength="180" rows="2" /></label><div className="admin-form-actions"><button type="button" className="text-back" onClick={() => setCategoryForm(false)}>Cancel</button><button className="button button-dark button-small" disabled={busy}>Save category</button></div></form>}
        {!categoryForm && category && <div className="category-toolbar"><span>{category.description}</span><div><button className="icon-action" aria-label={`Edit ${category.name}`} onClick={() => { setEditingCategory(category); setCategoryForm(true); setError(""); }}><span className="edit-glyph">✎</span></button><button className="icon-action danger-action" aria-label={`Delete ${category.name}`} onClick={() => deleteCategory(category)}><Trash2 size={15} /></button></div></div>}
        {editingGift && <GiftEditor key={editingGift.id || "new"} gift={editingGift.id ? editingGift : null} onSubmit={saveGift} onCancel={() => setEditingGift(null)} busy={busy} />}
        {!editingGift && category?.gifts.map((gift) => <div className="admin-gift-row" key={gift.id}><img src={gift.image_url || placeholderImage} onError={usePlaceholderOnError} alt="" /><div className="admin-gift-details"><strong>{gift.name}</strong><span>{money(gift.price)} · {gift.description}</span></div><button className="icon-action" aria-label={`Edit ${gift.name}`} onClick={() => { setEditingGift(gift); setError(""); }}><span className="edit-glyph">✎</span></button><button className="icon-action danger-action" aria-label={`Delete ${gift.name}`} onClick={() => deleteGift(gift)}><Trash2 size={15} /></button></div>)}
        {!category && !categoryForm && <div className="admin-empty">Create a category to start adding your lovely gifts.</div>}
        {category && !category.gifts.length && !editingGift && <div className="admin-empty">No gifts just yet. Add the first one when you’re ready.</div>}
      </section>
    </div>
    <div className="admin-footer"><ShieldCheck size={14} /> Your catalog is saved securely to this server’s database.</div>
  </div>;
}

function GiftEditor({ gift, onSubmit, onCancel, busy }) {
  const [preview, setPreview] = useState(gift?.image_url || "");
  const [removeImage, setRemoveImage] = useState(false);
  const inputRef = useRef(null);
  useEffect(() => () => { if (preview.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);
  function onFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      event.target.setCustomValidity("Choose a JPG, PNG, WEBP, or GIF image.");
      event.target.reportValidity();
      event.target.setCustomValidity("");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      event.target.setCustomValidity("Images must be 5 MB or smaller.");
      event.target.reportValidity();
      event.target.setCustomValidity("");
      event.target.value = "";
      return;
    }
    setPreview(URL.createObjectURL(file));
    setRemoveImage(false);
  }
  return <form className="admin-editor gift-editor" onSubmit={onSubmit}>
    <div className="editor-title-row"><h3>{gift ? "Edit gift" : "Add a gift"}</h3><button type="button" className="icon-action" onClick={onCancel} aria-label="Close gift editor"><X size={17} /></button></div>
    <label>Gift name<input name="name" defaultValue={gift?.name || ""} maxLength="80" required /></label>
    <label>Description<textarea name="description" defaultValue={gift?.description || ""} maxLength="300" rows="2" required /></label>
    <label>Price (USD)<input name="price" type="number" min="0" max="1000000" step="0.01" defaultValue={gift?.price ?? ""} required /></label>
    <label className="image-upload-label">Gift image <span>JPG, PNG, WEBP or GIF · max 5 MB</span><input ref={inputRef} name="image" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required={!gift} onChange={onFileChange} /></label>
    <input type="hidden" name="remove_image" value={removeImage ? "true" : "false"} readOnly />
    {preview && <div className="image-preview"><img src={preview} onError={usePlaceholderOnError} alt="Preview of selected gift image" /><span><Check size={14} /> Image preview</span>{gift?.image_url && <button type="button" className="remove-link" onClick={() => { setPreview(""); setRemoveImage(true); if (inputRef.current) inputRef.current.value = ""; }}>Remove image</button>}</div>}
    {gift && removeImage && <p className="removed-image-note">The current image will be removed when you save.</p>}
    <div className="admin-form-actions"><button type="button" className="text-back" onClick={onCancel}>Cancel</button><button className="button button-dark button-small" disabled={busy}>{gift ? "Save changes" : "Add gift"} <Check size={14} /></button></div>
  </form>;
}

export default App;
